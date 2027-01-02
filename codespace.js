/* codespace.js — หน้าเกมเขียนโค้ดกู้ยาน (codespace.html): หน้าฐาน, หน้าในด่าน, เล่นภาพตามผลจาก worker · กฎ: docs/rules/codespace.md
   ตรรกะด่าน/ดาวอยู่ codespace-core.js · ภาพ 3D อยู่ codespace-3d.js (สำรอง SVG: codespace-art.js) */
(function (root) {
  'use strict';
  var C = root.CodeSpace, still = root.matchMedia('(prefers-reduced-motion: reduce)');
  var SAVE = 'tanot:codespace:save', DRAFTS = 'tanot:codespace:drafts', MUTE = 'tanot:codespace:mute', TRACK = 'tanot:codespace:track', RUN_MS = 2000, STEP_MS = 340;
  var XP_PASS = 10, XP_STAR = 5, SULK_MS = 60000; // ไม่แตะอะไรเลย 1 นาที = Bolt งอน
  /* บทเรียนใน coding.html ที่ลิงก์จากหน้าแรก: แทร็กละ 4 ข้อ ยกเว้นที่ระบุ (codespace.spec.js เทียบกับ TRACKS จริง) */
  var PATH = [['js-variables'], ['js-conditionals'], ['js-loops'], ['js-functions'], ['js-arrays', 'js-objects']];
  var MORE = [['html', ['html-basics', 'html-css', 'html-flexbox', 'html-grid', 'html-responsive-forms'], 'web'], ['js', ['js-dom', 'js-events-forms', 'js-async', 'js-localstorage'], 'js'],
    ['project', ['project-landing-page', 'project-todo-list', 'project-contact-form', 'project-api-fetch'], 'js web'], ['py', ['py-basics', 'py-flow', 'py-data'], 'py'],
    ['rust', ['rust-variables', 'rust-conditionals', 'rust-loops', 'rust-functions', 'rust-ownership', 'rust-vectors', 'rust-structs'], 'rs'], ['career', ['career-path'], 'js']]; // ตัวท้าย = แท็บที่แสดง
  var SIZE = { 'rust-loops': 5, 'rust-structs': 3 };
  var W = root.CodeSpaceWeb, P = root.CodeSpacePy, D = root.CodeSpacePyd, Q = root.CodeSpaceSql, N = root.CodeSpaceNode, G = root.CodeSpaceGit, X = root.CodeSpaceTs, R = root.CodeSpaceRust, V = root.CodeSpaceJava, H = root.CodeSpaceSh, K = root.CodeSpaceReact, O = root.CodeSpaceDocker, A = root.CodeSpaceAi, L = root.CodeSpaceXl, I = root.CodeSpacePlot, Z = root.CodeSpaceQa, Y = root.CodeSpaceGo, B = root.CodeSpaceCpp, SETS = { js: C.LEVELS, web: W.LEVELS, py: P.LEVELS.concat(D.LEVELS), sql: Q.LEVELS, node: N.LEVELS, git: G.LEVELS, ts: X.LEVELS, rs: R.LEVELS, java: V.LEVELS, sh: H.LEVELS, react: K.LEVELS, docker: O.LEVELS, ai: A.LEVELS, xl: L.LEVELS, plot: I.LEVELS, qa: Z.LEVELS, go: Y.LEVELS, cpp: B.LEVELS }; // ภารกิจ: แท็บบนหน้าฐาน แต่ละชุดปลดล็อกแยกกัน
  var TRACKS = { front: ['web', 'js', 'ts', 'react', 'git'], back: ['js', 'node', 'sql', 'py', 'java', 'go', 'rs', 'cpp', 'git', 'sh', 'docker'], ops: ['sh', 'git', 'docker', 'py', 'go'], data: ['xl', 'sql', 'py', 'plot', 'sh', 'git'], ai: ['py', 'js', 'sql', 'ai', 'git'], qa: ['py', 'qa', 'web', 'node', 'sql', 'git'] }; // สายอาชีพ: ชุดที่มีแล้ว เรียงตามลำดับที่ควรเรียน (ชุดหนึ่งอยู่หลายสายได้)
  var DATA = { // ชุดที่ตอบบนจอ (codespace-screen.js): ข้อความดาว 1/2, ข้อความจบชุด, ชื่อบนปุ่มช่วยพิมพ์
    sql: { api: Q, goal: 'gAnswer', wide: 'gWide', win: 'winSql', chip: function (k) { return k.trim(); } },
    pyd: { api: D, goal: 'gPyd', wide: 'gOther', win: 'winPyd', chip: function (k) { return /^(with|for|except)\b/.test(k) ? /"w"/.test(k) ? 'with "w"' : /^\w+/.exec(k)[0] : k.replace(/\(\|\)\|?/, '()').replace(/\|$/, '').trim(); } },
    ai: { api: A, goal: 'gAi', wide: 'gOther', win: 'winAi', chip: function (k) { return /^(for|while|else)\b/.test(k) ? /^\w+/.exec(k)[0] : k.replace(/^key=.*?(, reverse=True)?$/, 'key=near$1').replace(/^print\(ask\(.*/, 'print(ask(…))').replace(/\(\|\)\|?/, '()').replace(/:\n.*$/, '').replace(/\|/g, '').replace(', )', ')').trim(); } },
    xl: { api: L, goal: 'gXl', wide: 'gOther', win: 'winXl', chip: function (k) { return k.replace('|', ''); } },
    plot: { api: I, goal: 'gPlot', wide: 'gOther', win: 'winPlot', chip: function (k) { return k.replace(/^names = sorted.*/, 'names = sorted(…)').replace(/^totals\.get.*/, 'totals.get(…)').replace(/^totals\[.*/, 'totals[…] =').replace(/^\[totals.*/, '[totals[n] …]').replace(/^\+ int.*/, '+ int(…)').replace(/\|/g, '').replace(/, $/, ',').trim(); } },
    qa: { api: Z, goal: 'gQa', wide: 'gHid', win: 'winQa', chip: function (k) { return k.replace(/^page\.(get_by_\w+).*?\)\.(fill|click)\(.*/, '$2()').replace(/^page\.get_by_text\(/, 'get_by_text(').replace(/^expect\(page.*/, 'expect(…)').replace(/^radio\.send\.(\w+).*/, '$1()').replace(/\(\|\)(?=$|\.|:)/, '()').replace(/:?\n.*$/, '').replace(/\|/g, '').replace(/[,:]$/, '').trim(); } },
    node: { api: N, goal: 'gReply', wide: 'gOther', win: 'winNode', chip: function (k) { return /^(if|for|while) /.test(k) ? k.split(' ')[0] : k.replace('|', '').replace(/^const \w+ = (await )?/, '').replace(/;$/, '').replace(/\(('signal.txt'|'ships.json'), 'utf8'\)/, '($1)').trim(); } },
    sh: { api: H, goal: 'gSh', wide: 'gOther', win: 'winSh', chip: function (k) { return k.replace(/\|$/, '').trim(); } },
    git: { api: G, goal: 'gDone', wide: 'gClean', win: 'winGit', chip: function (k) { return k.replace(/\|| ""/g, '').trim(); } },
    ts: { api: X, goal: 'gCrates', wide: 'gOther', win: 'winTs', chip: function (k) { return /^if /.test(k) ? 'if' : k.replace(/;\|$/, '').trim(); } },
    docker: { api: O, goal: 'gDock', wide: 'gOther', win: 'winDocker', chip: function (k) { return k.replace(/\|$/, '').trim(); } },
    react: { api: K, goal: 'gPanel', wide: 'gOther', win: 'winReact', chip: function (k) { return /map\(/.test(k) ? 'map()' : k.replace(/^const \[on, setOn\] = .*/, 'const [on, setOn]').replace(/;?\|;?/g, '').replace(/;$/, '').trim(); } },
    rs: { api: R, goal: 'gEngine', wide: 'gOther', win: 'winRs', chip: function (k) { return /^for /.test(k) ? 'for' : k.replace(/[;,]?\|$|\|/, '').trim(); } },
    go: { api: Y, goal: 'gGo', wide: 'gOther', win: 'winGo', chip: function (k) { return /^go func/.test(k) ? 'go func()' : /^(for|if) /.test(k) ? k.split(' ')[0] : /^func/.test(k) ? 'Fly()' : k.replace(/\("too heavy"\)/, '(…)').replace('|', '').trim(); } },
    cpp: { api: B, goal: 'gTanks', wide: 'gOther', win: 'winCpp', chip: function (k) { return /^(for|if) /.test(k) ? k.split(' ')[0] : k.replace('"|"', '…').replace(/;?\|;?$/, '').replace(/;$/, '').trim() || k.trim(); } },
    java: { api: V, goal: 'gRobots', wide: 'gOther', win: 'winJava', chip: function (k) { return /^(for|if|String job) ?\(|^String job/.test(k) ? /^String/.test(k) ? 'job()' : k.split(' ')[0] : k.replace(/;?\|;?$|\|/, '').trim(); } }
  };
  function data(lv) { return DATA[lv.qa ? 'qa' : lv.ai ? 'ai' : lv.plot ? 'plot' : lv.pyd ? 'pyd' : kindOf(lv)]; }
  function kindOf(lv) { return lv.cpp ? 'cpp' : lv.go ? 'go' : lv.qa ? 'qa' : lv.ai ? 'ai' : lv.plot ? 'plot' : lv.xl ? 'xl' : lv.pyd ? 'py' : lv.react ? 'react' : lv.docker ? 'docker' : lv.sh ? 'sh' : lv.java ? 'java' : lv.rs ? 'rs' : lv.ts ? 'ts' : lv.git ? 'git' : lv.node ? 'node' : lv.sql ? 'sql' : lv.web ? 'web' : lv.py ? 'py' : 'js'; }
  function setOf(lv) { return SETS[kindOf(lv)]; }
  function no(lv) { var i = setOf(lv).indexOf(lv); return lv.py || data(lv) ? i + 1 : i % 7 + 1; } // ดาวละ 7 ด่าน เลขเริ่มใหม่ทุกดาว
  function homeOf(lv) { var k = kindOf(lv); return '#' + k; }
  var T = root.OME_I18N.scope('codespace', {
    th: Object.assign({}, B.TEXT.th, W.TEXT.th, P.TEXT.th, D.TEXT.th, Q.TEXT.th, N.TEXT.th, G.TEXT.th, X.TEXT.th, R.TEXT.th, V.TEXT.th, H.TEXT.th, K.TEXT.th, O.TEXT.th, A.TEXT.th, L.TEXT.th, I.TEXT.th, Z.TEXT.th, Y.TEXT.th, {
      name: 'Homeward', close: 'ปิด', langs: 'เลือกภาษา', tracks: 'สายอาชีพ', trall: 'ทั้งหมด', trfront: 'หน้าบ้าน', trback: 'หลังบ้าน', trops: 'DevOps', trdata: 'ข้อมูล', trai: 'AI', trqa: 'QA', base: 'ฐาน', path: 'JavaScript พื้นฐาน', more: 'เรียนเพิ่ม', drill: 'แบบฝึก', topic1: 'ตัวแปร', topic2: 'เงื่อนไข', topic3: 'ลูป', topic4: 'ฟังก์ชัน', topic5: 'อาร์เรย์และอ็อบเจกต์', html: 'HTML / CSS', js: 'JS ขั้นสูง', project: 'โปรเจกต์', py: 'Python', rust: 'Rust', career: 'สายอาชีพ', start: 'เริ่มภารกิจ', cont: 'เล่นต่อ', toset: 'ต่อไป: {n}', again: 'เล่นอีกครั้ง', next: 'ด่านต่อไป', stars: 'ดาว {n} จาก {all}',
      run: 'รัน', stop: 'หยุด', reset: 'เริ่มใหม่', hint: 'คำใบ้', reveal: 'ดูเฉลย', revealAsk: 'เปิดเฉลยแล้วรอบนี้จะได้ดาวเดียว กดเริ่มใหม่แล้วเขียนเองจะเก็บดาวที่เหลือได้', editor: 'โค้ด', keys: 'คำสั่ง', goals: 'ดาวของด่านนี้',
      planet1: 'ไฟฟ้า', planet2: 'เรดาร์', planet3: 'เหมืองแร่', planet4: 'โรงงานหุ่น', planet5: 'จรวดกลับบ้าน', soon: 'เร็วๆ นี้', lockedLv: 'ยังไม่ปลดล็อก',
      gGoal: 'ถึงแท่นพลังงาน', gBoss: 'เครื่องปั่นไฟติด', gOre: 'เก็บแร่ครบ {n}', gShort: 'ไม่เกิน {n} คำสั่ง', gUsed: 'ใช้ {n} คำสั่ง (เป้า {par})', win: 'ผ่านด่าน', winBoss: 'ฐานมีไฟแล้ว', winBoss2: 'เรดาร์ทำงานแล้ว', gBoss2: 'เปิดเรดาร์', winBoss3: 'เหมืองเปิดแล้ว', gBoss3: 'เปิดเหมือง', winBoss5: 'Bolt ได้กลับบ้านแล้ว', gBoss5: 'ปล่อยจรวด', winBoss4: 'โรงงานเดินเครื่องแล้ว', gBoss4: 'เปิดโรงงาน', gBox: 'ส่งกล่องครบและถึงแท่น', mapN: 'แผนที่ {n} จาก {all}', soundOn: 'เปิดเสียง', soundOff: 'ปิดเสียง',
      'p1-1': 'ก้าวแรก', 'p1-2': 'หักเลี้ยว', 'p1-3': 'ทางไหนมีแร่', 'p1-4': 'ป้ายสัญญาณ', 'p1-5': 'จำเลขไว้ใช้', 'p1-6': 'ไกลสองเท่า', 'p1-7': 'จุดไฟให้ฐาน',
      'p2-1': 'มองก่อนเดิน', 'p2-2': 'ไปทางไหนดี', 'p2-3': 'ร้อนหรือเย็น', 'p2-4': 'สามแยก', 'p2-5': 'ต้องครบสองข้อ', 'p2-6': 'ฝนอุกกาบาต', 'p2-7': 'เปิดเรดาร์',
      'p5-1': 'รายการทาง', 'p5-2': 'เดินตามรายการ', 'p5-3': 'จดลงสมุด', 'p5-4': 'เลขที่มากที่สุด', 'p5-5': 'คัดเชื้อเพลิง', 'p5-6': 'ภาษาของ Bolt', 'p5-7': 'กลับบ้าน',
      'p5-1b': 'อาร์เรย์คือรายการของหลายค่าในชื่อเดียว ช่องแรกคือ `route[0]` ช่องต่อไปคือ `route[1]` เดินตามรายการทั้งสามช่วงให้ถึงแท่น',
      'p5-2b': 'ป้ายให้รายการทางมา แต่ละแผนที่ยาวไม่เท่ากัน `route.length` คือจำนวนช่อง ใช้ลูปกับ `route[i]` เดินทีละช่วงแล้วเลี้ยวขวา',
      'p5-3b': '`log.push(5);` ต่อเลข 5 ท้ายรายการ จดเลขจากทุกป้ายลงใน `log` แล้วเติมทั้งรายการให้เครื่อง',
      'p5-4b': 'เครื่องต้องการเลขที่มากที่สุดในรายการ ไล่ดูทีละช่อง ถ้าเจอเลขที่มากกว่า `best` ให้เก็บไว้แทน',
      'p5-5b': 'เลขที่มากกว่า 5 เท่านั้นที่ใช้เป็นเชื้อเพลิงได้ คัดลงในรายการ `good` ตามลำดับเดิม',
      'p5-6b': 'รายการนี้เป็นคำสั่ง `"F"` เดินหน้า `"R"` หันขวา `"L"` หันซ้าย เขียนโค้ดที่อ่านทีละตัวแล้วทำตาม',
      'p5-7b': 'เดินตาม `route` ทุกหัวมุมมีป้ายเชื้อเพลิง เก็บเฉพาะเลขที่มากกว่า 5 ลงใน `fuel` แล้วเติมให้จรวด',
      'p5-1h1': 'ลำดับเริ่มนับจาก 0 ช่องที่สามจึงเป็น route[2]', 'p5-1h2': 'เดิน route[1] หันขวา แล้วเดิน route[2]',
      'p5-2h1': 'ให้ลูปวนเท่ากับจำนวนช่อง คือ i < route.length', 'p5-2h2': 'ในลูปใส่ robot.move(route[i]); แล้ว robot.turnRight();',
      'p5-3h1': 'ใส่เลขที่อ่านได้ไว้ในวงเล็บของ push', 'p5-3h2': 'ในลูปหลังเดิน ใส่ log.push(robot.read());',
      'p5-4h1': 'ใช้ลูปวน nums.length รอบ แล้วเทียบ nums[i] กับ best', 'p5-4h2': 'ในลูปใส่ if (nums[i] > best) { best = nums[i]; }',
      'p5-5h1': 'ใช้ if ในลูป แล้ว push เฉพาะตัวที่ผ่าน', 'p5-5h2': 'ในลูปใส่ if (nums[i] > 5) { good.push(nums[i]); }',
      'p5-6h1': 'เพิ่ม if อีกสองอันต่อจากอันแรก สำหรับ "R" และ "L"', 'p5-6h2': 'if (plan[i] === "R") { robot.turnRight(); } แล้วทำแบบเดียวกันกับ "L"',
      'p5-7h1': 'แต่ละรอบ: เดิน อ่านป้าย ตรวจเลข แล้วเลี้ยวขวา', 'p5-7h2': 'ในลูปใช้ let f = robot.read(); แล้ว if (f > 5) { fuel.push(f); } จบลูปค่อยเติม fuel',
      'p4-1': 'สอนท่าใหม่', 'p4-2': 'เรียกซ้ำได้', 'p4-3': 'บอกจำนวนก้าว', 'p4-4': 'ก้าวอย่างปลอดภัย', 'p4-5': 'ถอดรหัสป้าย', 'p4-6': 'มีกล่องไหม', 'p4-7': 'เปิดโรงงาน',
      'p4-1b': 'ฟังก์ชันคือท่าใหม่ที่ตั้งชื่อเอง เขียนวิธีทำไว้ใน `function turnAround() { }` แล้วสั่งด้วย `turnAround();` สอนให้ Bolt หันหลังกลับ เพื่อเอากล่องไปวางอีกฝั่ง',
      'p4-2b': 'ท่า `load` เดินหนึ่งช่องแล้วย้ายกล่องจากชั้นบนลงชั้นล่าง เขียนไว้ครั้งเดียว เรียกกี่ครั้งก็ได้ ย้ายให้ครบทั้งสามกล่อง',
      'p4-3b': 'ตัวแปรในวงเล็บรับค่าตอนเรียก `go(5);` ทำให้ `n` เป็น 5 แก้ให้ `go` เดินตามเลขที่บอก แล้วเรียกต่อจนถึงแท่น',
      'p4-4b': 'สอนท่า `safe(n)` ให้เดิน n ช่องโดยตรวจอุกกาบาตก่อนทุกก้าว ส่วนเส้นทางเขียนไว้ให้แล้ว',
      'p4-5b': 'เลขบนป้ายถูกเข้ารหัส ถ้าเกิน 5 ต้องลบ 5 ก่อนใช้ `return` คือการส่งคำตอบกลับไปให้ที่ที่เรียก',
      'p4-6b': 'บางช่องมีกล่อง บางช่องไม่มี ให้ `hasBox()` ส่งคำตอบกลับด้วย `return v;` แล้วใช้คู่กับ `if` ว่าจะเรียก `load();` ไหม',
      'p4-7b': 'ใช้ท่า `safe` กับ `load` พา Bolt ส่งกล่องสองจุด แล้วอ่านป้ายที่เครื่องจักรและเติมด้วย `robot.charge(robot.read());`',
      'p4-1h1': 'หันหลังกลับ คือหันทางเดิมสองครั้ง', 'p4-1h2': 'ในปีกกาใส่ robot.turnRight(); สองบรรทัด',
      'p4-2h1': 'เรียกหนึ่งครั้งย้ายได้หนึ่งกล่อง', 'p4-2h2': 'เรียก load(); ให้ครบสามครั้ง แล้ว robot.move(1); ไปที่แท่น',
      'p4-3h1': 'ใน go เปลี่ยนเลข 1 เป็น n', 'p4-3h2': 'ช่วงทางยาว 5, 4, 5 และ 2 ช่อง',
      'p4-4h1': 'เหมือนด่าน 3 ของเหมืองแร่ แต่วนตาม n', 'p4-4h2': 'for (let i = 0; i < n; i++) ข้างในตรวจ ยิง แล้วเดิน 1',
      'p4-5h1': 'ก่อน return d; ให้ตรวจว่า d มากกว่า 5 ไหม', 'p4-5h2': 'เพิ่ม if (d > 5) { return d - 5; } ไว้ก่อน return d;',
      'p4-6h1': 'เติม return v; ท้าย hasBox ก่อน แล้วค่อยเขียน if ในลูป', 'p4-6h2': 'ในลูปหลังเดิน ใส่ if (hasBox()) { load(); }',
      'p4-7h1': 'ชั้นวางชุดแรกอยู่กลางทางช่วงแรก ชุดที่สองอยู่กลางทางช่วงสุดท้าย', 'p4-7h2': 'safe(2) load safe(2) หันขวา safe(3) หันซ้าย safe(1) load safe(1) แล้วเติม',
      'p3-1': 'ขั้นบันได', 'p3-2': 'แถวอุกกาบาต', 'p3-3': 'ยิงเฉพาะที่มี', 'p3-4': 'เดินจนสุดทาง', 'p3-5': 'สุดแล้วเลี้ยว', 'p3-6': 'ก้นหอย', 'p3-7': 'เปิดเหมือง',
      'p3-1b': 'บันไดทุกขั้นเดินเหมือนกัน ไม่ต้องเขียนซ้ำ `for (let i = 0; i < 1; i++) { }` ทำสิ่งที่อยู่ในปีกกาซ้ำตามจำนวนรอบ ตอนนี้ตั้งไว้ 1 รอบ',
      'p3-2b': 'อุกกาบาตเรียงติดกัน ป้ายบอกว่ามีกี่ก้อน ลูปวนครบ `n` รอบให้แล้ว เขียนสิ่งที่ต้องทำในแต่ละรอบ',
      'p3-3b': 'ทางยาว 5 ช่อง อุกกาบาตตกไม่ซ้ำที่ ใส่ `if` ไว้ในลูปเพื่อตรวจทุกช่องก่อนเดิน',
      'p3-4b': 'ไม่มีป้ายบอกระยะ `while ( ) { }` ทำซ้ำตราบที่เงื่อนไขยังเป็นจริง ให้ Bolt เดินต่อเมื่อข้างหน้ายังว่าง',
      'p3-5b': 'สองช่วงยาวไม่เท่ากัน และเปลี่ยนทุกแผนที่ เดินจนสุดทาง หันขวา แล้วเดินจนสุดอีกครั้ง',
      'p3-6b': 'ทางวนออกยาวขึ้นทีละช่อง 1 2 3 4 5 ตัวแปร `i` นับรอบให้อยู่แล้ว เอามาใช้แทนตัวเลขได้',
      'p3-7b': 'มีป้าย 4 ใบเรียงกัน รวมเลขทุกใบไว้ใน `total` ระวังอุกกาบาต แล้วเดินอีกช่องไปเติม `robot.charge(total);`',
      'p3-1h1': 'นับขั้นบันไดจาก Bolt ถึงแท่น', 'p3-1h2': 'แก้ i < 1 เป็น i < 4',
      'p3-2h1': 'หนึ่งรอบจัดการอุกกาบาตหนึ่งก้อน แล้วขยับไปหนึ่งช่อง', 'p3-2h2': 'ในปีกกาใส่ robot.zap(); แล้วตามด้วย robot.move(1);',
      'p3-3h1': 'ใช้ if แบบดาวเรดาร์ วางไว้ก่อน robot.move(1); ในลูป', 'p3-3h2': 'ในลูปใส่ if (robot.scan() === "meteor") { robot.zap(); }',
      'p3-4h1': 'เงื่อนไขเขียนไว้แล้ว ในปีกกาต้องมีคำสั่งเดินทีละช่อง', 'p3-4h2': 'ใส่ robot.move(1); ในปีกกา',
      'p3-5h1': 'ใช้ while แบบด่านที่แล้วสองครั้ง', 'p3-5h2': 'while เดิน หันขวา แล้ว while เดินอีกครั้ง',
      'p3-6h1': 'รอบแรก i เป็น 1 รอบสอง i เป็น 2 ตรงกับความยาวของทาง', 'p3-6h2': 'เปลี่ยน robot.move(1); เป็น robot.move(i);',
      'p3-7h1': 'วน 4 รอบ แต่ละรอบ: ตรวจอุกกาบาต เดิน 1 ช่อง บวกเลขจากป้าย', 'p3-7h2': 'ในลูปใช้ total = total + robot.read(); หลังลูปเดิน 1 แล้วเติม total',
      'p2-1b': 'ดาวดวงนี้มีอุกกาบาตตกขวางทางเป็นบางครั้ง `robot.scan()` มองช่องข้างหน้าให้ โค้ดใน `if { }` ทำเฉพาะเมื่อเงื่อนไขเป็นจริง ใส่ `robot.zap();` ยิงทิ้งไว้ในนั้น',
      'p2-2b': 'บางครั้งทางตรงว่าง ไป 4 ช่อง บางครั้งเป็นหิน ต้องหันขวาไป 3 ช่อง `else { }` คือสิ่งที่ทำเมื่อเงื่อนไขไม่จริง',
      'p2-3b': 'ป้ายบอกอุณหภูมิ ถ้าเกิน 50 ให้ไปแท่นด้านซ้ายของ Bolt ถ้าไม่เกินให้ไปด้านขวา `t > 50` แปลว่า t มากกว่า 50',
      'p2-4b': 'เลขบนป้ายคือทางที่ต้องไป 1 ซ้าย 2 ตรง 3 ขวา เพิ่มเงื่อนไขต่อได้ด้วย `else if (n === 3) { }`',
      'p2-5b': 'ทางตรงไปได้เมื่อแบตเกิน 5 และข้างหน้าว่าง ถ้าขาดข้อใดข้อหนึ่งให้ไปทางขวา `&&` แปลว่าต้องจริงทั้งสองข้าง',
      'p2-6b': 'อุกกาบาตอาจตกก่อนเลี้ยวหรือหลังเลี้ยว หรือทั้งสองที่ ตรวจทุกช่วงก่อนเดิน แล้วไปให้ถึงแท่น',
      'p2-7b': 'เรดาร์ต้องใช้เลขที่มากกว่าจากป้ายสองใบ อ่านเก็บไว้ใน `a` กับ `b` แล้วเลือกเติม `robot.charge(a);` หรือ `robot.charge(b);`',
      'p2-1h1': 'ยิงเฉพาะตอนมีอุกกาบาต ถ้ายิงตอนทางว่างจะไม่ผ่าน', 'p2-1h2': 'ใส่ robot.zap(); ในบรรทัดว่างระหว่างปีกกา',
      'p2-2h1': 'ทางตรงเขียนไว้แล้ว เหลือกรณีที่ข้างหน้าเป็นหิน', 'p2-2h2': 'ต่อท้ายด้วย else { } ข้างในหันขวาแล้วเดิน 3',
      'p2-3h1': 'บรรทัด robot.move(3); ใช้ร่วมกันทั้งสองทาง ในปีกกามีแค่การหัน', 'p2-3h2': 'ปีกกาแรกใส่ robot.turnLeft(); ปีกกาหลังใส่ robot.turnRight();',
      'p2-4h1': 'เลข 2 ไม่ต้องหัน จึงไม่ต้องเขียนอะไรให้มัน', 'p2-4h2': 'ต่อท้ายปีกกาแรกด้วย else if (n === 3) { } ข้างในหันขวา',
      'p2-5h1': 'แก้แค่ในวงเล็บของ if ให้ตรวจสองข้อ', 'p2-5h2': 'ต่อท้าย e > 5 ด้วย && robot.scan() === "clear"',
      'p2-6h1': 'ใช้ if แบบด่าน 1 สองครั้ง ก่อนเดินแต่ละช่วง', 'p2-6h2': 'ตรวจแล้วยิง เดิน 3 หันขวา ตรวจแล้วยิง เดิน 3',
      'p2-7h1': 'หลังหันขวาตรวจอุกกาบาตก่อนเดิน แล้วอ่านป้ายใบที่สองเก็บใน b', 'p2-7h2': 'ที่เรดาร์ใช้ if (a > b) เติม a ส่วน else เติม b',
      'p1-1b': 'ยานตกบนดาวร้าง เหลือหุ่น Bolt ตัวเดียว พาไปที่แท่นพลังงานด้วย `robot.move(1);` เลขในวงเล็บคือจำนวนช่อง',
      'p1-2b': 'คอมพิวเตอร์ทำตามทีละบรรทัดจากบนลงล่าง `robot.turnRight();` ให้ Bolt หันขวาอยู่กับที่ แล้วค่อยเดินต่อ',
      'p1-3b': 'ไปได้สองทาง แต่มีทางเดียวที่มีแร่ หันซ้ายใช้ `robot.turnLeft();`',
      'p1-4b': 'ระยะทางเปลี่ยนทุกครั้ง ป้ายบอกว่าต้องเดินกี่ช่อง `let d = robot.read();` อ่านเลขแล้วเก็บไว้ในตัวแปรชื่อ d ใช้ d แทนตัวเลขได้เลย',
      'p1-5b': 'อ่านป้ายได้แค่ตรงจุดเริ่ม แต่ต้องใช้เลขเดิมสองครั้ง ตัวแปรจำให้ได้ ใช้กี่ครั้งก็ได้',
      'p1-6b': 'ทางช่วงที่สองยาวเป็นสองเท่าของเลขบนป้าย คิดเลขกับตัวแปรได้ คูณใช้ `*` บวกใช้ `+`',
      'p1-7b': 'เครื่องปั่นไฟต้องการพลังงานเท่ากับเลขบนป้ายสองใบรวมกัน เก็บยอดไว้ใน `total` แล้วเติมด้วย `robot.charge(total);`',
      'p1-1h1': 'นับช่องจาก Bolt ถึงแท่น ไม่นับช่องที่ยืนอยู่', 'p1-1h2': 'แก้เลข 1 ในวงเล็บเป็นจำนวนช่องที่นับได้',
      'p1-2h1': 'เดินให้สุดทางก่อนแล้วค่อยหัน', 'p1-2h2': 'ใช้สามบรรทัด: เดิน หันขวา เดิน',
      'p1-3h1': 'แร่อยู่ทางขวาสุด เดินตรงไปให้ถึงก่อนค่อยเลี้ยวขึ้น', 'p1-3h2': 'เดิน 4 หันซ้าย เดิน 3 แล้วหันกลับไปทางแท่น',
      'p1-4h1': 'บรรทัดแรกอ่านเลขเก็บไว้ใน d แล้ว เหลือแค่สั่งเดิน', 'p1-4h2': 'ใส่ d ในวงเล็บของ robot.move แทนตัวเลข',
      'p1-5h1': 'สองช่วงยาวเท่ากัน และเท่ากับเลขบนป้าย', 'p1-5h2': 'เดิน d หันขวา แล้วเดิน d อีกครั้ง',
      'p1-6h1': 'อ่านป้ายเก็บใน d ก่อน เดิน d แล้วหันซ้าย', 'p1-6h2': 'ช่วงหลังใส่ d * 2 ในวงเล็บได้เลย',
      'p1-7h1': 'ที่ป้ายใบที่สอง ใช้ total = total + robot.read(); อีกครั้ง', 'p1-7h2': 'หันขวาลงไป 3 ช่อง อ่านป้าย หันซ้าย เดิน 3 ช่อง แล้วเติมพลังงาน',
      eCrash: 'ชนหิน ลองนับช่องหรือดูทิศที่ Bolt หันอยู่', eShort: 'โค้ดหมดแล้ว แต่ Bolt ยังไม่ถึงแท่นพลังงาน', eUncharged: 'ถึงเครื่องแล้ว แต่ยังไม่ได้เติมพลังงาน', eMeteor: 'ชนอุกกาบาต ต้องยิงทิ้งก่อนเดิน', eUndef: 'ช่องที่เรียกไม่มีค่า รายการเริ่มนับจาก 0 และช่องสุดท้ายคือ length ลบ 1', eShelf: 'ตรงนี้เป็นชั้นวาง เดินเข้าไปไม่ได้', eNoBox: 'ข้างหน้าไม่มีกล่องให้หยิบ ดูทิศที่ Bolt หันอยู่', eFull: 'Bolt ถือกล่องอยู่แล้ว ต้องวางก่อน', eNoSlot: 'ข้างหน้าไม่ใช่ชั้นว่าง วางตรงนี้ไม่ได้', eHands: 'Bolt ยังไม่ได้ถือกล่อง', eSent: 'ถึงแท่นแล้ว แต่ยังส่งกล่องไม่ครบ', eCall: 'สร้าง {v} แล้ว แต่ยังไม่ได้เรียกใช้ สั่งด้วย {v}();', eMiss: 'ยิงไปที่ช่องที่ไม่มีอุกกาบาต ให้ยิงเฉพาะตอนที่ scan เจอ', eAssign: 'ใน if ใช้ === เพื่อเทียบค่า เครื่องหมาย = ตัวเดียวคือเก็บค่าใส่ตัวแปร', eWord: 'scan ไม่เคยตอบว่า "{v}" มีแค่ "clear" "rock" "meteor" และ "box"',
      eNumber: 'robot.move ต้องได้จำนวนเต็ม แต่ได้ {v}', eBeacon: 'ตรงนี้ไม่มีป้ายให้อ่าน', eCharger: 'ต้องเติมพลังงานตอนยืนบนเครื่อง', eCharge: 'เครื่องต้องการ {need} แต่ได้ {got}', eLong: 'โค้ดวนซ้ำไม่หยุด ลองดูเงื่อนไขของลูปว่ามีวันเป็นเท็จไหม',
      eName: 'ไม่รู้จักคำว่า {v} ลองดูตัวสะกดและตัวพิมพ์เล็กใหญ่', eCommand: 'Bolt ไม่มีคำสั่ง {v} ลองดูตัวสะกดและตัวพิมพ์เล็กใหญ่', eConst: 'เปลี่ยนค่าไม่ได้ เพราะสร้างด้วย const', eSyntax: 'อ่านบรรทัดนี้ไม่ออก ลองดูวงเล็บ เครื่องหมาย หรือจุดที่เกินหรือขาด', eEmpty: 'ยังไม่มีคำสั่งให้ Bolt',
      eWorker: 'เปิดตัวรันโค้ดไม่ได้ ลองโหลดหน้าใหม่', line: 'บรรทัด {n}', other: 'แผนที่นี้ป้ายบอก {v} ไม่เหมือนรอบก่อน โค้ดต้องใช้ได้กับทุกเลข\n', other2: 'ทางในแผนที่นี้ไม่เหมือนแผนที่แรก โค้ดเดียวต้องผ่านทุกแผนที่\n'
    }),
    en: Object.assign({}, B.TEXT.en, W.TEXT.en, P.TEXT.en, D.TEXT.en, Q.TEXT.en, N.TEXT.en, G.TEXT.en, X.TEXT.en, R.TEXT.en, V.TEXT.en, H.TEXT.en, K.TEXT.en, O.TEXT.en, A.TEXT.en, L.TEXT.en, I.TEXT.en, Z.TEXT.en, Y.TEXT.en, {
      name: 'Homeward', close: 'Close', langs: 'Choose a language', tracks: 'Career track', trall: 'All', trfront: 'Frontend', trback: 'Backend', trops: 'DevOps', trdata: 'Data', trai: 'AI', trqa: 'QA', base: 'Base', path: 'JavaScript basics', more: 'More to learn', drill: 'Exercises', topic1: 'Variables', topic2: 'Conditions', topic3: 'Loops', topic4: 'Functions', topic5: 'Arrays and objects', html: 'HTML / CSS', js: 'Advanced JS', project: 'Projects', py: 'Python', rust: 'Rust', career: 'Careers', start: 'Start mission', cont: 'Continue', toset: 'Next: {n}', again: 'Play again', next: 'Next level', stars: '{n} of {all} stars',
      run: 'Run', stop: 'Stop', reset: 'Start over', hint: 'Hint', reveal: 'Show solution', revealAsk: 'With the solution open, this attempt earns one star. Start over and write it yourself to earn the rest.', editor: 'Code', keys: 'Commands', goals: 'Stars in this level',
      planet1: 'Power', planet2: 'Radar', planet3: 'Mine', planet4: 'Robot factory', planet5: 'Rocket home', soon: 'Coming soon', lockedLv: 'Locked',
      gGoal: 'Reach the power pad', gBoss: 'Start the generator', gOre: 'Get every crystal ({n})', gShort: '{n} commands or fewer', gUsed: '{n} commands (target {par})', win: 'Level complete', winBoss: 'The base has power', winBoss2: 'The radar is online', gBoss2: 'Turn on the radar', winBoss3: 'The mine is open', gBoss3: 'Open the mine', winBoss5: 'Bolt is going home', gBoss5: 'Launch the rocket', winBoss4: 'The factory is running', gBoss4: 'Start the factory', gBox: 'Deliver every box and reach the pad', mapN: 'Map {n} of {all}', soundOn: 'Turn sound on', soundOff: 'Turn sound off',
      'p1-1': 'First steps', 'p1-2': 'Take a turn', 'p1-3': 'Follow the crystals', 'p1-4': 'The signal post', 'p1-5': 'Remember the number', 'p1-6': 'Twice as far', 'p1-7': 'Light up the base',
      'p2-1': 'Look first', 'p2-2': 'Which way?', 'p2-3': 'Hot or cold', 'p2-4': 'Three ways', 'p2-5': 'Both at once', 'p2-6': 'Meteor rain', 'p2-7': 'Start the radar',
      'p5-1': 'A list of steps', 'p5-2': 'Follow the list', 'p5-3': 'Write it down', 'p5-4': 'The largest number', 'p5-5': 'Sort the fuel', 'p5-6': 'Bolt’s own language', 'p5-7': 'Homeward',
      'p5-1b': 'An array is a list of values under one name. The first is `route[0]`, the next is `route[1]`. Follow all three stretches to the pad.',
      'p5-2b': 'The post gives the route as a list, and its length changes with the map. `route.length` is how many items it has. Loop with `route[i]`: move, then turn right.',
      'p5-3b': '`log.push(5);` adds 5 to the end of the list. Write the number from every post into `log`, then give the whole list to the machine.',
      'p5-4b': 'The machine needs the largest number in the list. Check each one, and when it is greater than `best`, keep it instead.',
      'p5-5b': 'Only numbers above 5 work as fuel. Put those into the list `good`, in the same order.',
      'p5-6b': 'This list is a set of orders: `"F"` go forward, `"R"` turn right, `"L"` turn left. Write code that reads each one and does it.',
      'p5-7b': 'Follow `route`. Every corner has a fuel post. Keep only the numbers above 5 in `fuel`, then charge the rocket with it.',
      'p5-1h1': 'Counting starts at 0, so the third item is route[2].', 'p5-1h2': 'Move route[1], turn right, then move route[2].',
      'p5-2h1': 'Loop once for each item: i < route.length', 'p5-2h2': 'In the loop put robot.move(route[i]); then robot.turnRight();',
      'p5-3h1': 'Put the number you read inside the brackets of push.', 'p5-3h2': 'In the loop after the move, add log.push(robot.read());',
      'p5-4h1': 'Loop nums.length times and compare nums[i] with best.', 'p5-4h2': 'In the loop add if (nums[i] > best) { best = nums[i]; }',
      'p5-5h1': 'Use if in the loop and push only the numbers that pass.', 'p5-5h2': 'In the loop add if (nums[i] > 5) { good.push(nums[i]); }',
      'p5-6h1': 'Add two more ifs after the first one, for "R" and "L".', 'p5-6h2': 'if (plan[i] === "R") { robot.turnRight(); } and the same idea for "L".',
      'p5-7h1': 'Each round: move, read the post, check the number, turn right.', 'p5-7h2': 'In the loop use let f = robot.read(); then if (f > 5) { fuel.push(f); } and charge fuel after the loop.',
      'p4-1': 'Teach a move', 'p4-2': 'Use it again', 'p4-3': 'How many tiles', 'p4-4': 'Safe steps', 'p4-5': 'Decode the post', 'p4-6': 'Any box here?', 'p4-7': 'Start the factory',
      'p4-1b': 'A function is a new move that you name. Write how to do it in `function turnAround() { }` and use it with `turnAround();` Teach Bolt to face the other way, so the box goes to the far shelf.',
      'p4-2b': 'The move `load` goes one tile, then shifts a box from the top shelf to the bottom one. It is written once and works any number of times. Move all three boxes.',
      'p4-3b': 'The name in the brackets gets its value from the call: `go(5);` makes `n` 5. Make `go` move that many tiles, then keep calling it until the pad.',
      'p4-4b': 'Teach `safe(n)` to move n tiles and check for a meteor before each one. The route is already written.',
      'p4-5b': 'The posts are in code: a number above 5 is 5 too big. `return` sends the answer back to where the function was called.',
      'p4-6b': 'Some tiles have a box and some do not. Make `hasBox()` answer with `return v;` then use it with `if` to decide on `load();`',
      'p4-7b': 'Use `safe` and `load` to deliver at two places, then read the post at the machine and finish with `robot.charge(robot.read());`',
      'p4-1h1': 'Turning around is the same turn twice.', 'p4-1h2': 'Put robot.turnRight(); on two lines inside the braces.',
      'p4-2h1': 'One call moves one box.', 'p4-2h2': 'Call load(); three times in all, then robot.move(1); to the pad.',
      'p4-3h1': 'In go, change the 1 to n.', 'p4-3h2': 'The stretches are 5, 4, 5 and 2 tiles.',
      'p4-4h1': 'It works like mine level 3, but loops n times.', 'p4-4h2': 'for (let i = 0; i < n; i++) and inside: check, zap, move 1.',
      'p4-5h1': 'Before return d; check whether d is greater than 5.', 'p4-5h2': 'Add if (d > 5) { return d - 5; } before return d;',
      'p4-6h1': 'Finish hasBox with return v; first, then write the if in the loop.', 'p4-6h2': 'In the loop after the move, add if (hasBox()) { load(); }',
      'p4-7h1': 'The first shelves are halfway along the first stretch, the others halfway along the last.', 'p4-7h2': 'safe(2) load safe(2) right safe(3) left safe(1) load safe(1), then charge.',
      'p3-1': 'Stairs', 'p3-2': 'Meteor row', 'p3-3': 'Only if needed', 'p3-4': 'To the end', 'p3-5': 'End, then turn', 'p3-6': 'Spiral', 'p3-7': 'Open the mine',
      'p3-1b': 'Every stair is the same, so write it once. `for (let i = 0; i < 1; i++) { }` repeats what is inside the braces. It is set to 1 round now.',
      'p3-2b': 'Meteors stand in a row and the post says how many. The loop already runs `n` rounds. Write what happens in each round.',
      'p3-3b': 'The path is 5 tiles and meteors land in different places. Put an `if` inside the loop to check every tile before moving.',
      'p3-4b': 'No post shows the distance. `while ( ) { }` repeats as long as the condition stays true. Keep Bolt moving while the way ahead is clear.',
      'p3-5b': 'The two stretches differ and change on every map. Move to the end, turn right, then move to the end again.',
      'p3-6b': 'The spiral grows one tile at a time: 1 2 3 4 5. The variable `i` already counts the rounds, so use it in place of a number.',
      'p3-7b': 'Four posts stand in a row. Add all their numbers into `total`, watch for meteors, then move one more tile and use `robot.charge(total);`',
      'p3-1h1': 'Count the stairs from Bolt to the pad.', 'p3-1h2': 'Change i < 1 to i < 4.',
      'p3-2h1': 'Each round deals with one meteor, then moves one tile.', 'p3-2h2': 'Inside the braces put robot.zap(); then robot.move(1);',
      'p3-3h1': 'Use the if from the radar planet, before robot.move(1); in the loop.', 'p3-3h2': 'In the loop add if (robot.scan() === "meteor") { robot.zap(); }',
      'p3-4h1': 'The condition is ready. The braces need a one-tile move.', 'p3-4h2': 'Put robot.move(1); inside the braces.',
      'p3-5h1': 'Use the while from the last level twice.', 'p3-5h2': 'while and move, turn right, then while and move again.',
      'p3-6h1': 'In round one i is 1, in round two it is 2, just like the path lengths.', 'p3-6h2': 'Change robot.move(1); to robot.move(i);',
      'p3-7h1': 'Loop 4 times. Each round: check for a meteor, move 1, add the post.', 'p3-7h2': 'In the loop use total = total + robot.read(); After it, move 1 and charge total.',
      'p2-1b': 'Meteors sometimes block the way here. `robot.scan()` looks at the tile ahead. Code inside `if { }` runs only when the condition is true. Put `robot.zap();` in there to blast the meteor.',
      'p2-2b': 'Sometimes the way ahead is clear for 4 tiles. Sometimes it is rock, and Bolt must turn right and go 3. `else { }` runs when the condition is not true.',
      'p2-3b': 'The post shows the temperature. Above 50, go to the pad on Bolt’s left. Otherwise go right. `t > 50` means t is greater than 50.',
      'p2-4b': 'The post shows which way to go: 1 left, 2 ahead, 3 right. Add another condition with `else if (n === 3) { }`',
      'p2-5b': 'Go straight only when the battery is above 5 and the way ahead is clear. If either fails, go right. `&&` means both sides must be true.',
      'p2-6b': 'A meteor may land before the turn, after it, or both. Check each stretch before moving, then reach the pad.',
      'p2-7b': 'The radar needs the larger number from the two posts. Keep them in `a` and `b`, then pick `robot.charge(a);` or `robot.charge(b);`',
      'p2-1h1': 'Zap only when there is a meteor. Zapping a clear tile fails.', 'p2-1h2': 'Put robot.zap(); on the empty line between the braces.',
      'p2-2h1': 'The way ahead is already written. Rock ahead is the case left to handle.', 'p2-2h2': 'Add else { } at the end. Inside, turn right and move 3.',
      'p2-3h1': 'Both ways share robot.move(3); so the braces only need a turn.', 'p2-3h2': 'Put robot.turnLeft(); in the first braces and robot.turnRight(); in the second.',
      'p2-4h1': 'Number 2 needs no turn, so it needs no code.', 'p2-4h2': 'After the first closing brace add else if (n === 3) { } and turn right inside.',
      'p2-5h1': 'Only the brackets after if need to change, so they check two things.', 'p2-5h2': 'After e > 5 add && robot.scan() === "clear"',
      'p2-6h1': 'Use the if from level 1 twice, once before each stretch.', 'p2-6h2': 'Check and zap, move 3, turn right, check and zap, move 3.',
      'p2-7h1': 'After turning right, check for a meteor before moving. Then read the second post into b.', 'p2-7h2': 'At the radar, use if (a > b) to charge a, and else to charge b.',
      'p1-1b': 'Your ship crashed and only the robot Bolt still works. Send it to the power pad with `robot.move(1);` The number is how many tiles to move.',
      'p1-2b': 'A computer follows your lines from top to bottom. `robot.turnRight();` turns Bolt on the spot, then it can move on.',
      'p1-3b': 'There are two ways, but only one has crystals. Turn left with `robot.turnLeft();`',
      'p1-4b': 'The distance changes every time, and the post shows how many tiles to go. `let d = robot.read();` reads the number and keeps it in a variable called d. Use d in place of a number.',
      'p1-5b': 'You can only read the post at the start, but you need its number twice. A variable remembers it for as many uses as you like.',
      'p1-6b': 'The second stretch is twice the number on the post. You can do maths with variables: `*` multiplies and `+` adds.',
      'p1-7b': 'The generator needs the numbers from both posts added together. Keep the sum in `total`, then use `robot.charge(total);`',
      'p1-1h1': 'Count the tiles from Bolt to the pad, leaving out the one it stands on.', 'p1-1h2': 'Change the 1 in the brackets to the number you counted.',
      'p1-2h1': 'Move to the end of the path before turning.', 'p1-2h2': 'Three lines: move, turn right, move.',
      'p1-3h1': 'The crystals are on the far right. Go all the way there before turning up.', 'p1-3h2': 'Move 4, turn left, move 3, then turn back towards the pad.',
      'p1-4h1': 'The first line already keeps the number in d. You only need to move.', 'p1-4h2': 'Put d inside the brackets of robot.move instead of a number.',
      'p1-5h1': 'Both stretches are the same length as the number on the post.', 'p1-5h2': 'Move d, turn right, then move d again.',
      'p1-6h1': 'Read the post into d first, move d, then turn left.', 'p1-6h2': 'For the second stretch, put d * 2 inside the brackets.',
      'p1-7h1': 'At the second post, use total = total + robot.read(); again.', 'p1-7h2': 'Turn right, move 3, read the post, turn left, move 3, then charge.',
      eCrash: 'Hit a rock. Count the tiles again or check which way Bolt is facing.', eShort: 'The code ended before Bolt reached the power pad.', eUncharged: 'Bolt is at the machine but has not charged it.', eMeteor: 'Hit a meteor. Zap it before moving.', eUndef: 'There is no value at that place in the list. Counting starts at 0 and the last place is length minus 1.', eShelf: 'That is a shelf. Bolt cannot move into it.', eNoBox: 'There is no box ahead. Check which way Bolt is facing.', eFull: 'Bolt already holds a box. Drop it first.', eNoSlot: 'There is no empty shelf ahead to drop the box on.', eHands: 'Bolt is not holding a box.', eSent: 'Bolt reached the pad, but some boxes are not delivered.', eCall: '{v} is written but never used. Call it with {v}();', eMiss: 'Zapped a tile with no meteor. Zap only when scan finds one.', eAssign: 'Use === to compare inside if. A single = stores a value in a variable.', eWord: 'scan never answers "{v}". It says "clear", "rock", "meteor" or "box".',
      eNumber: 'robot.move needs a whole number, but got {v}.', eBeacon: 'There is no post to read here.', eCharger: 'Bolt must stand on the machine to charge it.', eCharge: 'The machine needs {need} but got {got}.', eLong: 'The code repeats and never stops. Check that the loop condition can become false.',
      eName: '{v} is not a known word. Check the spelling and capital letters.', eCommand: 'Bolt has no command {v}. Check the spelling and capital letters.', eConst: 'This value cannot change because it was made with const.', eSyntax: 'This line cannot be read. Check for missing or extra brackets, signs or dots.', eEmpty: 'Bolt has no commands yet.',
      eWorker: 'The code runner could not start. Try reloading the page.', line: 'Line {n}', other: 'This time the post says {v}, unlike last time. The code must work for any number.\n', other2: 'This map is not the same as the first one. One piece of code must pass every map.\n'
    })
  });
  var page = document.getElementById('cs');
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(cls, text, fn) { var b = el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function icon(name) { var t = document.createElement('template'); t.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + name + '"/></svg>'; return t.content.firstChild; }
  function star(on) { var t = document.createElement('template'); t.innerHTML = '<svg class="st' + (on ? ' on' : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>'; return t.content.firstChild; }
  root.OME_PAGE_LIVE_LANG = true;

  /* ── เซฟ: {ด่าน: {stars: บิต, at}} ── */
  function load(key) { var s = root.TanotData.read(key, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; }
  function bits(save, id) { return save[id] ? (Number(save[id].stars) || 0) & 7 : 0; }
  function earn(id, got) {
    var s = load(SAVE), old = bits(s, id), now = old | got, fresh = C.starCount(now) - C.starCount(old);
    if (!fresh) return;
    s[id] = { stars: now, at: Date.now() };
    localStorage.setItem(SAVE, JSON.stringify(s));
    root.LearnCore.award('coding', (old & C.PASS ? 0 : XP_PASS) + fresh * XP_STAR);
  }
  function draft(id, code) { var d = load(DRAFTS); if (code == null) delete d[id]; else d[id] = code; try { localStorage.setItem(DRAFTS, JSON.stringify(d)); } catch (e) { /* ที่เก็บเต็ม: เล่นต่อได้ แค่ไม่จำร่าง */ } }
  function opened(save, list, i) { return i === 0 || !!(bits(save, list[i - 1].id) & C.PASS) || !!bits(save, list[i].id); }

  /* ── เสียงสังเคราะห์สั้นๆ เริ่มหลังกดรันเท่านั้น ── */
  var ac = null, muted = localStorage.getItem(MUTE) === '1';
  function tone(f, at, len, type, vol, to) {
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len);
  }
  function sfx(k, n) {
    if (muted) return;
    try {
      if (!ac) ac = new (root.AudioContext || root.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume();
      if (k === 'go') tone(n % 2 ? 190 : 220, 0, .07, 'triangle', .07);
      else if (k === 'turn') tone(300, 0, .12, 'sine', .06, 420);
      else if (k === 'read') { tone(880, 0, .07, 'square', .025); tone(1175, .1, .1, 'square', .025); }
      else if (k === 'scan') tone(520, 0, .22, 'sine', .06, 1040);
      else if (k === 'pick') tone(260, 0, .14, 'triangle', .1, 520);
      else if (k === 'drop') { tone(420, 0, .1, 'triangle', .1, 210); tone(130, .08, .12, 'square', .04, 80); }
      else if (k === 'zap') { tone(1400, 0, .18, 'sawtooth', .05, 180); tone(120, .14, .22, 'square', .05, 50); }
      else if (k === 'ore') [0, 4, 7].forEach(function (s, i) { tone(660 * Math.pow(2, (s + n * 2) / 12), i * .05, .2, 'sine', .08); });
      else if (k === 'crash') { tone(150, 0, .28, 'sawtooth', .09, 45); tone(90, 0, .2, 'square', .05, 40); }
      else if (k === 'sad') { tone(392, 0, .3, 'triangle', .08, 350); tone(311, .28, .6, 'triangle', .08, 220); }
      else if (k === 'angry') [0, .2, .4].forEach(function (t) { tone(170, t, .15, 'sawtooth', .05, 110); });
      else if (k === 'win') [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * .1, i === 4 ? .6 : .22, 'triangle', .1); });
    } catch (e) { /* ไม่มีเสียงก็เล่นได้ */ }
  }

  /* Bolt ร้อง "Tanot" (tools/codespace/bolt-voice.py) */
  var voice = null, saying = null;
  function say() {
    if (muted) return;
    try {
      if (!ac) ac = new (root.AudioContext || root.webkitAudioContext)();
      if (ac.state !== 'running') ac.resume();
      voice = voice || fetch('assets/games/bolt-tanot.mp3').then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ac.decodeAudioData(b, ok, no); }); });
      voice.then(function (buf) {
        if (muted) return; if (saying) saying.stop();
        var s = saying = ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = .97 + Math.random() * .06; s.connect(ac.destination); s.start();
      }).catch(function () { voice = null; });
    } catch (e) { /* ไม่มีเสียงก็เล่นได้ */ }
  }

  /* ปล่อยไว้นาน = งอน · แตะ/พิมพ์/เลื่อนเมื่อไรก็หาย */
  var sulk = 0, sulking = false;
  function awake() {
    clearTimeout(sulk); sulk = setTimeout(function () { if (!stage || (S && S.busy) || page.querySelector('.cs-win')) { awake(); return; } sulking = true; actor().mood('angry'); if (ac) sfx('angry'); }, SULK_MS);
    if (sulking) { sulking = false; actor().mood('calm'); }
  }
  ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'].forEach(function (k) { root.addEventListener(k, awake, { passive: true, capture: true }); });

  /* ── ฉาก: 3D ถ้าเครื่องเปิดได้ ไม่ได้ = SVG · ระหว่างโหลดเห็นพื้นฟ้าเปล่า ── */
  var stage = null, pending = null;
  var ready = import('./codespace-3d.js').then(function (m) { return m.create(); }).catch(function () { return root.CodeSpaceArt.svgStage(); }).then(function (s) { stage = root.CodeSpaceStage = s; s.onTap = say; if (pending) pending(); });
  function mount(host, draw) { pending = function () { if (host.isConnected) stage.mount(host, draw); }; if (stage) pending(); }

  function actor() { return S && S.web || stage; } // Bolt ตัวที่อยู่บนจอตอนนี้

  /* ── หน้าฐาน ── */
  function top(title) {
    var bar = el('header', 'cs-top'), a = el('a', 'btn ghost'); a.href = homeOf(S.lv); a.id = 'cs-back';
    a.append(icon('chevron-left'), el('span', null, T('base'))); a.setAttribute('aria-label', T('base'));
    var lang = btn('ghost', root.OME_LANG.get() === 'en' ? 'ไทย' : 'EN', function () { root.OME_LANG.set(root.OME_LANG.get() === 'en' ? 'th' : 'en'); $('cs-lang').focus(); });
    lang.id = 'cs-lang'; lang.setAttribute('aria-label', root.OME_I18N.t('lang.toggle')); lang.setAttribute('data-i18n-skip', '');
    bar.append(a, el('h1', null, title), sound(), lang); return bar;
  }
  function sound() {
    var snd = btn('ghost icon', null, function () { muted = !muted; try { localStorage.setItem(MUTE, muted ? '1' : '0'); } catch (e) { /* จำไม่ได้ก็ปิดเสียงรอบนี้ได้ */ } look(); if (!muted) sfx('turn'); });
    function look() { snd.replaceChildren(icon(muted ? 'volume-x' : 'volume-2')); snd.setAttribute('aria-label', T(muted ? 'soundOn' : 'soundOff')); }
    snd.id = 'cs-sound'; look(); return snd;
  }
  function drill(ids, done) { // ลิงก์ไปบทเรียนแรกที่ยังทำไม่ครบ + จำนวนข้อที่ผ่าน
    var n = 0, all = 0, to = null;
    ids.forEach(function (id) { var size = SIZE[id] || 4, k = 0; for (var i = 1; i <= size; i++) if (done[id + '::' + i]) k++; n += k; all += size; if (!to && k < size) to = id; });
    return { href: 'coding.html#' + (to || ids[0]), n: n, all: all };
  }
  function recent(save) { // เปิดหน้าเปล่าๆ = กลับไปภาษาที่เล่นล่าสุด (ดูจากเวลาในเซฟ)
    var best = 'js', at = 0; Object.keys(SETS).forEach(function (k) { SETS[k].forEach(function (lv) { var t = save[lv.id] && Number(save[lv.id].at) || 0; if (t > at) { at = t; best = k; } }); }); return best;
  }
  function partOf(lv) { return lv.part || (kindOf(lv) === 'js' && lv.planet) || 1; } // ตอนของด่านในชุดที่แบ่งตอน (JavaScript = ดาว)
  function tally(save, k) { var n = SETS[k].reduce(function (a, lv) { return a + C.starCount(bits(save, lv.id)); }, 0), s = el('span', 'n', n + '/' + SETS[k].length * 3); s.prepend(star(n > 0)); return s; }
  function track() { try { var t = localStorage.getItem(TRACK); return TRACKS[t] ? t : 'all'; } catch (e) { return 'all'; } }
  function langs(save, tab) { // ปุ่มเดียวเปิดรายชื่อภาษาพร้อมดาว กรองตามสายอาชีพได้
    var b = btn('cs-pick', null); b.id = 'cs-pick'; b.dataset.set = tab; b.setAttribute('aria-haspopup', 'dialog'); b.append(el('b', null, T('set' + tab)), tally(save, tab), icon('chevron-down'));
    b.addEventListener('click', function () {
      var d = el('dialog', 'dialog game space cs-sets'), h = el('div', 'dialog-head'), x = btn('ghost icon', null, function () { d.close(); }), bar = el('div', 'cs-tracks'), ul = el('ul'); x.append(icon('x')); x.setAttribute('aria-label', T('close')); h.append(el('h2', null, T('langs')), x);
      bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', T('tracks'));
      ['all'].concat(Object.keys(TRACKS)).forEach(function (k) { var c = el('button', 'chip', T('tr' + k)); c.type = 'button'; c.dataset.track = k; c.addEventListener('click', function () { try { localStorage.setItem(TRACK, k); } catch (e) { /* จำไม่ได้ก็กรองรอบนี้ได้ */ } show(k); }); bar.append(c); });
      function show(now) {
        bar.childNodes.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.track === now)); });
        ul.replaceChildren.apply(ul, (TRACKS[now] || Object.keys(SETS)).map(function (k) { var li = el('li'), o = btn('ghost', null); o.dataset.set = k; if (k === tab) o.setAttribute('aria-current', 'true'); o.append(el('b', null, T('set' + k)), tally(save, k)); o.addEventListener('click', function () { d.close(); location.hash = k; }); li.append(o); return li; }));
      }
      show(track()); d.append(h, bar, ul); d.addEventListener('close', function () { d.remove(); }); d.addEventListener('click', function (e) { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); (ul.querySelector('[aria-current]') || x).focus();
    }); return b;
  }
  function after(save, tab) { // เล่นจบชุดแล้ว = ชุดถัดไปของสายที่เลือกไว้ที่ยังไม่จบ ('' = จบทั้งสาย)
    var ks = TRACKS[track()] || Object.keys(SETS), at = ks.indexOf(tab) + 1;
    return ks.slice(at).concat(ks.slice(0, at)).filter(function (k) { return SETS[k].some(function (lv) { return !(bits(save, lv.id) & C.PASS); }); })[0] || '';
  }
  function home() {
    var save = load(SAVE), total = 0, next = -1, tab = SETS[location.hash.slice(1)] ? location.hash.slice(1) : recent(save), list = SETS[tab], lit = tab !== 'web', parts = tab === 'js' || list.some(function (l) { return l.part > 1; }); // แท็บหุ่น (JavaScript/Python) เห็นฐานเดียวกัน
    list.forEach(function (lv, i) { var b = bits(save, lv.id); total += C.starCount(b); if (next < 0 && !(b & C.PASS)) next = i; });
    var box = el('div', 'cs-home'), base = el('div', 'cs-base'), hd = el('div', 'cs-hd'), done = load('tanot:coding:progress'), panel = el('div', 'cs-panel');
    if (next !== 0 && !parts) { // ชุดที่แบ่งตอนบอกดาวที่หัวแต่ละตอนแล้ว
      var sum = el('p', 'cs-sum'); sum.append(star(true), T('stars', { n: total, all: list.length * 3 }));
    }
    var nset = next < 0 ? after(save, tab) : '';
    if (next >= 0 || nset) {
      var go = el('a', 'btn primary lg', nset ? T('toset', { n: T('set' + nset) }) : T(next ? 'cont' : 'start')); go.href = '#' + (nset || list[next].id); go.id = 'cs-go';
    }
    panel.append(langs(save, tab));
    var row = el('div', 'cs-go'); if (go) row.append(go); if (sum) row.append(sum); panel.append(row, root.CodeSpaceMake.card(tab)); // การ์ด "สร้างของใช้จริง / ผลงานของฉัน"
    var ul, now = 0;
    list.forEach(function (lv, i) {
      var pn = partOf(lv); if (now !== pn) { now = pn; ul = el('ul', 'cs-levels' + (tab === 'py' || DATA[tab] ? ' five' : '')); if (!parts) panel.append(ul); else { // กางเฉพาะตอนที่กำลังเล่น
          var mine = list.filter(function (l) { return partOf(l) === now; }), dt = el('details', 'disclosure cs-planet'), sm = el('summary'), ph = el('h2', 'cs-pl p' + now), got = el('span', 'n', mine.reduce(function (a, l) { return a + C.starCount(bits(save, l.id)); }, 0) + '/' + mine.length * 3);
          dt.open = now === partOf(list[next < 0 ? list.length - 1 : next]); ph.append(el('i'), T(tab === 'js' ? 'planet' + now : tab + 'part' + now)); got.prepend(star(true)); sm.append(ph, got); dt.append(sm, ul); panel.append(dt);
        } }
      var b = bits(save, lv.id), can = opened(save, list, i), li = el('li', 'p' + (lv.planet || 1));
      var x = btn('cs-lv' + (i === next ? ' next' : ''), null, function () { location.hash = lv.id; });
      x.dataset.id = lv.id; x.disabled = !can;
      { var mp = el('span', 'mini'); if (lv.web) mp.append(el('code', null, lv.tag || /^<?\w+>?/.exec(lv.keys[0])[0])); else mp.innerHTML = root.CodeSpaceArt.mini(C.maps(lv)[0]); mp.setAttribute('aria-hidden', 'true'); x.append(mp); }
      x.append(el('span', 'nm', no(lv) + '. ' + T(lv.id)));
      if (can) { var st = el('span', 'stars'); [1, 2, 4].forEach(function (k) { st.append(star(b & k)); }); st.setAttribute('role', 'img'); st.setAttribute('aria-label', T('stars', { n: C.starCount(b), all: 3 })); x.append(st); }
      else { var lk = icon('lock'); lk.setAttribute('aria-hidden', 'false'); lk.setAttribute('role', 'img'); lk.setAttribute('aria-label', T('lockedLv')); x.append(lk); }
      li.append(x); ul.append(li);
    });
    var pl = el('ol', 'cs-path');
    PATH.forEach(function (ids, k) {
      var d = drill(ids, done), li = el('li', 'p' + (k + 1)), tx = el('div'), x = el('a', 'btn ghost'); x.href = d.href;
      tx.append(el('b', null, T('topic' + (k + 1))), el('small', null, T('planet' + (k + 1))));
      x.append(T('drill'), el('span', null, d.n + '/' + d.all)); li.append(el('i'), tx, x); pl.append(li);
    });
    var mr = el('div', 'cs-more');
    MORE.forEach(function (m) {
      if (m[2].split(' ').indexOf(tab) < 0) return;
      var d = drill(m[1], done), x = el('a', 'cs-sub'), r = el('div'), t = el('span', 'tr'), f = el('i'); x.href = d.href; f.style.width = d.n / d.all * 100 + '%'; t.append(f);
      r.append(el('b', null, T(m[0])), el('span', null, d.n + '/' + d.all)); x.append(r, t); mr.append(x);
    });
    if (tab === 'js') panel.append(el('h2', null, T('path')), pl); if (mr.firstChild) panel.append(el('h2', null, T('more')), mr); hd.append(el('h1', null, T('name')), sound()); base.append(hd); box.append(base, panel);
    screen(false); page.replaceChildren(box);
    mount(base, function () { // ฐานโชว์รางวัลของชุดที่เปิดอยู่เท่านั้น ไม่กองรวมทุกภาษา
      var ok = function (lv) { return !!(bits(save, lv.id) & C.PASS); }, js = function (n) { return tab === 'js' ? C.planet(n).filter(ok).length : 0; }, of = function (k) { return tab === k ? SETS[k].filter(ok).length : 0; };
      stage.base((lit ? C.planet(1) : list).map(ok), js(2), js(3), js(4), js(5), of('py'), of('sql'), of('node'), of('git'), of('ts'), of('rs'), of('java'), of('sh'), of('react'), of('docker'), of('ai'), of('xl'), of('plot'), of('qa'), of('go'), of('cpp'));
    });
    document.title = T('name') + ' | Tanot';
  }

  function screen(on) { document.body.classList.toggle('cs-in', on); document.documentElement.classList.toggle('cra-max', on); } // ในด่านซ่อนแถบเมนูบน/ล่างของเว็บ

  /* ── ในด่าน ── */
  var S = null; // {lv, code, peek, fails, hints, busy: token ของรอบที่เล่นอยู่, msg, won}
  function open(lv) {
    var d = load(DRAFTS)[lv.id];
    S = { lv: lv, web: null, code: typeof d === 'string' ? d : lv.starter, peek: false, fails: 0, hints: 0, busy: null, msg: null };
    play();
  }
  function briefInto(node, text) { text.split('`').forEach(function (s, i) { node.append(i % 2 ? el('code', null, s) : s); }); }
  function talk(mood, node, name) { // กล่องพูดของ Bolt: หน้า + ข้อความ (หน้าตาอยู่ที่ .g-talk ใน game-theme.css)
    var d = el('div', 'g-talk ' + (mood || '')), im = el('img'), t = el('div', 'g-bub'); im.src = 'assets/games/bolt-' + (mood === 'bad' ? 'sad' : 'happy') + '.webp'; im.alt = ''; im.width = im.height = 64;
    if (name) t.append(el('b', 'g-who', name)); t.append(node); d.append(im, t); return d;
  }
  function goals(lv, b, res) {
    var n = lv.web ? 0 : C.maps(lv)[0].ore.length, used = lv.kind === 'html' ? ['wTags', 'wTagsUsed'] : ['gShort', 'gUsed'];
    return (lv.web ? [[1, T(data(lv) ? data(lv).goal : 'wGoal')], [2, T(data(lv) ? data(lv).wide : lv.kind === 'html' ? 'wClosed' : lv.phone ? 'wWide' : 'wSmall')], [4, res ? T(used[1], { n: res.commands, par: lv.par }) : T(used[0], { n: lv.par })]] : [[1, T(lv.boss ? lv.py ? 'gPy' : 'gBoss' + (lv.planet || '') : C.maps(lv)[0].slot ? 'gBox' : 'gGoal')], [2, T('gOre', { n: n })], [4, res ? T('gUsed', { n: res.commands, par: lv.par }) : T('gShort', { n: lv.par })]]).map(function (g) {
      var li = el('li', b & g[0] ? 'on' : ''); if (!res) li.append(star(b & g[0])); li.append(g[1]); return li;
    });
  }
  function play() {
    shut(); var lv = S.lv, i = setOf(lv).indexOf(lv), wrap = el('div', 'cs-play'), scene = el('div', 'cs-scene'), side = el('section', 'cs-side'), sc = el('div', 'cs-scroll');
    scene.id = 'cs-scene'; wrap.id = 'cs-play';
    var brief = el('p', 'cs-brief'); briefInto(brief, T(lv.id + 'b'));
    var gl = el('ul', 'cs-goals'); gl.id = 'cs-goals'; gl.setAttribute('aria-label', T('goals'));
    var ed = el('div', 'cs-ed'), gut = el('div', 'cs-gut'), ta = el('textarea', 'textarea');
    gut.id = 'cs-gut'; gut.setAttribute('aria-hidden', 'true'); ed.setAttribute('data-i18n-skip', '');
    ta.id = 'cs-code'; ta.value = S.code; ta.wrap = 'off'; ta.spellcheck = false; ta.setAttribute('autocapitalize', 'none'); ta.setAttribute('autocorrect', 'off'); ta.setAttribute('autocomplete', 'off'); ta.setAttribute('aria-label', T('editor'));
    var gap = S.code === lv.starter && (!lv.web || lv.node || lv.ts || lv.pyd) ? S.code.search(lv.py ? / {4}\n/ : / {2}\n *\}/) : -1; ta.selectionStart = ta.selectionEnd = gap < 0 ? ta.value.length : gap + (lv.py ? 4 : 2); if (lv.caret && S.code === lv.starter) ta.setSelectionRange(lv.caret[0], lv.caret[1]); // โค้ดตั้งต้นมีบรรทัดว่างในปีกกา = เริ่มพิมพ์ตรงนั้น
    ta.addEventListener('input', edited);
    ta.addEventListener('scroll', function () { gut.scrollTop = ta.scrollTop; });
    if (S.code === lv.starter) requestAnimationFrame(function () { var n = ta.value.slice(0, ta.selectionStart).split('\n').length; if (n > 5) ta.scrollTop = (n - 3) * parseFloat(getComputedStyle(ta).lineHeight); }); // จุดที่ต้องเขียนอยู่ล่างๆ = เลื่อนไปให้เห็นเลย
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!S.busy) run(); } });
    ed.append(gut, ta);
    var keys = el('div', 'cs-keys'); keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', T('keys')); keys.setAttribute('data-i18n-skip', '');
    var K = ['robot.move(1);', 'robot.turnRight();']; if (i > 1) K.push('robot.turnLeft();'); if (i > 2) K.push('let d = ', 'robot.read()'); if (lv.boss) K.push('robot.charge(total);'); if (lv.keys) K = lv.keys;
    K.forEach(function (k) {
      var b = el('button', 'chip', data(lv) ? data(lv).chip(k) : lv.web ? k.replace(/<\/.*|: .*|\|/g, '') : lv.py ? /^(if|else|for|while)\b/.test(k) ? /^\w+/.exec(k)[0] : k.replace('|', '').replace('robot.', '').trim() : /^(if|else|for|while) ?[({]/.test(k) || /^else/.test(k) ? /^else if|^\w+/.exec(k)[0] : k.replace('|', '').replace('robot.', '').replace(/;$|\w\s*=\s*$/, function (x) { return x === ';' ? '' : x[0]; }).trim()); b.type = 'button'; b.title = k.replace('|', '').replace(/\s+/g, ' ').trim();
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // ไม่แย่งโฟกัส แป้นพิมพ์มือถือจึงไม่เด้งปิด/เปิด
      b.addEventListener('click', function () { lv.keys && k.indexOf('|') >= 0 && k !== ' | ' ? insertLine(k) : insert(k); });
      keys.append(b);
    });
    if (lv.py) { // Python จบบล็อกด้วยการย่อหน้าออก: ปุ่มนี้ + Enter ที่คงย่อหน้าเดิม
      var ob = el('button', 'chip'); ob.type = 'button'; ob.id = 'cs-out'; ob.append(icon('indent-decrease')); ob.setAttribute('aria-label', T('outdent')); ob.title = T('outdent');
      ob.addEventListener('pointerdown', function (e) { e.preventDefault(); }); ob.addEventListener('click', outdent); keys.prepend(ob);
      ta.addEventListener('beforeinput', function (e) { var g = ta.value.slice(ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1, ta.selectionStart), n = ta.selectionStart; if (e.inputType === 'insertLineBreak') { e.preventDefault(); ta.setRangeText('\n' + /^ */.exec(g)[0] + (/:\s*$/.test(g) ? '    ' : ''), n, ta.selectionEnd, 'end'); edited(); } else if (e.inputType === 'deleteContentBackward' && n === ta.selectionEnd && /^( {4})+$/.test(g)) { e.preventDefault(); ta.setRangeText('', n - 4, n, 'end'); edited(); } });
      pyWarm();
    }
    var msg = el('p', 'cs-msg'); msg.id = 'cs-msg'; msg.setAttribute('role', 'status');
    var hints = el('ul', 'cs-hints'); hints.id = 'cs-hints';
    var err = el('div', 'g-talk bad'), eb = el('div', 'g-bub'), who = talk('', brief), face = who.firstChild, tip = el('div', 'g-tip'); S.why = root.CodeTutor.create(function () { return { lang: T('set' + kindOf(lv)), task: T(lv.id + 'b') + (lv.html ? '\nHTML (fixed): ' + lv.html : lv.xl ? '\nSpreadsheet (first row = row 1, null = empty): ' + JSON.stringify(lv.sheets[0]) + '\nOne formula per line, for these cells/fill-down ranges in order: ' + lv.cells.join(', ') : lv.sql ? '\nTables: ' + JSON.stringify(Q.COLS) : lv.docker ? '\nDocker level (' + lv.mode + '). Files: ' + JSON.stringify(lv.disks[0]) + ' Containers: ' + JSON.stringify(lv.boxes[0]) : lv.sh ? '\nFiles (Linux home folder): ' + JSON.stringify(lv.disks[0]) : lv.qa ? '\nThe player writes tests; they must pass on the correct program and fail on each buggy version. On screen: ' + JSON.stringify(lv.show) + '\nCorrect program: ' + JSON.stringify(Object.assign({}, lv.builds[0], { 'pytest.py': undefined, 'playwright.py': undefined })) : lv.pyd ? '' + (lv.ai ? '\nbrain.py is a small simulated model module (ask, embed, near, chat, count_tokens; limit 60 tokens per prompt).' : '') + (lv.plot ? '\nmatplotlib is a small simulated version (bar, barh, plot, scatter, hist, title, xlabel, ylabel, ylim, legend, show).' : '') + '\nFiles: ' + JSON.stringify(Object.assign({}, lv.files[0], lv.ai ? { 'brain.py': undefined } : lv.plot ? { 'matplotlib.py': undefined } : null)) + '\nExpected: ' + JSON.stringify(lv.want[0]) : !lv.web ? '\nRobot map (x grows right, y grows down; start = [x, y, heading: 0 right, 1 down, 2 left, 3 up]; open = walkable segments [x1, y1, x2, y2]; everything else is rock): ' + JSON.stringify(C.maps(lv)[0]) : ''), code: S.code, error: $('cs-msg').textContent, solution: lv.solution }; }); eb.append(msg, S.why.el); err.append(eb); err.id = 'cs-err'; face.id = 'cs-face'; face.draggable = false; face.addEventListener('click', say); tip.id = 'cs-tip'; tip.append(icon('lightbulb'), hints);
    sc.append(who, gl, ed, keys); side.append(sc, err, tip);
    var bar = el('div', 'cs-bar'), rb = btn('primary', '', function () { S.busy ? halt() : run(); }), hb = btn('', '', hint), xb = btn('ghost icon', null, reset);
    rb.id = 'cs-run'; hb.id = 'cs-hint'; xb.id = 'cs-reset'; xb.append(icon('rotate-ccw')); xb.setAttribute('aria-label', T('reset')); xb.title = T('reset');
    rb.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
    bar.append(xb, hb, rb); side.append(bar); wrap.append(scene, side);
    screen(true); page.replaceChildren(top(no(lv) + '. ' + T(lv.id)), wrap);
    document.title = T(lv.id) + ' | ' + T('name');
    if (lv.web) { pending = null; S.web = (data(lv) ? data(lv).api : W).stage(scene, lv, runFiles); S.web.onMood = function (m) { face.src = 'assets/games/bolt-' + (m === 'sad' || m === 'angry' ? m : 'happy') + '.webp'; face.className = m === 'win' ? 'hop' : m; }; S.web.show(S.code); } else { var ot = el('output', 'cs-tell'); ot.id = 'cs-tell'; ot.hidden = true; ot.setAttribute('data-i18n-skip', ''); scene.append(ot); if (lv.planet && lv.variants) scene.append(picker(lv)); mount(scene, function () { stage.map(C.maps(lv)[0]); }); }
    gutter(); refresh();
  }
  function picker(lv) { // ดูแผนที่อื่นของด่านก่อนเขียนได้ เพราะโค้ดเดียวต้องผ่านทุกแผนที่
    var g = el('div', 'cs-maps'); g.setAttribute('role', 'group');
    C.maps(lv).forEach(function (m, i, all) { var b = el('button', 'chip', String(i + 1)); b.type = 'button'; b.setAttribute('aria-label', T('mapN', { n: i + 1, all: all.length })); b.setAttribute('aria-pressed', String(!i)); b.addEventListener('click', function () { if (S.busy) halt(); if (!stage || page.querySelector('.cs-win')) return; stage.map(m); picked(m); }); g.append(b); });
    return g;
  }
  function picked(m) { var s = JSON.stringify(m), i = C.maps(S.lv).findIndex(function (x) { return JSON.stringify(x) === s; }); page.querySelectorAll('.cs-maps button').forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); }); }
  function refresh() { // ส่วนที่เปลี่ยนตามสถานะ
    var b = bits(load(SAVE), S.lv.id), r = $('cs-run'), h = $('cs-hint'), m = $('cs-msg');
    $('cs-goals').hidden = !(b & C.PASS) || (b & 7) === 7; $('cs-goals').replaceChildren.apply($('cs-goals'), goals(S.lv, b).filter(function (g, i) { return !(b & [1, 2, 4][i]); })); // เล่นครั้งแรกโฟกัสโจทย์อย่างเดียว ผ่านแล้วค่อยบอกดาวที่ยังขาด
    $('cs-play').classList.toggle('idle', S.code === S.lv.starter && !S.busy);
    r.replaceChildren(icon(S.busy ? 'square' : 'play'), S.busy && S.lv.py && !pyOn ? T('loadPy', { n: pyPct }) : T(S.busy ? 'stop' : S.lv.web && !data(S.lv) ? 'check' : 'run'));
    h.hidden = !S.fails || S.hints > 2; h.textContent = T(S.hints < 2 ? 'hint' : 'reveal');
    $('cs-hints').replaceChildren.apply($('cs-hints'), [1, 2].slice(0, S.hints).map(function (n) { return el('li', null, T(S.lv.id + 'h' + n)); }));
    m.replaceChildren(); if (S.msg) { if (S.at) m.append(el('b', 'g-line', T('line', { n: S.at }))); m.append(S.msg); }
    S.why.show(!!S.msg && S.fails > 1 && !S.down); // ครั้งแรกให้ลองคิดจากข้อความของ Bolt ก่อน
    $('cs-err').hidden = !S.msg; $('cs-tip').hidden = !S.hints;
  }
  function gutter() {
    var n = $('cs-code').value.split('\n').length, g = $('cs-gut');
    while (g.children.length > n) g.lastChild.remove();
    while (g.children.length < n) g.append(el('div', null, String(g.children.length + 1)));
  }
  function mark(line, cls) {
    var g = $('cs-gut'); [].forEach.call(g.children, function (d) { d.className = ''; });
    var d = line && g.children[line - 1]; if (!d) return;
    d.className = cls;
    var ta = $('cs-code'), y = (line - 1) * 26; if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - 46) ta.scrollTop = Math.max(0, y - 26);
  }
  function edited() {
    if (S.busy) halt();
    S.code = $('cs-code').value; $('cs-play').classList.toggle('idle', S.code === S.lv.starter); mark(0); gutter(); if (S.web) S.web.show(S.code);
    if (!S.peek) draft(S.lv.id, S.code);
  }
  function insert(k) {
    var ta = $('cs-code'), v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, whole = !S.lv.py && !S.lv.java && !S.lv.cpp && !S.lv.react && /;$|\w = $/.test(k), at = v.lastIndexOf('\n', a - 1) + 1;
    if (S.lv.sql && S.lv.solution.indexOf('\n' + k.trim()) >= 0 && v.slice(at, a).trim()) { while (v[a - 1] === ' ') a--; k = '\n' + k; } // ประโยคใหม่ของ SQL ขึ้นบรรทัดใหม่ตามเฉลย
    if (whole && v.slice(at, a).trim()) { var end = v.indexOf('\n', b); if (end < 0) end = v.length; a = b = end; k = '\n' + k; } // คำสั่งเต็มบรรทัดลงบรรทัดใหม่เสมอ
    ta.setRangeText(k, a, b, 'end');
    var num = k.indexOf('(1)'); if (num >= 0) ta.setSelectionRange(a + num + 1, a + num + 2); // เลือกเลขไว้ พิมพ์ทับได้เลย
    ta.focus(); edited();
  }
  function outdent() { // บรรทัดว่างที่ย่อหน้าอยู่ → ถอย 4 ช่อง · บรรทัดที่มีโค้ด → ขึ้นบรรทัดใหม่ที่ถอยแล้ว
    var ta = $('cs-code'), v = ta.value, at = v.lastIndexOf('\n', ta.selectionStart - 1) + 1, end = v.indexOf('\n', at); if (end < 0) end = v.length;
    var line = v.slice(at, end), n = Math.max(0, /^ */.exec(line)[0].length - 4), pad = new Array(n + 1).join(' ');
    if (line.trim()) ta.setRangeText('\n' + pad, end, end, 'end'); else ta.setRangeText(pad, at, end, 'end'); ta.focus(); edited();
  }
  function insertLine(k) { // ลงบรรทัดใหม่ถัดจากบรรทัดที่เคอร์เซอร์อยู่ ย่อหน้าตามบรรทัดเดิม · บรรทัดว่าง = ใส่ตรงนั้น · แท็ก: ถ้าเลือกข้อความไว้ให้ครอบ
    var ta = $('cs-code'), v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, css = S.lv.kind === 'css', js = !S.lv.web || !!data(S.lv) && !S.lv.sql, cut = k.lastIndexOf('|'), pre = k.slice(0, cut), post = k.slice(cut + 1);
    if (S.lv.react && post) { ta.setRangeText(pre + v.slice(a, b) + post, a, b, 'end'); a += pre.length; ta.setSelectionRange(a, a); ta.focus(); edited(); return; } // React: ชิ้นที่มีช่องตรงกลางแทรกในบรรทัด
    if (!css && !js && b > a) { ta.setRangeText(pre + v.slice(a, b) + post, a, b, 'end'); ta.focus(); edited(); return; }
    var eol = v.indexOf('\n', a), head = v.slice(0, eol < 0 ? v.length : eol), shut = v.lastIndexOf('}');
    if (css && shut > 0 && head.split('{').length === head.split('}').length) a = v.lastIndexOf('\n', shut); // อยู่นอกปีกกา → ท้ายกฎสุดท้าย
    var at = v.lastIndexOf('\n', a - 1) + 1, end = v.indexOf('\n', a); if (end < 0) end = v.length;
    var nl = v.indexOf('\n', end + 1), under = v.slice(end + 1, nl < 0 ? v.length : nl); if (js && (S.lv.py ? /:\s*$/ : /\{\s*$/).test(v.slice(at, end)) && end < v.length && under && !under.trim()) { at = end + 1; end = at + under.length; } // หัวบล็อก + บรรทัดว่างรออยู่ = ใส่ในบล็อก
    var line = v.slice(at, end), pad = /^\s*/.exec(line)[0]; if (S.lv.py ? /:\s*$/.test(line) : /[{]\s*$|^\s*<ul>\s*$/.test(line)) pad += S.lv.py || S.lv.rs || S.lv.go ? '    ' : '  '; if (S.lv.py && /^(else|except)\b/.test(k) && line.trim()) pad = pad.slice(4); if (css && !pad) pad = '  '; pre = pre.replace(/\n/g, '\n' + pad); post = post.replace(/\n/g, '\n' + pad);
    if (line.trim()) { ta.setRangeText('\n' + pad + pre + post, end, end, 'end'); at = end + 1; } else ta.setRangeText(pad + pre + post, at, end, 'end');
    var to = at + pad.length + pre.length, one = js ? pre.indexOf('(1)') : -1; ta.focus();
    if (one >= 0) ta.setSelectionRange(at + pad.length + one + 1, at + pad.length + one + 2); else ta.setSelectionRange(to, to);
    if (S.lv.mode === 'yaml' && ta.value.slice(at, to).trim() && !/ $/.test(ta.value.slice(at, to))) { var gap = /\n +(?=\n)/.exec(ta.value.slice(to)); if (gap) { to += gap.index + gap[0].length; ta.setSelectionRange(to, to); } } // YAML: ไปช่องว่างถัดไปที่รออยู่
    edited();
  }
  function reset() { halt(); S.peek = false; S.code = S.lv.starter; S.msg = null; draft(S.lv.id, null); play(); $('cs-code').focus(); }
  async function hint() {
    if (S.hints < 2) { S.hints++; refresh(); return; }
    var mine = S; if (!await root.tanotConfirm(T('revealAsk'), { okLabel: T('reveal') }) || S !== mine) return;
    halt(); S.peek = true; S.hints = 3; S.msg = null; draft(S.lv.id, null);
    $('cs-code').value = S.code = S.lv.solution; if (S.web) S.web.show(S.code); gutter(); mark(0); refresh(); $('cs-run').focus();
  }

  /* ── ฉาก ── */
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  async function show(m, r, token) { // เล่นภาพตาม steps · false = ถูกหยุดกลางทาง
    stage.map(m); tell(''); picked(m);
    var long = r.end && r.end.why === 'long', n = long ? 30 : r.steps.length, ms = n > 40 ? 90 : n > 20 ? 220 : STEP_MS, ores = 0; // วนไม่จบ: เล่นให้เห็นพอเข้าใจ
    await wait(180);
    for (var i = 0; i < n; i++) {
      if (S.busy !== token) return false;
      var s = r.steps[i]; mark(s.line, 'on'); stage.step(s, ms); if (s.op !== 'charge') sfx(s.op, i);
      tell(s.op === 'scan' ? '"' + s.v + '"' : ''); await wait(s.op === 'read' || s.op === 'scan' ? ms * 2 : s.op === 'crash' && !still.matches ? 800 : ms);
      if (s.ore != null && S.busy === token) sfx('ore', ores++);
    }
    tell(''); return S.busy === token;
  }
  function tell(t) { var o = $('cs-tell'); if (o) { o.textContent = t; o.hidden = !t; } } // คำตอบของ robot.scan() ลอยบนฉาก

  /* ── รันโค้ด ── */
  var worker = null, pyW = null, pyOn = false, pyPct = 0, pyWait = [];
  function pyWarm() { // เริ่มโหลด Python ตั้งแต่เปิดด่าน (ครั้งแรก ~11 MB ครั้งต่อไปมาจากแคชของเบราว์เซอร์)
    if (pyW) return; pyOn = false; pyPct = 0; var w; try { w = pyW = new Worker('codespace-py-worker.js'); } catch (e) { pyW = null; return; }
    function end(ok) { if (pyW !== w) return; pyOn = ok; if (!ok) { w.terminate(); pyW = null; } pyWait.splice(0).forEach(function (f) { f(ok); }); if (S && S.busy) refresh(); }
    w.onmessage = function (e) { var d = e.data; if (d.type === 'progress') { pyPct = Math.floor(d.loaded / d.total * 100); if (S && S.busy && S.lv.py) refresh(); } else if (d.type) end(d.type === 'ready'); else if (w.got && d.job === w.job) w.got(d); };
    w.onerror = function (e) { e.preventDefault(); end(false); }; w.postMessage({ type: 'init' });
  }
  function pyReady() { pyWarm(); return pyOn ? Promise.resolve(true) : new Promise(function (ok) { if (pyW) pyWait.push(ok); else ok(false); }); }
  async function runFiles(runs) { // ห้องเสบียง (codespace-pyd.js) → [{out, saved, error}] | 'load' | 'loop'
    if (!await pyReady()) return 'load';
    return new Promise(function (ok) {
      var w = pyW, t = setTimeout(function () { w.terminate(); pyW = null; pyWarm(); ok('loop'); }, RUN_MS * 2);
      w.got = function (d) { clearTimeout(t); w.got = null; ok(d.runs); }; w.job = (w.job || 0) + 1; w.postMessage({ job: w.job, runs: runs });
    });
  }
  function runPy(lv, code, i) {
    return new Promise(function (ok) {
      var w = pyW, t = setTimeout(function () { w.terminate(); pyW = null; pyWarm(); ok({ steps: [], end: null, home: false, ores: 0, error: 'loop' }); }, RUN_MS * 2);
      w.got = function (d) { clearTimeout(t); w.got = null; ok(d.error ? Object.assign(d.result, { error: d.error }) : d.result); };
      w.job = (w.job || 0) + 1; w.postMessage({ job: w.job, level: lv.id, map: i, code: code }); // ผลของรอบที่กดหยุดไปแล้วไม่ปนกับรอบใหม่
    });
  }
  function runMap(lv, code, i) { // → ผลจาก worker + error {msg, line} | 'loop'
    return new Promise(function (ok) {
      var got = null, err = null, w;
      try { w = worker = new Worker('codespace-worker.js'); } catch (e) { ok(fail('worker')); return; }
      function fail(e) { return Object.assign(got ? got.result : { steps: [], end: null, home: false, ores: 0 }, { error: e }); }
      function done(r) { clearTimeout(t); w.terminate(); ok(r); }
      var t = setTimeout(function () { done(fail('loop')); }, RUN_MS);
      function both() { if (got && (got.done || err)) done(got.done ? got.result : got.result.end ? got.result : fail(err)); }
      w.onmessage = function (e) { got = e.data; both(); };
      w.onerror = function (e) { e.preventDefault(); err = { msg: String(e.message || ''), line: e.lineno || 0, own: /^blob:/.test(e.filename || '') }; if (!got && !err.own && !err.msg) done(fail('worker')); else both(); };
      w.postMessage({ level: lv.id, map: i, code: code });
    });
  }
  function why(m, r) { // → [ข้อความ, บรรทัด]
    var e = r.error, k, px = e && e.kind && P.explain(e, S.code); if (px) return [T(px[0], px[1]), e.line];
    if (e === 'loop') return [T('eLong'), 0];
    if (e === 'worker') return [T('eWorker'), 0];
    if (e) {
      if ((k = /([^\s:]+) is not defined|find variable: (\S+)/.exec(e.msg))) return [T('eName', { v: k[1] || k[2] }), e.line];
      if ((k = /(\S+) is not a function/.exec(e.msg))) return [T('eCommand', { v: k[1] }), e.line];
      if (/constant|readonly|read.only/i.test(e.msg)) return [T('eConst'), e.line];
      return [/SyntaxError/.test(e.msg) ? T('eSyntax') : e.msg, e.line];
    }
    if (r.end) {
      k = r.end;
      return [k.why === 'number' ? T('eNumber', { v: k.info }) : k.why === 'charge' ? T('eCharge', k.info) : T({ crash: 'eCrash', meteor: 'eMeteor', undef: 'eUndef', shelf: 'eShelf', nobox: 'eNoBox', full: 'eFull', noslot: 'eNoSlot', empty: 'eHands', miss: 'eMiss', long: 'eLong', nobeacon: 'eBeacon', nocharger: 'eCharger' }[k.why]), k.line];
    }
    return [T(!r.home ? 'eShort' : m.slot && !r.sent ? 'eSent' : 'eUncharged'), 0];
  }
  function shut() { if (S && S.web) { S.web.close(); S.web = null; } }
  async function check() { // ด่าน HTML/CSS เทียบกับแบบแปลน · ด่าน SQL ถามสมุดใน worker
    var lv = S.lv, mine = S, token = S.busy = {}, web = S.web; unwin(); S.msg = null; mark(0); refresh(); sfx('turn');
    if (document.activeElement === $('cs-code') && root.matchMedia('(pointer: coarse)').matches) $('cs-code').blur();
    web.show($('cs-code').value); web.mood('calm'); $('cs-scene').classList.add('scan'); await web.ready; await wait(still.matches ? 0 : 520);
    if (S !== mine || S.busy !== token) return;
    var res = await web.check(); if (S !== mine || S.busy !== token) return; $('cs-scene').classList.remove('scan'); S.busy = null;
    if (res.pass) { if (S.peek) res.stars = C.PASS; earn(lv.id, res.stars); sfx('win'); web.win(); refresh(); won(res); return; }
    web.mood('sad'); sfx('sad'); S.fails++; S.down = /load$/.test(res.bad.why); S.at = res.bad.line || 0; S.msg = T(res.bad.key || 'w' + res.bad.why, res.bad); mark(S.at, 'bad'); refresh();
  }
  function halt() { if (!S || !S.busy) return; S.busy = null; tell(''); if (worker) worker.terminate(); if (S.web) $('cs-scene').classList.remove('scan'); mark(0); refresh(); }
  async function run() {
    if (S.lv.web) return check();
    var lv = S.lv, code = $('cs-code').value, ms = C.maps(lv), rs = [], token = S.busy = {}, mine = S;
    unwin();
    S.msg = null; mark(0); refresh(); if (ac && ac.state !== 'running') ac.resume(); else if (!ac) sfx('turn'); // iOS ให้เปิดเสียงได้เฉพาะตอนกด
    if (document.activeElement === $('cs-code') && root.matchMedia('(pointer: coarse)').matches) $('cs-code').blur(); // ปิดแป้นพิมพ์ให้เห็นฉาก
    await ready; if (S !== mine || S.busy !== token) return;
    var count = lv.py ? P.count : C.countCommands; if (lv.py && !await pyReady()) { if (S !== mine || S.busy !== token) return; S.busy = null; S.at = 0; S.msg = T('eLoad'); refresh(); return; } if (S !== mine || S.busy !== token) return; refresh();
    if (!count(code)) { S.busy = null; S.at = 0; S.msg = T('eEmpty'); refresh(); return; }
    for (var i = 0; i < ms.length; i++) {
      rs.push(await (lv.py ? runPy : runMap)(lv, code, i));
      if (S !== mine || S.busy !== token) return;
      if (!C.judge(lv, code, rs, count).pass) break;
    }
    var res = C.judge(lv, code, rs, count), at = res.show;
    if (!await show(ms[at], rs[at], token) || S !== mine) return;
    if (res.pass) {
      if (S.peek) res.stars = C.PASS;
      mark(0); earn(lv.id, res.stars); sfx('win');
      await stage.win(); if (S !== mine || S.busy !== token) return;
      S.busy = null; refresh(); won(res); return;
    }
    S.busy = null; var sl = (lv.py ? P : C).slip(code), w = sl ? [T({ assign: 'eAssign', word: 'eWord', call: 'eCall', pycall: 'ePyCall' }[sl.why], sl), sl.line] : why(ms[at], rs[at]);
    stage.mood('sad'); sfx('sad'); S.fails++; S.down = w[0] === T('eWorker'); S.at = w[1]; S.msg = w[0];
    if (at && !sl) S.msg = lv.planet ? T('other2') + S.msg : T('other', { v: ms[at].beacon.map(function (b) { return b[2]; }).join(', ') }) + S.msg;
    mark(w[1], 'bad'); refresh();
  }
  function cover(on) { ['.cs-scroll', '.cs-bar'].forEach(function (q) { page.querySelector(q).inert = on; }); } // แผ่นชนะทับอยู่: ของข้างใต้กด/โฟกัสไม่ได้
  function unwin() { var w = page.querySelector('.cs-win'); if (w) { w.remove(); cover(false); } }
  function won(res) {
    var lv = S.lv, list = setOf(lv), nx = lv.boss ? null : list[list.indexOf(lv) + 1], // จบดาว = กลับฐานไปดูของที่เพิ่งซ่อมเสร็จ
      box = el('div', 'cs-win'), st = el('div', 'stars'), ul = el('ul'), acts = el('div', 'acts');
    box.setAttribute('role', 'group'); box.setAttribute('aria-labelledby', 'cs-won');
    [1, 2, 4].forEach(function (k) { st.append(star(res.stars & k)); });
    st.setAttribute('role', 'img'); st.setAttribute('aria-label', T('stars', { n: C.starCount(res.stars), all: 3 }));
    ul.append.apply(ul, goals(lv, res.stars, res));
    var go = el('a', 'btn primary', T(nx ? 'next' : 'base')); go.href = nx ? '#' + nx.id : homeOf(lv); go.id = 'cs-next';
    acts.append(btn('', T('again'), function () { unwin(); if (S.web) { S.web.mood('calm'); S.web.show(S.code); } else { stage.map(C.maps(lv)[0]); picked(C.maps(lv)[0]); } $('cs-code').focus(); }), go);
    var h = el('h2', null, T(lv.boss ? lv.win ? lv.win : lv.py ? 'winPy' : data(lv) ? data(lv).win : lv.web ? 'winWeb' : 'winBoss' + (lv.planet || '') : 'win')); h.id = 'cs-won';
    box.append(h, st, ul, acts); cover(true); page.querySelector('.cs-side').append(box); go.focus();
  }

  /* ── เส้นทาง: #p1-3 = ด่าน, อื่นๆ = หน้าฐาน (ปุ่มย้อนกลับของเบราว์เซอร์ใช้ได้) ── */
  function route() {
    halt();
    shut(); var id = location.hash.slice(1), lv = C.level(id) || B.level(id) || W.level(id) || P.level(id) || D.level(id) || Q.level(id) || N.level(id) || G.level(id) || X.level(id) || R.level(id) || V.level(id) || H.level(id) || K.level(id) || O.level(id) || A.level(id) || L.level(id) || I.level(id) || Z.level(id) || Y.level(id);
    if (lv && opened(load(SAVE), setOf(lv), setOf(lv).indexOf(lv))) open(lv); else { S = null; home(); }
  }
  root.addEventListener('hashchange', route);
  root.OME_LANG.onChange(function () { halt(); if (S) { S.msg = null; play(); } else home(); });
  root.TanotData.onChange(function (keys) { if (keys.indexOf(SAVE) >= 0 || keys.indexOf(root.CodeSpaceMake.WORKS) >= 0 || keys.indexOf('tanot:coding:progress') >= 0) { if (S) refresh(); else home(); } });
  var bar = document.querySelector('meta[name="theme-color"]'); if (bar) bar.content = getComputedStyle(document.body).getPropertyValue('--game-night').trim();
  route(); awake();
})(window);
