/* codespace-sh.js — ชุด Linux ของเกม Homeward: ยานร้าง · Bash จำลองในหน่วยความจำ (ไม่แตะเครื่องจริง) · กฎ: docs/rules/codespace.md
   run/judge ไม่แตะ DOM (ใช้ในเทสต์ด้วย) · เพิ่มคำสั่ง = เพิ่มใน CMD ให้ผลตรงกับ bash จริง (เทสต์เทียบทุกครั้ง) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceSh = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  /* ดิสก์ = {ที่อยู่: ข้อความ | null (โฟลเดอร์)} · โฟลเดอร์แม่สร้างให้เอง
     [id, [ดิสก์ที่เห็น, อีกดิสก์ (ดาวที่ 2)], เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว, ต้องอยู่โฟลเดอร์เดียวกับเฉลย] */
  var LOG = ['ok pump\nERROR door\nok fan\nERROR light\nok lift\nERROR pump\n', 'ERROR fan\nok door\nok lift\nERROR engine\n'];
  var LEVELS = [
    ['b1', [{ 'logs/day1.txt': 'We landed.\n', 'map.txt': 'Moon\n', 'note.txt': 'Hello\n' }, { 'cat.txt': 'Nibs\n', 'food': null }], 'ls', ['ls|'], 'ls', 1],
    ['b2', [{ 'logs/day1.txt': 'We landed.\n', 'logs/day2.txt': 'Lights out.\n', 'map.txt': 'Moon\n' }, { 'logs/day9.txt': 'Quiet.\n' }], 'cd logs\nls', ['cd logs|', 'ls|'], 'cd', 1, true],
    ['b3', [{ 'logs/day2.txt': 'Lights out. The cat is safe.\n', 'map.txt': 'Moon\n' }, { 'logs/day2.txt': 'All quiet.\n' }], 'cat logs/day2.txt', ['cat |', 'logs/', 'day2.txt'], 'cat', 2],
    ['b4', [{ 'map.txt': 'Moon to Home\n', 'note.txt': 'Hello\n' }, { 'map.txt': 'Mars to Home\n' }], 'mkdir backup\ncp map.txt backup', ['mkdir backup|', 'cp |', 'map.txt ', 'backup'], 'cp', 2],
    ['b5', [{ 'msg.tmp': 'Come home.\n', 'map.txt': 'Moon\n' }, { 'msg.tmp': 'Wait there.\n' }], 'mv msg.tmp msg.txt', ['mv |', 'msg.tmp ', 'msg.txt'], 'mv', 3],
    ['b6', [{ 'a1.tmp': 'x\n', 'b2.tmp': 'x\n', 'c3.tmp': 'x\n', 'crew.txt': 'Mia\n' }, { 'z9.tmp': 'x\n', 'keep.txt': 'x\n' }], 'rm *.tmp', ['rm |', '*.tmp'], 'rm', 3],
    ['b7', [{ 'log.txt': LOG[0] }, { 'log.txt': LOG[1] }], 'grep ERROR log.txt', ['grep |', 'ERROR ', 'log.txt'], 'grep', 4],
    ['b8', [{ 'log.txt': LOG[0] }, { 'log.txt': LOG[1] }], 'grep ERROR log.txt | wc -l', ['grep ERROR log.txt|', ' | ', 'wc -l'], '|', 4],
    ['b9', [{ 'seen.txt': 'Mia\nBolt\nMia\nNibs\nBolt\n' }, { 'seen.txt': 'Leo\nAna\nLeo\n' }], 'sort seen.txt | uniq > crew.txt', ['sort seen.txt|', ' | ', 'uniq', ' > ', 'crew.txt'], '>', 5],
    ['b10', [{ 'parts.txt': 'pump ok\nvalve bad\nengine ok\nfan ok\n', 'start.sh': 'cat good.txt\necho "engine on"\n' }, { 'parts.txt': 'wing ok\ndoor bad\narm ok\n', 'start.sh': 'cat good.txt\necho "engine on"\n' }], 'grep ok parts.txt | sort > good.txt\nchmod +x start.sh\n./start.sh', ['grep ok parts.txt|', ' | ', 'sort', ' > ', 'good.txt', 'chmod +x start.sh|', './start.sh|'], './', 5]
  ].map(function (r, i, all) { return { id: r[0], web: true, sh: true, kind: 'sh', disks: r[1], starter: '', solution: r[2], keys: r[3], tag: r[4], planet: r[5], stay: !!r[6], par: count(r[2]), boss: i === all.length - 1 }; });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }

  function oops(why, v) { return { why: why, v: v }; }
  /* แยกคำ: คืน {w: ข้อความ, g: มี * นอกคำพูด} หรือ {op} */
  function words(line) {
    var out = [], cur = null, q = '', i, c; function end() { if (cur) out.push(cur); cur = null; }
    for (i = 0; i < line.length; i++) {
      c = line[i];
      if (q) { if (c === q) q = ''; else if (c === '\\' && q === '"' && /["\\$]/.test(line[i + 1] || '')) cur.w += line[++i]; else cur.w += c; }
      else if (c === '"' || c === "'") { q = c; cur = cur || { w: '' }; }
      else if (c === '#' && !cur) break;
      else if (/\s/.test(c)) end();
      else if (/[|>;&]/.test(c)) { end(); if ((c === '>' || c === '&' || c === '|') && line[i + 1] === c) { c += c; i++; } out.push({ op: c }); }
      else { cur = cur || { w: '' }; if (c === '\\' && i + 1 < line.length) c = line[++i]; else if (c === '*' || c === '?') cur.g = true; cur.w += c; }
    }
    if (q) throw oops('bquote'); end(); return out;
  }
  function count(code) { // จำนวนคำสั่ง (คั่นด้วยบรรทัดใหม่ ; && |)
    return String(code).split('\n').reduce(function (n, l) { var ws; try { ws = words(l); } catch (e) { return n + 1; } var has = false; ws.forEach(function (w) { if (w.op && w.op[0] !== '>') has = false; else if (!w.op && !has) { has = true; n++; } }); return n; }, 0);
  }

  function boot(disk) { // → เครื่อง {fs, x: ไฟล์ที่รันได้, cwd}
    var m = { fs: { '': null }, x: {}, cwd: '' }; Object.keys(disk).forEach(function (p) { var a = p.split('/'), i; for (i = 1; i < a.length; i++) m.fs[a.slice(0, i).join('/')] = null; m.fs[p] = disk[p]; }); return m;
  }
  function run(code, m) { // → {m, log: [{cmd, out}], out, error: {why, v, line}}
    m = JSON.parse(JSON.stringify(m)); var log = [], deep = 0;
    function at(p) { // ที่อยู่เต็มจากบ้าน (~ = '')
      if (p === '~' || p.slice(0, 2) === '~/') p = p.slice(1); else if (p[0] === '/') throw oops('bout0', p); else p = m.cwd + '/' + p;
      var o = []; p.split('/').forEach(function (s) { if (s === '..') { if (!o.length) throw oops('bout0', '..'); o.pop(); } else if (s && s !== '.') o.push(s); }); return o.join('/');
    }
    function has(p) { return Object.prototype.hasOwnProperty.call(m.fs, p); }
    function dir(p) { return has(p) && m.fs[p] === null; }
    function up(p) { return p.split('/').slice(0, -1).join('/'); }
    function kids(p) { return Object.keys(m.fs).filter(function (k) { return k && up(k) === p; }).map(function (k) { return k.split('/').pop(); }).sort(); }
    function read(n) { var p = at(n); if (!has(p)) throw oops('bnofile', n); if (dir(p)) throw oops('bisdir', n); return m.fs[p]; }
    function write(n, t) { var p = at(n); if (dir(p)) throw oops('bisdir', n); if (!dir(up(p))) throw oops('bnofile', n); m.fs[p] = t; }
    function glob(w) { // *.tmp ในโฟลเดอร์เดียว
      var cut = w.lastIndexOf('/'), d = cut < 0 ? '' : w.slice(0, cut + 1), re = new RegExp('^' + w.slice(cut + 1).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      var base = at(d || '.'), hit = dir(base) ? kids(base).filter(function (k) { return re.test(k) && (k[0] !== '.' || w[cut + 1] === '.'); }) : []; return hit.length ? hit.map(function (k) { return d + k; }) : [w];
    }
    function opts(a, ok, cmd) { // แยก -ตัวเลือก
      var o = {}, rest = []; a.forEach(function (w) { if (/^-./.test(w)) w.slice(1).split('').forEach(function (c) { if (ok.indexOf(c) < 0) throw oops('bopt', cmd + ' -' + c); o[c] = true; }); else rest.push(w); }); return { o: o, a: rest };
    }
    function need(a, n, cmd) { if (a.length < n) throw oops('barg', cmd); }
    function lines(t) { var a = t.split('\n'); if (a[a.length - 1] === '') a.pop(); return a; }
    function text(a) { return a.length ? a.join('\n') + '\n' : ''; }
    function input(a, pipe, cmd) { if (!a.length) { if (pipe == null) throw oops('barg', cmd); return pipe; } return a.map(read).join(''); }
    function tree(from, to) { Object.keys(m.fs).forEach(function (k) { if (k === from || k.indexOf(from + '/') === 0) { m.fs[to + k.slice(from.length)] = m.fs[k]; if (m.x[k]) m.x[to + k.slice(from.length)] = true; } }); }
    function gone(p) { Object.keys(m.fs).forEach(function (k) { if (k === p || k.indexOf(p + '/') === 0) { delete m.fs[k]; delete m.x[k]; } }); }
    function carry(a, cmd, deepOk) { // cp / mv
      need(a, 2, cmd); var to = a[a.length - 1], t = at(to), into = dir(t); if (a.length > 2 && !into) throw oops('bnotdir', to);
      a.slice(0, -1).forEach(function (n) {
        var p = at(n); if (!has(p)) throw oops('bnofile', n); if (dir(p) && !deepOk) throw oops('brec', n);
        var d = into ? (t ? t + '/' : '') + p.split('/').pop() : t; if (!into && (/\/$/.test(to) || !dir(up(d)))) throw oops('bnofile', to); if (d === p) throw oops('bsame', n); if (dir(p) && d.indexOf(p + '/') === 0) throw oops('bsame', n);
        if (dir(d) !== dir(p) && has(d)) throw oops('bisdir', to); tree(p, d); if (cmd === 'mv') gone(p);
      }); return '';
    }
    function some(t, a, cmd, pipe) { // head / tail
      var n = 10, rest = []; for (var i = 0; i < a.length; i++) { if (a[i] === '-n') n = +a[++i]; else if (/^-n?\d+$/.test(a[i])) n = +a[i].replace(/\D/g, ''); else if (/^-/.test(a[i])) throw oops('bopt', cmd + ' ' + a[i]); else rest.push(a[i]); }
      if (isNaN(n)) throw oops('barg', cmd); var l = lines(input(rest, pipe, cmd)); return text(t ? l.slice(0, n) : n ? l.slice(-n) : []);
    }
    var CMD = {
      ls: function (a) {
        var x = opts(a, 'a1', 'ls'), files = [], dirs = []; if (!x.a.length) x.a = ['.'];
        x.a.forEach(function (n) { var p = at(n); if (!has(p)) throw oops('bnofile', n); (dir(p) ? dirs : files).push(n); });
        var show = function (n) { var k = kids(at(n)); return x.o.a ? ['.', '..'].concat(k) : k.filter(function (f) { return f[0] !== '.'; }); };
        return text(files.sort()) + dirs.sort().map(function (n, i) { return (x.a.length > 1 ? (i || files.length ? '\n' : '') + n + ':\n' : '') + text(show(n)); }).join('');
      },
      cd: function (a) { var n = a[0] || '~', p = at(n); if (!has(p)) throw oops('bnofile', n); if (!dir(p)) throw oops('bnotdir', n); m.cwd = p; return ''; },
      pwd: function () { return '/ship' + (m.cwd ? '/' + m.cwd : '') + '\n'; },
      cat: function (a, pipe) { return input(opts(a, '', 'cat').a, pipe, 'cat'); },
      echo: function (a) { return a.join(' ') + '\n'; },
      mkdir: function (a) { var x = opts(a, 'p', 'mkdir'); need(x.a, 1, 'mkdir'); x.a.forEach(function (n) { var p = at(n); if (has(p)) { if (x.o.p && dir(p)) return; throw oops('bexist', n); } if (x.o.p) p.split('/').forEach(function (s, i, l) { var q = l.slice(0, i + 1).join('/'); if (!has(q)) m.fs[q] = null; }); else if (!dir(up(p))) throw oops('bnofile', n); else m.fs[p] = null; }); return ''; },
      touch: function (a) { need(a, 1, 'touch'); a.forEach(function (n) { if (!has(at(n))) write(n, ''); }); return ''; },
      cp: function (a) { var x = opts(a, 'r', 'cp'); return carry(x.a, 'cp', x.o.r); },
      mv: function (a) { return carry(opts(a, 'f', 'mv').a, 'mv', true); },
      rm: function (a) { var x = opts(a, 'rf', 'rm'); if (!x.o.f) need(x.a, 1, 'rm'); x.a.forEach(function (n) { var p = at(n); if (!has(p)) { if (x.o.f) return; throw oops('bnofile', n); } if (dir(p) && !x.o.r) throw oops('brec', n); if (!p || m.cwd === p || m.cwd.indexOf(p + '/') === 0) throw oops('bsame', n); gone(p); }); return ''; },
      grep: function (a, pipe) {
        var x = opts(a, 'ivcn', 'grep'), re; need(x.a, 1, 'grep'); try { re = new RegExp(x.a[0].replace(/[+?(){}|]/g, '\\$&'), x.o.i ? 'i' : ''); } catch (e) { throw oops('barg', 'grep'); }
        var many = x.a.length > 2, all = x.a.length > 1 ? x.a.slice(1).map(function (n) { return [n, read(n)]; }) : [['', input([], pipe, 'grep')]];
        return all.map(function (f) { var l = lines(f[1]).map(function (s, i) { return [s, i + 1]; }).filter(function (s) { return re.test(s[0]) !== !!x.o.v; }), pre = many ? f[0] + ':' : ''; return x.o.c ? pre + l.length + '\n' : text(l.map(function (s) { return pre + (x.o.n ? s[1] + ':' : '') + s[0]; })); }).join('');
      },
      wc: function (a, pipe) { var x = opts(a, 'l', 'wc'); if (!x.o.l) throw oops('bopt', 'wc'); if (x.a.length > 1) throw oops('barg', 'wc'); return (input(x.a, pipe, 'wc').split('\n').length - 1) + (x.a.length ? ' ' + x.a[0] : '') + '\n'; },
      sort: function (a, pipe) { var x = opts(a, 'rnu', 'sort'), l = lines(input(x.a, pipe, 'sort')).sort(function (p, q) { var d = x.o.n ? (parseFloat(p) || 0) - (parseFloat(q) || 0) : 0; return d || (p < q ? -1 : p > q ? 1 : 0); }); if (x.o.r) l.reverse(); return text(x.o.u ? l.filter(function (s, i) { return s !== l[i - 1]; }) : l); },
      uniq: function (a, pipe) { var x = opts(a, 'c', 'uniq'), o = []; lines(input(x.a, pipe, 'uniq')).forEach(function (s) { var e = o[o.length - 1]; if (e && e[0] === s) e[1]++; else o.push([s, 1]); }); return text(o.map(function (e) { return x.o.c ? ('      ' + e[1]).slice(-7) + ' ' + e[0] : e[0]; })); },
      head: function (a, pipe) { return some(true, a, 'head', pipe); }, tail: function (a, pipe) { return some(false, a, 'tail', pipe); },
      chmod: function (a) { need(a, 2, 'chmod'); if (!/^[ugoa]*[+-]x$/.test(a[0])) throw oops('bopt', 'chmod ' + a[0]); a.slice(1).forEach(function (n) { var p = at(n); if (!has(p)) throw oops('bnofile', n); if (/\+/.test(a[0])) m.x[p] = true; else delete m.x[p]; }); return ''; },
      bash: function (a) { need(a, 1, 'bash'); return script(a[0]); }
    };
    CMD.sh = CMD.bash;
    function script(n) { var t = read(n), o = ''; if (++deep > 5) throw oops('bdeep'); lines(t).forEach(function (l) { o += line(l); }); deep--; return o; }
    function one(ws, pipe) {
      var into = null, a = []; for (var i = 0; i < ws.length; i++) { if (ws[i].op) { if (!ws[i + 1] || ws[i + 1].op) throw oops('bafter', ws[i].op); into = { add: ws[i].op === '>>', to: ws[++i].w }; if (at(into.to) && !dir(up(at(into.to)))) throw oops('bnofile', into.to); if (!into.add || !has(at(into.to))) write(into.to, ''); } else a = a.concat(ws[i].g ? glob(ws[i].w) : [ws[i].w]); }
      if (!a.length) return ''; var c = a[0], o;
      if (/\//.test(c)) { if (!has(at(c))) throw oops('bnofile', c); if (dir(at(c))) throw oops('bisdir', c); if (!m.x[at(c)]) throw oops('bperm', c); o = script(c); }
      else if (!Object.prototype.hasOwnProperty.call(CMD, c)) throw oops(has(at(c)) && !dir(at(c)) ? 'bdot' : 'bcmd', c); else o = CMD[c](a.slice(1), pipe);
      if (into) { write(into.to, (into.add ? m.fs[at(into.to)] : '') + o); return ''; } return o;
    }
    function line(l) {
      var ws = words(l), o = '', pipe = null, cur = [], i; if (!ws.length) return '';
      for (i = 0; i <= ws.length; i++) {
        var op = i < ws.length ? ws[i].op : ';'; if (!op || op[0] === '>') { cur.push(ws[i]); continue; }
        if (op === '&' || op === '||') throw oops('bafter', op); if (!cur.length) { if (i === ws.length && pipe == null) break; throw oops('bafter', i === ws.length ? '|' : op); }
        var r = one(cur, pipe); cur = []; if (op === '|') pipe = r; else { o += r; pipe = null; }
      } return o;
    }
    var err = null, src = String(code).split('\n');
    for (var i = 0; i < src.length && !err; i++) { if (!src[i].trim() || /^\s*#/.test(src[i])) continue; var e = { cmd: src[i].trim(), out: '' }; log.push(e); try { e.out = line(src[i]); } catch (x) { if (!x.why) throw x; err = Object.assign(x, { line: i + 1 }); } }
    return { m: m, log: log, out: log.map(function (e) { return e.out; }).join(''), error: err };
  }

  function judge(lv, want, got, was) { // null = ผ่าน | {why, v}
    var a = want.m.fs, b = got.m.fs, k; if (got.error) return got.error;
    for (k in a) if (!(k in b)) return k in was.fs ? { why: 'bgone', v: k } : { why: 'bmiss', v: k }; else if ((a[k] === null) !== (b[k] === null)) return { why: 'bkind', v: k };
    for (k in b) if (!(k in a)) return { why: k in was.fs ? 'bleft' : 'bextra', v: k };
    for (k in a) if (a[k] !== b[k]) return { why: 'btext', v: k };
    if (want.out && ('\n' + got.out).indexOf('\n' + want.out) < 0) return got.out ? { why: 'bshow' } : { why: 'bquiet' };
    return lv.stay && want.m.cwd !== got.m.cwd ? { why: 'bcwd', v: want.m.cwd || '~' } : null;
  }

  function view(m) { // ต้นไม้ไฟล์
    return Object.keys(m.fs).filter(Boolean).sort(function (a, b) { return a.replace(/\//g, '\0') < b.replace(/\//g, '\0') ? -1 : 1; }).map(function (k) { var n = k.split('/'); return new Array(n.length).join('   ') + n[n.length - 1] + (m.fs[k] === null ? '/' : m.x[k] ? ' *' : ''); }).join('\n');
  }
  var GIFT = '<svg class="sq-gift sq-ships" viewBox="0 0 220 70" aria-hidden="true">' + [30, 100, 170].map(function (x, i) { return '<g transform="translate(' + x + ' ' + (i % 2 ? 4 : 10) + ')"><ellipse cx="0" cy="30" rx="20" ry="26" class="f-ground-lo"/><ellipse cx="0" cy="36" rx="13" ry="18" class="f-hull"/><circle cx="-6" cy="16" r="3.4" class="f-white"/><circle cx="6" cy="16" r="3.4" class="f-white"/><path d="M-5 22h10l-5 7Z" class="f-gold"/><path d="M-14 55h11M3 55h11" stroke-width="5" stroke-linecap="round" class="f-gold s-gold"/></g>'; }).join('') + '</svg>';
  function stage(host, lv) {
    var was = boot(lv.disks[0]);
    return root.CodeSpaceScreen(host, {
      pages: ['files'], label: function () { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].bfiles; }, page: function () { return { text: view(was) }; }, out: TEXT, outKey: 'bterm', noneKey: 'bterm', gift: lv.boss ? GIFT : '',
      /* → ดาว: 1 ผลตรง / 2 ใช้กับยานอีกลำได้ / 4 ไม่เกิน par */
      check: async function (code) {
        var n = count(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: '', key: 'eEmpty' } };
        var g = run(code, was), bad = judge(lv, run(lv.solution, was), g, was), other = boot(lv.disks[1]), wide = !bad && !judge(lv, run(lv.solution, other), run(code, other), other);
        var text = g.log.map(function (e) { return '$ ' + e.cmd + '\n' + e.out; }).join(''), now = view(g.m); if (now !== view(was)) text += '\n' + now;
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: { text: text } };
      }
    });
  }

  var TEXT = {
    th: {
      setsh: 'Linux', bfiles: 'ไฟล์ในยาน', bterm: 'หน้าจอ', gSh: 'ทำตามคำขอครบ', winSh: 'ยานร้างกลับมาบินได้แล้ว',
      b1: 'มีอะไรในยานบ้าง', b2: 'เข้าไปในห้องบันทึก', b3: 'อ่านบันทึกวันที่สอง', b4: 'เก็บสำเนาแผนที่', b5: 'เปลี่ยนชื่อข้อความ', b6: 'กวาดขยะ', b7: 'หาจุดเสีย', b8: 'เสียกี่จุด', b9: 'ใครเคยอยู่ที่นี่', b10: 'ติดเครื่อง',
      b1b: 'เจอยานร้างลำหนึ่ง คอมพิวเตอร์ไม่มีเมาส์ ต้องพิมพ์สั่ง เครื่องแบบนี้คือ Linux ซึ่งเซิร์ฟเวอร์ส่วนใหญ่ใช้ พิมพ์ `ls` เพื่อดูว่ามีไฟล์อะไรบ้าง',
      b2b: 'ชื่อที่ลงท้ายด้วย `/` คือโฟลเดอร์ เข้าไปด้วย `cd logs` แล้วดูว่าข้างในมีอะไร',
      b3b: '`cat` เปิดอ่านไฟล์ ไม่ต้องเข้าไปในโฟลเดอร์ก่อนก็ได้ บอกทางด้วย `/` อ่านไฟล์ `day2.txt` ที่อยู่ใน `logs`',
      b4b: 'แผนที่มีแผ่นเดียว ทำสำเนาไว้ก่อน `mkdir` สร้างโฟลเดอร์ชื่อ `backup` แล้ว `cp` คัดลอก `map.txt` ไปใส่',
      b5b: '`mv` ย้ายไฟล์ และใช้เปลี่ยนชื่อได้ด้วย เปลี่ยน `msg.tmp` เป็น `msg.txt`',
      b6b: '`rm` ลบไฟล์ทันที ไม่มีถังขยะให้กู้คืน `*` แทนชื่ออะไรก็ได้ ลบทุกไฟล์ที่ลงท้ายด้วย `.tmp` แต่อย่าให้โดน `crew.txt`',
      b7b: 'บันทึกเครื่องยาวมาก `grep` ดึงเฉพาะบรรทัดที่มีคำที่ต้องการ หาคำว่า `ERROR` ใน `log.txt`',
      b8b: 'เครื่องหมาย `|` ส่งผลของคำสั่งซ้ายไปให้คำสั่งขวา `wc -l` นับจำนวนบรรทัด ต่อสองคำสั่งนี้เพื่อนับว่ามี `ERROR` กี่บรรทัด',
      b9b: '`uniq` ตัดบรรทัดซ้ำที่อยู่ติดกัน จึงต้อง `sort` เรียงก่อน แล้วใช้ `>` เก็บผลลงไฟล์ ทำรายชื่อจาก `seen.txt` ที่ไม่ซ้ำ เก็บใน `crew.txt`',
      b10b: 'เก็บชิ้นส่วนที่ `ok` เรียงชื่อแล้วใส่ใน `good.txt` จากนั้นอนุญาตให้ `start.sh` ทำงานได้ด้วย `chmod +x` แล้วสั่ง `./start.sh`',
      b1h1: 'คำสั่งมีแค่สองตัวอักษร ย่อมาจาก list', b1h2: 'ls', b2h1: 'สองคำสั่ง คนละบรรทัด', b2h2: 'cd logs แล้ว ls', b3h1: 'เขียนชื่อโฟลเดอร์ / ชื่อไฟล์ ติดกัน', b3h2: 'cat logs/day2.txt',
      b4h1: 'cp บอกไฟล์ก่อน แล้วค่อยบอกปลายทาง', b4h2: 'mkdir backup แล้ว cp map.txt backup', b5h1: 'บอกชื่อเดิมก่อน แล้วตามด้วยชื่อใหม่', b5h2: 'mv msg.tmp msg.txt', b6h1: '*.tmp หมายถึงทุกชื่อที่ลงท้ายด้วย .tmp', b6h2: 'rm *.tmp',
      b7h1: 'คำที่หาอยู่ก่อนชื่อไฟล์ ตัวใหญ่ตัวเล็กมีผล', b7h2: 'grep ERROR log.txt', b8h1: 'ใช้คำสั่งจากด่านที่แล้ว ตามด้วย | และ wc -l', b8h2: 'grep ERROR log.txt | wc -l', b9h1: 'sort ก่อน แล้ว uniq แล้ว >', b9h2: 'sort seen.txt | uniq > crew.txt',
      b10h1: 'สามบรรทัด: ทำไฟล์ อนุญาต แล้วสั่งรัน', b10h2: 'grep ok parts.txt | sort > good.txt แล้ว chmod +x start.sh แล้ว ./start.sh',
      wbcmd: 'ไม่รู้จักคำสั่ง {v} ลองดูตัวสะกดและเว้นวรรค', wbnofile: 'ไม่เจอ {v} ลองดูชื่อหรือที่อยู่', wbisdir: '{v} เป็นโฟลเดอร์ ไม่ใช่ไฟล์', wbnotdir: '{v} ไม่ใช่โฟลเดอร์', wbexist: 'มี {v} อยู่แล้ว', wbrec: '{v} เป็นโฟลเดอร์ ต้องเพิ่ม -r', wbsame: 'ทำแบบนี้กับ {v} ไม่ได้ เพราะเป็นที่เดียวกันหรือกำลังอยู่ข้างใน', wbperm: '{v} ยังไม่ได้รับอนุญาตให้ทำงาน ใช้ chmod +x ก่อน', wbdot: 'ถ้าจะรันไฟล์ในโฟลเดอร์นี้ ให้พิมพ์ ./{v}', wbquote: 'เครื่องหมายคำพูดยังไม่ปิด', wbopt: 'ในยานลำนี้ใช้ {v} ไม่ได้', wbarg: '{v} ยังขาดชื่อไฟล์หรือคำที่ต้องบอก', wbafter: 'หน้าและหลัง {v} ต้องมีคำสั่งหรือชื่อไฟล์', wbout0: 'ออกไปนอกยานไม่ได้', wbdeep: 'ไฟล์นี้เรียกตัวเองไม่รู้จบ',
      wbgone: '{v} หายไป ต้องเก็บไว้', wbmiss: 'ยังไม่มี {v}', wbkind: '{v} เป็นคนละชนิดกับที่ต้องการ', wbleft: 'ยังมี {v} อยู่', wbextra: 'มี {v} เกินมา', wbtext: 'ข้อความใน {v} ยังไม่ตรง', wbshow: 'หน้าจอยังไม่แสดงสิ่งที่ขอ', wbquiet: 'ยังไม่มีอะไรขึ้นบนหน้าจอ', wbcwd: 'ต้องเข้าไปอยู่ใน {v}'
    },
    en: {
      setsh: 'Linux', bfiles: 'Files on the ship', bterm: 'Terminal', gSh: 'Do what was asked', winSh: 'The old ship flies again',
      b1: 'What is on the ship', b2: 'Into the log room', b3: 'Read day two', b4: 'Keep a copy of the map', b5: 'Rename the message', b6: 'Sweep the junk', b7: 'Find the faults', b8: 'How many faults', b9: 'Who was here', b10: 'Start the engine',
      b1b: 'You found an old ship. Its computer has no mouse, so you type commands. It runs Linux, like most servers do. Type `ls` to list the files.',
      b2b: 'A name that ends with `/` is a folder. Go in with `cd logs`, then list what is inside.',
      b3b: '`cat` shows what is in a file. You do not have to enter the folder first. Give the path with `/`. Read `day2.txt` inside `logs`.',
      b4b: 'There is only one map, so copy it first. `mkdir` makes a folder: call it `backup`. Then `cp` copies `map.txt` into it.',
      b5b: '`mv` moves a file, and it can also rename one. Change `msg.tmp` to `msg.txt`.',
      b6b: '`rm` deletes at once, with no trash to restore from. `*` stands for any name. Delete every file that ends with `.tmp`, but keep `crew.txt`.',
      b7b: 'The machine log is long. `grep` picks only the lines that hold a word. Find `ERROR` in `log.txt`.',
      b8b: 'The `|` sign passes the result on the left to the command on the right. `wc -l` counts lines. Join the two to count the `ERROR` lines.',
      b9b: '`uniq` drops repeated lines that sit next to each other, so `sort` them first. Then `>` saves the result to a file. Turn `seen.txt` into a list without repeats, in `crew.txt`.',
      b10b: 'Take the parts that are `ok`, sort them, and save them in `good.txt`. Then allow `start.sh` to run with `chmod +x`, and run it with `./start.sh`.',
      b1h1: 'The command is two letters, short for list.', b1h2: 'ls', b2h1: 'Two commands, each on its own line.', b2h2: 'cd logs then ls', b3h1: 'Write folder / file with no spaces.', b3h2: 'cat logs/day2.txt',
      b4h1: 'cp takes the file first, then where it goes.', b4h2: 'mkdir backup then cp map.txt backup', b5h1: 'The old name comes first, then the new one.', b5h2: 'mv msg.tmp msg.txt', b6h1: '*.tmp means every name that ends with .tmp', b6h2: 'rm *.tmp',
      b7h1: 'The word comes before the file name. Capital letters matter.', b7h2: 'grep ERROR log.txt', b8h1: 'Use the command from the last level, then | and wc -l', b8h2: 'grep ERROR log.txt | wc -l', b9h1: 'sort first, then uniq, then >', b9h2: 'sort seen.txt | uniq > crew.txt',
      b10h1: 'Three lines: make the file, allow the script, run it.', b10h2: 'grep ok parts.txt | sort > good.txt then chmod +x start.sh then ./start.sh',
      wbcmd: 'There is no command {v}. Check the spelling and spaces.', wbnofile: '{v} was not found. Check the name or the path.', wbisdir: '{v} is a folder, not a file.', wbnotdir: '{v} is not a folder.', wbexist: '{v} already exists.', wbrec: '{v} is a folder. Add -r', wbsame: 'This cannot be done to {v}. It is the same place, or you are inside it.', wbperm: '{v} is not allowed to run yet. Use chmod +x first.', wbdot: 'To run a file in this folder, type ./{v}', wbquote: 'A quote mark is not closed.', wbopt: '{v} does not work on this ship.', wbarg: '{v} still needs a file name or a word.', wbafter: '{v} needs a command or a file name on each side.', wbout0: 'You cannot leave the ship.', wbdeep: 'This file keeps calling itself.',
      wbgone: '{v} is gone, but it has to stay.', wbmiss: 'There is no {v} yet.', wbkind: '{v} is the wrong kind of thing.', wbleft: '{v} is still there.', wbextra: '{v} should not be there.', wbtext: 'The text in {v} is not right yet.', wbshow: 'The screen does not show what was asked for.', wbquiet: 'Nothing is on the screen yet.', wbcwd: 'You need to be inside {v}.'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, count: count, boot: boot, run: run, judge: judge, stage: stage };
});
