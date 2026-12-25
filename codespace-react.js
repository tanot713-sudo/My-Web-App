/* codespace-react.js — ชุด React ของเกม Homeward: แผงควบคุมยาน · React ตัวจริง (vendor/react) ใน Worker แปลง JSX ด้วย vendor/typescript · กฎ: docs/rules/codespace.md
   room/judge/compare ไม่แตะหน้าเว็บ (ใช้ใน codespace-react-worker.js และเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-core.js'));
  else root.CodeSpaceReact = factory(root, root.CodeSpace);
})(typeof self !== 'undefined' ? self : this, function (root, C) {
  'use strict';
  var USE = "import { useState } from 'react';\n", APP = 'export default function App() {\n', DIV = '  return (\n    <div>\n', END = '    </div>\n  );\n}';
  /* [id, โค้ดตั้งต้น (¦ = เคอร์เซอร์), เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว, {vary: [ข้อความในโค้ด, เปลี่ยนเป็น] ข้อมูลอีกชุด, acts: [ชุดแรก, ชุดที่สอง] สิ่งที่ลองทำกับแผง, must: คำที่ต้องมี → เหตุผล}]
     สิ่งที่ลองทำ = 'กด' (ปุ่มแรก) หรือข้อความที่พิมพ์ลงช่องแรก */
  var LEVELS = [
    ['x1', APP + '  return ¦;\n}', APP + '  return <h1>Homeward</h1>;\n}', ['<h1>|</h1>', 'Homeward'], '<h1>', 1, {}],
    ['x2', APP + '  const fuel = 80;\n  return <p>¦</p>;\n}', APP + '  const fuel = 80;\n  return <p>Fuel {fuel}</p>;\n}', ['Fuel ', '{fuel}'], '{ }', 1, { vary: ['fuel = 80', 'fuel = 35'] }],
    ['x3', 'function Lamp() {\n  return <b>ON</b>;\n}\n' + APP + DIV + '      ¦\n' + END, 'function Lamp() {\n  return <b>ON</b>;\n}\n' + APP + DIV + '      <Lamp />\n      <Lamp />\n      <Lamp />\n' + END, ['<Lamp />|'], '<Lamp />', 2, { vary: ['>ON<', '>OK<'] }],
    ['x4', 'function Gauge({ name, value }) {\n  return ¦;\n}\n' + APP + DIV + '      <Gauge name="Fuel" value={80} />\n      <Gauge name="Air" value={95} />\n' + END, 'function Gauge({ name, value }) {\n  return <p>{name} {value}</p>;\n}\n' + APP + DIV + '      <Gauge name="Fuel" value={80} />\n      <Gauge name="Air" value={95} />\n' + END, ['<p>|</p>', '{name}', ' {value}'], 'props', 2, { vary: ['value={95}', 'value={40}'] }],
    ['x5', "const ships = ['Vega', 'Orion', 'Lyra'];\n" + APP + '  return (\n    <ul>\n      ¦\n    </ul>\n  );\n}', "const ships = ['Vega', 'Orion', 'Lyra'];\n" + APP + '  return (\n    <ul>\n      {ships.map((ship) => <li key={ship}>{ship}</li>)}\n    </ul>\n  );\n}', ['{ships.map((ship) => |)}', '<li key={ship}>|</li>', '{ship}'], '.map()', 3, { vary: ["'Lyra'", "'Nova', 'Io'"], must: 'key=' }],
    ['x6', APP + '  const fuel = 15;\n' + DIV + '      <p>Fuel {fuel}</p>\n      ¦\n' + END, APP + '  const fuel = 15;\n' + DIV + '      <p>Fuel {fuel}</p>\n      {fuel < 20 && <b>Low fuel</b>}\n' + END, ['{fuel < 20 && |}', '<b>|</b>', 'Low fuel'], '&&', 3, { vary: ['fuel = 15', 'fuel = 60'] }],
    ['x7', USE + APP + '  const [n, setN] = useState(0);\n  return <button¦>Boost {n}</button>;\n}', USE + APP + '  const [n, setN] = useState(0);\n  return <button onClick={() => setN(n + 1)}>Boost {n}</button>;\n}', [' onClick={|}', '() => ', 'setN(n + 1)'], 'onClick', 4, { acts: [['tap', 'tap'], ['tap', 'tap', 'tap']] }],
    ['x8', USE + APP + "  ¦\n  return <button onClick={() => setOn(!on)}>{on ? 'ON' : 'OFF'}</button>;\n}", USE + APP + "  const [on, setOn] = useState(false);\n  return <button onClick={() => setOn(!on)}>{on ? 'ON' : 'OFF'}</button>;\n}", ['const [on, setOn] = |;', 'useState(false)'], 'useState', 4, { acts: [['tap'], ['tap', 'tap']] }],
    ['x9', USE + APP + "  const [name, setName] = useState('');\n" + DIV + '      <input ¦/>\n      <p>Hello {name}</p>\n' + END, USE + APP + "  const [name, setName] = useState('');\n" + DIV + '      <input value={name} onChange={(e) => setName(e.target.value)} />\n      <p>Hello {name}</p>\n' + END, ['value={name} ', 'onChange={|} ', '(e) => setName(e.target.value)'], 'onChange', 5, { acts: [['Mia'], ['Bolt', 'Nibs']] }],
    ['x10', USE + APP + "  const [text, setText] = useState('');\n  const [items, setItems] = useState(['Water']);\n  function add() {\n    ¦\n  }\n" + DIV + '      <input value={text} onChange={(e) => setText(e.target.value)} />\n      <button onClick={add}>Add</button>\n      <ul>\n        \n      </ul>\n' + END,
      USE + APP + "  const [text, setText] = useState('');\n  const [items, setItems] = useState(['Water']);\n  function add() {\n    setItems([...items, text]);\n    setText('');\n  }\n" + DIV + '      <input value={text} onChange={(e) => setText(e.target.value)} />\n      <button onClick={add}>Add</button>\n      <ul>\n        {items.map((item) => <li key={item}>{item}</li>)}\n      </ul>\n' + END,
      ['setItems([...items, text]);|', "setText('');|", '{items.map((item) => <li key={item}>{item}</li>)}'], 'app', 5, { acts: [['Map', 'tap'], ['Rope', 'tap', 'Tent', 'tap']], must: 'key=' }]
  ].map(function (r, i, all) { var at = r[1].indexOf('¦'), o = r[6]; return { id: r[0], web: true, react: true, kind: 'react', starter: r[1].replace('¦', ''), solution: r[2], keys: r[3], tag: r[4], planet: r[5], vary: o.vary || null, acts: o.acts || [[], []], must: o.must || '', par: C.countCommands(r[2]), caret: [at, at], boss: i === all.length - 1 }; });

  /* แปลง JSX แล้ววาดด้วย React ตัวจริง → {look() = ผังจอ, act(ลำดับชิ้น, 'click'|'input', ค่า), close(), error} */
  function room(g, open, code) {
    var ts = g.ts, box = open(), tie, me = { error: null }, all = [], mod = { exports: {} }, out;
    function safe(fn) { if (me.error) return; try { fn(); } catch (e) { me.error = explain(e); } }
    out = ts.transpileModule(code, { fileName: 'App.tsx', reportDiagnostics: true, compilerOptions: { jsx: 2, target: 7, module: 1 } });
    me.look = function () { var t = box.tree(); all = t.all; return t.kids; };
    me.find = function (name) { me.look(); for (var i = 0; i < all.length; i++) if (all[i].localName === name) return i; return -1; };
    me.act = function (i, type, value) { var n = all[i]; if (!n || n.disabled) return; if (type === 'input') n.value = value; safe(function () { g.ReactDOM.flushSync(function () { box.fire(n, type); }); }); };
    me.close = function () { try { if (tie) tie.unmount(); } catch (e) { /* โค้ดผู้เรียนพังตอนปิด: ทิ้งได้ */ } };
    if (out.diagnostics.length) { var d = out.diagnostics[0]; me.error = { why: d.code === 17008 || d.code === 17002 || d.code === 17014 ? 'xclose' : d.code === 2657 ? 'xone' : 'xsyntax', line: d.file.getLineAndCharacterOfPosition(d.start).line + 1 }; return me; }
    safe(function () {
      new Function('require', 'module', 'exports', 'React', out.outputText)(function (k) { if (k !== 'react') { var e = new Error(k); e.mod = k; throw e; } return g.React; }, mod, mod.exports, g.React);
      var App = mod.exports.default; if (typeof App !== 'function') { me.error = { why: 'xapp' }; return; }
      tie = g.ReactDOM.createRoot(box.box); g.ReactDOM.flushSync(function () { tie.render(g.React.createElement(App)); });
    });
    return me;
  }
  function explain(e) {
    var m = String(e && e.message || e), k, r = +(/error #(\d+)/.exec(m) || [])[1];
    if (e && e.mod) return { why: 'xmod', v: e.mod };
    if (r === 301 || r === 185) return { why: 'xloop' }; if (r === 31) return { why: 'xobj' }; if (r === 130) return { why: 'xpart' }; if (r === 137) return { why: 'xsyntax' };
    if ((k = /([^\s:]+) is not defined|find variable: (\S+)/.exec(m))) return { why: 'xname', v: k[1] || k[2] };
    if ((k = /([\w.]+)\)? is not a function/.exec(m))) return { why: 'xcall', v: k[1].replace(/^react_\d\./, '') };
    return { why: 'xother', v: m.slice(0, 120) };
  }
  function play(g, open, code, acts) { // ทำทีละอย่างแล้วเก็บผังจอทุกขั้น → {shots, error, miss}
    var r = room(g, open, code), shots = [], i, name, at; if (!r.error) shots.push(r.look());
    for (i = 0; i < acts.length && !r.error; i++) { name = acts[i] === 'tap' ? 'button' : 'input'; at = r.find(name); if (at < 0) break; r.act(at, acts[i] === 'tap' ? 'click' : 'input', acts[i]); if (!r.error) shots.push(r.look()); }
    r.close(); return { shots: shots, error: r.error };
  }
  function judge(g, open, lv, code) { // สองรอบ: รอบที่สองเปลี่ยนข้อมูลและสิ่งที่ลองทำ
    return { runs: [0, 1].map(function (i) { function swap(c) { return i && lv.vary ? String(c).replace(lv.vary[0], function () { return lv.vary[1]; }) : c; } return { want: play(g, open, swap(lv.solution), lv.acts[i]), got: play(g, open, swap(code), lv.acts[i]) }; }) };
  }
  function flat(kids, out) { kids.forEach(function (k) { if (typeof k === 'string') { if (k.trim()) out.push(['', k.trim()]); } else { out.push(['<' + k.tag + '>', k.tag === 'input' ? k.value : null]); flat(k.kids, out); } }); return out; }
  function compare(lv, run, code) { // null = ตรง | {why, v, n, got, act}
    if (run.got.error) return run.got.error;
    var i, a, b, j, act, bad; if (lv.must && String(code).indexOf(lv.must) < 0 && /\.map\(/.test(code)) return { why: 'xkey' };
    for (i = 0; i < run.want.shots.length; i++) {
      a = flat(run.want.shots[i], []); b = flat(run.got.shots[i] || [], []); if (JSON.stringify(a) === JSON.stringify(b)) continue;
      act = i ? lv.acts[0][i - 1] || '' : ''; if (i && !run.got.shots[i]) return { why: 'xnone', v: act === 'tap' ? '<button>' : '<input>' };
      if (!b.length) return { why: 'xblank' };
      for (j = 0; j < a.length && b[j] && JSON.stringify(a[j]) === JSON.stringify(b[j]);) j++;
      if (i && !run.got.shots.slice(0, i).some(function (s) { return JSON.stringify(s) !== JSON.stringify(run.got.shots[i]); })) return { why: act === 'tap' ? 'xdead' : 'xmute', v: act };
      bad = !b[j] ? { why: 'xless', v: a[j][0] || a[j][1] } : !a[j] ? { why: 'xmore', v: b[j][0] || b[j][1] } : a[j][0] !== b[j][0] ? { why: 'xtag', n: a[j][0] || a[j][1], got: b[j][0] || b[j][1] } : { why: a[j][0] ? 'xfield' : 'xtext', n: a[j][1] || '""', got: b[j][1] || '""' };
      return bad;
    }
    return null;
  }

  /* Worker ตัวเดียวใช้ซ้ำ (ตัวแปลงกับ React โหลดครั้งเดียว) · โค้ดวนไม่หยุด = ปิดแล้วเปิดใหม่ */
  var w = null, seq = 0, jobs = {}, MS = 5000, LOAD = 60000;
  function stop(why) { if (w) w.terminate(); w = null; Object.keys(jobs).forEach(function (k) { jobs[k]({ error: { why: why } }); }); }
  function ask(msg) {
    return new Promise(function (ok) {
      var n = ++seq, t; function arm(ms, why) { clearTimeout(t); t = setTimeout(function () { stop(why); }, ms); }
      if (!w) {
        try { w = new Worker('codespace-react-worker.js'); } catch (e) { ok({ error: { why: 'xload' } }); return; }
        w.onmessage = function (e) { var j = jobs[e.data.n]; if (j) { if (e.data.ready) j.arm(); else j(e.data); } };
        w.onerror = function (e) { e.preventDefault(); stop('xload'); };
      }
      jobs[n] = function (r) { clearTimeout(t); delete jobs[n]; ok(r); }; jobs[n].arm = function () { arm(MS, 'xslow'); };
      arm(LOAD, 'xload'); w.postMessage(Object.assign({ n: n }, msg));
    });
  }

  var LOOK = ':host{display:block;padding:14px 12px;font:500 17px/1.5 var(--ome-font);color:var(--sp-screen)}h1{margin:0;font-size:28px;line-height:1.3;color:var(--game-gold)}p{margin:0 0 8px}ul{margin:10px 0 0;padding:0;list-style:none}li{padding:8px 0;border-top:1px solid var(--sp-screen-hi)}b{display:inline-block;margin:0 8px 8px 0;padding:4px 14px;border-radius:12px;background:var(--sp-screen-hi);color:var(--sp-screen-key)}' +
    'button{min-height:44px;margin:0 0 8px;padding:0 20px;border:0;border-radius:14px;background:var(--game-gold);color:var(--sp-dark);font:700 17px/1.4 var(--ome-font);cursor:pointer}button:active{transform:translateY(2px)}button:disabled{opacity:.5}input{display:block;box-sizing:border-box;width:min(100%,260px);min-height:44px;margin:0 0 10px;padding:0 14px;border:2px solid var(--sp-screen-key);border-radius:14px;background:none;color:inherit;font:500 17px/1.4 var(--ome-font)}:focus-visible{outline:3px solid var(--game-gold);outline-offset:2px}';
  var SAFE = /^(h[1-6]|p|div|span|b|i|em|strong|small|ul|ol|li|button|input|label|section|main|header|footer|article|nav|table|thead|tbody|tr|td|th|hr|br)$/;
  /* จอที่กดได้: วาดผังจาก Worker ด้วยแท็กที่อนุญาต ไม่พาแอตทริบิวต์มา (นอกจาก placeholder/disabled) · แก้ของเดิมในที่ ช่องที่กำลังพิมพ์จึงไม่หลุดโฟกัส */
  function live(which, lv, code) {
    var doc = root.document, host = doc.createElement('div'), sh = host.attachShadow({ mode: 'open' }), css = doc.createElement('style'), box = doc.createElement('div'); css.textContent = LOOK; sh.append(css, box); host.className = 'rx';
    function put(into, kids) {
      kids.forEach(function (k, i) {
        var n = into.childNodes[i], tag = typeof k === 'string' ? '' : SAFE.test(k.tag) ? k.tag : 'span';
        if (!n || (tag ? n.localName !== tag : n.nodeType !== 3)) { var fresh = tag ? doc.createElement(tag) : doc.createTextNode(''); if (n) into.replaceChild(fresh, n); else into.append(fresh); n = fresh; if (tag === 'button') n.type = 'button'; if (tag === 'input') { n.setAttribute('aria-label', 'input'); n.autocomplete = 'off'; } }
        if (!tag) { if (n.data !== k) n.data = k; return; }
        n.i = k.i; if ('disabled' in k.attrs !== n.hasAttribute('disabled')) n.toggleAttribute('disabled'); if (tag === 'input') { n.placeholder = k.attrs.placeholder || ''; if (n.value !== k.value) n.value = k.value; return; } put(n, k.kids);
      });
      while (into.childNodes.length > kids.length) into.lastChild.remove();
    }
    function start() { return ask({ live: which, level: lv.id, code: code }).then(function (r) { if (r.kids) put(box, r.kids); }); }
    function tap(e) { var n = e.composedPath()[0]; while (n && n.i == null && n !== box) n = n.parentNode; if (!n || n.i == null) return; ask({ tap: which, i: n.i, type: e.type, value: n.value }).then(function (r) { if (r.kids) put(box, r.kids); else start(); }); }
    sh.addEventListener('click', tap); sh.addEventListener('input', tap); host.start = start; return host;
  }

  var PANEL = '<svg class="sq-gift ts-stamp" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="60" rx="54" ry="21" class="rx-o"/><ellipse cx="60" cy="60" rx="54" ry="21" class="rx-o" transform="rotate(60 60 60)"/><ellipse cx="60" cy="60" rx="54" ry="21" class="rx-o" transform="rotate(120 60 60)"/><circle cx="60" cy="60" r="10" class="f-gold"/></svg>';
  function stage(host, lv) {
    var goal = live('want', lv, lv.solution); goal.start();
    return root.CodeSpaceScreen(host, {
      pages: ['goal'], label: function () { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].xgoal; }, page: function () { return { node: goal }; }, out: TEXT, outKey: 'xmine', gift: lv.boss ? PANEL : '',
      /* ดาว: 1 แผงเหมือนเป้าหมายทุกขั้น · 2 ถูกกับข้อมูลอีกชุด · 4 ไม่เกิน par */
      check: async function (code) {
        var n = C.countCommands(code), no = function (bad) { return { pass: false, stars: 0, commands: n, bad: bad }; }; if (!n) return no({ why: 'xempty' });
        var r = await ask({ level: lv.id, code: code }); if (r.error) return no(r.error);
        var bad = compare(lv, r.runs[0], code), mine = null; if (!r.runs[0].got.error) { mine = live('got', lv, code); await mine.start(); }
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (compare(lv, r.runs[1], code) ? 0 : 2) | (n <= lv.par ? 4 : 0), show: mine && { node: mine } };
      }
    });
  }

  var TEXT = {
    th: {
      setreact: 'React', xgoal: 'เป้าหมาย', xmine: 'ของเรา', gPanel: 'แผงเหมือนเป้าหมาย', winReact: 'แผงควบคุมยานใช้งานได้แล้ว',
      x1: 'เปิดจอแผงควบคุม', x2: 'โชว์ค่าจริง', x3: 'ไฟสามดวง', x4: 'หน้าปัดอเนกประสงค์', x5: 'รายชื่อยาน', x6: 'ไฟเตือน', x7: 'ปุ่มเร่งเครื่อง', x8: 'สวิตช์ไฟ', x9: 'ทักทายตามชื่อ', x10: 'รายการของขึ้นยาน',
      x1b: 'React สร้างหน้าเว็บจากฟังก์ชัน `App` ส่งสิ่งที่อยากให้เห็นกลับมา เขียนแท็กลงใน JavaScript ได้เลย ส่ง `<h1>` ที่เขียนว่า `Homeward`',
      x2b: 'ปีกกา `{ }` ในแท็กคือช่องใส่ค่า React จะเอาค่าของตัวแปรมาแสดง ทำให้ขึ้นว่า `Fuel` ตามด้วยค่า `fuel`',
      x3b: '`Lamp` คือชิ้นส่วนที่ทำไว้แล้ว เรียกว่า component ใช้เหมือนแท็กโดยเขียน `<Lamp />` วางไฟสามดวง',
      x4b: 'ชิ้นส่วนเดียวใช้ได้หลายที่ ถ้ารับค่าจากข้างนอก ค่าที่ส่งเข้ามาเรียกว่า props ให้ `Gauge` แสดง `name` กับ `value` ใน `<p>`',
      x5b: 'มียานกี่ลำก็ใช้โค้ดเดิม `.map()` เปลี่ยนชื่อแต่ละชื่อเป็น `<li>` ใส่ `key` ด้วย React จะได้รู้ว่าแถวไหนคือลำไหน',
      x6b: '`&&` แปลว่าถ้าข้างหน้าจริง จึงแสดงของข้างหลัง ถ้าน้ำมันต่ำกว่า `20` ให้มี `<b>` ที่เขียนว่า `Low fuel`',
      x7b: 'ลองกดปุ่มในเป้าหมายดู `n` คือค่าที่ React จำไว้ และ `setN` ใช้เปลี่ยนค่า ใส่ `onClick` ให้เพิ่มทีละหนึ่ง',
      x8b: 'คราวนี้สร้างค่าที่จำเอง `useState` ให้มาสองอย่าง คือค่าตอนนี้กับตัวเปลี่ยน ตั้งชื่อ `on` กับ `setOn` เริ่มที่ `false`',
      x9b: 'ช่องพิมพ์ต้องแสดงค่า `name` และบอก React ทุกครั้งที่พิมพ์ สิ่งที่พิมพ์อยู่ใน `e.target.value`',
      x10b: 'รวมทุกอย่าง กด `Add` แล้วเพิ่ม `text` ต่อท้าย `items` และล้างช่องพิมพ์ จากนั้นแสดงของทุกชิ้นเป็น `<li>` ใน `<ul>`',
      x1h1: 'ใส่ต่อจากคำว่า return', x1h2: 'return <h1>Homeward</h1>;', x2h1: 'คำธรรมดาพิมพ์ได้เลย ตัวแปรต้องอยู่ในปีกกา', x2h2: '<p>Fuel {fuel}</p>', x3h1: 'ชื่อ component ขึ้นต้นด้วยตัวใหญ่ และปิดด้วย />', x3h2: 'เขียน <Lamp /> สามบรรทัด',
      x4h1: 'ใช้ปีกกากับทั้งสองค่า เว้นวรรคตรงกลาง', x4h2: '<p>{name} {value}</p>', x5h1: 'ทั้งคำสั่งอยู่ในปีกกา', x5h2: '{ships.map((ship) => <li key={ship}>{ship}</li>)}', x6h1: 'ทั้งเงื่อนไขและแท็กอยู่ในปีกกาเดียวกัน', x6h2: '{fuel < 20 && <b>Low fuel</b>}',
      x7h1: 'ต้องมี () => ไม่งั้นจะทำทันทีโดยไม่รอให้กด', x7h2: '<button onClick={() => setN(n + 1)}>', x8h1: 'รูปแบบเหมือนด่านที่แล้ว แค่เปลี่ยนชื่อกับค่าเริ่ม', x8h2: 'const [on, setOn] = useState(false);', x9h1: 'ใส่สองอย่างใน input: value กับ onChange', x9h2: '<input value={name} onChange={(e) => setName(e.target.value)} />',
      x10h1: '[...items, text] คือรายการเดิมทั้งหมดบวกของใหม่', x10h2: "setItems([...items, text]); แล้ว setText(''); และใน ul ใช้ items.map แบบด่าน 5",
      wxempty: 'ยังไม่มีโค้ด', wxload: 'โหลด React ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่', wxslow: 'โค้ดวนไม่หยุด', wxsyntax: 'เขียนไม่ครบ ลองดูวงเล็บ ปีกกา และแท็ก', wxclose: 'มีแท็กที่ยังไม่ปิด', wxone: 'ส่งกลับได้ชิ้นเดียว เอาทั้งหมดใส่ใน <div>', wxapp: 'ต้องมี export default function App', wxmod: 'ไม่มี {v} ให้ใช้', wxname: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wxcall: 'ไม่มีคำสั่ง {v}', wxother: 'React บอกว่า: {v}',
      wxloop: 'เปลี่ยนค่าตอนวาดจอ เลยวาดใหม่ไม่จบ ใส่ () => ไว้ข้างหน้า', wxobj: 'แสดงออบเจ็กต์ทั้งก้อนไม่ได้ เลือกมาทีละค่า', wxpart: 'ไม่มีชิ้นส่วนชื่อนี้', wxkey: 'แต่ละแถวต้องมี key', wxblank: 'จอยังว่างอยู่', wxnone: 'ไม่มี {v} ให้ลอง', wxdead: 'กดปุ่มแล้วไม่มีอะไรเปลี่ยน', wxmute: 'พิมพ์ {v} แล้วไม่มีอะไรเปลี่ยน',
      wxless: 'ยังขาด {v}', wxmore: 'มี {v} เกินมา', wxtag: 'ตรงนี้ต้องเป็น {n} แต่ได้ {got}', wxtext: 'ต้องเห็น {n} แต่เห็น {got}', wxfield: 'ในช่องพิมพ์ต้องเป็น {n} แต่เป็น {got}'
    },
    en: {
      setreact: 'React', xgoal: 'Goal', xmine: 'Yours', gPanel: 'The panel matches the goal', winReact: 'The control panel works',
      x1: 'Turn on the panel', x2: 'Show the real value', x3: 'Three lamps', x4: 'One gauge, many uses', x5: 'List the ships', x6: 'Warning light', x7: 'The boost button', x8: 'Light switch', x9: 'Say hello by name', x10: 'The packing list',
      x1b: 'React builds a page from functions. `App` returns what you want to see, and you can write tags right inside JavaScript. Return an `<h1>` that says `Homeward`.',
      x2b: 'Braces `{ }` inside a tag are a slot for a value. React shows what the variable holds. Make it say `Fuel` and then the value of `fuel`.',
      x3b: '`Lamp` is a ready-made part, called a component. Use it like a tag: `<Lamp />`. Put in three lamps.',
      x4b: 'One part can work in many places if it takes values from outside. These are called props. Make `Gauge` show `name` and `value` in a `<p>`.',
      x5b: 'The same code should work for any number of ships. `.map()` turns each name into an `<li>`. Add a `key` so React knows which row is which ship.',
      x6b: '`&&` means: show the second part only if the first is true. If fuel is below `20`, show a `<b>` that says `Low fuel`.',
      x7b: 'Try the button in the goal. `n` is a value React remembers, and `setN` changes it. Add an `onClick` that adds one each time.',
      x8b: 'Now make the memory yourself. `useState` gives you two things: the value now and a way to change it. Call them `on` and `setOn`, and start with `false`.',
      x9b: 'The box should show `name` and tell React each time someone types. What they typed is in `e.target.value`.',
      x10b: 'Put it all together. When `Add` is pressed, add `text` to the end of `items` and clear the box. Then show every item as an `<li>` in the `<ul>`.',
      x1h1: 'Write it after the word return.', x1h2: 'return <h1>Homeward</h1>;', x2h1: 'Plain words can be typed as they are. Variables go in braces.', x2h2: '<p>Fuel {fuel}</p>', x3h1: 'A component name starts with a capital letter and closes with />', x3h2: 'Write <Lamp /> on three lines.',
      x4h1: 'Use braces for both values, with a space between.', x4h2: '<p>{name} {value}</p>', x5h1: 'The whole command goes in braces.', x5h2: '{ships.map((ship) => <li key={ship}>{ship}</li>)}', x6h1: 'The test and the tag share one pair of braces.', x6h2: '{fuel < 20 && <b>Low fuel</b>}',
      x7h1: 'You need () => or it runs right away instead of waiting for a press.', x7h2: '<button onClick={() => setN(n + 1)}>', x8h1: 'Same shape as the last level, with new names and a new start value.', x8h2: 'const [on, setOn] = useState(false);', x9h1: 'The input needs two things: value and onChange.', x9h2: '<input value={name} onChange={(e) => setName(e.target.value)} />',
      x10h1: '[...items, text] is the whole old list plus the new item.', x10h2: "setItems([...items, text]); then setText(''); and in the ul use items.map like level 5.",
      wxempty: 'There is no code yet.', wxload: 'React could not load. Check the internet connection and try again.', wxslow: 'The code never stops.', wxsyntax: 'Something is missing. Check the brackets, braces and tags.', wxclose: 'A tag is not closed.', wxone: 'You can return only one thing. Put it all inside a <div>.', wxapp: 'It needs export default function App.', wxmod: '{v} is not available here.', wxname: '{v} is not known. Check the spelling.', wxcall: 'There is no command {v}.', wxother: 'React says: {v}',
      wxloop: 'The value changes while drawing, so it draws forever. Put () => in front.', wxobj: 'React cannot show a whole object. Pick one value from it.', wxpart: 'There is no part with that name.', wxkey: 'Each row needs a key.', wxblank: 'The panel is still empty.', wxnone: 'There is no {v} to try.', wxdead: 'Pressing the button changes nothing.', wxmute: 'Typing {v} changes nothing.',
      wxless: '{v} is still missing.', wxmore: 'There is an extra {v}.', wxtag: 'This should be {n}, but it is {got}.', wxtext: 'It should say {n}, but it says {got}.', wxfield: 'The box should hold {n}, but it holds {got}.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, room: room, judge: judge, compare: compare, stage: stage };
});
