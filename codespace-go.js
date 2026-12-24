/* codespace-go.js — ชุด Go ของเกม Homeward: ฝูงโดรน · ตรวจและรันใน codespace-go-worker.js (ในเบราว์เซอร์ ไม่ใช้เน็ตหลังโหลด) · กฎ: docs/rules/codespace.md
   build/read/compare ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceGo = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  /* [id, โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, การเรียกบนจอ [ที่โชว์, คำตอบ, โค้ดจริงถ้าไม่เหมือนที่โชว์], การเรียกอีกชุด (ดาวที่ 2), คำที่สอน, สีดาว, จุดเคอร์เซอร์: ข้อความที่อยู่ก่อนหน้า]
     ด่านแรกผู้เล่นเขียนทั้งไฟล์ · ด่านอื่น build ใส่ package/import (บรรทัดเดียวกับบรรทัดแรก) และ main ให้ */
  var BIRD = 'type Flyer interface {\n    Fly() string\n}\n\ntype Bird struct{}\n\nfunc (b Bird) Fly() string {\n    return "flap"\n}\n\ntype Drone struct{}\n\n';
  var FLEET = ['type Drone struct {\n    Power int\n}\n\nfunc (d Drone) Check() bool {\n    return d.Power >= 50\n}\n\nfunc launch(drones []Drone) int {\n    done := make(chan bool)\n    for _, d := range drones {\n        ', '\n    }\n    ready := 0\n    for range drones {\n        ', '\n    }\n    return ready\n}'];
  var LEVELS = [
    ['d1', 'package main\n\nimport "fmt"\n\nfunc main() {\n    \n}', 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Drones ready")\n}', ['fmt.Println("|")', 'Drones ready'], [['fmt.Println', 'Drones ready']], [], 'Println', 1, 'main() {\n    '],
    ['d2', 'func battery() int {\n    \n    return power\n}', 'func battery() int {\n    power := 100\n    return power\n}', ['power', ' := ', '100'], [['battery()', '100']], [], ':=', 1, 'int {\n    '],
    ['d3', 'func lift(a int, b int) int {\n    \n}', 'func lift(a int, b int) int {\n    return a + b\n}', ['return ', 'a', ' + ', 'b'], [['lift(4, 3)', '7'], ['lift(10, 0)', '10']], [['lift(-2, 5)', '3'], ['lift(8, 8)', '16']], 'func', 2, 'b int) int {\n    '],
    ['d4', 'func fly(wind int) string {\n    if  {\n        return "stay"\n    }\n    return "go"\n}', 'func fly(wind int) string {\n    if wind > 40 {\n        return "stay"\n    }\n    return "go"\n}', ['wind', ' > ', '40'], [['fly(55)', 'stay'], ['fly(10)', 'go'], ['fly(40)', 'go']], [['fly(41)', 'stay'], ['fly(0)', 'go']], 'if', 2, 'if '],
    ['d5', 'func total(boxes []int) int {\n    sum := 0\n    \n    return sum\n}', 'func total(boxes []int) int {\n    sum := 0\n    for _, b := range boxes {\n        sum += b\n    }\n    return sum\n}', ['for _, b := range boxes {\n    |\n}', 'sum += b|'], [['total([]int{5, 3, 2})', '10'], ['total([]int{7})', '7']], [['total([]int{})', '0'], ['total([]int{4, -4, 1})', '1']], 'range', 3, 'sum := 0\n    '],
    ['d6', 'func enlist(team []string, name string) []string {\n    append(team, name)\n    return team\n}', 'func enlist(team []string, name string) []string {\n    team = append(team, name)\n    return team\n}', ['team', ' = '], [['enlist([]string{"Kit"}, "Ava")', '[Kit Ava]'], ['enlist([]string{}, "Moe")', '[Moe]']], [['enlist([]string{"A", "B"}, "C")', '[A B C]']], 'append', 3, 'string {\n    '],
    ['d7', 'func find(bays map[string]int, name string) int {\n    \n    if !ok {\n        return -1\n    }\n    return bay\n}', 'func find(bays map[string]int, name string) int {\n    bay, ok := bays[name]\n    if !ok {\n        return -1\n    }\n    return bay\n}', ['bay, ok', ' := ', 'bays[name]'], [['find(bays, "Kit")', '3', 'find(map[string]int{"Kit": 3, "Ava": 0}, "Kit")'], ['find(bays, "Ava")', '0', 'find(map[string]int{"Kit": 3, "Ava": 0}, "Ava")'], ['find(bays, "Moe")', '-1', 'find(map[string]int{"Kit": 3, "Ava": 0}, "Moe")']], [['', '-1', 'find(map[string]int{}, "Kit")']], 'map', 3, 'name string) int {\n    '],
    ['d8', 'func load(kg int) error {\n    if kg > 20 {\n        \n    }\n    return nil\n}', 'func load(kg int) error {\n    if kg > 20 {\n        return errors.New("too heavy")\n    }\n    return nil\n}', ['return ', 'errors.New("too heavy")'], [['load(30)', 'too heavy'], ['load(5)', '<nil>']], [['load(21)', 'too heavy'], ['load(20)', '<nil>']], 'error', 4, '20 {\n        '],
    ['d9', 'type Drone struct {\n    Power int\n}\n\nfunc (d Drone) Charge() {\n    d.Power = 100\n}', 'type Drone struct {\n    Power int\n}\n\nfunc (d *Drone) Charge() {\n    d.Power = 100\n}', ['*'], [['charge(Drone{5})', '100'], ['charge(Drone{80})', '100']], [], '*', 4, 'func (d '],
    ['d10', BIRD, BIRD + 'func (d Drone) Fly() string {\n    return "buzz"\n}', ['func (d Drone) Fly() string {\n    |\n}', 'return "buzz"'], [['send(Bird{})', 'flap'], ['send(Drone{})', 'buzz']], [], 'interface', 4, 'type Drone struct{}\n\n'],
    ['d11', 'func carry(boxes int, done chan int) {\n    done <- boxes\n}\n\nfunc deliver(loads []int) int {\n    done := make(chan int)\n    for _, n := range loads {\n        carry(n, done)\n    }\n    sum := 0\n    for range loads {\n        sum += <-done\n    }\n    return sum\n}', 'func carry(boxes int, done chan int) {\n    done <- boxes\n}\n\nfunc deliver(loads []int) int {\n    done := make(chan int)\n    for _, n := range loads {\n        go carry(n, done)\n    }\n    sum := 0\n    for range loads {\n        sum += <-done\n    }\n    return sum\n}', ['go '], [['deliver([]int{5, 3, 2})', '10'], ['deliver([]int{7})', '7']], [['deliver([]int{})', '0'], ['deliver([]int{1, 1, 1, 1, 1, 1})', '6']], 'go', 5, 'range loads {\n        '],
    ['d12', FLEET.join(''), FLEET[0] + 'go func() {\n            done <- d.Check()\n        }()' + FLEET[1] + 'if <-done {\n            ready++\n        }' + FLEET[2], ['go func() {\n    |\n}()', 'done <- d.Check()', 'if <-done {\n    |\n}', 'ready++'],
      [['launch([]Drone{{80}, {20}, {60}})', '2'], ['launch([]Drone{{50}, {10}})', '1']], [['launch([]Drone{})', '0'], ['launch([]Drone{{49}, {90}, {90}, {51}})', '3']], 'chan', 5, 'range drones {\n        ']
  ].map(function (r, i, all) { var at = r[1].indexOf(r[8]) + r[8].length; return { id: r[0], web: true, go: true, kind: 'go', starter: r[1], solution: r[2], keys: r[3], calls: r[4], more: r[5], tag: r[6], planet: r[7], par: count(r[2]), caret: [at, at], boss: i === all.length - 1 }; });

  /* จำนวนคำสั่ง = บรรทัดที่มีอะไรมากกว่าวงเล็บปิด + คำสั่งที่คั่นด้วย ; (หัว for นับเป็นหนึ่ง) */
  function count(code) {
    return String(code).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').reduce(function (n, l) {
      l = l.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*/, '').replace(/\bfor\b[^{]*\{/g, 'for;'); return n + l.split(';').filter(function (p) { return /[^\s{}()]/.test(p); }).length;
    }, 0);
  }

  var MARK = '@@', HELP = { d9: 'func charge(d Drone) int { d.Charge(); return d.Power }', d10: 'func send(f Flyer) string { return f.Fly() }' };
  var HEAD = 'package main; import ("errors"; "fmt"; "sort"; "strconv"; "strings"; "sync"; "time"); ', USED = 'var _, _, _, _, _, _ = errors.New, sort.Ints, strconv.Itoa, strings.ToUpper, time.Second, new(sync.Mutex)\n';
  function build(lv, code) { // เลขบรรทัดของผู้เล่นไม่เลื่อน
    if (lv.id === 'd1') return code;
    return HEAD + code + '\n' + USED + (HELP[lv.id] ? HELP[lv.id] + '\n' : '') + 'func main() {\n' + lv.calls.concat(lv.more).map(function (c) { return '    fmt.Println("' + MARK + '" + fmt.Sprint(' + (c[2] || c[0]) + '))\n'; }).join('') + '}\n';
  }
  /* ผลจากตัวรัน {out, kind, msg, line} → {got: [คำตอบ], error} · บรรทัดเกินโค้ดผู้เล่น = 0 */
  function read(lv, code, r) {
    var out = String(r.out || '').split('\n').filter(Boolean), got = lv.id === 'd1' ? [out.join('\n')] : out.filter(function (l) { return l.indexOf(MARK) === 0; }).map(function (l) { return l.slice(MARK.length); }), e = r.kind ? explain(r.kind, String(r.msg || ''), code) : null;
    if (e) e.line = r.line && r.line <= String(code).split('\n').length ? r.line : 0; return { got: got, error: e };
  }
  function short(t) { return String(t).replace(/^untyped (\w+)( constant.*)?$/, '$1').replace(/^(?:constant|variable|value) .*?of (?:\w+ )?type /, '').replace(/^(?:struct|interface|int|map|slice) type /, '').replace(/\bmain\./g, ''); }
  function explain(kind, msg, code) {
    var m; function is(re) { return (m = re.exec(msg)); }
    if (kind === 'load' || kind === 'slow' || kind === 'dead' || kind === 'later') return { why: 'go' + kind };
    if (kind === 'panic') return /divide by zero/.test(msg) ? { why: 'gozero' } : /out of (range|bounds)/.test(msg) ? { why: 'gorange' } : /nil map/.test(msg) ? { why: 'gonilmap' } : /nil pointer|zero Value/.test(msg) ? { why: 'gonil' } : /closed channel/.test(msg) ? { why: 'goclosed' } : { why: 'gopanic', v: msg.replace(/ \[recovered.*/, '') };
    if (kind === 'syntax') return /string literal not terminated|newline in string/.test(msg) ? { why: 'gostring' } : /rune literal/.test(msg) ? { why: 'goquote' } : /found 'EOF'|unexpected EOF/.test(msg) ? { why: 'gobrace' } : /imports must appear/.test(msg) ? { why: 'goimported' } : /missing condition/.test(msg) ? { why: 'gocond' } : /expected 'package'/.test(msg) ? { why: 'gopackage' } : /must be function call/.test(msg) ? { why: 'gogocall' } : /\bwhile\b/.test(code) ? { why: 'gowhile' } : /(?:if|for|func|else)\b[^\n{]*\n\s*\{/.test(code) ? { why: 'goopen' } : { why: 'gosyntax' };
    if (is(/^declared and not used: (.+)/)) return { why: 'gounused', v: m[1] };
    if (is(/^"(.+?)" imported and not used/)) return { why: 'gounimport', v: m[1] };
    if (is(/could not import (\S+)/)) return { why: 'gonopkg', v: m[1] };
    if (is(/^undefined: (\w+)\.(\w+)/)) return { why: 'gonofunc', v: m[1] + '.' + m[2] };
    if (is(/^undefined: (.+)/)) return /^(fmt|errors|strings|strconv|sort|sync|time)$/.test(m[1]) ? { why: 'goneedimport', v: m[1] } : { why: 'goname', v: m[1] };
    if (is(/^missing return/)) return { why: 'goreturn' };
    if (is(/wrong type for method \w+\)\s+have (.+?)\s+want (.+)/)) return { why: 'goshape', n: m[2], got: m[1] };
    if (is(/method (\w+) has pointer receiver/)) return { why: 'goptr', v: m[1] };
    if (is(/value of (?:\w+ )?type (\S+)\) as (\S+) value .*missing method (\w+)/)) return { why: 'goimpl', v: short(m[1]), n: short(m[2]), got: m[3] };
    if (is(/^cannot use .* \((.+?)\) as (.+?) value in/)) return { why: 'gotype', n: short(m[2]), got: short(m[1]) };
    if (is(/^cannot convert .* \((.+?)\) to type (.+)/)) return { why: 'gotype', n: short(m[2]), got: short(m[1]) };
    if (is(/mismatched types (.+?) and (.+?)\)/)) return { why: 'gomix', n: short(m[1]), got: short(m[2]) };
    if (is(/^(?:not enough|too many) return values/)) return /^too/.test(msg) ? { why: 'gotoomany' } : { why: 'goreturn' };
    if (is(/assignment mismatch: (\d+) variables? but .*?(?:returns )?(\d+) values?/)) return { why: 'gocount', n: m[1], got: m[2] };
    if (is(/(?:not enough|too many) arguments in (?:call|conversion) to (\S+)/)) return { why: 'goargs', v: m[1] };
    if (is(/^no new variables/)) return { why: 'goagain' };
    if (/^(errors|fmt|sort|strconv|strings|sync|time) redeclared/.test(msg)) return { why: 'goimported' };
    if (is(/^(\S+) redeclared/) || is(/^method (\S+) already declared/)) return { why: 'gotwice', v: m[1] };
    if (is(/^non-boolean condition/)) return { why: 'gobool' };
    if (is(/^(\S+) undefined \(type (\S+) has no field or method (\w+)/)) return { why: 'gofield', v: m[3], got: short(m[2]) };
    if (/^append\(.*is not used/.test(msg)) return { why: 'goappend' };
    if (/is not used/.test(msg)) return { why: 'goidle' };
    if (is(/^cannot use (.+?) as value/) || is(/^(\S+) \(no value\) used as value/)) return { why: 'govoid', v: m[1] };
    return { why: 'goother', v: msg };
  }
  function compare(calls, got) { for (var i = 0; i < calls.length; i++) if (got[i] !== calls[i][1]) return got[i] == null || got[i] === '' ? { why: 'goquiet' } : { why: 'gowrong', v: calls[i][0] || calls[i][2], n: calls[i][1], got: got[i] }; return null; }

  /* Worker ตัวเดียวใช้ซ้ำ (โหลดตัวรัน ~3.5 MB ครั้งเดียว) · โค้ดวนไม่หยุด = ปิดแล้วเปิดใหม่ */
  var w = null, seq = 0, jobs = {}, MS = 6000, LOAD = 60000;
  function stop(kind) { if (w) w.terminate(); w = null; Object.keys(jobs).forEach(function (k) { jobs[k].end({ kind: kind }); }); }
  function ask(src) {
    return new Promise(function (ok) {
      var n = ++seq, t; function arm(ms, kind) { clearTimeout(t); t = setTimeout(function () { stop(kind); }, ms); }
      if (!w) {
        try { w = new Worker('codespace-go-worker.js'); } catch (e) { ok({ kind: 'load' }); return; }
        w.onmessage = function (e) { var j = jobs[e.data.n]; if (!j) return; if (e.data.ready && !j.warm) j.arm(MS, 'slow'); if (!e.data.ready || j.warm) { j.end(e.data); if (e.data.kind === 'load') stop('load'); } };
        w.onerror = function (e) { e.preventDefault(); stop('load'); };
      }
      jobs[n] = { arm: arm, warm: src === null, end: function (r) { clearTimeout(t); delete jobs[n]; ok(r); } };
      arm(LOAD, 'load'); w.postMessage({ n: n, src: src });
    });
  }

  var DRONE = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><path d="M22 38L98 38" class="s-ring" stroke-width="6"/><rect x="8" y="28" width="34" height="7" rx="3.5" class="f-jade"/><rect x="78" y="28" width="34" height="7" rx="3.5" class="f-jade"/><rect x="30" y="38" width="60" height="42" rx="20" class="f-gold"/><rect x="40" y="48" width="40" height="22" rx="11" class="f-dark"/><circle cx="52" cy="59" r="5" class="f-jade"/><circle cx="68" cy="59" r="5" class="f-jade"/><rect x="42" y="86" width="36" height="24" rx="6" class="f-hull"/></svg>';
  function stage(host, lv) {
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function sheet(got) { var t = lang(); return { cols: [t.gocallh, t.goneed].concat(got ? [t.gogot] : []), rows: lv.calls.map(function (c, i) { return c.slice(0, 2).concat(got ? [got[i] || '—'] : []); }), marks: got && lv.calls.map(function (c, i) { return got[i] === c[1] ? 'good' : 'bad'; }) }; }
    ask(null); // อุ่นเครื่อง
    return root.CodeSpaceScreen(host, {
      pages: ['drones'], label: function () { return lang().gocallh; }, page: function () { return sheet(); }, out: TEXT, outKey: 'goresult', gift: lv.boss ? DRONE : '',
      /* ดาว: 1 ได้ค่าถูกทุกแถว · 2 ถูกกับค่าอีกชุด (ด่านที่ไม่มีอีกชุดได้พร้อมดาวแรก) · 4 ไม่เกิน par */
      check: async function (code) {
        var n = count(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'goempty' } };
        var r = read(lv, code, await ask(build(lv, code))), k = lv.calls.length, bad = compare(lv.calls, r.got); if (r.error && (bad || r.got.length < k)) bad = r.error; // พังเฉพาะค่าชุดที่สอง = ผ่านแต่ไม่ได้ดาวที่ 2
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (r.error || compare(lv.more, r.got.slice(k)) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.got.length ? sheet(r.got) : null };
      }
    });
  }

  var TEXT = {
    th: {
      setgo: 'Go', goresult: 'ผลลัพธ์', gocallh: 'เรียก', goneed: 'ต้องได้', gogot: 'ได้', gGo: 'ค่าถูกทุกแถว', winGo: 'ฝูงโดรนขึ้นบินแล้ว',
      d1: 'โดรนพร้อม', d2: 'แบตเต็ม', d3: 'ยกสองกล่อง', d4: 'ลมแรงไหม', d5: 'รวมกล่อง', d6: 'รับเข้าทีม', d7: 'จอดช่องไหน', d8: 'หนักเกินไป', d9: 'ชาร์จตัวจริง', d10: 'บินเป็นก็พอ', d11: 'ส่งพร้อมกัน', d12: 'ปล่อยทั้งฝูง',
      d1b: 'โปรแกรม Go เริ่มที่ `main` ในแพ็กเกจ `main` ให้พิมพ์ `Drones ready` ด้วย `fmt.Println`',
      d2b: '`:=` สร้างตัวแปรใหม่ แล้ว Go ดูชนิดให้เองจากค่า สร้าง `power` ให้เป็น 100',
      d3b: 'ใน Go ชนิดอยู่หลังชื่อ `int` ท้ายวงเล็บคือชนิดที่ส่งกลับ ส่ง `a` บวก `b` กลับด้วย `return`',
      d4b: 'ถ้า `wind` มากกว่า 40 โดรนต้องอยู่ก่อน เติมเงื่อนไขหลัง `if` ใน Go ไม่ต้องใส่วงเล็บ',
      d5b: '`range` หยิบของใน `boxes` ทีละชิ้น ได้ลำดับกับค่า ไม่ใช้ลำดับให้เขียน `_` แทน แล้วบวกค่าเข้า `sum`',
      d6b: '`append` ส่งรายชื่อใหม่ที่ยาวขึ้นกลับมา ต้องเก็บไว้เอง เก็บผลกลับเข้า `team`',
      d7b: 'ถาม `map` ได้สองคำตอบ คือค่า กับ `ok` ที่บอกว่ามีชื่อนี้ไหม รับทั้ง `bay` และ `ok` จาก `bays[name]`',
      d8b: 'Go ไม่โยน error แต่ส่งกลับเป็นค่าธรรมดา `nil` คือไม่มีปัญหา ถ้าหนักเกิน 20 ให้ส่ง error ที่เขียนว่า `too heavy`',
      d9b: 'ตอนนี้ `Charge` ชาร์จแค่สำเนา โดรนตัวจริงแบตไม่ขึ้น ใส่ `*` หน้า `Drone` ให้มันแก้ตัวจริง',
      d10b: 'ใครมี `Fly` ก็นับเป็น `Flyer` ได้เลย ไม่ต้องประกาศ เขียน `Fly` ให้ `Drone` ตอบว่า `buzz`',
      d11b: 'โดรนตัวแรกยืนรอคนมารับของที่ `done` จนไม่มีใครขยับ ใส่ `go` หน้า `carry` ให้แต่ละตัวออกไปทำงานพร้อมกัน',
      d12b: 'ให้โดรนทุกตัวเช็กตัวเองพร้อมกัน ส่งผลของ `d.Check()` เข้า `done` แล้วในวงล่าง รับผลออกมา นับตัวที่พร้อมใน `ready`',
      d1h1: 'ข้อความอยู่ในเครื่องหมายคำพูดคู่', d1h2: 'fmt.Println("Drones ready")', d2h1: 'ชื่อ แล้ว := แล้วค่า', d2h2: 'power := 100', d3h1: 'return แล้วตามด้วยผลบวก', d3h2: 'return a + b', d4h1: 'มากกว่าใช้ >', d4h2: 'if wind > 40 {',
      d5h1: 'สองชื่อก่อน := คือลำดับกับค่า', d5h2: 'for _, b := range boxes { แล้ว sum += b', d6h1: 'team มีอยู่แล้ว จึงใช้ = ไม่ใช่ :=', d6h2: 'team = append(team, name)', d7h1: 'สองชื่อคั่นด้วย ,', d7h2: 'bay, ok := bays[name]', d8h1: 'สร้าง error ด้วย errors.New', d8h2: 'return errors.New("too heavy")',
      d9h1: 'แก้แค่บรรทัด func', d9h2: 'func (d *Drone) Charge() {', d10h1: 'เขียนแบบเดียวกับของ Bird', d10h2: 'func (d Drone) Fly() string { แล้ว return "buzz"', d11h1: 'เพิ่มคำเดียวในวงแรก', d11h2: 'go carry(n, done)', d12h1: 'ส่งเข้าใช้ done <- ค่า รับออกใช้ <-done', d12h2: 'go func() { done <- d.Check() }() แล้ว if <-done { ready++ }',
      wgoempty: 'ยังไม่มีโค้ด', wgoload: 'โหลดตัวรัน Go ไม่ได้ เช็กเน็ตแล้วลองใหม่', wgoslow: 'โค้ดวนไม่หยุด', wgodead: 'ทุกตัวยืนรอกันหมด ไม่มีใครส่งหรือรับของใน channel', wgolater: 'เกมนี้ยังรันโค้ดแบบนี้ไม่ได้ ลองเขียนแบบอื่น',
      wgosyntax: 'เขียนไม่ครบ ลองดูวงเล็บและปีกกา', wgostring: 'ข้อความยังไม่มีเครื่องหมาย " ปิดท้าย', wgoquote: 'ข้อความต้องใช้เครื่องหมาย " ไม่ใช่ \'', wgobrace: 'ปีกกาปิดไม่ครบ', wgoimported: 'ด่านนี้ import ให้แล้ว เอาบรรทัด import ออกได้เลย', wgocond: 'หลัง if ยังไม่มีเงื่อนไข', wgopackage: 'บรรทัดแรกต้องเป็น package main', wgogocall: 'หลัง go ต้องเป็นการเรียกฟังก์ชัน ลงท้ายด้วย ()',
      wgounused: 'สร้าง {v} แล้วไม่ได้ใช้ Go ไม่ยอมให้มีของเหลือ', wgounimport: 'import {v} แล้วไม่ได้ใช้', wgonopkg: 'เกมนี้ยังไม่มีแพ็กเกจ {v}', wgonofunc: 'เกมนี้ไม่มี {v} ลองดูตัวสะกดและตัวพิมพ์ใหญ่เล็ก', wgoneedimport: 'ต้อง import "{v}" ก่อน', wgoname: 'ไม่รู้จัก {v} ลองดูตัวสะกด หรือถ้าเป็นตัวแปรใหม่ให้ใช้ :=',
      wgoreturn: 'ยังส่งค่ากลับไม่ครบ', wgotoomany: 'ส่งค่ากลับเกินที่บอกไว้', wgowhile: 'Go ไม่มี while ใช้ for แทน', wgoopen: 'ปีกกาเปิดต้องอยู่บรรทัดเดียวกับคำสั่ง', wgoshape: 'ต้องเป็น {n} ตอนนี้เป็น {got}', wgoptr: '{v} เขียนไว้ให้ตัวจริง (*) เอา * ออก หรือส่งตัวจริงด้วย &', wgoimpl: '{v} ยังเป็น {n} ไม่ได้ เพราะไม่มี {got}', wgotype: 'ต้องเป็น {n} แต่ได้ {got}', wgomix: 'เอา {n} กับ {got} มาใช้ด้วยกันไม่ได้', wgocount: 'มีชื่อรับ {n} ชื่อ แต่ได้ {got} ค่า', wgoargs: 'ส่งค่าให้ {v} ไม่ครบหรือเกิน',
      wgoagain: 'ตัวแปรนี้มีแล้ว ใช้ = แทน :=', wgotwice: 'มี {v} ซ้ำสองอัน', wgobool: 'หลัง if ต้องเป็นจริงหรือเท็จ', wgofield: '{got} ไม่มี {v}', wgoappend: 'ได้รายชื่อใหม่มาแล้วแต่ไม่ได้เก็บไว้', wgoidle: 'บรรทัดนี้คิดค่าแล้วไม่ได้เอาไปใช้', wgovoid: '{v} ไม่ส่งค่ากลับ เอาไปใช้ต่อไม่ได้', wgoother: 'Go แจ้งว่า {v}',
      wgozero: 'หารด้วย 0 ไม่ได้', wgorange: 'ขอช่องที่ไม่มี ช่องแรกคือ 0', wgonilmap: 'map นี้ยังไม่ได้สร้าง ใช้ make ก่อน', wgonil: 'ตรงนี้ยังเป็น nil ไม่มีของให้ใช้', wgoclosed: 'channel นี้ปิดไปแล้ว', wgopanic: 'โปรแกรมหยุดกลางทาง {v}', wgoquiet: 'ยังไม่มีอะไรออกมา', wgowrong: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setgo: 'Go', goresult: 'Result', gocallh: 'Call', goneed: 'Should be', gogot: 'You got', gGo: 'Every row is right', winGo: 'The drone fleet is flying',
      d1: 'Drones ready', d2: 'Full battery', d3: 'Lift two boxes', d4: 'Is it windy?', d5: 'Add up the boxes', d6: 'Join the team', d7: 'Which bay?', d8: 'Too heavy', d9: 'Charge the real one', d10: 'If it can fly', d11: 'All at once', d12: 'Launch the fleet',
      d1b: 'A Go program starts at `main` in the package `main`. Print `Drones ready` with `fmt.Println`.',
      d2b: '`:=` makes a new variable, and Go works out the type from the value. Make `power` and set it to 100.',
      d3b: 'In Go, the type comes after the name. The `int` after the parentheses is what you give back. Use `return` to send `a` plus `b`.',
      d4b: 'When `wind` is more than 40, the drone must stay. Fill in the condition after `if`. Go needs no parentheses there.',
      d5b: '`range` takes things from `boxes` one by one and gives a position and a value. Write `_` for the position you do not need, and add the value to `sum`.',
      d6b: '`append` gives back a new, longer list, and you have to keep it. Save the result into `team`.',
      d7b: 'A `map` gives two answers: the value, and `ok`, which says if the name is there. Take both `bay` and `ok` from `bays[name]`.',
      d8b: 'Go does not throw errors. It returns them as normal values, and `nil` means no problem. Above 20, return an error that says `too heavy`.',
      d9b: 'Right now `Charge` only charges a copy, so the real drone stays empty. Put `*` before `Drone` to change the real one.',
      d10b: 'Anything with a `Fly` method counts as a `Flyer`. You do not have to declare it. Write `Fly` for `Drone` so that it answers `buzz`.',
      d11b: 'The first drone waits at `done` for someone to take its box, so nobody moves. Put `go` before `carry` to send every drone out at the same time.',
      d12b: 'Let every drone check itself at the same time and send `d.Check()` into `done`. In the loop below, take each result out and count the ready ones in `ready`.',
      d1h1: 'The text goes inside double quotes.', d1h2: 'fmt.Println("Drones ready")', d2h1: 'The name, then :=, then the value.', d2h2: 'power := 100', d3h1: 'Write return and then the sum.', d3h2: 'return a + b', d4h1: 'More than is >.', d4h2: 'if wind > 40 {',
      d5h1: 'The two names before := are the position and the value.', d5h2: 'for _, b := range boxes { and then sum += b', d6h1: 'team already exists, so use = and not :=.', d6h2: 'team = append(team, name)', d7h1: 'Put a comma between the two names.', d7h2: 'bay, ok := bays[name]', d8h1: 'Make an error with errors.New.', d8h2: 'return errors.New("too heavy")',
      d9h1: 'Change only the func line.', d9h2: 'func (d *Drone) Charge() {', d10h1: 'Write it the same way as the one for Bird.', d10h2: 'func (d Drone) Fly() string { and then return "buzz"', d11h1: 'Add one word in the first loop.', d11h2: 'go carry(n, done)', d12h1: 'done <- value sends in, and <-done takes out.', d12h2: 'go func() { done <- d.Check() }() and then if <-done { ready++ }',
      wgoempty: 'There is no code yet', wgoload: 'The Go runner did not load. Check your connection and try again', wgoslow: 'The code never stops', wgodead: 'Everyone is waiting. Nobody sends to or takes from the channel', wgolater: 'This game cannot run code like this yet. Try another way',
      wgosyntax: 'Something is missing. Check the parentheses and braces', wgostring: 'The text has no closing "', wgoquote: 'Text needs " and not \'', wgobrace: 'A closing brace is missing', wgoimported: 'This level already imports what you need. Remove the import line', wgocond: 'There is no condition after if', wgopackage: 'The first line must be package main', wgogocall: 'After go, call a function. End it with ()',
      wgounused: 'You made {v} but never used it. Go does not allow leftovers', wgounimport: 'You imported {v} but never used it', wgonopkg: 'This game does not have the package {v} yet', wgonofunc: 'This game has no {v}. Check the spelling and capital letters', wgoneedimport: 'Import "{v}" first', wgoname: 'Go does not know {v}. Check the spelling, or use := for a new variable',
      wgoreturn: 'A value to return is missing', wgotoomany: 'You return more than you promised', wgowhile: 'Go has no while. Use for', wgoopen: 'The opening brace must be on the same line as the statement', wgoshape: 'It must be {n}, but it is {got}', wgoptr: '{v} is only for the real one (*). Remove the *, or pass the real one with &', wgoimpl: '{v} is not a {n} yet, because it has no {got}', wgotype: 'It must be {n}, but you gave {got}', wgomix: 'You cannot use {n} and {got} together', wgocount: 'There are {n} names but {got} values', wgoargs: 'You gave {v} too few or too many values',
      wgoagain: 'This variable already exists. Use = and not :=', wgotwice: 'There are two of {v}', wgobool: 'After if, you need true or false', wgofield: '{got} has no {v}', wgoappend: 'You got a new list but did not keep it', wgoidle: 'This line works out a value but never uses it', wgovoid: '{v} gives nothing back, so you cannot use it as a value', wgoother: 'Go says {v}',
      wgozero: 'You cannot divide by 0', wgorange: 'That position does not exist. The first one is 0', wgonilmap: 'This map is not made yet. Use make first', wgonil: 'This is still nil, so there is nothing to use', wgoclosed: 'This channel is already closed', wgopanic: 'The program stopped: {v}', wgoquiet: 'Nothing has come out yet', wgowrong: '{v} should be {n}, but you got {got}'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, build: build, read: read, compare: compare, count: count, stage: stage, level: function (id) { return LEVELS.filter(function (l) { return l.id === id; })[0]; } };
});
