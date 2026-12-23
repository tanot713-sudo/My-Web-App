/* codespace-docker.js — ชุด Docker ของเกม Homeward: แคปซูลขนส่ง · Docker จำลองในหน่วยความจำ (ไม่แตะเครื่องจริง) มีแค่ที่ด่านใช้ · กฎ: docs/rules/codespace.md
   run/bake/yaml/judge ไม่แตะ DOM (ใช้ในเทสต์ด้วย) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceDocker = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  /* image ที่มีให้โหลด: out = สิ่งที่พิมพ์, port = เปิดค้างรอที่พอร์ตนี้, save = เขียนไฟล์ [ที่อยู่, ข้อความ] */
  var HUB = [
    { 'moon-radio': { out: 'Hello from the Moon' }, 'star-map': { out: 'map ready', port: 3000, page: 'Star map' }, 'black-box': { out: 'log saved', save: ['/data/flight.txt', 'day 1 ok'] } },
    { 'moon-radio': { out: 'Moon base is safe' }, 'star-map': { out: 'map ready', port: 3000, page: 'New star map' }, 'black-box': { out: 'log saved', save: ['/data/flight.txt', 'day 2 ok'] } }
  ];
  function old(up, out) { return { name: 'old-radio', image: 'moon-radio', port: '', vol: '', up: up, out: out }; }
  var PY = 'FROM python:3.12-slim\n', CMD = 'CMD ["python", "app.py"]', KM = function (n, t) { return { 'app.py': 'import humanize\nprint(humanize.intcomma(' + n + '), "km to ' + t + '")\n', 'requirements.txt': 'humanize\n' }; }, TRIP = [KM(384400, 'the Moon'), KM(54600000, 'Mars')], MEOW = [{ 'app.py': 'print("Meow from orbit")\n' }, { 'app.py': 'print("The bowl is full")\n' }];
  var WEB = 'services:\n  web:\n    build: .\n    ports:\n      ¦\n  db:\n    \nvolumes:\n  data:', FEED = MEOW.map(function (d) { return Object.assign({ Dockerfile: PY + 'COPY app.py .\n' + CMD + '\n' }, d); });
  /* [id, ชนิด: cli = พิมพ์คำสั่ง / file = เขียน Dockerfile / yaml = เขียน compose.yaml, {boxes, disks, cache, blind}, โค้ดตั้งต้น (¦ = เคอร์เซอร์), เฉลย, ปุ่มช่วยพิมพ์, คำที่สอน, สีดาว] */
  var LEVELS = [
    ['k1', 'cli', {}, '', 'docker run moon-radio', ['docker run |', 'moon-radio'], 'run', 1],
    ['k2', 'cli', {}, '', 'docker run -d -p 8080:3000 star-map', ['docker run |', '-d ', '-p 8080:3000 ', 'star-map'], '-p', 1],
    ['k3', 'cli', { boxes: [[old(false, 'radio on\nERROR no battery')], [old(false, 'radio on\nERROR no antenna')]], blind: true }, '', 'docker ps -a\ndocker logs old-radio', ['docker ps -a|', 'docker logs |'], 'logs', 2],
    ['k4', 'cli', { boxes: [[old(true, 'radio on')], [old(true, 'radio on')]] }, '', 'docker stop old-radio\ndocker rm old-radio', ['docker stop |', 'docker rm |', 'old-radio'], 'stop', 2],
    ['k5', 'file', { disks: MEOW }, PY + '¦', PY + 'COPY app.py .\n' + CMD, ['COPY app.py .|', CMD + '|'], 'COPY', 3],
    ['k6', 'file', { disks: TRIP }, PY + 'WORKDIR /app\nCOPY . .\n¦\n' + CMD, PY + 'WORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\n' + CMD, ['RUN |', 'pip install -r ', 'requirements.txt'], 'RUN', 3],
    ['k7', 'file', { disks: TRIP, cache: true }, PY + 'WORKDIR /app\n¦\n' + CMD, PY + 'WORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\n' + CMD, ['COPY requirements.txt .|', 'RUN pip install -r requirements.txt|', 'COPY . .|'], 'cache', 4],
    ['k8', 'cli', { disks: FEED }, '', 'docker build -t cat-feeder .\ndocker run cat-feeder', ['docker build |', '-t cat-feeder ', '.', 'docker run |', 'cat-feeder'], 'build', 4],
    ['k9', 'cli', {}, '', 'docker run -v logs:/data black-box', ['docker run |', '-v logs:/data ', 'black-box'], '-v', 5],
    ['k10', 'yaml', { disks: [{}, {}] }, WEB, WEB.replace('¦', '- "8080:3000"').replace('  db:\n    ', '  db:\n    image: redis:8\n    volumes:\n      - data:/data'), ['- "8080:3000"|', 'image: redis:8|', 'volumes:\n  |', '- data:/data|'], 'compose', 5]
  ].map(function (r, i, all) { var at = r[3].indexOf('¦'), o = r[2]; return { id: r[0], web: true, docker: true, kind: 'docker', mode: r[1], boxes: o.boxes || [[], []], disks: o.disks || [{}, {}], cache: !!o.cache, blind: !!o.blind, starter: r[3].replace('¦', ''), solution: r[4], keys: r[5], tag: r[6], planet: r[7], par: count(r[4]), caret: at < 0 ? null : [at, at], boss: i === all.length - 1 }; });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  function count(code) { return String(code).split('\n').filter(function (l) { return l.trim() && !/^\s*#/.test(l); }).length; }
  function oops(why, v, more) { return Object.assign({ why: why, v: v }, more); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function join(cwd, p) { var o = p[0] === '/' ? [] : cwd.split('/').filter(Boolean); p.split('/').forEach(function (s) { if (s === '..') o.pop(); else if (s && s !== '.') o.push(s); }); return '/' + o.join('/'); }

  /* Dockerfile → {image, steps: [{text, key}]} · key = สิ่งที่ทำให้ขั้นนั้นต้องทำใหม่ (ใช้ดูว่าแก้โค้ดแล้วต้องติดตั้งใหม่ไหม) */
  function bake(text, disk) {
    var im = null, steps = [], key = '', src = String(text).replace(/\\\n/g, ' ').split('\n');
    src.forEach(function (raw, i) {
      var l = raw.trim(); if (!l || l[0] === '#') return;
      var m = /^(\S+)\s*(.*)$/.exec(l), op = m[1].toUpperCase(), rest = m[2], at = { line: i + 1 }, a, from, to, dir, sum = '';
      if (!im && op !== 'FROM' && op !== 'ARG') throw oops('kfrom', '', at); if (!rest) throw oops('karg', op, at);
      if (op === 'FROM') { if (!/^(python|node|alpine|debian|ubuntu|busybox)(:[\w.-]+)?$/.test(rest.split(/\s/)[0])) throw oops('kimage', rest, at); im = { base: rest.split(/\s/)[0], cwd: '/', files: {}, libs: [], cmd: null }; }
      else if (op === 'WORKDIR') im.cwd = join(im.cwd, rest);
      else if (op === 'COPY' || op === 'ADD') {
        a = rest.split(/\s+/); if (a.length < 2) throw oops('kcopy2', '', at); to = a.pop(); dir = /(^|\/)\.{0,2}$/.test(to) || a.length > 1 || a[0] === '.' || a[0] === './';
        a.forEach(function (n) { n = n.replace(/^\.\/(?=.)/, ''); from = n === '.' || n === './' ? Object.keys(disk) : Object.keys(disk).filter(function (f) { return f === n; }); if (!from.length) throw oops('kcopy', n, at); from.forEach(function (f) { im.files[dir ? join(join(im.cwd, to), f) : join(im.cwd, to)] = disk[f]; sum += f + disk[f]; }); });
      } else if (op === 'RUN') {
        a = rest.split(/\s+/); if (a[0] === 'python' && a[1] === '-m') a = a.slice(2); if (a[0] === 'pip' || a[0] === 'pip3') {
          if (im.base.slice(0, 6) !== 'python') throw oops('knoprog', 'pip', at); if (a[1] !== 'install' || a.length < 3) throw oops('kpip', '', at);
          for (var k = 2; k < a.length; k++) { if (a[k] === '-r') { to = join(im.cwd, a[++k] || ''); if (!(to in im.files)) throw oops('kreq', a[k] || '-r', at); im.libs = im.libs.concat(im.files[to].split(/\s+/).filter(Boolean)); } else if (a[k][0] !== '-') im.libs.push(a[k]); }
          im.libs.forEach(function (n) { if (!/^humanize([=<>~!].*)?$/.test(n)) throw oops('klib', n, at); }); im.libs = im.libs.map(function (n) { return n.replace(/[=<>~!].*/, ''); });
        } else if (a[0] !== 'echo') throw oops('kruns', a[0], at);
      } else if (op === 'CMD' || op === 'ENTRYPOINT') { if (rest[0] === '[') { try { im.cmd = JSON.parse(rest); } catch (e) { throw oops('kjson', '', at); } } else im.cmd = rest.split(/\s+/); }
      else if (!/^(ENV|EXPOSE|LABEL|USER|ARG)$/.test(op)) throw oops('kinst', m[1], at);
      key += '|' + l + sum; steps.push({ text: op + ' ' + rest, key: key });
    });
    if (!im) throw oops('kfrom', '', { line: 1 }); return { image: im, steps: steps };
  }
  function start(im) { // รัน image ที่สร้างเอง → ข้อความที่พิมพ์
    if (!im.cmd) throw oops('knocmd'); var c = im.cmd, f, t, out = [];
    if (c[0] === 'echo') return c.slice(1).join(' '); if (!/^python3?$/.test(c[0]) || im.base.slice(0, 6) !== 'python') throw oops('knoprog', c[0]);
    f = join(im.cwd, c[1] || ''); if (!(f in im.files)) throw oops('kpy', f); t = im.files[f];
    t.split('\n').forEach(function (l) { var m; if ((m = /^import (\w+)/.exec(l)) && im.libs.indexOf(m[1]) < 0) throw oops('kmod', m[1]); if ((m = /^print\("(.*)"\)$/.exec(l))) out.push(m[1]); if ((m = /^print\(humanize\.intcomma\((\d+)\), "(.*)"\)$/.exec(l))) out.push(m[1].replace(/\B(?=(\d{3})+$)/g, ',') + ' ' + m[2]); });
    return out.join('\n');
  }

  function boot(lv, i) { return { hub: HUB[i], images: {}, boxes: copy(lv.boxes[i]), vols: {}, disk: lv.disks[i] }; }
  function run(code, m) { // คำสั่งในเทอร์มินัล → {m, log: [{cmd, out}], error}
    m = copy(m); var log = [], err = null, seq = 0;
    function box(n) { var b = m.boxes.filter(function (x) { return x.name === n; })[0]; if (!b) throw oops('kbox', n); return b; }
    function need(a, what) { if (!a.length) throw oops('karg', what); return a; }
    function flags(a, takes, plain, what) { // ตัวเลือกอยู่หน้าชื่อเสมอ เหมือน Docker จริง
      var o = {}; while (a.length && /^-./.test(a[0])) { var f = a.shift(), v = null, k = f.indexOf('='), two = /^-([a-z]+)([a-z])$/.exec(f); if (two && takes.indexOf('-' + two[2]) >= 0) { a.unshift('-' + two[2]); f = '-' + two[1]; } /* -dp = -d -p */ if (k > 0) { v = f.slice(k + 1); f = f.slice(0, k); } if (takes.indexOf(f) >= 0) { if (v == null) { if (!a.length) throw oops('karg', f); v = a.shift(); } o[f] = v; } else if (/^-[a-z]+$/.test(f) && f.slice(1).split('').every(function (c) { return plain.indexOf('-' + c) >= 0; })) f.slice(1).split('').forEach(function (c) { o['-' + c] = true; }); else if (plain.indexOf(f) >= 0) o[f] = true; else throw oops('kopt', what + ' ' + f); } return o;
    }
    var DO = {
      run: function (a) {
        var o = flags(a, ['-p', '-v', '--name', '-e', '--publish', '--volume'], ['-d', '-i', '-t', '--rm', '--detach'], 'run'), n = need(a, 'docker run')[0].replace(/:latest$/, ''), port = o['-p'] || o['--publish'] || '', vol = o['-v'] || o['--volume'] || '', made = m.images[n], app = m.hub[n], out, b;
        if (!made && !app) throw oops('kimage', n); if (a.length > 1) throw oops(a[1][0] === '-' ? 'korder' : 'kextra', a[1]);
        if (port && !/^\d+:\d+$/.test(port)) throw oops('kport', port); if (vol && !/^[\w.-]+:\/\S+$/.test(vol)) throw oops('kvol', vol); if (o['--name'] && m.boxes.some(function (x) { return x.name === o['--name']; })) throw oops('kname', o['--name']);
        out = made ? start(made) : app.out; b = { name: o['--name'] || ['brave_cat', 'calm_star', 'happy_moon', 'kind_comet'][seq++ % 4], image: n, port: port, vol: vol, up: !!(app && app.port), out: out };
        if (b.up && !(o['-d'] || o['--detach'])) throw oops('kfront', n); if (port && m.boxes.some(function (x) { return x.up && x.port.split(':')[0] === port.split(':')[0]; })) throw oops('kbusy', port.split(':')[0]);
        if (vol) { var d = vol.split(':'), keep = m.vols[d[0]] = m.vols[d[0]] || {}; if (app && app.save && app.save[0].indexOf(d[1].replace(/\/$/, '') + '/') === 0) keep[app.save[0].slice(d[1].replace(/\/$/, '').length + 1)] = app.save[1]; }
        if (!o['--rm'] || b.up) m.boxes.push(b); return o['-d'] || o['--detach'] ? b.name : out;
      },
      ps: function (a) { var o = flags(a, [], ['-a', '--all'], 'ps'), l = m.boxes.filter(function (b) { return b.up || o['-a'] || o['--all']; }); return l.length ? l.map(function (b) { return b.name + '   ' + b.image + '   ' + (b.up ? 'Up' : 'Exited') + (b.up && b.port ? '   ' + b.port : ''); }).join('\n') : '(0)'; },
      logs: function (a) { flags(a, [], ['-f', '-t'], 'logs'); return box(need(a, 'docker logs')[0]).out; },
      stop: function (a) { return need(a, 'docker stop').map(function (n) { box(n).up = false; return n; }).join('\n'); },
      start: function (a) { return need(a, 'docker start').map(function (n) { var b = box(n); b.up = !!(m.hub[b.image] || {}).port || b.name === 'old-radio'; return n; }).join('\n'); },
      rm: function (a) { var o = flags(a, [], ['-f', '--force'], 'rm'); return need(a, 'docker rm').map(function (n) { var b = box(n); if (b.up && !o['-f'] && !o['--force']) throw oops('kup', n); m.boxes.splice(m.boxes.indexOf(b), 1); return n; }).join('\n'); },
      images: function () { return Object.keys(m.images).join('\n') || '(0)'; },
      pull: function (a) { var n = need(a, 'docker pull')[0]; if (!m.hub[n]) throw oops('kimage', n); return n; },
      build: function (a) { var tag = '', ctx = null; while (a.length) { var w = a.shift(); if (w === '-t' || w === '--tag') { if (!a.length) throw oops('karg', '-t'); tag = a.shift(); } else if (w[0] === '-') throw oops('kopt', 'build ' + w); else ctx = w; } if (ctx == null) throw oops('kctx'); if (ctx !== '.' && ctx !== './') throw oops('kpath', ctx); if (!m.disk.Dockerfile) throw oops('knofile'); var r = bake(m.disk.Dockerfile, m.disk); if (tag) m.images[tag.replace(/:latest$/, '')] = r.image; return r.steps.map(function (s, i) { return '[' + (i + 1) + '/' + r.steps.length + '] ' + s.text; }).join('\n'); }
    };
    String(code).split('\n').forEach(function (l, i) {
      if (err || !l.trim() || /^\s*#/.test(l)) return; var a = l.trim().split(/\s+/), e = { cmd: l.trim(), out: '' }; log.push(e);
      try { if (a.shift() !== 'docker') throw oops('kdocker', l.trim().split(/\s+/)[0]); if (!a.length) throw oops('karg', 'docker'); var c = a.shift(); if (!Object.prototype.hasOwnProperty.call(DO, c)) throw oops('kcmd', c); e.out = DO[c](a); } catch (x) { if (!x.why) throw x; err = Object.assign(x, { line: i + 1 }); }
    });
    return { m: m, log: log, out: log.map(function (e) { return e.out; }).join('\n'), last: log.length ? log[log.length - 1].out : '', error: err };
  }

  /* YAML เท่าที่ compose ของด่านใช้: map, รายการ -, ค่าบรรทัดเดียว */
  function yaml(text) {
    var ls = String(text).split('\n').map(function (l, i) { return { raw: l, n: i + 1 }; }).filter(function (l) { return l.raw.trim() && !/^\s*#/.test(l.raw); }), at = 0;
    function val(s) { s = s.trim(); return /^(".*"|'.*')$/.test(s) ? s.slice(1, -1) : s; } function pad(l) { return /^ */.exec(l.raw)[0].length; }
    function block(n) {
      var out = null, l, m; for (; at < ls.length && pad(ls[at]) >= n;) {
        l = ls[at]; if (/^\s*\t/.test(l.raw)) throw oops('ktab', '', { line: l.n }); if (pad(l) !== n) throw oops('kindent', '', { line: l.n });
        if (/^\s*-(\s|$)/.test(l.raw)) { if (out && !Array.isArray(out)) throw oops('kindent', '', { line: l.n }); out = out || []; out.push(val(l.raw.trim().slice(1))); at++; continue; }
        m = /^\s*(\w[\w.-]*):(\s+(.*))?$/.exec(l.raw); if (!m) throw oops(/^\s*-/.test(l.raw) ? 'kdash' : /^\s*[\w.-]+:\S/.test(l.raw) ? 'kspace' : 'kcolon', '', { line: l.n }); if (Array.isArray(out)) throw oops('kindent', '', { line: l.n }); out = out || {}; if (m[1] in out) throw oops('ktwice', m[1], { line: l.n }); at++;
        out[m[1]] = m[3] && m[3].trim() ? val(m[3]) : at < ls.length && (pad(ls[at]) > n || pad(ls[at]) === n && /^\s*-(\s|$)/.test(ls[at].raw)) ? block(pad(ls[at])) : null;
      } return out;
    }
    var o = ls.length ? block(pad(ls[0])) : {}; return o;
  }
  function differ(a, b, path) { // ต่างตรงไหนเป็นที่แรก
    if (a && typeof a === 'object' && !Array.isArray(a)) { for (var k in a) { if (!b || typeof b !== 'object' || !(k in b)) return { why: 'kyneed', v: (path ? path + ' > ' : '') + k }; var d = differ(a[k], b[k], (path ? path + ' > ' : '') + k); if (d) return d; } for (k in b) if (!(k in a)) return { why: 'kymore', v: (path ? path + ' > ' : '') + k }; return null; }
    if (JSON.stringify(a) === JSON.stringify(b)) return null; return b == null ? { why: 'kyempty', v: path } : { why: 'kydiff', v: path, n: [].concat(a).join(', '), got: typeof b === 'object' && !Array.isArray(b) ? Object.keys(b).join(', ') : [].concat(b).join(', ') };
  }

  /* ตรวจหนึ่งรอบ → {bad: null | {why, v}, text: สิ่งที่ขึ้นจอ} */
  function judge(lv, code, i) {
    var disk = lv.disks[i], text = '', bad = null, a, b, g, w;
    function sh(r) { return r.log.map(function (e) { return '$ ' + e.cmd + (e.out ? '\n' + e.out : ''); }).join('\n'); }
    try {
      if (lv.mode === 'yaml') { bad = differ(yaml(lv.solution), yaml(code), ''); if (!bad) text = '$ docker compose up -d\nweb   Up   8080:3000\ndb    Up   data:/data'; }
      else if (lv.mode === 'file') {
        g = bake(code, disk); text = '$ docker build -t app .\n' + g.steps.map(function (s, k) { return '[' + (k + 1) + '/' + g.steps.length + '] ' + s.text; }).join('\n') + '\n$ docker run app\n';
        a = start(bake(lv.solution, disk).image); b = start(g.image); text += b; if (a !== b) bad = { why: 'kout', n: a, got: b || '""' };
        if (!bad && lv.cache) { w = bake(code, Object.assign({}, disk, { 'app.py': disk['app.py'] + '\n' })); text += '\n\n$ docker build -t app .\n' + w.steps.map(function (s, k) { return '[' + (k + 1) + '/' + w.steps.length + '] ' + (s.key === g.steps[k].key ? 'CACHED ' : '') + s.text; }).join('\n'); if (w.steps.some(function (s, k) { return /^RUN/.test(s.text) && s.key !== g.steps[k].key; })) bad = { why: 'kslow' }; }
      } else {
        g = run(code, boot(lv, i)); w = run(lv.solution, boot(lv, i)); text = sh(g); g.m.boxes.forEach(function (x) { if (x.up && x.port && (g.m.hub[x.image] || {}).page && +x.port.split(':')[1] === g.m.hub[x.image].port) text += '\n\nlocalhost:' + x.port.split(':')[0] + '\n' + g.m.hub[x.image].page; }); Object.keys(g.m.vols).forEach(function (v) { text += '\n\n' + v + '/' + Object.keys(g.m.vols[v]).map(function (f) { return '\n   ' + f; }).join(''); });
        bad = g.error || tally(lv, w, g, i);
      }
    } catch (x) { if (!x.why) throw x; bad = x; }
    return { bad: bad, text: text };
  }
  function tally(lv, w, g, i) {
    var was = lv.boxes[i].map(function (b) { return b.name; }), bad = null;
    was.forEach(function (n) { var a = w.m.boxes.filter(function (b) { return b.name === n; })[0], b = g.m.boxes.filter(function (x) { return x.name === n; })[0]; if (bad) return; if (!a && b) bad = { why: b.up ? 'kstill' : 'kleft', v: n }; else if (a && !b) bad = { why: 'kgone', v: n }; else if (a && a.up !== b.up) bad = { why: 'kstate', v: n }; });
    Object.keys(w.m.images).forEach(function (n) { if (!bad && !g.m.images[n]) bad = { why: 'knoimg', v: n }; });
    w.m.boxes.forEach(function (a) { if (bad || was.indexOf(a.name) >= 0) return; var like = g.m.boxes.filter(function (b) { return b.image === a.image; }), hit = like.filter(function (b) { return b.port === a.port && b.vol.replace(/\/$/, '') === a.vol; })[0]; if (hit) return; bad = !like.length ? { why: 'kmiss', v: a.image } : like[0].port !== a.port ? { why: like[0].port ? 'kports' : 'kports0', n: a.port, got: like[0].port } : { why: 'kvols', v: a.vol, got: like[0].vol || '-' }; });
    return bad || (w.last && w.last !== '' && !w.m.boxes.some(function (b) { return b.up; }) && ('\n' + g.out + '\n').indexOf('\n' + w.last + '\n') < 0 && lv.id !== 'k4' ? { why: 'kshow' } : null);
  }

  var GIFT = '<svg class="sq-gift sq-ships" viewBox="0 0 220 70" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<g transform="translate(' + (12 + i * 70) + ' 6)"><rect width="52" height="58" rx="20" class="f-hull"/><rect y="20" width="52" height="12" class="' + ['f-jade', 'f-gold', 'f-planet'][i] + '"/><circle cx="26" cy="45" r="7" class="f-dark"/></g>'; }).join('') + '</svg>';
  function stage(host, lv) {
    function lang() { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th']; }
    function yard() { var t = lang(), bs = lv.boxes[0]; return bs.length ? { cols: [t.kcname, t.kcimage, t.kcstate], rows: bs.map(function (b) { return [lv.blind ? '?' : b.name, b.image, b.up ? t.kon : t.koff]; }) } : { cols: [t.kcimage], rows: Object.keys(HUB[0]).filter(function (n) { return lv.solution.indexOf(n) >= 0; }).map(function (n) { return [n]; }) }; }
    var files = Object.keys(lv.disks[0]), pages = lv.mode === 'cli' ? files.length ? files : ['*'] : lv.mode === 'yaml' ? ['*'] : files;
    var PLAN = 'web   build .       8080:3000\ndb    redis:8       data:/data';
    return root.CodeSpaceScreen(host, {
      pages: pages, label: function (n) { return n === '*' ? lv.mode === 'yaml' ? lang().kplan : lang().kyard : n; }, page: function (n) { return n === '*' ? lv.mode === 'yaml' ? { text: PLAN } : yard() : { text: lv.disks[0][n] }; }, out: TEXT, outKey: 'kterm', noneKey: 'kterm', gift: lv.boss ? GIFT : '',
      /* ดาว: 1 ผลตรง · 2 ใช้กับข้อมูลอีกชุดได้ · 4 ไม่เกิน par */
      check: async function (code) {
        var n = count(code); if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: '', key: 'eEmpty' } };
        var r = judge(lv, code, 0); return { pass: !r.bad, commands: n, bad: r.bad, stars: r.bad ? 0 : 1 | (judge(lv, code, 1).bad ? 0 : 2) | (n <= lv.par ? 4 : 0), show: r.text ? { text: r.text } : null };
      }
    });
  }

  var TEXT = {
    th: {
      setdocker: 'Docker', kterm: 'หน้าจอ', kyard: 'ลานจอด', kplan: 'แปลน', kcname: 'แคปซูล', kcimage: 'image', kcstate: 'สถานะ', kon: 'เปิดอยู่', koff: 'หยุดแล้ว', gDock: 'ทำตามคำขอครบ', winDocker: 'แคปซูลทุกลำพร้อมบิน',
      k1: 'แคปซูลแรก', k2: 'เปิดช่องให้คนเข้า', k3: 'แคปซูลลำไหนพัง', k4: 'เก็บลำเก่า', k5: 'แพ็กแคปซูลเอง', k6: 'ติดตั้งของที่ต้องใช้', k7: 'แพ็กให้เร็วขึ้น', k8: 'สร้างแล้วปล่อย', k9: 'กล่องดำห้ามหาย', k10: 'ปล่อยทีเดียวสองลำ',
      k1b: 'Docker ใส่โปรแกรมพร้อมทุกอย่างที่ต้องใช้ไว้ในแคปซูล เปิดที่เครื่องไหนก็ได้ผลเหมือนกัน ลองเปิด `moon-radio` ด้วย `docker run`',
      k2b: '`star-map` เป็นเว็บที่เปิดค้างไว้ `-d` คือให้ทำงานอยู่ข้างหลัง และ `-p 8080:3000` ต่อช่อง 8080 ของเครื่องเราเข้ากับช่อง 3000 ในแคปซูล',
      k3b: 'มีแคปซูลลำหนึ่งหยุดไป `docker ps -a` แสดงทุกลำรวมที่หยุดแล้ว รันดูชื่อก่อน แล้วอ่านบันทึกของลำนั้นด้วย `docker logs`',
      k4b: '`old-radio` ไม่ใช้แล้วแต่ยังเปิดอยู่ หยุดด้วย `docker stop` ก่อน แล้วลบด้วย `docker rm`',
      k5b: '`Dockerfile` คือวิธีแพ็กแคปซูล เริ่มจาก `FROM` ที่มี Python ให้แล้ว ใส่ `app.py` เข้าไปด้วย `COPY` แล้วบอกคำสั่งเริ่มงานด้วย `CMD`',
      k6b: '`app.py` ต้องใช้ของที่จดไว้ใน `requirements.txt` ใช้ `RUN` สั่ง `pip install` ตอนแพ็ก ของจะติดไปกับแคปซูลเลย',
      k7b: 'Docker จำขั้นที่ไม่เปลี่ยนไว้ แต่พอขั้นหนึ่งเปลี่ยน ขั้นหลังจากนั้นต้องทำใหม่หมด ใส่ `requirements.txt` แล้วติดตั้งก่อน ค่อยใส่โค้ดที่แก้บ่อยทีหลัง',
      k8b: 'มี `Dockerfile` แล้ว สร้างเป็น image ชื่อ `cat-feeder` ด้วย `docker build -t` จุดท้ายคำสั่งแปลว่าใช้ไฟล์ในโฟลเดอร์นี้ แล้วเปิดใช้งาน',
      k9b: 'ลบแคปซูลเมื่อไร ไฟล์ข้างในก็หายไปด้วย `-v logs:/data` เก็บโฟลเดอร์ `/data` ไว้ข้างนอกในที่ชื่อ `logs` เปิด `black-box` แบบนั้น',
      k10b: '`compose.yaml` จดไว้ว่าต้องเปิดอะไรบ้าง แล้วเปิดพร้อมกันได้ในคำสั่งเดียว ให้ `web` เปิดช่อง `8080:3000` ส่วน `db` ใช้ `redis:8` และเก็บ `/data` ไว้ใน `data`',
      k1h1: 'docker run ตามด้วยชื่อ image', k1h2: 'docker run moon-radio', k2h1: 'ตัวเลือกทั้งหมดอยู่หน้าชื่อ image', k2h2: 'docker run -d -p 8080:3000 star-map', k3h1: 'รัน docker ps -a อย่างเดียวก่อน จะเห็นชื่อ', k3h2: 'docker ps -a แล้ว docker logs old-radio',
      k4h1: 'สองบรรทัด หยุดก่อนแล้วค่อยลบ', k4h2: 'docker stop old-radio แล้ว docker rm old-radio', k5h1: 'จุดใน COPY แปลว่าโฟลเดอร์ปัจจุบันในแคปซูล', k5h2: 'COPY app.py . แล้ว CMD ["python", "app.py"]', k6h1: '-r แปลว่าอ่านรายชื่อจากไฟล์', k6h2: 'RUN pip install -r requirements.txt',
      k7h1: 'สามบรรทัด: ใส่รายชื่อ ติดตั้ง ใส่ที่เหลือ', k7h2: 'COPY requirements.txt . แล้ว RUN pip install -r requirements.txt แล้ว COPY . .', k8h1: 'อย่าลืมจุดท้าย docker build', k8h2: 'docker build -t cat-feeder . แล้ว docker run cat-feeder', k9h1: '-v อยู่หน้าชื่อ image เหมือน -p', k9h2: 'docker run -v logs:/data black-box',
      k10h1: 'รายการขึ้นต้นด้วยขีดและเว้นวรรค ย่อหน้าต้องตรงกัน', k10h2: 'ใต้ ports ใส่ - "8080:3000" ใต้ db ใส่ image: redis:8 และ volumes: แล้ว - data:/data',
      wkdocker: 'คำสั่งต้องขึ้นต้นด้วย docker', wkcmd: 'ไม่มีคำสั่ง docker {v}', wkopt: 'ใช้ {v} ไม่ได้ในด่านนี้', wkarg: '{v} ยังขาดชื่อหรือค่าต่อท้าย', wkimage: 'ไม่มี image ชื่อ {v}', wkbox: 'ไม่มีแคปซูลชื่อ {v}', wkorder: '{v} ต้องอยู่หน้าชื่อ image', wkextra: 'มี {v} เกินมา', wkport: 'หลัง -p บอกทั้งสองช่อง เช่น 8080:3000', wkvol: 'หลัง -v บอกทั้งชื่อและโฟลเดอร์ เช่น logs:/data', wkname: 'มีแคปซูลชื่อ {v} อยู่แล้ว', wkfront: '{v} เปิดค้างไว้ หน้าจอจะพิมพ์อะไรต่อไม่ได้ ใส่ -d', wkbusy: 'ช่อง {v} มีคนใช้อยู่',
      wkup: '{v} ยังเปิดอยู่ หยุดก่อนแล้วค่อยลบ', wkctx: 'ต้องบอกโฟลเดอร์ด้วย ใส่จุดท้ายคำสั่ง', wkpath: 'ไม่มีโฟลเดอร์ {v}', wknofile: 'ไม่มี Dockerfile', wkfrom: 'บรรทัดแรกต้องเป็น FROM', wkinst: 'ไม่รู้จักคำสั่ง {v} ใน Dockerfile', wkcopy: 'ไม่มีไฟล์ {v} ให้ใส่', wkcopy2: 'COPY ต้องบอกสองอย่าง: ไฟล์ กับที่วาง', wkpip: 'เขียนว่า pip install แล้วตามด้วยชื่อ', wkreq: 'ตอนนั้นยังไม่มี {v} ในแคปซูล ต้อง COPY ก่อน', wklib: 'ด่านนี้ไม่มี {v} ให้ติดตั้ง', wkruns: 'ด่านนี้ RUN ใช้ได้แค่ pip', wkjson: 'ใน CMD ใช้เครื่องหมาย " และคั่นด้วยจุลภาค',
      wknocmd: 'แคปซูลเปิดได้แต่ไม่รู้ว่าต้องทำอะไร ยังไม่มี CMD', wknoprog: 'ในแคปซูลไม่มีโปรแกรม {v}', wkpy: 'ในแคปซูลไม่มีไฟล์ {v}', wkmod: 'ในแคปซูลยังไม่ได้ติดตั้ง {v}', wkout: 'ต้องพิมพ์ {n} แต่ได้ {got}', wkslow: 'แก้แค่ app.py แต่ต้องติดตั้งใหม่ทั้งหมด', wkstill: '{v} ยังเปิดอยู่', wkleft: '{v} หยุดแล้ว แต่ยังไม่ได้ลบ', wkgone: '{v} หายไป', wkstate: 'สถานะของ {v} ยังไม่ถูก', wknoimg: 'ยังไม่มี image ชื่อ {v}', wkmiss: 'ยังไม่ได้เปิด {v}', wkports: 'ต้องต่อช่อง {n} แต่ต่อ {got}', wkports0: 'เปิดแล้วแต่ยังเข้าจากข้างนอกไม่ได้ ใส่ -p {n}', wkvols: 'ยังไม่ได้เก็บไว้ที่ {v}', wkshow: 'ยังไม่แสดงสิ่งที่ขอ',
      wktab: 'ใช้เว้นวรรค ห้ามใช้ปุ่ม Tab', wkindent: 'ย่อหน้าไม่ตรงกัน', wkspace: 'หลัง : ต้องเว้นวรรค', wkdash: 'หลัง - ต้องเว้นวรรค', wkcolon: 'บรรทัดนี้ขาด :', wktwice: 'มี {v} ซ้ำสองครั้ง', wkyneed: 'ยังขาด {v}', wkymore: 'มี {v} เกินมา', wkyempty: '{v} ยังว่างอยู่', wkydiff: '{v} ต้องเป็น {n} แต่เป็น {got}'
    },
    en: {
      setdocker: 'Docker', kterm: 'Terminal', kyard: 'The dock', kplan: 'Plan', kcname: 'Capsule', kcimage: 'image', kcstate: 'State', kon: 'running', koff: 'stopped', gDock: 'Do what was asked', winDocker: 'Every capsule is ready to fly',
      k1: 'The first capsule', k2: 'Open a door', k3: 'Which one broke', k4: 'Clear the old one', k5: 'Pack your own', k6: 'Install what it needs', k7: 'Pack it faster', k8: 'Build and launch', k9: 'Keep the black box', k10: 'Launch two at once',
      k1b: 'Docker puts a program in a capsule with everything it needs, so it works the same on any computer. Start `moon-radio` with `docker run`.',
      k2b: '`star-map` is a website that stays open. `-d` keeps it running in the background, and `-p 8080:3000` joins door 8080 on our computer to door 3000 in the capsule.',
      k3b: 'One capsule has stopped. `docker ps -a` lists them all, even stopped ones. Run it to find the name, then read that capsule\'s log with `docker logs`.',
      k4b: '`old-radio` is not needed, but it is still running. Stop it with `docker stop` first, then remove it with `docker rm`.',
      k5b: 'A `Dockerfile` says how to pack a capsule. `FROM` starts with Python already inside. Put in `app.py` with `COPY`, then give the start command with `CMD`.',
      k6b: '`app.py` needs what is listed in `requirements.txt`. Use `RUN` with `pip install` while packing, so it all travels in the capsule.',
      k7b: 'Docker remembers steps that did not change. Once one step changes, every step after it runs again. Copy `requirements.txt` and install first, then add the code you edit often.',
      k8b: 'The `Dockerfile` is ready. Build an image called `cat-feeder` with `docker build -t`. The dot at the end means use the files in this folder. Then run it.',
      k9b: 'Remove a capsule and its files are gone too. `-v logs:/data` keeps the `/data` folder outside, in a place called `logs`. Run `black-box` that way.',
      k10b: '`compose.yaml` lists everything to start, so one command starts it all. Let `web` open `8080:3000`. Make `db` use `redis:8` and keep `/data` in `data`.',
      k1h1: 'docker run, then the image name.', k1h2: 'docker run moon-radio', k2h1: 'All options go before the image name.', k2h2: 'docker run -d -p 8080:3000 star-map', k3h1: 'Run only docker ps -a first to see the name.', k3h2: 'docker ps -a then docker logs old-radio',
      k4h1: 'Two lines: stop first, then remove.', k4h2: 'docker stop old-radio then docker rm old-radio', k5h1: 'The dot in COPY means the current folder in the capsule.', k5h2: 'COPY app.py . then CMD ["python", "app.py"]', k6h1: '-r means read the list from a file.', k6h2: 'RUN pip install -r requirements.txt',
      k7h1: 'Three lines: copy the list, install, copy the rest.', k7h2: 'COPY requirements.txt . then RUN pip install -r requirements.txt then COPY . .', k8h1: 'Remember the dot at the end of docker build.', k8h2: 'docker build -t cat-feeder . then docker run cat-feeder', k9h1: '-v goes before the image name, like -p.', k9h2: 'docker run -v logs:/data black-box',
      k10h1: 'A list item starts with a dash and a space. Indents must line up.', k10h2: 'Under ports put - "8080:3000". Under db put image: redis:8 and volumes: then - data:/data',
      wkdocker: 'The command must start with docker.', wkcmd: 'There is no command docker {v}.', wkopt: '{v} cannot be used in this level.', wkarg: '{v} needs a name or value after it.', wkimage: 'There is no image called {v}.', wkbox: 'There is no capsule called {v}.', wkorder: '{v} must go before the image name.', wkextra: 'There is an extra {v}.', wkport: 'After -p, name both doors, like 8080:3000.', wkvol: 'After -v, give a name and a folder, like logs:/data.', wkname: 'There is already a capsule called {v}.', wkfront: '{v} stays open, so you could not type anything else. Add -d.', wkbusy: 'Door {v} is already in use.',
      wkup: '{v} is still running. Stop it before you remove it.', wkctx: 'It needs a folder. Put a dot at the end.', wkpath: 'There is no folder {v}.', wknofile: 'There is no Dockerfile.', wkfrom: 'The first line must be FROM.', wkinst: '{v} is not a Dockerfile command.', wkcopy: 'There is no file {v} to copy.', wkcopy2: 'COPY needs two things: the file and where to put it.', wkpip: 'Write pip install and then a name.', wkreq: '{v} is not in the capsule yet. COPY it first.', wklib: '{v} cannot be installed in this level.', wkruns: 'In this level RUN works only with pip.', wkjson: 'Inside CMD, use " marks and put commas between the words.',
      wknocmd: 'The capsule opens but does not know what to do. There is no CMD.', wknoprog: 'There is no program {v} in the capsule.', wkpy: 'There is no file {v} in the capsule.', wkmod: '{v} is not installed in the capsule.', wkout: 'It should print {n}, but it printed {got}.', wkslow: 'Only app.py changed, but everything has to be installed again.', wkstill: '{v} is still running.', wkleft: '{v} has stopped but is not removed yet.', wkgone: '{v} is gone.', wkstate: '{v} is not in the right state yet.', wknoimg: 'There is no image called {v} yet.', wkmiss: '{v} has not been started yet.', wkports: 'It should join {n}, but it joins {got}.', wkports0: 'It is running, but no one outside can get in. Add -p {n}.', wkvols: 'It is not kept in {v} yet.', wkshow: 'It does not show what was asked for yet.',
      wktab: 'Use spaces, not the Tab key.', wkindent: 'The indents do not line up.', wkspace: 'Put a space after the :', wkdash: 'Put a space after the -', wkcolon: 'This line needs a :', wktwice: '{v} appears twice.', wkyneed: '{v} is still missing.', wkymore: 'There is an extra {v}.', wkyempty: '{v} is still empty.', wkydiff: '{v} should be {n}, but it is {got}.'
    }
  };
  return { LEVELS: LEVELS, TEXT: TEXT, HUB: HUB, level: level, count: count, boot: boot, run: run, bake: bake, start: start, yaml: yaml, judge: judge, stage: stage };
});
