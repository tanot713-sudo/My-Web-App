/* codespace-node.js — ชุด Node.js ของเกม Homeward: ศูนย์สื่อสารของฐาน · จำลอง Node ในเบราว์เซอร์ (มีแค่ http, fs, fs/promises) · กฎ: docs/rules/codespace.md
   makeNode/compare ไม่แตะ DOM (ใช้ใน codespace-node-worker.js และเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'));
  else root.CodeSpaceNode = factory(root, root.CodeSpace);
})(typeof self !== 'undefined' ? self : this, function (root, C) {
  'use strict';
  /* ไฟล์ในเครื่อง: ชุดที่เห็นบนจอ + อีกชุด (ดาวที่ 2) */
  var DISKS = [
    { 'signal.txt': 'SOS from Kestrel', 'ships.json': '["Kestrel","Vega"]' },
    { 'signal.txt': 'Hello from Orion', 'ships.json': '["Orion"]' }
  ];
  var HTTP = "const http = require('http');\n", FS = "const fs = require('fs');\n", OPEN = 'http.createServer((req, res) => {\n', END = '}).listen(3000);', NF = "    res.statusCode = 404;\n    res.end('not found');\n";
  /* [id, ไฟล์ที่เปิดดูได้, สัญญาณเข้า [ชุดแรก, เพิ่มในชุดที่สอง], โค้ดตั้งต้น, เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว] · สัญญาณ = 'METHOD /ที่อยู่ เนื้อความ' */
  var LEVELS = [
    ['n1', [], [[], []], '', "console.log('online');", ["console.log('|');", 'online'], 'log', 1],
    ['n2', ['signal.txt'], [[], []], FS, FS + "const text = fs.readFileSync('signal.txt', 'utf8');\nconsole.log(text);", ["const text = fs.readFileSync('signal.txt', 'utf8');|", 'console.log(text);|'], 'readFile', 1],
    ['n3', ['signal.txt'], [[], []], FS + "const text = fs.readFileSync('signal.txt', 'utf8');\n", FS + "const text = fs.readFileSync('signal.txt', 'utf8');\nfs.writeFileSync('log.txt', text);", ["fs.writeFileSync('log.txt', |);", 'text'], 'writeFile', 2],
    ['n4', [], [['GET /'], ['GET /']], HTTP + OPEN + '  \n' + END, HTTP + OPEN + "  res.end('Homeward');\n" + END, ["res.end('|');", 'Homeward'], 'server', 2],
    ['n5', [], [['GET /', 'GET /fuel'], ['GET /map']], HTTP + OPEN + "  if () {\n    res.end('80');\n  } else {\n    res.end('Homeward');\n  }\n" + END, HTTP + OPEN + "  if (req.url === '/fuel') {\n    res.end('80');\n  } else {\n    res.end('Homeward');\n  }\n" + END, ['req.url', ' === ', "'/fuel'"], 'req.url', 3],
    ['n6', [], [['GET /', 'GET /moon'], ['GET /sun']], HTTP + OPEN + "  if (req.url === '/') {\n    res.end('Homeward');\n  } else {\n    \n  }\n" + END, HTTP + OPEN + "  if (req.url === '/') {\n    res.end('Homeward');\n  } else {\n" + NF + '  }\n' + END, ['res.statusCode = 404;|', "res.end('not found');|"], '404', 3],
    ['n7', [], [['GET /'], ['GET /']], HTTP + "const ship = { name: 'Homeward', fuel: 80 };\n" + OPEN + '  res.end(ship);\n' + END, HTTP + "const ship = { name: 'Homeward', fuel: 80 };\n" + OPEN + '  res.end(JSON.stringify(ship));\n' + END, ['JSON.stringify(ship)'], 'JSON', 4],
    ['n8', ['signal.txt'], [['GET /'], ['GET /']], HTTP + "const fs = require('fs/promises');\nhttp.createServer(async (req, res) => {\n  const text = fs.readFile('signal.txt', 'utf8');\n  res.end(text);\n" + END, HTTP + "const fs = require('fs/promises');\nhttp.createServer(async (req, res) => {\n  const text = await fs.readFile('signal.txt', 'utf8');\n  res.end(text);\n" + END, ['await '], 'await', 4],
    ['n9', [], [['POST /log landed'], ['POST /log two moons ahead']], HTTP + OPEN + "  let text = '';\n  req.on('data', (part) => {\n    text += part;\n  });\n  req.on('end', () => {\n    \n  });\n" + END, HTTP + OPEN + "  let text = '';\n  req.on('data', (part) => {\n    text += part;\n  });\n  req.on('end', () => {\n    res.statusCode = 201;\n    res.end(text);\n  });\n" + END, ['res.statusCode = 201;|', 'res.end(text);|'], 'POST', 5],
    ['n10', ['ships.json'], [['GET /ships', 'GET /'], ['GET /fuel']], HTTP + "const fs = require('fs/promises');\nhttp.createServer(async (req, res) => {\n  \n" + END, HTTP + "const fs = require('fs/promises');\nhttp.createServer(async (req, res) => {\n  if (req.url === '/ships') {\n    const text = await fs.readFile('ships.json', 'utf8');\n    res.end(text);\n  } else {\n" + NF + '  }\n' + END,
      ["if (req.url === '/ships') {\n  |\n} else {\n  \n}", "const text = await fs.readFile('ships.json', 'utf8');|", 'res.end(text);|', 'res.statusCode = 404;|', "res.end('not found');|"], 'API', 5]
  ].map(function (r, i, all) { return { id: r[0], web: true, node: true, kind: 'node', files: r[1], asks: [r[2][0], r[2][0].concat(r[2][1])], starter: r[3], solution: r[4], keys: r[5], tag: r[6], planet: r[7], par: C.countCommands(r[4]), caret: caret(r[0], r[3]), boss: i === all.length - 1 }; });

  function caret(id, s) { // เคอร์เซอร์เริ่มตรงจุดที่ต้องแก้ → [เริ่ม, จบ]
    var i = id === 'n5' ? s.indexOf('if (') + 4 : id === 'n7' ? s.indexOf('(ship)') + 1 : id === 'n8' ? s.indexOf('fs.readFile') : -1; return i < 0 ? null : [i, id === 'n7' ? i + 4 : i];
  }
  function text(v) { return typeof v === 'string' ? v : v instanceof Error ? String(v) : v && typeof v === 'object' ? JSON.stringify(v) : String(v); }
  function oops(code, msg, v) { var e = new Error(msg); e.code = code; e.v = v; return e; }

  /* Node จำลองหนึ่งเครื่อง: main(require, console, process, module) คือโค้ดผู้เรียน → {logs, saved, replies: [{ask, status, body} | {ask, silent}], listening, error: {code, msg, v, stack}} */
  async function makeNode(main, disk, asks, waitMs) {
    var files = Object.assign({}, disk), out = { logs: [], saved: {}, replies: [], listening: false, error: null }, handler = null, fail = null;
    function read(name) { name = String(name).replace(/^\.\//, ''); if (!(name in files)) throw oops('ENOENT', 'ENOENT: no such file, open ' + name, name); return files[name]; }
    function data(name, enc) { var t = read(name); return enc && (enc === 'utf8' || enc === 'utf-8' || enc.encoding) ? t : { toString: function () { return t; }, raw: true }; }
    function write(name, t) { if (typeof t !== 'string') throw oops('TYPE', 'The "data" argument must be of type string', t && t.then ? 'promise' : typeof t); name = String(name).replace(/^\.\//, ''); files[name] = out.saved[name] = t; }
    var later = { readFile: async function (n, e) { return data(n, e); }, writeFile: async function (n, t) { write(n, t); } };
    var fs = { readFileSync: data, writeFileSync: write, existsSync: function (n) { return n in files; }, promises: later,
      readFile: function (n, e, cb) { cb = cb || e; var r = [null]; try { r.push(data(n, typeof e === 'function' ? null : e)); } catch (x) { r = [x]; } Promise.resolve().then(function () { cb.apply(null, r); }).catch(function (x) { fail = fail || x; }); } };
    var http = { createServer: function (fn) { handler = fn; return { on: function () { return this; }, listen: function () { out.listening = true; var cb = [].slice.call(arguments).pop(); if (typeof cb === 'function') cb(); return this; } }; } };
    var mods = { http: http, fs: fs, 'fs/promises': later };
    function need(name) { var k = String(name).replace(/^node:/, ''); if (!mods[k]) throw oops('MODULE', 'Cannot find module ' + name, name); return mods[k]; }
    var log = function () { out.logs.push([].map.call(arguments, text).join(' ')); };
    function call(ask) {
      return new Promise(function (ok) {
        var m = /^(\S+) (\S+) ?([\s\S]*)$/.exec(ask), on = {}, head = {}, body = '', done = false, r = { ask: ask };
        function end(v) { if (done) return; done = true; clearTimeout(t); ok(Object.assign(r, v)); }
        function err(x) { fail = fail || x; end({ silent: true }); }
        var t = setTimeout(function () { end({ silent: true }); }, waitMs || 400);
        function chunk(v) { if (v == null) return; if (typeof v !== 'string' && !v.raw) throw oops('TYPE', 'The "chunk" argument must be of type string', v.then ? 'promise' : typeof v); body += v; }
        var req = { method: m[1], url: m[2], headers: {}, on: function (k, fn) { on[k] = fn; return req; } };
        var res = { statusCode: 200, setHeader: function (k, v) { head[String(k).toLowerCase()] = v; }, writeHead: function (s, h) { res.statusCode = s; Object.assign(head, h); return res; }, write: chunk, end: function (v) { chunk(v); end({ status: res.statusCode, body: body }); } };
        try { Promise.resolve(handler(req, res)).catch(err); } catch (x) { err(x); return; }
        setTimeout(function () { try { if (on.data && m[3]) { var h = Math.ceil(m[3].length / 2); on.data(m[3].slice(0, h)); on.data(m[3].slice(h)); } if (on.end) on.end(); } catch (x) { err(x); } }, 0); // เนื้อความมาทีละส่วนเหมือนของจริง
      });
    }
    try { main(need, { log: log, error: log, warn: log, info: log }, { env: { PORT: '3000' }, argv: [], exit: function () {} }, { exports: {} }); } catch (x) { fail = x; }
    if (!fail && handler && out.listening) for (var i = 0; i < asks.length && !fail; i++) out.replies.push(await call(asks[i]));
    else if (!fail) await new Promise(function (ok) { setTimeout(ok, 20); });
    if (fail) out.error = { code: fail.code || fail.name || 'Error', msg: String(fail.message || fail), v: fail.v, stack: String(fail.stack || '') };
    return out;
  }

  function same(a, b) { if (a === b) return true; try { return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)) && /^\s*[[{]/.test(a); } catch (e) { return false; } }
  function line(r) { return !r ? '' : r.silent ? '—' : r.status + ' ' + r.body; }
  /* แถวบนจอ: [สัญญาณ/ปลายทาง, ต้องการ, ได้] */
  function rows(want, got) {
    var out = [];
    if (want.logs.length) out.push(['console', want.logs.join('\n'), got && got.logs.join('\n')]);
    Object.keys(want.saved).forEach(function (n) { out.push([n, want.saved[n], got && got.saved[n]]); });
    want.replies.forEach(function (r, i) { out.push([r.ask, line(r), got && line(got.replies[i])]); });
    return out;
  }
  function compare(want, got) { // null = ตรง | {why, v, n, got}
    var bad = null, n, i, a, b;
    if (want.logs.length && want.logs.join('\n') !== got.logs.join('\n')) return got.logs.length ? { why: 'nprint', n: want.logs.join(' '), got: got.logs.join(' ') } : { why: 'nquiet' };
    for (n in want.saved) if (got.saved[n] !== want.saved[n]) return { why: n in got.saved ? 'nsaved' : 'nfile0', v: n };
    if (want.replies.length && !got.listening) return { why: 'nlisten' };
    for (i = 0; !bad && i < want.replies.length; i++) {
      a = want.replies[i]; b = got.replies[i]; n = a.ask.split(' ').slice(0, 2).join(' ');
      if (!b || b.silent) bad = { why: 'nsilent', v: n }; else if (a.status !== b.status) bad = { why: 'nstatus', v: n, n: a.status, got: b.status }; else if (!same(a.body, b.body)) bad = { why: 'nbody', v: n, n: a.body, got: b.body || '""' };
    }
    return bad;
  }
  function explain(e, code) { // error ของโค้ดผู้เรียน → {why, v, line}
    var at = /blob:[^\s)]*?:(\d+)(?::\d+)?\)?(?:\n|$)/.exec(e.stack || ''), ln = e.line || (at ? +at[1] : 0), k, m = e.msg;
    if (ln > String(code).split('\n').length) ln = 0;
    if (e.code === 'ENOENT') return { why: 'nfile', v: e.v, line: ln };
    if (e.code === 'MODULE') return { why: 'nmod', v: e.v, line: ln };
    if (e.code === 'TYPE') return { why: e.v === 'promise' ? 'npromise' : 'ntype', line: ln };
    if ((k = /([^\s:]+) is not defined|find variable: (\S+)/.exec(m))) return { why: 'nname', v: k[1] || k[2], line: ln };
    if ((k = /([\w.]+) is not a function/.exec(m))) return { why: 'ncall', v: k[1], line: ln };
    if (/SyntaxError|Unexpected|Invalid or|missing \)/.test(e.code + m)) return { why: 'nsyntax', line: ln };
    return { why: 'nother', v: m, line: ln };
  }

  var MS = 5000;
  function ask(id, code) { // → {want: [ผล, ผล], got: [ผล, ผล]} | {error}
    return new Promise(function (ok) {
      var w; try { w = new Worker('codespace-node-worker.js'); } catch (e) { ok({ error: { why: 'nload' } }); return; }
      function end(r) { clearTimeout(t); w.terminate(); ok(r); }
      var t = setTimeout(function () { end({ error: { why: 'nslow' } }); }, MS);
      w.onmessage = function (e) { end(e.data); };
      w.onerror = function (e) { e.preventDefault(); end({ error: e.message ? explain({ code: 'SyntaxError', msg: String(e.message), line: e.lineno }, code) : { why: 'nload' } }); };
      w.postMessage({ level: id, code: code });
    });
  }

  var SHIPS = '<svg class="sq-gift sq-ships" viewBox="0 0 220 70" aria-hidden="true">' + [[8, 26, 1], [78, 4, .8], [142, 24, .9]].map(function (p, i) { return '<g transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')"><path d="M4 22Q26 0 66 14Q74 18 66 24Q30 38 4 22Z" class="f-hull"/><path d="M18 26L6 42 38 30Z" class="' + (i % 2 ? 'f-jade' : 'f-gold') + '"/><path d="M42 12Q54 10 60 16L46 20Z" class="f-dark"/><circle cx="3" cy="22" r="5" class="f-err"/></g>'; }).join('') + '</svg>';
  function stage(host, lv) {
    var want = null, first = ask(lv.id, null).then(function (r) { want = r.want ? r.want[0] : null; });
    function sheet(got) { // ตารางสัญญาณ: ต้องการอะไร ได้อะไร
      var en = root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th', t = TEXT[en], rs = want ? rows(want, got) : [];
      return { cols: [t.nask, t.nwant].concat(got ? [t.ngot] : []), rows: rs.map(function (r) { return got ? [r[0], r[1], r[2] || '—'] : r.slice(0, 2); }), marks: got && rs.map(function (r) { return same(r[1].replace(/^\d+ /, ''), String(r[2] || '').replace(/^\d+ /, '')) && r[1].slice(0, 3) === String(r[2] || '').slice(0, 3) ? 'good' : 'bad'; }) };
    }
    return root.CodeSpaceScreen(host, {
      pages: ['center'].concat(lv.files), label: function (n) { return n === 'center' ? TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].nask : n; }, page: function (n) { return n === 'center' ? sheet() : { text: DISKS[0][n] }; }, out: TEXT, outKey: 'nresult', noneKey: 'nnone', gift: lv.boss ? SHIPS : '', ready: first,
      /* → ดาว: 1 ตอบถูกทุกสัญญาณ / 2 ถูกกับไฟล์และสัญญาณอีกชุด / 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'nempty' } };
        var r = await ask(lv.id, code); if (r.error) return { pass: false, stars: 0, commands: n, bad: r.error };
        want = r.want[0]; var g = r.got[0], bad = g.error ? explain(g.error, code) : compare(want, g), wide = !bad && !r.got[1].error && !compare(r.want[1], r.got[1]);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: g.error && !g.replies.length ? null : sheet(g) };
      }
    });
  }

  var TEXT = {
    th: {
      setnode: 'Node.js', nresult: 'ผลลัพธ์', nnone: 'กำลังต่อสัญญาณ', nask: 'สัญญาณ', nwant: 'ต้องตอบ', ngot: 'ได้', gReply: 'ตรงทุกแถว', gOther: 'ใช้กับข้อมูลอื่นได้', winNode: 'กองยานหาฐานเจอแล้ว',
      n1: 'เปิดเครื่อง', n2: 'อ่านข้อความเก่า', n3: 'จดลงบันทึก', n4: 'รับสายแรก', n5: 'ถามอะไรตอบอย่างนั้น', n6: 'ไม่มีที่อยู่นี้', n7: 'ส่งข้อมูลเป็นชุด', n8: 'รอไฟล์ก่อนตอบ', n9: 'รับรายงาน', n10: 'เรียกกองยานกลับบ้าน',
      n1b: 'ศูนย์สื่อสารดับอยู่ Node.js คือ JavaScript ที่รันบนเครื่องของฐาน ไม่ใช่ในหน้าเว็บ ลองให้เครื่องพิมพ์ `online` ออกมาด้วย `console.log`',
      n2b: 'มีข้อความค้างอยู่ในไฟล์ `signal.txt` เครื่องมืออ่านไฟล์ชื่อ `fs` เปิดมาให้แล้วด้วย `require` อ่านไฟล์แล้วพิมพ์ออกมา',
      n3b: 'ข้อความสำคัญต้องเก็บไว้ เขียน `text` ลงไฟล์ใหม่ชื่อ `log.txt` ด้วย `fs.writeFileSync`',
      n4b: 'มียานเรียกเข้ามา โค้ดในปีกกาจะทำงานทุกครั้งที่มีสัญญาณ `req` คือสิ่งที่เขาถาม `res` คือคำตอบของเรา ตอบว่า `Homeward`',
      n5b: 'แต่ละสัญญาณมีที่อยู่บอกว่าถามอะไร ดูได้จาก `req.url` ถ้าเป็น `/fuel` ให้ตอบ 80 เติมเงื่อนไขในวงเล็บของ `if`',
      n6b: 'ยานบางลำถามหาที่ที่เราไม่มี ใน `else` ให้ตั้งรหัสเป็น `404` แล้วตอบ `not found`',
      n7b: 'ยานขอข้อมูลทั้งชุด แต่ `res.end` ส่งได้เฉพาะข้อความ แปลงของใน `ship` เป็นข้อความด้วย `JSON.stringify`',
      n8b: 'เครื่องตอบไปก่อนอ่านไฟล์เสร็จ การอ่านไฟล์ใช้เวลา ใส่ `await` ไว้หน้า `fs.readFile` เพื่อรอให้เสร็จก่อน',
      n9b: '`POST` คือยานส่งข้อมูลมาให้เรา ข้อความมาเป็นท่อนๆ ต่อไว้ใน `text` ให้แล้ว พอครบ ให้ตั้งรหัส `201` แล้วส่ง `text` กลับไปยืนยัน',
      n10b: 'กองยานรออยู่ ถ้าถาม `/ships` ให้อ่าน `ships.json` แล้วส่งกลับ ถ้าถามอย่างอื่นตอบ `404` กับ `not found`',
      n1h1: 'ข้อความต้องอยู่ในเครื่องหมายคำพูด', n1h2: "console.log('online');",
      n2h1: 'อ่านเก็บไว้ในตัวแปรก่อน แล้วค่อยพิมพ์ตัวแปรนั้น', n2h2: "const text = fs.readFileSync('signal.txt', 'utf8'); แล้ว console.log(text);",
      n3h1: 'บอกชื่อไฟล์ก่อน แล้วตามด้วยสิ่งที่จะเขียน', n3h2: "fs.writeFileSync('log.txt', text);",
      n4h1: 'ใช้ res.end ในปีกกา', n4h2: "res.end('Homeward');",
      n5h1: 'เทียบว่าเท่ากันใช้ ===', n5h2: "if (req.url === '/fuel')",
      n6h1: 'ตั้ง res.statusCode ก่อน แล้วค่อย res.end', n6h2: "res.statusCode = 404; แล้ว res.end('not found');",
      n7h1: 'ครอบ ship ด้วย JSON.stringify( )', n7h2: 'res.end(JSON.stringify(ship));',
      n8h1: 'await อยู่หลังเครื่องหมาย =', n8h2: "const text = await fs.readFile('signal.txt', 'utf8');",
      n9h1: 'เขียนใน req.on(\'end\') เพราะตอนนั้นข้อความมาครบแล้ว', n9h2: 'res.statusCode = 201; แล้ว res.end(text);',
      n10h1: 'รวมด่าน 6 กับด่าน 8 เข้าด้วยกัน', n10h2: "ใน if อ่านไฟล์ด้วย await แล้ว res.end(text) ส่วนใน else ตั้ง 404 แล้ว res.end('not found')",
      wnempty: 'ยังไม่มีคำสั่ง', wnload: 'เปิดเครื่องไม่ได้ ลองโหลดหน้าใหม่', wnslow: 'โค้ดวนไม่หยุด', wnsyntax: 'เขียนไม่ครบ ลองดูวงเล็บ ปีกกา และเครื่องหมายคำพูด', wnname: 'ไม่รู้จัก {v} ลองดูตัวสะกดหรือดูว่าสร้างไว้แล้วหรือยัง', wncall: 'ไม่มีคำสั่ง {v} ลองดูตัวสะกด', wnfile: 'ไม่มีไฟล์ {v} ในเครื่อง', wnmod: 'ไม่มีเครื่องมือชื่อ {v}', wnother: 'Node.js บอกว่า {v}',
      wntype: 'ส่งได้เฉพาะข้อความ ลองแปลงด้วย JSON.stringify', wnpromise: 'ไฟล์ยังอ่านไม่เสร็จ ต้องใส่ await ก่อน', wnquiet: 'ยังไม่มีอะไรพิมพ์ออกมา', wnprint: 'พิมพ์ {got} แต่ต้องเป็น {n}', wnfile0: 'ยังไม่มีไฟล์ {v}', wnsaved: 'ข้อความใน {v} ยังไม่ตรง', wnlisten: 'เครื่องยังไม่เปิดรับสัญญาณ ต้องมี .listen(3000)',
      wnsilent: '{v} ยังไม่ได้คำตอบ ต้องจบด้วย res.end', wnstatus: '{v} ต้องได้รหัส {n} ตอนนี้ได้ {got}', wnbody: '{v} ต้องได้ {n} ตอนนี้ได้ {got}'
    },
    en: {
      setnode: 'Node.js', nresult: 'Result', nnone: 'Connecting', nask: 'Signal', nwant: 'Expected', ngot: 'You sent', gReply: 'Every row matches', gOther: 'Works with other data', winNode: 'The fleet found the base',
      n1: 'Power on', n2: 'Read the old message', n3: 'Write it down', n4: 'The first call', n5: 'Answer what they ask', n6: 'No such place', n7: 'Send a set of data', n8: 'Wait for the file', n9: 'Take a report', n10: 'Call the fleet home',
      n1b: 'The comms center is off. Node.js is JavaScript that runs on the base computer instead of in a web page. Make it print `online` with `console.log`.',
      n2b: 'An old message is waiting in `signal.txt`. The tool for files is `fs`, already opened with `require`. Read the file and print it.',
      n3b: 'Important messages must be kept. Write `text` to a new file called `log.txt` with `fs.writeFileSync`.',
      n4b: 'A ship is calling. The code in the braces runs each time a signal arrives. `req` is what they ask and `res` is our answer. Answer `Homeward`.',
      n5b: 'Each signal has an address that says what it asks for, found in `req.url`. If it is `/fuel`, answer 80. Fill in the condition of the `if`.',
      n6b: 'Some ships ask for places we do not have. In the `else`, set the status code to `404` and answer `not found`.',
      n7b: 'A ship wants the whole set of data, but `res.end` can only send text. Turn `ship` into text with `JSON.stringify`.',
      n8b: 'The computer answers before the file is ready, because reading takes time. Put `await` in front of `fs.readFile` to wait for it.',
      n9b: '`POST` means a ship is sending data to us. It arrives in parts, and `text` already collects them. When it is complete, set the status code to `201` and send `text` back.',
      n10b: 'The fleet is waiting. If they ask for `/ships`, read `ships.json` and send it. For anything else, answer `404` and `not found`.',
      n1h1: 'Text goes inside quote marks.', n1h2: "console.log('online');",
      n2h1: 'Keep the text in a variable first, then print the variable.', n2h2: "const text = fs.readFileSync('signal.txt', 'utf8'); then console.log(text);",
      n3h1: 'Give the file name first, then what to write.', n3h2: "fs.writeFileSync('log.txt', text);",
      n4h1: 'Use res.end inside the braces.', n4h2: "res.end('Homeward');",
      n5h1: 'Use === to check that two things are equal.', n5h2: "if (req.url === '/fuel')",
      n6h1: 'Set res.statusCode first, then use res.end.', n6h2: "res.statusCode = 404; then res.end('not found');",
      n7h1: 'Wrap ship in JSON.stringify( ).', n7h2: 'res.end(JSON.stringify(ship));',
      n8h1: 'await goes right after the = sign.', n8h2: "const text = await fs.readFile('signal.txt', 'utf8');",
      n9h1: "Write inside req.on('end'), because the text is complete by then.", n9h2: 'res.statusCode = 201; then res.end(text);',
      n10h1: 'Put levels 6 and 8 together.', n10h2: "In the if, read the file with await and use res.end(text). In the else, set 404 and use res.end('not found').",
      wnempty: 'There is no code yet.', wnload: 'The computer could not start. Try reloading the page.', wnslow: 'The code never stops.', wnsyntax: 'Something is missing. Check the brackets, braces and quote marks.', wnname: '{v} is not known. Check the spelling, or whether you created it.', wncall: 'There is no command {v}. Check the spelling.', wnfile: 'There is no file called {v}.', wnmod: 'There is no tool called {v}.', wnother: 'Node.js says: {v}',
      wntype: 'Only text can be sent. Try JSON.stringify.', wnpromise: 'The file is not ready yet. Add await first.', wnquiet: 'Nothing was printed.', wnprint: 'It printed {got}, but it should be {n}.', wnfile0: 'There is no {v} yet.', wnsaved: 'The text in {v} is not right yet.', wnlisten: 'The computer is not taking signals. It needs .listen(3000).',
      wnsilent: '{v} got no answer. Finish with res.end.', wnstatus: '{v} should get status {n}. It got {got}.', wnbody: '{v} should get {n}. It got {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, DISKS: DISKS, TEXT: TEXT, level: level, makeNode: makeNode, compare: compare, explain: explain, stage: stage };
});
