/* codespace-git.js — ชุด Git ของเกม Homeward: เครื่องย้อนเวลา, ส่งงานถึงยานแม่ (GitHub) · Git จำลองในหน่วยความจำ (ไม่มีเครือข่าย ไม่แตะไฟล์จริง) · กฎ: docs/rules/codespace.md
   run/judge ไม่แตะ DOM (ใช้ในเทสต์ด้วย) · เพิ่มคำสั่ง = เพิ่มใน GIT หรือ SHELL ให้ผลและข้อความ error ตรงกับ Git จริง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.CodeSpaceGit = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  var BASE = 'echo "Kepler" > map.txt\ngit init\ngit add map.txt\ngit commit -m "map"\n', SHIELD = BASE + 'echo "weak" > shield.txt\ngit add shield.txt\ngit commit -m "shield"\n';
  /* ตอนที่ 2: far = สร้างยานแม่ (ที่เก็บปลายทาง), mia = เพื่อนส่งงานขึ้นยานแม่ (กิ่ง ไฟล์ ข้อความ ชื่อบันทึก) — ใช้ได้ในฉากตั้งต้นเท่านั้น */
  var URL = 'https://example.com/ship.git', LINK = 'far\n' + BASE + 'git remote add origin ' + URL + '\ngit push -u origin main\n';
  /* [id, คำสั่งที่จัดฉาก, เฉลย, ปุ่มช่วยพิมพ์, สิ่งที่ต้องเป็นจริง, คำที่สอน, สีดาว] */
  var LEVELS = [
    ['g1', 'echo "Kepler" > map.txt', 'git init', ['git init|'], [['repo']], 'init', 1],
    ['g2', 'echo "Kepler" > map.txt\ngit init', 'git add map.txt', ['git add |', 'map.txt'], [['staged', 'map.txt']], 'add', 1],
    ['g3', 'echo "Kepler" > map.txt\ngit init\ngit add map.txt', 'git commit -m "map"', ['git commit -m "|"', 'map'], [['saved', 'map.txt', 'main']], 'commit', 2],
    ['g4', BASE + 'echo "Day 1" > log.txt\necho "1234" > key.txt', 'git add log.txt\ngit commit -m "log"', ['git add |', 'log.txt', 'git commit -m "|"', 'log'], [['never', 'key.txt'], ['saved', 'log.txt', 'main']], 'one file', 2],
    ['g5', BASE + 'echo "#%&!" > map.txt', 'git restore map.txt', ['git restore |', 'map.txt'], [['file', 'map.txt']], 'restore', 3],
    ['g6', SHIELD, 'git switch -c test', ['git switch -c |', 'test'], [['on', 'test']], 'branch', 3],
    ['g7', SHIELD + 'git switch -c test\necho "strong" > shield.txt', 'git add shield.txt\ngit commit -m "strong"\ngit switch main', ['git add |', 'shield.txt', 'git commit -m "|"', 'strong', 'git switch |', 'main'], [['saved', 'shield.txt', 'test'], ['kept', 'shield.txt', 'main'], ['on', 'main']], 'switch', 4],
    ['g8', SHIELD + 'git switch -c test\necho "strong" > shield.txt\ngit add shield.txt\ngit commit -m "strong"\ngit switch main', 'git merge test', ['git merge |', 'test'], [['saved', 'shield.txt', 'main']], 'merge', 4],
    ['g9', BASE + 'echo "on" > engine.txt\ngit add engine.txt\ngit commit -m "engine"\necho "smoke" > engine.txt\ngit add engine.txt\ngit commit -m "oops"', 'git revert HEAD', ['git revert |', 'HEAD'], [['saved', 'engine.txt', 'main'], ['file', 'engine.txt']], 'revert', 5],
    ['g10', 'echo "Orbit" > course.txt\ngit init\ngit add course.txt\ngit commit -m "orbit"\ngit switch -c test\necho "Home" > course.txt\ngit add course.txt\ngit commit -m "home"\ngit switch main\necho "Moon" > course.txt\ngit add course.txt\ngit commit -m "moon"', 'git merge test\necho "Home" > course.txt\ngit add course.txt\ngit commit -m "go home"',
      ['git merge |', 'test', 'echo "|" > course.txt', 'Home', 'git add |', 'course.txt', 'git commit -m "|"', 'go home'], [['whole'], ['merged', 'test', 'main'], ['saved', 'course.txt', 'main']], 'conflict', 5],
    ['g11', 'far\nmia main map.txt "Kepler" "map"\nmia main crew.txt "Mia" "crew"', 'git clone ' + URL, ['git clone |', URL], [['cloned']], 'clone', 1],
    ['g12', BASE + 'echo "Day 1" > log.txt\necho "1234" > key.txt', 'echo "key.txt" > .gitignore\ngit add .\ngit commit -m "ignore key"', ['echo "|" > .gitignore', 'key.txt', 'git add .|', 'git commit -m "|"', 'ignore key'], [['never', 'key.txt'], ['saved', '.gitignore', 'main'], ['saved', 'log.txt', 'main']], 'ignore', 1],
    ['g13', 'far\n' + SHIELD, 'git remote add origin ' + URL + '\ngit push -u origin main', ['git remote add origin |', URL, 'git push -u origin |', 'main'], [['sent', 'shield.txt', 'main']], 'push', 2],
    ['g14', LINK + 'mia main map.txt "Kepler, then left" "turn"', 'git pull', ['git pull|'], [['saved', 'map.txt', 'main']], 'pull', 2],
    ['g15', LINK + 'echo "full" > fuel.txt\ngit add fuel.txt\ngit commit -m "fuel"\nmia main food.txt "rice" "food"', 'git fetch\ngit merge origin/main\ngit push', ['git fetch|', 'git merge |', 'origin/main', 'git push|'], [['saved', 'food.txt', 'main'], ['sent', 'fuel.txt', 'main']], 'fetch', 3],
    ['g16', LINK + 'git switch -c lamp\necho "on" > lamp.txt\ngit add lamp.txt\ngit commit -m "lamp"', 'git push -u origin lamp\ngh pr create --fill', ['git push -u origin |', 'lamp', 'gh pr create --fill|'], [['sent', 'lamp.txt', 'lamp'], ['pr', 'lamp']], 'PR', 3],
    ['g17', LINK + 'mia radar radar.txt "of" "radar"', 'git fetch\ngit switch radar\necho "on" > radar.txt\ngit commit -am "fix radar"\ngit push', ['git fetch|', 'git switch |', 'radar', 'echo "|" > radar.txt', 'on', 'git commit -am "|"', 'fix radar', 'git push|'], [['sent', 'radar.txt', 'radar']], 'review', 4],
    ['g18', LINK + 'echo "Home" > map.txt', 'git switch -c home\ngit commit -am "go home"\ngit push -u origin home\ngh pr create --fill\ngh pr merge --merge\ngit switch main\ngit pull', ['git switch -c |', 'home', 'git commit -am "|"', 'go home', 'git push -u origin |', 'home', 'gh pr create --fill|', 'gh pr merge --merge|', 'git switch |', 'main', 'git pull|'], [['sent', 'map.txt', 'home'], ['sent', 'map.txt', 'main'], ['on', 'main'], ['saved', 'map.txt', 'main']], 'team', 5]
  ].map(function (r, i, all) { return { id: r[0], web: true, git: true, kind: 'git', setup: r[1], starter: '', solution: r[2], keys: r[3], want: r[4], tag: r[5], planet: r[6], par: lines(r[2]).length, part: i < 10 ? 1 : 2, boss: i === 9 || i === all.length - 1, win: i > 9 ? 'winGit2' : '' }; });

  function lines(code) { return String(code).split('\n').map(function (t, i) { return { t: t.trim(), n: i + 1 }; }).filter(function (l) { return l.t && l.t[0] !== '#'; }); }
  function oops(why, v, n) { var e = new Error(why); e.bad = { why: why, v: v, n: n }; return e; }
  function split(s) { // แยกคำแบบเชลล์ · คีย์บอร์ด iPhone ใส่เครื่องหมายคำพูดโค้งให้ รับเป็นแบบตรง
    s = s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—/g, '--'); var out = [], re = /\s*(>>?|(?:"[^"]*"|'[^']*'|[^\s"'>])+)/y, m, at = 0;
    while (s.slice(at).trim()) { re.lastIndex = at; m = re.exec(s); if (!m) throw oops('gtquote'); at = re.lastIndex; out.push(m[1].replace(/"([^"]*)"|'([^']*)'/g, function (x, a, b) { return a != null ? a : b; })); }
    return out;
  }

  function fresh() { return { init: false, files: {}, index: {}, commits: {}, order: [], branches: { main: null }, head: 'main', merging: null, clash: [], out: [], far: null, remote: null, track: {}, up: {}, prs: [], room: '', inside: false }; }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function tip(r, b) { var id = r.branches[b || r.head]; return id ? r.commits[id].tree : {}; }
  function past(r, id) { var seen = [], q = [id]; while (q.length) { id = q.shift(); if (id && seen.indexOf(id) < 0) { seen.push(id); q = q.concat(r.commits[id].parents); } } return seen; }
  function names() { var o = {}; [].forEach.call(arguments, function (t) { Object.keys(t).forEach(function (k) { o[k] = 1; }); }); return Object.keys(o).sort(); }
  function put(o, k, v) { if (v == null) delete o[k]; else o[k] = v; }
  function save(r, msg, tree, parents) {
    var h = 5381, s = msg + Object.keys(r.commits).length, i, id; for (i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; id = ('000000' + h.toString(16)).slice(-7);
    r.commits[id] = { msg: msg, tree: Object.assign({}, tree), parents: parents.filter(Boolean), lane: r.head }; r.order.push(id); r.branches[r.head] = id; r.out.push('[' + r.head + ' ' + id + '] ' + msg);
  }
  function move(r, tree) { // เปลี่ยนไฟล์ไปตาม tree โดยไม่ทับงานที่ยังไม่บันทึก
    var from = tip(r), hit = names(from, tree).filter(function (f) { return from[f] !== tree[f]; });
    hit.forEach(function (f) { if ((r.files[f] !== from[f] || r.index[f] !== from[f]) && r.files[f] !== tree[f]) throw oops('gtlose', f); });
    hit.forEach(function (f) { put(r.files, f, tree[f]); put(r.index, f, tree[f]); });
  }
  function hid(r, f) { return !own(r.index, f) && String(r.files['.gitignore'] || '').split('\n').some(function (p) { p = p.trim().replace(/^\//, ''); return p && p[0] !== '#' && new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$').test(f); }); }
  /* ── ยานแม่ (ที่เก็บปลายทาง) ── */
  function sea(r) { if (!r.remote) throw oops('gtfar'); if (!r.far || r.remote.url !== URL) throw oops('gtaddr', r.remote.url); return r.far; }
  function note(r, id) { past(r, id).reverse().forEach(function (x) { if (r.order.indexOf(x) >= 0) return; var c = r.commits[x]; // แยกมาจากจุดเดียวกับงานของเรา = วาดคนละแถว
    if (r.order.some(function (y) { var d = r.commits[y]; return d.lane === c.lane && d.parents[0] === c.parents[0]; })) c.lane = 'origin/' + c.lane; r.order.push(x); }); }
  function learn(r) { var f = sea(r), all = Object.keys(r.commits); Object.keys(f.branches).forEach(function (b) { note(r, f.branches[b]); r.track[r.remote.name + '/' + b] = f.branches[b]; }); r.order.sort(function (x, y) { return all.indexOf(x) - all.indexOf(y); }); }
  function there(r, f, tree, parents, msg, b) { // บันทึกที่เกิดบนยานแม่ เรายังไม่เห็นจนกว่าจะ fetch
    var o = { order: [], commits: r.commits, branches: {}, head: b, out: [] }; save(o, msg, tree, parents); f.branches[b] = o.branches[b];
  }
  function which(r, s) { return own(r.branches, s) ? r.branches[s] : own(r.track, s) ? r.track[s] : null; }
  function flags(a, ok, cmd) { var bad = a.filter(function (x) { return x[0] === '-' && ok.indexOf(x) < 0; })[0]; if (bad) throw oops('gtcmd', cmd + ' ' + bad); return a.filter(function (x) { return x[0] !== '-'; }); }
  function state(r, f) { return hid(r, f) ? 'hid' : !r.init ? 'none' : r.clash.indexOf(f) >= 0 ? 'clash' : r.files[f] !== r.index[f] ? own(r.index, f) ? 'changed' : 'new' : r.index[f] !== tip(r)[f] ? 'staged' : 'saved'; }
  function ref(r, s) { // HEAD, HEAD~2, HEAD^, ชื่อกิ่ง, รหัส
    var m = /^(.+?)(?:~(\d*)|(\^+))?$/.exec(s), id = m[1] === 'HEAD' ? r.branches[r.head] : own(r.branches, m[1]) ? r.branches[m[1]] : r.order.filter(function (x) { return m[1].length > 3 && x.indexOf(m[1]) === 0; })[0], n = m[3] ? m[3].length : m[2] != null ? +(m[2] || 1) : 0;
    while (id && n--) id = r.commits[id].parents[0]; if (!id) throw oops('gtref', s); return id;
  }

  var GIT = {
    init: function (r) { r.init = true; r.out.push('Initialized empty Git repository'); },
    status: function (r) { r.out.push('On branch ' + r.head); names(r.files, r.index).forEach(function (f) { var s = state(r, f); if (s !== 'saved' && s !== 'hid') r.out.push('  ' + { clash: 'both modified', changed: 'modified', 'new': 'untracked', staged: 'to be committed' }[s] + ': ' + f); }); },
    add: function (r, a) {
      if (!a.length) throw oops('gtwhat', 'git add'); var all = names(r.files, r.index);
      a.forEach(function (f) { if (own(r.files, f) && hid(r, f)) throw oops('gthid', f); });
      a.forEach(function (f) { var hit = /^(\.|-A|--all|\*)$/.test(f) ? all : [f.replace(/^\.\//, '')]; if (hit === all) hit = all.filter(function (x) { return !hid(r, x); }); hit.forEach(function (x) { if (all.indexOf(x) < 0) throw oops('gtfile', x); put(r.index, x, r.files[x]); r.clash = r.clash.filter(function (y) { return y !== x; }); }); });
    },
    commit: function (r, a) {
      var i = a.findIndex(function (x) { return /^-a?m$|^--message$/.test(x); }), all = a.some(function (x) { return /^-am?$|^--all$/.test(x); });
      if (i < 0 || !a[i + 1]) throw oops('gtmsg'); if (all) r.clash = []; if (r.clash.length) throw oops('gtclash', r.clash[0]);
      if (all) Object.keys(r.index).forEach(function (f) { put(r.index, f, r.files[f]); });
      if (!r.merging && !names(r.index, tip(r)).some(function (f) { return r.index[f] !== tip(r)[f]; })) throw oops('gtempty');
      save(r, a[i + 1], r.index, [r.branches[r.head], r.merging]); r.merging = null;
    },
    log: function (r) { if (!r.branches[r.head]) throw oops('gtnolog'); past(r, r.branches[r.head]).sort(function (x, y) { return r.order.indexOf(y) - r.order.indexOf(x); }).forEach(function (id) { r.out.push(id + ' ' + r.commits[id].msg); }); },
    diff: function (r) { names(r.files, r.index).forEach(function (f) { if (own(r.index, f) && r.files[f] !== r.index[f]) r.out.push(f, '- ' + r.index[f], '+ ' + (own(r.files, f) ? r.files[f] : '')); }); },
    restore: function (r, a) {
      var st = a.indexOf('--staged') >= 0 || a.indexOf('-S') >= 0; a = a.filter(function (x) { return x[0] !== '-'; }); if (!a.length) throw oops('gtwhat', 'git restore');
      a.forEach(function (f) { (f === '.' ? Object.keys(r.index) : [f]).forEach(function (x) { if (!own(r.index, x)) throw oops('gtfile', x); if (st) put(r.index, x, tip(r)[x]); else r.files[x] = r.index[x]; }); });
    },
    'switch': function (r, a) {
      var make = /^(-c|--create)$/.test(a[0]), b = a[make ? 1 : 0]; if (!b) throw oops('gtwhat', 'git switch'); if (r.merging) throw oops('gtclash', r.clash[0] || r.head);
      if (make) { GIT.branch(r, [b], true); if (!r.branches[r.head]) delete r.branches[r.head]; } else { var o = r.remote && r.remote.name + '/' + b; if (!own(r.branches, b) && own(r.track, o)) { move(r, r.commits[r.track[o]].tree); r.branches[b] = r.track[o]; r.up[b] = o; } if (!own(r.branches, b)) throw oops('gtbranch', b); move(r, tip(r, b)); }
      r.head = b; r.out.push('Switched to branch ' + b);
    },
    branch: function (r, a, soon) {
      if (!a.length) { Object.keys(r.branches).forEach(function (b) { r.out.push((b === r.head ? '* ' : '  ') + b); }); return; }
      if (/^-[dD]$/.test(a[0])) { if (!own(r.branches, a[1]) || a[1] === r.head) throw oops('gtbranch', a[1]); delete r.branches[a[1]]; return; }
      if (!/^[\w][\w./-]*$/.test(a[0])) throw oops('gtname', a[0]); if (own(r.branches, a[0])) throw oops('gthas', a[0]); if (!soon && !r.branches[r.head]) throw oops('gtnolog'); r.branches[a[0]] = r.branches[r.head];
    },
    checkout: function (r, a) { if (a[0] === '-b') GIT['switch'](r, ['-c', a[1]]); else if (a[0] === '--') GIT.restore(r, a.slice(1)); else if (a[0] && !own(r.branches, a[0]) && own(r.index, a[0])) GIT.restore(r, a); else GIT['switch'](r, a); },
    merge: function (r, a) {
      if (a[0] === '--abort') { if (!r.merging) throw oops('gtnomerge'); r.files = Object.assign({}, r.files, tip(r)); r.index = Object.assign({}, tip(r)); r.merging = null; r.clash = []; return; }
      if (!a[0]) throw oops('gtwhat', 'git merge'); if (!which(r, a[0])) throw oops('gtbranch', a[0]); if (r.merging) throw oops('gtclash', r.clash[0] || a[0]);
      var me = r.branches[r.head], you = which(r, a[0]), mine = past(r, me), base = past(r, you).filter(function (x) { return mine.indexOf(x) >= 0; })[0];
      if (base === you) { r.out.push('Already up to date.'); return; }
      if (base === me) { move(r, r.commits[you].tree); r.branches[r.head] = you; r.out.push('Fast-forward'); return; }
      join(r, base ? r.commits[base].tree : {}, r.commits[you].tree, a[0]); if (r.clash.length) { r.merging = you; r.clash.forEach(function (f) { r.out.push('CONFLICT in ' + f); }); } else save(r, 'merge ' + a[0], r.index, [me, you]);
    },
    clone: function (r, a) {
      a = flags(a, [], 'git clone'); if (!a[0]) throw oops('gtwhat', 'git clone'); if (r.init) throw oops('gthas', r.room || '.git'); r.remote = { name: 'origin', url: a[0] }; try { sea(r); } catch (e) { r.remote = null; throw oops('gtaddr', a[0]); }
      r.init = true; r.room = a[1] || a[0].split('/').pop().replace(/\.git$/, ''); learn(r); if (r.far.branches.main) { r.branches.main = r.far.branches.main; r.up.main = 'origin/main'; r.files = Object.assign({}, tip(r)); r.index = Object.assign({}, tip(r)); }
    },
    remote: function (r, a) {
      if (!a.length || a[0] === '-v') { if (r.remote) r.out.push(r.remote.name + (a[0] ? '  ' + r.remote.url : '')); return; }
      if (a[0] !== 'add' && a[0] !== 'set-url') throw oops('gtcmd', 'git remote ' + a[0]); if (!a[2]) throw oops('gtwhat', 'git remote ' + a[0]);
      if (a[0] === 'add' && r.remote) throw oops('gthas', r.remote.name); if (a[0] === 'set-url' && (!r.remote || r.remote.name !== a[1])) throw oops('gtfar'); r.remote = { name: a[1], url: a[2] };
    },
    push: function (r, a) {
      var w = flags(a, ['-u', '--set-upstream', '-f', '--force'], 'git push'), set = /^(-u|--set-upstream)$/, b = w[1] || r.head, f; if (!r.remote || w[0] && w[0] !== r.remote.name) throw oops('gtfar'); if (!w[1] && !r.up[b]) throw oops('gtup', b); if (!r.branches[b]) throw oops('gtbranch', b); f = sea(r);
      if (f.branches[b] && past(r, r.branches[b]).indexOf(f.branches[b]) < 0 && !a.some(function (x) { return /^(-f|--force)$/.test(x); })) throw oops('gtbehind');
      f.branches[b] = r.branches[b]; r.track[r.remote.name + '/' + b] = r.branches[b]; if (a.some(function (x) { return set.test(x); })) r.up[b] = r.remote.name + '/' + b;
    },
    fetch: function (r, a) { a = flags(a, ['--all'], 'git fetch'); if (!r.remote && !a[0]) return; if (a[0] && (!r.remote || a[0] !== r.remote.name)) throw oops('gtfar'); learn(r); },
    pull: function (r, a) {
      var w = flags(a, ['--no-rebase', '--ff-only'], 'git pull'), u = w[1] ? w[0] + '/' + w[1] : r.up[r.head], how = a.indexOf('--no-rebase') >= 0; if (!r.remote || w[0] && w[0] !== r.remote.name) throw oops('gtfar'); learn(r); if (!u) throw oops('gtup', r.head); if (!r.track[u]) throw oops('gtbranch', u);
      if (!how && r.branches[r.head] && past(r, r.track[u]).indexOf(r.branches[r.head]) < 0 && past(r, r.branches[r.head]).indexOf(r.track[u]) < 0) throw oops('gtsplit', u); GIT.merge(r, [u]);
    },
    revert: function (r, a) {
      a = a.filter(function (x) { return x !== '--no-edit'; }); if (!a[0]) throw oops('gtwhat', 'git revert'); var id = ref(r, a[0]), c = r.commits[id], up = c.parents[0];
      join(r, c.tree, up ? r.commits[up].tree : {}, 'parent of ' + id); if (r.clash.length) throw oops('gtclash', r.clash[0]); save(r, 'Revert "' + c.msg + '"', r.index, [r.branches[r.head]]);
    },
    reset: function (r, a) {
      var how = a.filter(function (x) { return x[0] === '-'; })[0] || '--mixed', to = a.filter(function (x) { return x[0] !== '-'; })[0] || 'HEAD', t;
      if (own(r.files, to)) { GIT.restore(r, ['--staged', to]); return; } t = r.commits[ref(r, to)].tree;
      if (how === '--hard') names(r.index, tip(r), t).forEach(function (f) { put(r.files, f, t[f]); }); if (how !== '--soft') r.index = Object.assign({}, t); r.branches[r.head] = ref(r, to); r.merging = null; r.clash = [];
    }
  };
  function join(r, base, theirs, label) { // รวมสามทางทีละไฟล์
    var mine = tip(r), next = {}, bad = [];
    names(mine, base, theirs).forEach(function (f) { var a = mine[f], b = theirs[f], o = base[f]; if (a === b || b === o) next[f] = a; else if (a === o) next[f] = b; else { next[f] = a; bad.push(f); } if (next[f] == null) delete next[f]; });
    bad.forEach(function (f) { if (r.files[f] !== mine[f]) throw oops('gtlose', f); }); move(r, next); r.clash = bad;
    bad.forEach(function (f) { if (own(mine, f) && own(theirs, f)) r.files[f] = '<<<<<<< HEAD\n' + mine[f] + '\n=======\n' + theirs[f] + '\n>>>>>>> ' + label; });
  }
  var PR = {
    create: function (r, a) {
      var f = sea(r), b = r.head, i = a.indexOf('--title') < 0 ? a.indexOf('-t') : a.indexOf('--title'); if (a.indexOf('--fill') < 0 && !(i >= 0 && a[i + 1])) throw oops('gttitle'); if (b === 'main') throw oops('gtonmain'); if (f.branches[b] !== r.branches[b]) throw oops('gtunsent', b);
      if (r.prs.some(function (p) { return p.open && p.from === b; })) throw oops('gthas', 'PR ' + b); if (past(r, f.branches.main).indexOf(f.branches[b]) >= 0) throw oops('gtnonew'); r.prs.push({ n: r.prs.length + 1, from: b, open: true, title: i >= 0 ? a[i + 1] : r.commits[f.branches[b]].msg });
    },
    list: function (r) { r.prs.forEach(function (p) { if (p.open) r.out.push('#' + p.n + '  ' + p.title + '  ' + p.from); }); },
    merge: function (r, a) {
      var f = sea(r), w = flags(a, ['--merge', '-m', '--squash', '-s'], 'gh pr merge')[0], p = r.prs.filter(function (x) { return x.open && (w ? String(x.n) === w || x.from === w : x.from === r.head); })[0], sq = /^(-s|--squash)$/; if (!p) throw oops('gtnopr'); if (!a.some(function (x) { return x[0] === '-'; })) throw oops('gthow');
      var me = f.branches.main, you = f.branches[p.from], mine = past(r, me), up = past(r, you).filter(function (x) { return mine.indexOf(x) >= 0; })[0], A = r.commits[me].tree, B = r.commits[you].tree, O = up ? r.commits[up].tree : {}, t = {};
      names(A, B, O).forEach(function (k) { if (A[k] !== B[k] && A[k] !== O[k] && B[k] !== O[k]) throw oops('gtclash', k); put(t, k, A[k] === O[k] ? B[k] : A[k]); });
      there(r, f, t, a.some(function (x) { return sq.test(x); }) ? [me] : [me, you], p.title, 'main'); p.open = false;
    }
  };
  var CREW = {
    far: function (r) { r.far = { branches: {} }; },
    mia: function (r, a) { var f = r.far, up = f.branches[a[0]] || f.branches.main, t = Object.assign({}, up ? r.commits[up].tree : {}); t[a[1]] = a[2]; there(r, f, t, [up], a[3], a[0]); }
  };
  var SHELL = {
    cd: function (r, a) { if (!r.room || r.inside || String(a[0]).replace(/\/$/, '') !== r.room) throw oops('gtfile', a[0] || ''); r.inside = true; },
    gh: function (r, a) { if (a[0] !== 'pr' || !own(PR, a[1])) throw oops('gtcmd', ['gh'].concat(a.slice(0, 2)).join(' ')); if (!r.init) throw oops('gtrepo'); if (r.room && !r.inside) throw oops('gtcd', r.room); PR[a[1]](r, a.slice(2)); },
    echo: function (r, a) { var i = a.findIndex(function (x) { return /^>>?$/.test(x); }), t; if (i < 0) { r.out.push(a.join(' ')); return; } t = a.slice(0, i).join(' '); if (!a[i + 1]) throw oops('gtwhat', 'echo'); r.files[a[i + 1]] = a[i] === '>>' && own(r.files, a[i + 1]) ? r.files[a[i + 1]] + '\n' + t : t; },
    cat: function (r, a) { if (!own(r.files, a[0])) throw oops('gtfile', a[0] || ''); r.out.push(r.files[a[0]]); },
    ls: function (r) { r.out.push(Object.keys(r.files).filter(function (f) { return f[0] !== '.'; }).sort().join('  ')); },
    rm: function (r, a) { a.forEach(function (f) { if (!own(r.files, f)) throw oops('gtfile', f); delete r.files[f]; }); },
    git: function (r, a) { if (!a.length) throw oops('gtwhat', 'git'); if (!own(GIT, a[0])) throw oops('gtcmd', 'git ' + a[0]); if (!r.init && a[0] !== 'init' && a[0] !== 'clone') throw oops('gtrepo'); if (r.room && !r.inside) throw oops('gtcd', r.room); var k = r.out.length; GIT[a[0]](r, a.slice(1)); if (!/^(status|log|diff|branch|remote)$/.test(a[0])) r.out.length = k; } // โชว์เฉพาะคำตอบของคำสั่งที่ถาม ที่เหลือเห็นจากเส้นเวลาแล้ว
  };
  /* รันทีละบรรทัดต่อจาก repo เดิม (ไม่แก้ของเดิม) → {repo, error: {why, v, line} | null} · หยุดที่บรรทัดแรกที่ผิด */
  function run(code, from) {
    var r = from ? JSON.parse(JSON.stringify(from)) : fresh(), ls = lines(code), i, w; r.out = [];
    for (i = 0; i < ls.length; i++) {
      try { w = split(ls[i].t); if (!from && own(CREW, w[0])) { CREW[w[0]](r, w.slice(1)); continue; } if (!own(SHELL, w[0])) throw oops('gtcmd', w[0]); SHELL[w[0]](r, w.slice(1)); } catch (e) { if (!e.bad) throw e; return { repo: r, error: Object.assign({ line: ls[i].n }, e.bad) }; }
    }
    return { repo: r, error: null };
  }
  function missing(want, w, g) { // สิ่งแรกที่ยังไม่จริง → {why, v, n, got} · w = repo ของเฉลย
    for (var i = 0; i < want.length; i++) {
      var k = want[i][0], v = want[i][1], b = want[i][2], here = own(g.branches, b) ? tip(g, b) : {};
      if (k === 'repo' && !g.init) return { why: 'grepo' };
      if (k === 'cloned' && !g.room) return { why: 'gclone' };
      if (k === 'sent') { var up = g.far.branches[b], ok = w.commits[w.far.branches[b]].tree[v], has = up && own(g.commits[up].tree, v); if (!has || g.commits[up].tree[v] !== ok) return own(here, v) && here[v] !== ok ? { why: 'gold', v: v, n: ok, got: here[v].split('\n')[0] } : { why: 'gsent', v: v, n: b }; }
      if (k === 'pr' && !g.prs.some(function (p) { return p.from === v; })) return { why: 'gpr', v: v };
      if (k === 'staged' && g.index[v] !== w.index[v]) return { why: 'gstaged', v: v };
      if (k === 'saved' && here[v] !== tip(w, b)[v]) return own(here, v) && g.files[v] !== tip(w, b)[v] ? { why: 'gold', v: v, n: tip(w, b)[v], got: here[v].split('\n')[0] } : { why: 'gsaved', v: v, n: b };
      if (k === 'kept' && here[v] !== tip(w, b)[v]) return { why: 'gkept', v: v, n: b };
      if (k === 'never' && g.order.some(function (id) { return own(g.commits[id].tree, v); })) return { why: 'gnever', v: v };
      if (k === 'file' && g.files[v] !== w.files[v]) return { why: 'gold', v: v, n: w.files[v], got: own(g.files, v) ? g.files[v].split('\n')[0] : '-' };
      if (k === 'on' && g.head !== v) return { why: 'gon', v: v, got: g.head };
      if (k === 'whole' && g.merging) return g.clash.length ? { why: 'gclash', v: g.clash[0] } : { why: 'ghalf' };
      if (k === 'merged' && past(g, g.branches[b]).indexOf(w.branches[v]) < 0) return { why: 'gmerged', v: v };
    }
    return null;
  }
  function shape(r) { var b = {}; Object.keys(r.branches).sort().forEach(function (n) { var id = r.branches[n]; b[n] = id && [sorted(tip(r, n)), r.commits[id].parents.length, past(r, id).length]; }); if (r.far) Object.keys(r.far.branches).sort().forEach(function (n) { var id = r.far.branches[n]; b['far/' + n] = [sorted(r.commits[id].tree), r.commits[id].parents.length, past(r, id).length]; }); return JSON.stringify([r.prs.map(function (p) { return [p.from, p.open]; }), r.remote, Object.keys(r.up).sort(), r.init, r.head, r.merging, sorted(r.files), sorted(r.index), b]); }
  function sorted(o) { return Object.keys(o).sort().map(function (k) { return [k, o[k]]; }); }
  /* ดาว: 1 เป้าหมายครบ · 2 ทุกอย่างเหมือนเฉลย (ไม่มีอะไรเกินหรือหาย, ไม่เทียบข้อความบันทึก) · 4 ไม่เกิน par */
  function judge(lv, code) {
    var from = run(lv.setup).repo, n = lines(code).length, w = run(lv.solution, from).repo, g; if (!n) return { pass: false, stars: 0, commands: 0, bad: { why: 'gempty' }, repo: from };
    g = run(code, from); var bad = g.error || missing(lv.want, w, g.repo);
    return { pass: !bad, commands: n, bad: bad, repo: g.repo, stars: bad ? 0 : 1 | (shape(g.repo) === shape(w) ? 2 : 0) | (n <= lv.par ? 4 : 0) };
  }

  /* ── จอ: เส้นเวลา + ไฟล์ + ข้อความจาก Git ── */
  var NS = 'http://www.w3.org/2000/svg', STEP = 88;
  function line(r) { // SVG เส้นเวลา: หนึ่งจุด = หนึ่งบันทึก กิ่งละแถว วงทอง = ตำแหน่งตอนนี้
    var lanes = [], svg = document.createElementNS(NS, 'svg'), at = {}, n = Math.max(r.order.length, 1), live = {}, ROW = r.far ? 78 : 62;
    var tags = Object.assign({}, r.branches, r.track); Object.keys(tags).forEach(function (b) { past(r, tags[b]).forEach(function (id) { live[id] = 1; }); });
    r.order.forEach(function (id) { if (lanes.indexOf(r.commits[id].lane) < 0) lanes.push(r.commits[id].lane); });
    function add(tag, o, text) { var e = document.createElementNS(NS, tag); Object.keys(o).forEach(function (k) { e.setAttribute(k, o[k]); }); if (text != null) e.textContent = text; svg.append(e); return e; }
    var W = n * STEP + 10, H = Math.max(lanes.length, 1) * ROW + 14; svg.setAttribute('height', H); svg.setAttribute('class', 'gt-line'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', r.order.map(function (id) { return r.commits[id].lane + ': ' + r.commits[id].msg; }).join(', ') || r.head);
    r.order.forEach(function (id, k) { at[id] = [40 + k * STEP, 40 + lanes.indexOf(r.commits[id].lane) * ROW]; });
    r.order.forEach(function (id) { r.commits[id].parents.forEach(function (p) { var a = at[p], b = at[id], m = (a[0] + b[0]) / 2; add('path', { d: 'M' + a[0] + ' ' + a[1] + 'C' + m + ' ' + a[1] + ' ' + m + ' ' + b[1] + ' ' + b[0] + ' ' + b[1], 'class': 'gt-way' + (live[id] ? '' : ' off') }); }); });
    r.order.forEach(function (id) { var p = at[id], t = r.commits[id].msg, me = r.branches[r.head] === id; if (me) add('circle', { cx: p[0], cy: p[1], r: 14, 'class': 'gt-me' }); add('circle', { cx: p[0], cy: p[1], r: 8, 'class': 'gt-dot' + (live[id] ? '' : ' off') }); add('text', { x: p[0], y: p[1] + 29, 'text-anchor': 'middle' }, t.length > 10 ? t.slice(0, 9) + '…' : t); });
    var used = {}, wide = W; Object.keys(tags).forEach(function (b) { // ชื่อกิ่งเหนือจุดล่าสุดของมัน
      var id = tags[b], p = id ? at[id] : [40, 40], w = b.length * 8 + 16, x = used[id] || Math.max(2, p[0] - w / 2); used[id] = x + w + 4; wide = Math.max(wide, x + w + 4); if (!id) add('circle', { cx: 40, cy: 40, r: 9, 'class': 'gt-none' });
      add('rect', { x: x, y: p[1] - 38, width: w, height: 20, rx: 10, 'class': b === r.head ? 'gt-tag me' : 'gt-tag' }); add('text', { x: x + w / 2, y: p[1] - 23, 'text-anchor': 'middle', 'class': b === r.head ? 'gt-b me' : 'gt-b' }, b);
    });
    svg.setAttribute('width', wide); svg.setAttribute('viewBox', '0 0 ' + wide + ' ' + H); return svg;
  }
  var RING = '<svg class="sq-gift gt-ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="f-dark"/><path d="M60 4A56 56 0 1 1 59.9 4ZM60 18A42 42 0 1 0 60.1 18Z" class="f-hull"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var a = i * Math.PI / 4; return '<circle cx="' + (60 + 49 * Math.cos(a)).toFixed(1) + '" cy="' + (60 + 49 * Math.sin(a)).toFixed(1) + '" r="4" class="' + (i % 2 ? 'f-jade' : 'f-gold') + '"/>'; }).join('') + '<path d="M60 34V60L76 72" class="gt-hand"/><circle cx="60" cy="60" r="5" class="f-gold"/></svg>';
  var MOTHER = '<svg class="sq-gift sq-ships" viewBox="0 0 220 70" aria-hidden="true"><ellipse cx="110" cy="42" rx="96" ry="18" class="f-hull-lo"/><ellipse cx="110" cy="36" rx="96" ry="16" class="f-hull"/><path d="M66 30a44 26 0 0 1 88 0Z" class="f-dark"/>' + [30, 62, 94, 126, 158, 190].map(function (x, i) { return '<circle cx="' + x + '" cy="39" r="5" class="' + (i % 2 ? 'f-jade' : 'f-gold') + '"/>'; }).join('') + '<circle cx="98" cy="20" r="4" class="f-gold"/><circle cx="122" cy="20" r="4" class="f-gold"/></svg>';
  function stage(host, lv) {
    function sheet(r) {
      var t = TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'], box = document.createElement('div'), tb = document.createElement('table'), rows = names(r.files, r.index); if (r.init) { var sc = document.createElement('div'); sc.className = 'gt-sc'; sc.append(line(r)); box.append(sc); }
      function row(cells, tag, cls) { var tr = document.createElement('tr'); if (cls) tr.className = cls; cells.forEach(function (c) { var x = document.createElement(tag); if (tag === 'th') x.scope = 'col'; x.textContent = c; tr.append(x); }); tb.append(tr); }
      row([t.gtfiles, t.gtin].concat(r.init ? [t.gtstate] : []), 'th'); rows.forEach(function (f) { var s = state(r, f); row([f, own(r.files, f) ? r.files[f] : '—'].concat(r.init ? [t['gs' + s]] : []), 'td', { saved: 'good', clash: 'bad' }[s]); }); box.append(tb);
      if (r.far) { // ยานแม่: กิ่งละแถว บอกบันทึกล่าสุด
        tb = document.createElement('table'); row([t.gtfar, t.gtlast], 'th'); Object.keys(r.far.branches).forEach(function (b) { var id = r.far.branches[b]; row([b, r.commits[id].msg], 'td', r.track[(r.remote || {}).name + '/' + b] === id ? 'good' : ''); });
        r.prs.forEach(function (p) { row(['PR ' + p.from, p.open ? t.gtopen : t.gtjoined], 'td', p.open ? '' : 'good'); }); if (tb.rows.length < 2) row([t.gtnone, ''], 'td'); box.append(tb);
      }
      if (r.clash.length) box.prepend(box.querySelector('table')); // ชนกัน: เห็นข้างในไฟล์ก่อน
      if (r.out.length) { var p = document.createElement('pre'); p.textContent = r.out.join('\n'); box.append(p); }
      return { node: box };
    }
    var from = run(lv.setup).repo; from.out = [];
    return root.CodeSpaceScreen(host, {
      pages: ['now'], label: function () { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'].gtnow; }, page: function () { return sheet(from); }, out: TEXT, outKey: 'gtafter', gift: lv.id === 'g10' ? RING : lv.boss ? MOTHER : '',
      check: async function (code) { var r = judge(lv, code); r.show = r.commands ? sheet(r.repo) : null; return r; }
    });
  }

  var TEXT = {
    th: {
      setgit: 'Git', gtnow: 'ตอนนี้', gtafter: 'หลังรัน', gtfiles: 'ไฟล์', gtin: 'ข้างใน', gtstate: 'สถานะ', gsnone: '', gsnew: 'ไฟล์ใหม่', gschanged: 'แก้แล้ว', gsstaged: 'รอบันทึก', gssaved: 'บันทึกแล้ว', gsclash: 'ชนกัน', gDone: 'ทำสำเร็จ', gClean: 'ไม่มีอะไรเกิน', winGit: 'เครื่องย้อนเวลาทำงานแล้ว',
      g1: 'เปิดเครื่องย้อนเวลา', g2: 'เลือกของเข้าแคปซูล', g3: 'บันทึกช่วงเวลา', g4: 'อย่าส่งกุญแจไป', g5: 'แผนที่พัง', g6: 'แยกเส้นเวลา', g7: 'ทดลองแล้วกลับมา', g8: 'รวมเส้นเวลา', g9: 'ย้อนความผิดพลาด', g10: 'สองเส้นทาง',
      g1b: 'Git จำงานของเราไว้เป็นช่วงๆ พังเมื่อไรก็ย้อนกลับได้ เปิดเครื่องในโฟลเดอร์นี้ด้วย `git init`',
      g2b: 'Git ไม่เก็บอะไรเอง ต้องเลือกก่อน ใช้ `git add` ตามด้วยชื่อไฟล์ เลือก `map.txt`',
      g3b: '`map.txt` รออยู่แล้ว บันทึกด้วย `git commit -m` ตามด้วยข้อความสั้นๆ ในเครื่องหมายคำพูดว่าทำอะไรไป',
      g4b: 'มีไฟล์ใหม่สองไฟล์ บันทึกแค่ `log.txt` ส่วน `key.txt` เป็นรหัสลับ บันทึกแล้วคนอื่นจะย้อนมาเห็นได้',
      g5b: 'คลื่นรบกวนทำ `map.txt` เพี้ยน แต่เราบันทึกของดีไว้แล้ว เอากลับมาด้วย `git restore`',
      g6b: 'จะลองปรับโล่ แต่ไม่อยากให้ของที่ใช้อยู่พัง แยกเส้นเวลาใหม่ชื่อ `test` ด้วย `git switch -c`',
      g7b: 'โล่ใหม่ในเส้น `test` แก้เสร็จแล้ว บันทึกไว้ แล้วกลับไปที่ `main` ด้วย `git switch` ดูว่าโล่เดิมยังอยู่ไหม',
      g8b: 'โล่ใหม่ใช้ได้ดี ตอนนี้เราอยู่ที่ `main` ดึงงานจาก `test` เข้ามาด้วย `git merge`',
      g9b: 'บันทึกล่าสุดทำเครื่องยนต์ควันขึ้น `git revert` สร้างบันทึกใหม่ที่ทำกลับกัน ประวัติเดิมจึงไม่หาย `HEAD` คือบันทึกล่าสุด',
      g10b: '`main` จะไป Moon แต่ `test` จะไป Home รวมกันแล้วจะชน เราต้องเลือกเอง รวม `test` เข้ามา เขียน `Home` ลง `course.txt` แล้วบันทึก',
      g1h1: 'มีคำสั่งเดียว สองคำ', g1h2: 'git init',
      g2h1: 'git add แล้วเว้นวรรค ตามด้วยชื่อไฟล์', g2h2: 'git add map.txt',
      g3h1: 'ข้อความอยู่หลัง -m', g3h2: 'git commit -m "map"',
      g4h1: 'add ทีละไฟล์ อย่าใช้จุด เพราะจุดคือทุกไฟล์', g4h2: 'git add log.txt แล้ว git commit -m "log"',
      g5h1: 'บอกชื่อไฟล์ที่จะเอากลับมา', g5h2: 'git restore map.txt',
      g6h1: '-c คือสร้างใหม่ แล้วตามด้วยชื่อ', g6h2: 'git switch -c test',
      g7h1: 'บันทึกก่อนย้าย: add, commit, switch', g7h2: 'git add shield.txt แล้ว git commit -m "strong" แล้ว git switch main',
      g8h1: 'บอกชื่อเส้นที่จะดึงเข้ามา', g8h2: 'git merge test',
      g9h1: 'บอกว่าจะย้อนบันทึกไหน', g9h2: 'git revert HEAD',
      g10h1: 'ลองรันแค่ git merge test ก่อน แล้วดูในไฟล์', g10h2: 'git merge test แล้ว echo "Home" > course.txt แล้ว git add course.txt แล้ว git commit -m "go home"',
      gitpart1: 'เครื่องย้อนเวลา', gitpart2: 'ส่งงานถึงยานแม่', winGit2: 'งานของทุกคนรวมกันที่ยานแม่แล้ว', gshid: 'ไม่เก็บ', gtfar: 'บนยานแม่', gtlast: 'บันทึกล่าสุด', gtopen: 'รอรวม', gtjoined: 'รวมแล้ว', gtnone: 'ยังว่าง',
      g11: 'รับงานของทีม', g12: 'กุญแจอยู่กับเรา', g13: 'ส่งขึ้นครั้งแรก', g14: 'Mia แก้แผนที่', g15: 'ส่งไม่ผ่าน', g16: 'ขอรวมงาน', g17: 'ช่วยแก้งานเพื่อน', g18: 'กลับบ้านด้วยกัน',
      g11b: 'ยานแม่เก็บงานของลูกเรือทุกคน ในโลกจริงที่เก็บแบบนี้คือ GitHub ดึงมาทั้งชุดด้วย `git clone` ตามด้วยที่อยู่',
      g12b: 'ก่อนส่งงานขึ้นที่ที่คนอื่นเห็น ต้องกันรหัสลับไว้ เขียนชื่อ `key.txt` ลงไฟล์ `.gitignore` แล้ว Git จะไม่เก็บไฟล์นั้น จากนั้นบันทึกที่เหลือ',
      g13b: 'ยานแม่ยังว่าง บอก Git ก่อนว่ายานแม่อยู่ที่ไหน โดยตั้งชื่อว่า `origin` แล้วส่ง `main` ขึ้นไปด้วย `git push` ส่วน `-u` ให้จำไว้ใช้ครั้งต่อไป',
      g14b: 'Mia แก้ `map.txt` แล้วส่งขึ้นยานแม่ แต่ในเครื่องเรายังเป็นของเก่า ดึงของใหม่ลงมาด้วย `git pull`',
      g15b: 'เราบันทึก `fuel.txt` แต่ Mia ส่ง `food.txt` ขึ้นไปก่อน Git จึงไม่ยอมให้ส่งทับ ดูของใหม่ด้วย `git fetch` รวม `origin/main` เข้ามา แล้วค่อยส่ง',
      g16b: 'ไฟดวงใหม่อยู่ในกิ่ง `lamp` อย่าเพิ่งรวมเอง ส่งกิ่งขึ้นไป แล้วเปิด Pull Request (PR) ให้เพื่อนตรวจก่อน `--fill` ใช้ชื่อบันทึกเป็นชื่อ PR',
      g17b: 'Mia ทำเรดาร์ในกิ่ง `radar` แต่พิมพ์ `on` ตกไปหนึ่งตัว ดึงกิ่งของ Mia มา แก้ `radar.txt` ให้ถูก แล้วส่งกลับ `-am` เลือกไฟล์ที่แก้และบันทึกในคำสั่งเดียว',
      g18b: 'แผนที่กลับบ้านแก้แล้ว แต่ยังไม่บันทึก ทำครบรอบแบบทีมจริง: แยกกิ่ง `home` บันทึก ส่ง เปิด PR รวม PR แล้วกลับมา `main` และดึงของใหม่',
      g11h1: 'git clone แล้วเว้นวรรค ตามด้วยที่อยู่', g11h2: 'git clone https://example.com/ship.git',
      g12h1: 'มี .gitignore ก่อน แล้ว git add . จะข้ามกุญแจเอง', g12h2: 'echo "key.txt" > .gitignore แล้ว git add . แล้ว git commit -m "ignore key"',
      g13h1: 'บรรทัดแรกบอกที่อยู่ บรรทัดที่สองส่ง', g13h2: 'git remote add origin https://example.com/ship.git แล้ว git push -u origin main',
      g14h1: 'มีคำสั่งเดียว สองคำ', g14h2: 'git pull', g15h1: 'สามบรรทัด: fetch, merge, push', g15h2: 'git fetch แล้ว git merge origin/main แล้ว git push',
      g16h1: 'ส่งกิ่งก่อน แล้วค่อยเปิด PR', g16h2: 'git push -u origin lamp แล้ว gh pr create --fill',
      g17h1: 'fetch แล้ว switch ไป radar ก่อน จึงจะมีไฟล์ให้แก้', g17h2: 'git fetch แล้ว git switch radar แล้ว echo "on" > radar.txt แล้ว git commit -am "fix radar" แล้ว git push',
      g18h1: 'แยกกิ่งก่อนบันทึก งานที่แก้ไว้จะตามไปด้วย', g18h2: 'git switch -c home แล้ว git commit -am "go home" แล้ว git push -u origin home แล้ว gh pr create --fill แล้ว gh pr merge --merge แล้ว git switch main แล้ว git pull',
      wgclone: 'ยังไม่ได้ดึงงานมา', wgsent: '{v} ยังไปไม่ถึงกิ่ง {n} บนยานแม่', wgpr: 'ยังไม่ได้เปิด PR ของ {v}', wgtfar: 'ยังไม่รู้จักยานแม่ชื่อนี้ ใช้ git remote add origin ตามด้วยที่อยู่', wgtaddr: 'ไม่มียานแม่ที่ {v} ลองดูที่อยู่', wgtup: 'ครั้งแรกของ {v} ต้องใช้ git push -u origin {v}', wgtbehind: 'บนยานแม่มีงานที่เรายังไม่มี ใช้ git fetch แล้วรวมเข้ามาก่อน', wgtsplit: 'สองฝั่งมีงานคนละอย่าง ใช้ git merge {v}', wgthid: '{v} อยู่ใน .gitignore จึงไม่ถูกเก็บ', wgtcd: 'เข้าโฟลเดอร์ก่อนด้วย cd {v}', wgttitle: 'PR ต้องมีชื่อ ใช้ --fill หรือ --title', wgtonmain: 'PR ต้องเปิดจากกิ่งอื่นที่ไม่ใช่ main', wgtunsent: 'ส่งกิ่ง {v} ขึ้นไปก่อนด้วย git push', wgtnonew: 'กิ่งนี้ยังไม่มีอะไรใหม่', wgtnopr: 'ไม่มี PR ที่รอรวม', wgthow: 'บอกวิธีรวมด้วย --merge',
      wgempty: 'ยังไม่มีคำสั่ง', wgrepo: 'เครื่องยังไม่เปิด', wgstaged: '{v} ยังไม่ถูกเลือก', wgsaved: '{v} ยังไม่ถูกบันทึกใน {n}', wgold: '{v} ต้องเป็น {n} ตอนนี้เป็น {got}', wgkept: '{v} ใน {n} ต้องเป็นของเดิม', wgnever: '{v} ถูกบันทึกไปด้วย', wgon: 'ต้องอยู่ที่ {v} ตอนนี้อยู่ที่ {got}', wgclash: '{v} ชนกัน เขียนใหม่แล้ว git add', wghalf: 'แก้แล้ว เหลือ git commit', wgmerged: 'ยังไม่ได้รวม {v} เข้ามา',
      wgtquote: 'เครื่องหมายคำพูดเปิดแล้วไม่ปิด', wgtcmd: 'ไม่รู้จัก {v} ลองดูตัวสะกด', wgtrepo: 'ยังไม่ได้เปิดเครื่องด้วย git init', wgtwhat: '{v} ต้องบอกด้วยว่าอะไร', wgtfile: 'ไม่มีไฟล์ {v} ลองดูตัวสะกด', wgtmsg: 'ต้องมี -m แล้วตามด้วยข้อความ', wgtempty: 'ยังไม่มีอะไรให้บันทึก ต้อง git add ก่อน', wgtclash: '{v} ยังชนกันอยู่', wgtnolog: 'ยังไม่มีบันทึกเลย', wgtbranch: 'ไม่มีเส้นเวลาชื่อ {v}', wgtname: '{v} ใช้เป็นชื่อไม่ได้', wgthas: 'มี {v} อยู่แล้ว', wgtlose: '{v} ยังไม่ได้บันทึก ย้ายตอนนี้งานจะหาย', wgtref: 'ไม่มีบันทึก {v}', wgtnomerge: 'ไม่ได้รวมอะไรค้างอยู่'
    },
    en: {
      setgit: 'Git', gtnow: 'Now', gtafter: 'After', gtfiles: 'File', gtin: 'Inside', gtstate: 'State', gsnone: '', gsnew: 'New', gschanged: 'Changed', gsstaged: 'Ready to save', gssaved: 'Saved', gsclash: 'Conflict', gDone: 'Goal reached', gClean: 'Nothing extra', winGit: 'The time machine works',
      g1: 'Start the time machine', g2: 'Pack the capsule', g3: 'Save this moment', g4: 'Keep the key out', g5: 'The broken map', g6: 'Split the timeline', g7: 'Test, then return', g8: 'Join the timelines', g9: 'Undo a mistake', g10: 'Two courses',
      g1b: 'Git remembers your work moment by moment, so you can go back when something breaks. Start it in this folder with `git init`.',
      g2b: 'Git saves nothing on its own. You choose first. Use `git add` and a file name to choose `map.txt`.',
      g3b: '`map.txt` is ready. Save it with `git commit -m` and a short message in quote marks that says what you did.',
      g4b: 'There are two new files. Save only `log.txt`. `key.txt` holds a secret code, and once saved, others can go back and see it.',
      g5b: 'Static scrambled `map.txt`, but a good copy is already saved. Bring it back with `git restore`.',
      g6b: 'We want to change the shield without breaking the one in use. Split off a new timeline called `test` with `git switch -c`.',
      g7b: 'The new shield on `test` is done. Save it, then go back to `main` with `git switch` and see whether the old shield is still there.',
      g8b: 'The new shield works well. We are on `main` now. Bring in the work from `test` with `git merge`.',
      g9b: 'The last save made the engine smoke. `git revert` makes a new save that does the opposite, so no history is lost. `HEAD` means the last save.',
      g10b: '`main` is going to Moon, but `test` is going to Home. They will conflict, so we must choose. Merge `test`, write `Home` into `course.txt`, then save.',
      g1h1: 'It is one command with two words.', g1h2: 'git init',
      g2h1: 'Type git add, a space, then the file name.', g2h2: 'git add map.txt',
      g3h1: 'The message goes after -m.', g3h2: 'git commit -m "map"',
      g4h1: 'Add one file by name. A dot would add every file.', g4h2: 'git add log.txt then git commit -m "log"',
      g5h1: 'Name the file you want back.', g5h2: 'git restore map.txt',
      g6h1: '-c means create. The name comes next.', g6h2: 'git switch -c test',
      g7h1: 'Save before you move: add, commit, switch.', g7h2: 'git add shield.txt then git commit -m "strong" then git switch main',
      g8h1: 'Name the timeline to bring in.', g8h2: 'git merge test',
      g9h1: 'Say which save to undo.', g9h2: 'git revert HEAD',
      g10h1: 'Run only git merge test first, then look inside the file.', g10h2: 'git merge test then echo "Home" > course.txt then git add course.txt then git commit -m "go home"',
      gitpart1: 'The time machine', gitpart2: 'Send it to the mothership', winGit2: 'Everyone’s work is together on the mothership', gshid: 'Ignored', gtfar: 'On the mothership', gtlast: 'Last save', gtopen: 'Waiting', gtjoined: 'Merged', gtnone: 'Empty',
      g11: 'Get the crew’s work', g12: 'Keep the key with us', g13: 'First upload', g14: 'Mia fixed the map', g15: 'The push was refused', g16: 'Ask to merge', g17: 'Fix a friend’s work', g18: 'Home together',
      g11b: 'The mothership holds the work of the whole crew. In real life, that place is GitHub. Get all of it with `git clone` and the address.',
      g12b: 'Before you send work where others can see it, keep secrets out. Write the name `key.txt` into a file called `.gitignore`, and Git will skip it. Then save the rest.',
      g13b: 'The mothership is empty. First tell Git where it is and name it `origin`. Then send `main` up with `git push`. The `-u` part remembers this for next time.',
      g14b: 'Mia changed `map.txt` and sent it to the mothership, but ours is still the old one. Bring the new one down with `git pull`.',
      g15b: 'We saved `fuel.txt`, but Mia sent `food.txt` first, so Git will not let us overwrite it. Get the news with `git fetch`, merge `origin/main`, then push.',
      g16b: 'The new lamp is on the `lamp` branch. Do not merge it alone. Send the branch up and open a Pull Request (PR) so a friend can check it. `--fill` uses the save message as the title.',
      g17b: 'Mia built the radar on the `radar` branch but missed a letter in `on`. Get the branch, fix `radar.txt`, and send it back. `-am` adds changed files and saves in one command.',
      g18b: 'The map now leads home but is not saved. Do a full round like a real team: make the branch `home`, save, push, open a PR, merge it, then go back to `main` and pull.',
      g11h1: 'Type git clone, a space, then the address.', g11h2: 'git clone https://example.com/ship.git',
      g12h1: 'Make .gitignore first, and git add . will skip the key.', g12h2: 'echo "key.txt" > .gitignore then git add . then git commit -m "ignore key"',
      g13h1: 'The first line gives the address. The second line sends.', g13h2: 'git remote add origin https://example.com/ship.git then git push -u origin main',
      g14h1: 'It is one command with two words.', g14h2: 'git pull', g15h1: 'Three lines: fetch, merge, push.', g15h2: 'git fetch then git merge origin/main then git push',
      g16h1: 'Send the branch first, then open the PR.', g16h2: 'git push -u origin lamp then gh pr create --fill',
      g17h1: 'Fetch, then switch to radar. Only then is the file there to fix.', g17h2: 'git fetch then git switch radar then echo "on" > radar.txt then git commit -am "fix radar" then git push',
      g18h1: 'Make the branch before you save. Your change comes along.', g18h2: 'git switch -c home then git commit -am "go home" then git push -u origin home then gh pr create --fill then gh pr merge --merge then git switch main then git pull',
      wgclone: 'The work is not here yet.', wgsent: '{v} has not reached {n} on the mothership.', wgpr: 'There is no PR for {v} yet.', wgtfar: 'That mothership is not known yet. Use git remote add origin and the address.', wgtaddr: 'There is no mothership at {v}. Check the address.', wgtup: 'The first time for {v}, use git push -u origin {v}', wgtbehind: 'The mothership has work we do not have. Use git fetch and merge it first.', wgtsplit: 'Each side has different work. Use git merge {v}', wgthid: '{v} is in .gitignore, so it is not saved.', wgtcd: 'Go into the folder first with cd {v}', wgttitle: 'A PR needs a title. Use --fill or --title.', wgtonmain: 'Open a PR from a branch other than main.', wgtunsent: 'Send the branch {v} first with git push.', wgtnonew: 'This branch has nothing new yet.', wgtnopr: 'There is no PR waiting.', wgthow: 'Say how to merge it with --merge',
      wgempty: 'There are no commands yet.', wgrepo: 'The machine is not on yet.', wgstaged: '{v} is not chosen yet.', wgsaved: '{v} is not saved on {n} yet.', wgold: '{v} should be {n}. It is {got}.', wgkept: '{v} on {n} should be the old one.', wgnever: '{v} was saved too.', wgon: 'You should be on {v}. You are on {got}.', wgclash: '{v} has a conflict. Write it again, then git add.', wghalf: 'Fixed. Now git commit.', wgmerged: '{v} is not merged yet.',
      wgtquote: 'A quote mark is not closed.', wgtcmd: '{v} is not known. Check the spelling.', wgtrepo: 'Start the machine with git init first.', wgtwhat: '{v} needs to know what.', wgtfile: 'There is no file {v}. Check the spelling.', wgtmsg: 'It needs -m and a message.', wgtempty: 'There is nothing to save. Use git add first.', wgtclash: '{v} still has a conflict.', wgtnolog: 'Nothing has been saved yet.', wgtbranch: 'There is no timeline called {v}.', wgtname: '{v} cannot be a name.', wgthas: '{v} already exists.', wgtlose: '{v} is not saved. Moving now would lose the work.', wgtref: 'There is no save {v}.', wgtnomerge: 'No merge is in progress.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, run: run, judge: judge, state: state, stage: stage };
});
