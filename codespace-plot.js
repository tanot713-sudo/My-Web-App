/* codespace-plot.js — ชุดกราฟของเกม Homeward: เล่าข้อมูลด้วย matplotlib · โค้ดผู้เรียนรันด้วย Python จริงผ่าน worker ของ codespace-pyd.js
   matplotlib เป็นตัวจำลองไฟล์เดียว (PLOT) ใช้ชื่อคำสั่งกับข้อความ error ของตัวจริง เขียนกราฟเป็น chart.json แล้วหน้าเว็บวาด SVG · กฎ: docs/rules/codespace.md */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root, require('./codespace-py.js'), require('./codespace-pyd.js'));
  else root.CodeSpacePlot = factory(root, root.CodeSpacePy, root.CodeSpacePyd);
})(typeof self !== 'undefined' ? self : this, function (root, P, D) {
  'use strict';
  var PLOT = [
    'import sys, json',
    '__path__ = []',
    'sys.modules["matplotlib.pyplot"] = pyplot = sys.modules["matplotlib"]',
    '_fig = None',
    'def _new():',
    '    global _fig',
    '    if _fig is None or _fig["shown"]: _fig = {"marks": [], "title": "", "xlabel": "", "ylabel": "", "ylim": None, "legend": False, "shown": False}',
    '    return _fig',
    'def _save():',
    '    with open("chart.json", "w") as f: json.dump(_fig, f)',
    'def _mark(kind, x, y, label, color):',
    '    _new()["marks"].append({"kind": kind, "x": list(x), "y": list(y), "label": label or "", "color": color})',
    '    _save()',
    'def bar(x, height, width=0.8, *, color=None, label=None):',
    '    x = [x] if isinstance(x, (str, int, float)) else list(x)',
    '    height = [height] * len(x) if isinstance(height, (int, float)) else list(height)',
    '    if len(x) != len(height): raise ValueError("shape mismatch: objects cannot be broadcast to a single shape")',
    '    _mark("bar", x, height, label, color)',
    'def barh(y, width, height=0.8, *, color=None, label=None):',
    '    y, width = list(y), list(width)',
    '    if len(y) != len(width): raise ValueError("shape mismatch: objects cannot be broadcast to a single shape")',
    '    _mark("barh", y, width, label, color)',
    'def plot(x, y=None, fmt=None, *, color=None, label=None, marker=None, linestyle=None):',
    '    if y is None: x, y = range(len(x)), x',
    '    x, y = list(x), list(y)',
    '    if len(x) != len(y): raise ValueError(f"x and y must have same first dimension, but have shapes ({len(x)},) and ({len(y)},)")',
    '    _mark("plot", x, y, label, color)',
    'def scatter(x, y, s=None, c=None, *, color=None, label=None):',
    '    x, y = list(x), list(y)',
    '    if len(x) != len(y): raise ValueError("x and y must be the same size")',
    '    _mark("scatter", x, y, label, color or c)',
    'def hist(x, bins=10, *, color=None, label=None):',
    '    x = list(x)',
    '    if isinstance(bins, int):',
    '        lo, hi = min(x), max(x)',
    '        if lo == hi: lo, hi = lo - 0.5, hi + 0.5',
    '        edges = [lo + (hi - lo) * i / bins for i in range(bins + 1)]',
    '    else: edges = list(bins)',
    '    n = [sum(1 for v in x if a <= v < b or v == b == edges[-1]) for a, b in zip(edges, edges[1:])]',
    '    _mark("hist", edges, n, label, color)',
    '    return n, edges, None',
    'def title(s, **k): _new()["title"] = str(s); _save()',
    'def xlabel(s, **k): _new()["xlabel"] = str(s); _save()',
    'def ylabel(s, **k): _new()["ylabel"] = str(s); _save()',
    'def ylim(bottom=None, top=None):',
    '    if isinstance(bottom, (tuple, list)): bottom, top = bottom',
    '    _new()["ylim"] = [bottom, top]; _save()',
    'def legend(**k): _new()["legend"] = True; _save()',
    'def show(**k):',
    '    if _fig: _fig["shown"] = True; _save()'
  ].join('\n');
  var IMP = 'import matplotlib.pyplot as plt\n\n';
  function m(kind, x, y, label, color) { return { kind: kind, x: x, y: y, label: label || '', color: color || null }; }
  function two(a, b) { return [a, b]; }
  var CSV = ['planet,crates\nMars,40\nMoon,25\nMars,60\nVenus,10\nMoon,35\nVenus,70\nMars,20\n', 'planet,crates\nIo,5\nMars,30\nIo,90\nMoon,45\nMars,10\n'];
  /* [id, {vary: ข้อมูลชุดที่สอง, want: กราฟที่ต้องได้สองชุด, blind: ไม่โชว์กราฟเป้าหมาย, files}, โค้ดตั้งต้น (¦ = เคอร์เซอร์), เฉลย, ปุ่ม, คำที่สอน, สีดาว] */
  var LEVELS = [
    ['v1', { vary: ['40, 25, 10', '5, 30, 60'], want: two({ marks: [m('bar', ['Mars', 'Moon', 'Venus'], [40, 25, 10])] }, { marks: [m('bar', ['Mars', 'Moon', 'Venus'], [5, 30, 60])] }) },
      IMP + 'planets = ["Mars", "Moon", "Venus"]\ncrates = [40, 25, 10]\n¦', IMP + 'planets = ["Mars", "Moon", "Venus"]\ncrates = [40, 25, 10]\nplt.bar(planets, crates)\nplt.show()', ['plt.bar(|)', 'planets, ', 'crates', 'plt.show()|'], 'bar', 1],
    ['v2', { vary: ['40, 25, 10', '7, 9, 12'], want: two({ marks: [m('bar', ['Mars', 'Moon', 'Venus'], [40, 25, 10])], title: 'Crates per planet', ylabel: 'crates' }, { marks: [m('bar', ['Mars', 'Moon', 'Venus'], [7, 9, 12])], title: 'Crates per planet', ylabel: 'crates' }) },
      IMP + 'planets = ["Mars", "Moon", "Venus"]\ncrates = [40, 25, 10]\nplt.bar(planets, crates)¦\nplt.show()', IMP + 'planets = ["Mars", "Moon", "Venus"]\ncrates = [40, 25, 10]\nplt.bar(planets, crates)\nplt.title("Crates per planet")\nplt.ylabel("crates")\nplt.show()', ['plt.title(|)', '"Crates per planet"', 'plt.ylabel(|)', '"crates"'], 'title', 1],
    ['v3', { blind: true, vary: ['30, 42, 38, 55, 61', '60, 50, 52, 31, 20'], want: two({ marks: [m('plot', [1, 2, 3, 4, 5], [30, 42, 38, 55, 61])] }, { marks: [m('plot', [1, 2, 3, 4, 5], [60, 50, 52, 31, 20])] }) },
      IMP + 'months = [1, 2, 3, 4, 5]\nfuel = [30, 42, 38, 55, 61]\n¦\nplt.show()', IMP + 'months = [1, 2, 3, 4, 5]\nfuel = [30, 42, 38, 55, 61]\nplt.plot(months, fuel)\nplt.show()', ['plt.bar(|)', 'plt.plot(|)', 'months, ', 'fuel'], 'plot', 2],
    ['v4', { vary: ['20, 35, 28, 40', '9, 3, 12, 6'], want: two({ marks: [m('plot', [1, 2, 3, 4], [20, 35, 28, 40], 'Mars'), m('plot', [1, 2, 3, 4], [30, 22, 25, 15], 'Moon')], legend: true }, { marks: [m('plot', [1, 2, 3, 4], [9, 3, 12, 6], 'Mars'), m('plot', [1, 2, 3, 4], [30, 22, 25, 15], 'Moon')], legend: true }) },
      IMP + 'months = [1, 2, 3, 4]\nmars = [20, 35, 28, 40]\nmoon = [30, 22, 25, 15]\nplt.plot(months, mars, label="Mars")¦\nplt.show()', IMP + 'months = [1, 2, 3, 4]\nmars = [20, 35, 28, 40]\nmoon = [30, 22, 25, 15]\nplt.plot(months, mars, label="Mars")\nplt.plot(months, moon, label="Moon")\nplt.legend()\nplt.show()', ['plt.plot(|)', 'months, ', 'moon, ', 'label="Moon"', 'plt.legend()|'], 'legend', 2],
    ['v5', { vary: ['"Mars": 40, "Moon": 95, "Io": 60', '"Mars": 80, "Moon": 5, "Io": 90'], want: two({ marks: [m('bar', ['Moon', 'Io', 'Mars'], [95, 60, 40])] }, { marks: [m('bar', ['Io', 'Mars', 'Moon'], [90, 80, 5])] }) },
      IMP + 'crates = {"Mars": 40, "Moon": 95, "Io": 60}\n¦\nplt.bar(names, [crates[n] for n in names])\nplt.show()', IMP + 'crates = {"Mars": 40, "Moon": 95, "Io": 60}\nnames = sorted(crates, key=crates.get, reverse=True)\nplt.bar(names, [crates[n] for n in names])\nplt.show()', ['names = ', 'sorted(', 'crates, ', 'key=crates.get, ', 'reverse=True', ')'], 'sorted', 3],
    ['v6', { blind: true, vary: ['12, 25, 31, 48, 60', '50, 41, 30, 22, 9'], want: two({ marks: [m('scatter', [5, 10, 14, 20, 26], [12, 25, 31, 48, 60])] }, { marks: [m('scatter', [5, 10, 14, 20, 26], [50, 41, 30, 22, 9])] }) },
      IMP + 'weight = [5, 10, 14, 20, 26]\nfuel = [12, 25, 31, 48, 60]\n¦\nplt.show()', IMP + 'weight = [5, 10, 14, 20, 26]\nfuel = [12, 25, 31, 48, 60]\nplt.scatter(weight, fuel)\nplt.show()', ['plt.bar(|)', 'plt.scatter(|)', 'weight, ', 'fuel'], 'scatter', 3],
    ['v7', { vary: ['5, 6, 6, 7, 7, 7, 8, 8, 9, 15', '1, 2, 9, 10, 10, 11, 11, 11, 11, 11'], want: two({ marks: [m('hist', [5, 7, 9, 11, 13, 15], [3, 5, 1, 0, 1])] }, { marks: [m('hist', [1, 3, 5, 7, 9, 11], [2, 0, 0, 0, 8])] }) },
      IMP + 'hours = [5, 6, 6, 7, 7, 7, 8, 8, 9, 15]\n¦\nplt.show()', IMP + 'hours = [5, 6, 6, 7, 7, 7, 8, 8, 9, 15]\nplt.hist(hours, bins=5)\nplt.show()', ['plt.hist(|)', 'hours, ', 'bins=5'], 'hist', 4],
    ['v8', { vary: ['94, 96, 98', '91, 99, 92'], want: two({ marks: [m('bar', ['Bolt', 'Nibs', 'Leo'], [94, 96, 98])], ylim: [0, 100] }, { marks: [m('bar', ['Bolt', 'Nibs', 'Leo'], [91, 99, 92])], ylim: [0, 100] }) },
      IMP + 'crew = ["Bolt", "Nibs", "Leo"]\nscore = [94, 96, 98]\nplt.bar(crew, score)\nplt.ylim(90¦, 100)\nplt.show()', IMP + 'crew = ["Bolt", "Nibs", "Leo"]\nscore = [94, 96, 98]\nplt.bar(crew, score)\nplt.ylim(0, 100)\nplt.show()', ['0', '90', '100'], 'ylim', 4],
    ['v9', { vary: ['40, 95, 60', '88, 12, 60'], want: two({ marks: [m('bar', ['Mars', 'Moon', 'Io'], [40, 95, 60], '', ['gray', 'gold', 'gray'])] }, { marks: [m('bar', ['Mars', 'Moon', 'Io'], [88, 12, 60], '', ['gold', 'gray', 'gray'])] }) },
      IMP + 'planets = ["Mars", "Moon", "Io"]\ncrates = [40, 95, 60]\ncolors = ["gray" for c in crates]\nplt.bar(planets, crates¦)\nplt.show()', IMP + 'planets = ["Mars", "Moon", "Io"]\ncrates = [40, 95, 60]\ncolors = ["gold" if c == max(crates) else "gray" for c in crates]\nplt.bar(planets, crates, color=colors)\nplt.show()', ['"gold" ', 'if ', 'c == max(crates) ', 'else ', ', color=colors'], 'color', 5],
    ['v10', { files: [{ 'trips.csv': CSV[0] }, { 'trips.csv': CSV[1] }], want: two({ marks: [m('bar', ['Mars', 'Venus', 'Moon'], [120, 80, 60])], title: '*' }, { marks: [m('bar', ['Io', 'Moon', 'Mars'], [95, 45, 40])], title: '*' }) },
      'import csv\nimport matplotlib.pyplot as plt\n\ntotals = {}\nwith open("trips.csv") as f:\n    for row in csv.DictReader(f):\n        ¦\n\nplt.show()', 'import csv\nimport matplotlib.pyplot as plt\n\ntotals = {}\nwith open("trips.csv") as f:\n    for row in csv.DictReader(f):\n        totals[row["planet"]] = totals.get(row["planet"], 0) + int(row["crates"])\nnames = sorted(totals, key=totals.get, reverse=True)\nplt.bar(names, [totals[n] for n in names])\nplt.title("Mars gets the most crates")\nplt.show()',
      ['totals[row["planet"]] = ', 'totals.get(row["planet"], 0) ', '+ int(row["crates"])', 'names = sorted(totals, key=totals.get, reverse=True)', 'plt.bar(|)', 'names, ', '[totals[n] for n in names]', 'plt.title(|)', '"Mars gets the most crates"'], 'story', 5]
  ].map(function (r, i, all) {
    var at = r[2].indexOf('¦'), d = r[1], last = i === all.length - 1;
    return { id: r[0], web: true, py: true, pyd: true, plot: true, kind: 'plot', files: (d.files || [{}, {}]).map(function (f) { return Object.assign({}, f, { 'matplotlib.py': PLOT }); }), hide: 'matplotlib.py', vary: d.vary || null, want: d.want, blind: !!d.blind, starter: r[2].replace('¦', ''), solution: r[3], keys: r[4], tag: r[5], planet: r[6], par: P.count(r[3]), caret: [r[0] === 'v8' ? at - 2 : at, at], boss: last, win: last ? 'winPlot' : '' };
  });
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }

  function read(got) { try { return JSON.parse(got.saved['chart.json']); } catch (e) { return null; } }
  function same(a, b) { return a.length === b.length && a.every(function (v, i) { return typeof v === 'number' && typeof b[i] === 'number' ? Math.abs(v - b[i]) < 1e-6 : v === b[i]; }); }
  function low(s) { return String(s).trim().toLowerCase(); }
  function paint(k) { var c = k.color, n = k.kind === 'plot' ? 1 : k.y.length; return Array.isArray(c) ? c.map(low) : Array.from({ length: n }, function () { return low(c || ''); }); }
  function compare(want, got) { // null = ตรง | {why, v, n, got}
    var g = read(got), i, w, k; if (!g || !g.marks.length) return { why: 'plnone' };
    for (i = 0; i < want.marks.length; i++) {
      w = want.marks[i]; k = want.marks.length > 1 ? g.marks.filter(function (x) { return same(x.y, w.y); })[0] : g.marks[0]; if (!k) return g.marks.length < want.marks.length ? { why: 'plmore', n: want.marks.length, got: g.marks.length } : { why: 'ply' };
      if (k.kind !== w.kind) return { why: 'plkind', v: k.kind };
      if (!same(k.x, w.x)) return { why: w.kind === 'hist' ? 'plbins' : same(k.x.slice().sort(), w.x.slice().sort()) ? 'plorder' : 'plx' }; if (!same(k.y, w.y)) return { why: 'ply' };
      if (w.label && low(k.label) !== low(w.label)) return { why: 'pllabel', v: w.label };
      if (w.color && !same(paint(k), w.color)) return { why: 'plcolor' };
    }
    if (g.marks.length > want.marks.length) return { why: 'plextra', n: want.marks.length, got: g.marks.length };
    if (want.title === '*' ? !g.title.trim() : want.title && low(g.title) !== low(want.title)) return { why: 'pltitle', v: want.title === '*' ? '' : want.title };
    if (want.ylabel && low(g.ylabel) !== low(want.ylabel)) return { why: 'plylab', v: want.ylabel };
    if (want.legend && !g.legend) return { why: 'pllegend' };
    if (want.ylim && !(g.ylim && g.ylim[0] === 0 && (g.ylim[1] == null || g.ylim[1] >= 100))) return { why: 'pllim' };
    return g.shown ? null : { why: 'plshow' };
  }
  function explain(e) {
    if (/shape mismatch|same first dimension|must be the same size/.test(e.msg)) return { why: 'plsize', line: e.line };
    if (e.kind === 'AttributeError' && /module 'matplotlib/.test(e.msg)) return { why: 'plcmd', v: (/attribute '(\w+)'/.exec(e.msg) || [])[1], line: e.line }; return null;
  }

  /* กราฟ → SVG (ข้อความทุกตัวผ่าน textContent) · สีรับเฉพาะชื่อในตารางนี้ */
  var HUE = { gold: 'gold', yellow: 'gold', orange: 'gold', gray: 'off', grey: 'off', silver: 'off', lightgray: 'off', red: 'err', tomato: 'err', white: 'white' };
  function ticks(lo, hi) { var s = (hi - lo) / 4 || 1, p = Math.pow(10, Math.floor(Math.log10(s))), k = [1, 2, 2.5, 5, 10].filter(function (q) { return q * p >= s; })[0] * p, o = []; for (var v = Math.ceil(lo / k - 1e-9) * k; v <= hi + k * 1e-6; v += k) o.push(+v.toFixed(6)); return o; }
  function draw(g, tall) {
    var NS = 'http://www.w3.org/2000/svg', doc = root.document, W = 340, H = tall || 226, L = g.ylabel ? 52 : 38, R = 12, T = g.title ? 32 : 14, B = g.xlabel ? 42 : 28;
    function el(tag, at, text) { var n = doc.createElementNS(NS, tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); if (text != null) n.textContent = text; return n; }
    var s = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'pl', role: 'img' }), ms = g.marks, side = ms.length && ms.every(function (k) { return k.kind === 'barh'; }), all = [].concat.apply([], ms.map(function (k) { return k.y; })).map(Number).filter(isFinite), bars = ms.some(function (k) { return /bar|hist/.test(k.kind); });
    var lo = bars ? Math.min.apply(0, all.concat(0)) : Math.min.apply(0, all), hi = Math.max.apply(0, all.concat(bars ? 0 : [])), pad = (hi - lo) * .08 || 1; hi += pad; if (!bars || lo < 0) lo -= pad; if (g.ylim && !side) { if (g.ylim[0] != null) lo = +g.ylim[0]; if (g.ylim[1] != null) hi = +g.ylim[1]; } if (!(hi > lo)) hi = lo + 1;
    var cats = [], num = ms.every(function (k) { return k.kind !== 'barh' && k.x.every(function (v) { return typeof v === 'number'; }); }); ms.forEach(function (k) { k.x.forEach(function (v) { if (cats.indexOf(v) < 0) cats.push(v); }); });
    var xs = num ? cats.slice().sort(function (a, b) { return a - b; }) : cats, x0 = xs[0], x1 = xs[xs.length - 1], gap = num && xs.length > 1 ? Math.min.apply(0, xs.slice(1).map(function (v, i) { return v - xs[i]; })) : 1, edge = ms.some(function (k) { return k.kind === 'bar'; }) ? gap * .6 : ms.some(function (k) { return k.kind === 'hist'; }) ? 0 : (x1 - x0) * .05 || 1;
    if (side) L = Math.min(110, 16 + 8 * Math.max.apply(0, cats.map(function (c) { return String(c).length; })));
    var IW = W - L - R, IH = H - T - B, V = function (v) { v = Math.max(lo, Math.min(hi, v)); return side ? L + (v - lo) / (hi - lo) * IW : T + IH - (v - lo) / (hi - lo) * IH; };
    function X(v) { return num ? L + (v - x0 + edge) / (x1 - x0 + 2 * edge || 1) * IW : L + (cats.indexOf(v) + .5) / cats.length * IW; }
    function Y(v) { return T + IH - (cats.indexOf(v) + .5) / cats.length * IH; }
    ticks(lo, hi).forEach(function (v) { var p = V(v); s.append(side ? el('path', { d: 'M' + p + ' ' + T + 'V' + (T + IH), class: 'gr' }) : el('path', { d: 'M' + L + ' ' + p + 'H' + (W - R), class: 'gr' }), side ? el('text', { x: p, y: T + IH + 17, 'text-anchor': 'middle' }, v) : el('text', { x: L - 6, y: p + 4, 'text-anchor': 'end' }, v)); });
    ms.forEach(function (k, n) {
      var base = ['jade', 'gold', 'white'][n % 3], c = paint(k).map(function (v) { return HUE[v] || base; }), i, w;
      if (k.kind === 'hist') { for (i = 0; i < k.y.length; i++) { var a = X(k.x[i]), b = X(k.x[i + 1]); s.append(el('rect', { x: a + .75, y: V(k.y[i]), width: Math.max(0, b - a - 1.5), height: V(lo) - V(k.y[i]), class: 'mk f-' + c[i] })); } }
      else if (k.kind === 'bar') { w = Math.max(2, (num ? gap / (x1 - x0 + 2 * edge) : 1 / cats.length) * IW * .7); k.x.forEach(function (v, j) { var y = V(k.y[j]), z = V(Math.max(lo, 0)); s.append(el('rect', { x: X(v) - w / 2, y: Math.min(y, z), width: w, height: Math.abs(z - y), rx: 3, class: 'mk f-' + c[j] })); }); }
      else if (k.kind === 'barh') { w = IH / cats.length * .7; k.x.forEach(function (v, j) { s.append(el('rect', { x: L, y: Y(v) - w / 2, width: Math.max(0, V(k.y[j]) - L), height: w, rx: 3, class: 'mk f-' + c[j] })); }); }
      else if (k.kind === 'plot') s.append(el('polyline', { points: k.x.map(function (v, j) { return X(v) + ',' + V(k.y[j]); }).join(' '), class: 'mk ln l-' + c[0] }));
      else k.x.forEach(function (v, j) { s.append(el('circle', { cx: X(v), cy: V(k.y[j]), r: 5, class: 'mk f-' + (c[j] || base) })); });
    });
    s.append(el('path', { d: 'M' + L + ' ' + T + 'V' + (T + IH) + 'H' + (W - R), class: 'ax' }));
    if (side) cats.forEach(function (v) { s.append(el('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, v)); });
    else (num && xs.length > 8 ? ticks(x0, x1) : xs).forEach(function (v) { s.append(el('text', { x: X(v), y: T + IH + 17, 'text-anchor': 'middle' }, v)); });
    if (g.title) s.append(el('text', { x: L + IW / 2, y: 18, 'text-anchor': 'middle', class: 'ti' }, g.title));
    if (g.xlabel) s.append(el('text', { x: L + IW / 2, y: H - 7, 'text-anchor': 'middle' }, g.xlabel)); if (g.ylabel) s.append(el('text', { x: 14, y: T + IH / 2, 'text-anchor': 'middle', transform: 'rotate(-90 14 ' + (T + IH / 2) + ')' }, g.ylabel));
    if (g.legend) ms.filter(function (k) { return k.label; }).forEach(function (k, i) { var y = T + 10 + i * 17, c = HUE[paint(k)[0]] || ['jade', 'gold', 'white'][ms.indexOf(k) % 3]; s.append(el('rect', { x: L + 10, y: y - 8, width: 10, height: 10, rx: 2, class: 'f-' + c }), el('text', { x: L + 26, y: y + 1 }, k.label)); });
    s.setAttribute('aria-label', (g.title ? g.title + ': ' : '') + ms.map(function (k) { return k.kind + ' ' + (k.kind === 'hist' ? k.y : k.x.map(function (v, i) { return v + ' ' + k.y[i]; })).join(', '); }).join(' · ')); return s;
  }

  function stage(host, lv, run) { // run(งาน) → [{out, saved, error}] | 'load' | 'loop'
    function T(k) { return TEXT[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'][k]; }
    var files = Object.keys(lv.files[0]).filter(function (n) { return n !== lv.hide; }), goal = Object.assign({}, lv.want[0]); if (goal.title === '*') goal.title = '?';
    function plot(g) { var v = host.querySelector('.sq-view'), h = v && v.clientHeight > 40 ? Math.max(150, Math.min(240, Math.round(340 * (v.clientHeight - 12) / (v.clientWidth - 16)))) : files.length ? 178 : 0; return draw(g, h); } // สัดส่วนตามจอที่เหลือ ตัวเลขจึงไม่เล็กลงเมื่อมีแท็บ
    function ask() { var p = root.document.createElement('p'); p.className = 'pl-ask'; p.textContent = T(lv.id + 'q'); return p; } // ด่านเลือกกราฟ: โชว์คำถามแทนคำตอบ
    return root.CodeSpaceScreen(host, {
      pages: ['want'].concat(files), label: function (n) { return n === 'want' ? T(lv.blind ? 'plask' : 'plgoal') : n; }, page: function (n) { return n === 'want' ? { node: lv.blind ? ask() : plot(goal) } : { text: lv.files[0][n] }; }, out: TEXT, outKey: 'plmine', noneKey: 'plmine', gift: '',
      check: async function (code) {
        var n = P.count(code), no = function (bad) { return { pass: false, stars: 0, commands: n, bad: bad }; }; if (!n) return no({ why: '', key: 'eEmpty' });
        var r = await run(D.jobs(lv, code)); if (r === 'load') return no({ why: 'dload' }); if (r === 'loop') return no({ why: '', key: 'eLong' });
        var bad = r[0].error ? explain(r[0].error) || D.explain(r[0].error, code) : compare(lv.want[0], r[0]), g = read(r[0]), wide = !bad && !r[1].error && !compare(lv.want[1], r[1]);
        return { pass: !bad, commands: n, bad: bad, stars: bad ? 0 : 1 | (wide ? 2 : 0) | (n <= lv.par ? 4 : 0), show: g && g.marks.length && !r[0].error ? { get node() { return plot(g); } } : null };
      }
    });
  }

  var TEXT = {
    th: {
      setplot: 'กราฟ', gPlot: 'ได้กราฟที่ถูก', winPlot: 'กราฟนี้กัปตันดูแวบเดียวก็เข้าใจ', plgoal: 'เป้าหมาย', plask: 'คำถาม', plmine: 'กราฟของฉัน',
      v1: 'แท่งแรก', v2: 'ตั้งชื่อให้กราฟ', v3: 'เลือกให้ถูก 1', v4: 'สองเส้นคู่กัน', v5: 'เรียงก่อนวาด', v6: 'เลือกให้ถูก 2', v7: 'ส่วนใหญ่อยู่ตรงไหน', v8: 'กราฟที่หลอกตา', v9: 'ให้ตาไปจุดเดียว', v10: 'จากไฟล์ถึงกัปตัน',
      v3q: 'เชื้อเพลิงเพิ่มหรือลดในแต่ละเดือน', v6q: 'ของหนักขึ้น ใช้เชื้อเพลิงมากขึ้นจริงไหม',
      v1b: '`matplotlib` คือเครื่องมือวาดกราฟของ Python เรียกสั้นๆ ว่า `plt` กราฟแท่งใช้เทียบของหลายอย่าง สั่ง `plt.bar(ชื่อ, ค่า)` แล้วปิดท้ายด้วย `plt.show()`',
      v2b: 'กราฟนี้ไม่มีใครรู้ว่าเทียบอะไร ใส่ชื่อ `"Crates per planet"` ด้วย `plt.title()` และชื่อแกนตั้ง `"crates"` ด้วย `plt.ylabel()`',
      v3b: 'กัปตันอยากเห็นว่าค่าเปลี่ยนไปยังไงตามเวลา แท่ง `bar` เทียบของคนละอย่าง ส่วนเส้น `plot` โชว์การเปลี่ยนแปลงต่อเนื่อง เลือกอันที่ตอบคำถาม',
      v4b: 'เทียบดาวสองดวงในกราฟเดียว เพิ่มเส้นของ `moon` ใส่ `label="Moon"` ไว้ แล้วสั่ง `plt.legend()` ให้ขึ้นป้ายบอกว่าเส้นไหนของใคร',
      v5b: 'แท่งที่เรียงจากมากไปน้อยอ่านง่ายกว่ามาก `sorted()` เรียงชื่อตามจำนวนลังได้ด้วย `key=crates.get` และ `reverse=True` ให้มากมาก่อน',
      v6b: 'อยากรู้ว่าสองค่าไปด้วยกันไหม กราฟจุด `scatter` วางของแต่ละชิ้นเป็นหนึ่งจุด ถ้าจุดเรียงเฉียงขึ้น แปลว่าไปด้วยกัน',
      v7b: '`plt.hist()` แบ่งตัวเลขเป็นช่วง แล้วนับว่าแต่ละช่วงมีกี่ตัว เห็นทันทีว่าส่วนใหญ่ใช้กี่ชั่วโมงและมีตัวไหนแปลก แบ่งเป็น 5 ช่วงด้วย `bins=5`',
      v8b: 'คะแนนต่างกันแค่ 4 แต่กราฟทำให้ดูห่างกันหลายเท่า เพราะแกนเริ่มที่ 90 แก้ `plt.ylim()` ให้เริ่มจาก 0',
      v9b: 'ถ้าทุกแท่งสีเดียวกัน คนดูต้องหาเอง ให้แท่งที่มากสุดเป็น `"gold"` ที่เหลือเป็น `"gray"` แล้วส่งสีเข้า `plt.bar()` ด้วย `color=colors`',
      v10b: 'รวมลังของแต่ละดาวจาก `trips.csv` เรียงจากมากไปน้อย วาดกราฟแท่ง แล้วตั้งชื่อกราฟเป็นสิ่งที่เจอ ชื่อที่ดีบอกคำตอบเลย',
      v1h1: 'ชื่อมาก่อน ค่ามาทีหลัง', v1h2: 'plt.bar(planets, crates) แล้ว plt.show()', v2h1: 'ข้อความต้องอยู่ในเครื่องหมายคำพูด', v2h2: 'plt.title("Crates per planet") แล้ว plt.ylabel("crates")', v3h1: 'เดือนต่อเนื่องกัน จึงควรลากเป็นเส้น', v3h2: 'plt.plot(months, fuel)', v4h1: 'ทำเหมือนเส้นของ mars แต่เปลี่ยนชื่อ', v4h2: 'plt.plot(months, moon, label="Moon") แล้ว plt.legend()', v5h1: 'เก็บผลไว้ในตัวแปร names', v5h2: 'names = sorted(crates, key=crates.get, reverse=True)',
      v6h1: 'น้ำหนักเป็นแกนนอน เชื้อเพลิงเป็นแกนตั้ง', v6h2: 'plt.scatter(weight, fuel)', v7h1: 'ส่งแค่ hours กับจำนวนช่วง', v7h2: 'plt.hist(hours, bins=5)', v8h1: 'ตัวแรกในวงเล็บคือจุดเริ่มของแกน', v8h2: 'plt.ylim(0, 100)', v9h1: 'ใส่ if กับ else ไว้หน้า for', v9h2: '["gold" if c == max(crates) else "gray" for c in crates] แล้วเพิ่ม color=colors', v10h1: 'บวกเข้า totals ในลูป แล้วเรียงกับวาดเหมือนด่าน 5', v10h2: 'totals[row["planet"]] = totals.get(row["planet"], 0) + int(row["crates"])',
      wplnone: 'ยังไม่มีกราฟ', wplshow: 'วาดแล้ว แต่ยังไม่ได้สั่ง plt.show()', wplkind: 'กราฟแบบ {v} ยังไม่ตอบคำถามนี้', wplx: 'ค่าแกนนอนยังไม่ใช่', wply: 'ค่าของกราฟยังไม่ใช่', wplorder: 'ข้อมูลถูกแล้ว แต่ลำดับยังไม่ใช่', wplbins: 'จำนวนช่วงยังไม่ใช่', wplmore: 'ต้องมี {n} เส้น ตอนนี้มี {got}', wplextra: 'วาดเกินมา ต้องมี {n} ตอนนี้มี {got}', wpllabel: 'เส้นนี้ยังไม่มี label ชื่อ {v}', wplcolor: 'สียังไม่ใช่ แท่งที่มากสุดต้องเป็น gold ที่เหลือ gray', wpltitle: 'ยังไม่มีชื่อกราฟ {v}', wplylab: 'แกนตั้งยังไม่ได้ชื่อ {v}', wpllegend: 'ยังไม่มีป้ายบอกเส้น', wpllim: 'แกนตั้งต้องเริ่มจาก 0 และเห็นถึง 100', wplsize: 'สองรายการยาวไม่เท่ากัน', wplcmd: 'ด่านนี้ไม่มีคำสั่ง plt.{v}'
    },
    en: {
      setplot: 'Charts', gPlot: 'The chart is right', winPlot: 'The captain gets it at one look', plgoal: 'Goal', plask: 'Question', plmine: 'My chart',
      v1: 'The first bars', v2: 'Say what it is', v3: 'Pick a chart 1', v4: 'Two lines', v5: 'Sort, then draw', v6: 'Pick a chart 2', v7: 'What is usual', v8: 'A chart that lies', v9: 'One bright bar', v10: 'File to captain',
      v3q: 'Is the fuel going up or down each month?', v6q: 'Do heavier loads really use more fuel?',
      v1b: '`matplotlib` draws charts in Python. We call it `plt`. A bar chart compares different things. Write `plt.bar(names, values)`, then finish with `plt.show()`.',
      v2b: 'Nobody can tell what this chart compares. Add the title `"Crates per planet"` with `plt.title()`, and name the side axis `"crates"` with `plt.ylabel()`.',
      v3b: 'The captain wants to see change over time. `bar` compares separate things. The line from `plot` shows change step by step. Pick the one that answers the question.',
      v4b: 'Compare two planets in one chart. Add a line for `moon` with `label="Moon"`, then call `plt.legend()` to show which line is which.',
      v5b: 'Bars are easier to read from most to least. `sorted()` can sort the names by crates with `key=crates.get`, and `reverse=True` puts the biggest first.',
      v6b: 'Do two values move together? `scatter` draws one dot for each load. If the dots climb to the right, they move together.',
      v7b: '`plt.hist()` cuts numbers into ranges and counts how many are in each. You see the usual hours and any strange value. Use 5 ranges with `bins=5`.',
      v8b: 'The scores differ by only 4, but the bars look many times apart because the axis starts at 90. Change `plt.ylim()` so it starts from 0.',
      v9b: 'If every bar has the same colour, people must search. Make the biggest bar `"gold"` and the rest `"gray"`, then send the colours to `plt.bar()` with `color=colors`.',
      v10b: 'Add up the crates for each planet from `trips.csv`, sort from most to least and draw bars. Then make the title say what you found. A good title gives the answer.',
      v1h1: 'Names first, values second.', v1h2: 'plt.bar(planets, crates) then plt.show()', v2h1: 'Text must be inside quote marks.', v2h2: 'plt.title("Crates per planet") then plt.ylabel("crates")', v3h1: 'Months follow each other, so draw a line.', v3h2: 'plt.plot(months, fuel)', v4h1: 'Copy the line for mars and change the names.', v4h2: 'plt.plot(months, moon, label="Moon") then plt.legend()', v5h1: 'Keep the result in names.', v5h2: 'names = sorted(crates, key=crates.get, reverse=True)',
      v6h1: 'Weight goes across, fuel goes up.', v6h2: 'plt.scatter(weight, fuel)', v7h1: 'Give it hours and the number of ranges.', v7h2: 'plt.hist(hours, bins=5)', v8h1: 'The first number is where the axis starts.', v8h2: 'plt.ylim(0, 100)', v9h1: 'Put if and else before for.', v9h2: '["gold" if c == max(crates) else "gray" for c in crates] and add color=colors', v10h1: 'Add to totals in the loop, then sort and draw like level 5.', v10h2: 'totals[row["planet"]] = totals.get(row["planet"], 0) + int(row["crates"])',
      wplnone: 'There is no chart yet.', wplshow: 'The chart is drawn, but plt.show() is missing.', wplkind: 'A {v} chart does not answer this question.', wplx: 'The values across are not right yet.', wply: 'The values in the chart are not right yet.', wplorder: 'The data is right, but the order is not.', wplbins: 'The number of ranges is not right.', wplmore: 'You need {n} lines. There is {got} now.', wplextra: 'There are too many. You need {n}, but there are {got}.', wpllabel: 'This line needs the label {v}.', wplcolor: 'The colours are not right. The biggest bar is gold, the rest are gray.', wpltitle: 'The chart has no title {v}', wplylab: 'The side axis is not named {v} yet.', wpllegend: 'The chart does not show which line is which.', wpllim: 'The side axis must start at 0 and reach 100.', wplsize: 'The two lists have different lengths.', wplcmd: 'There is no plt.{v} in this level.'
    }
  };
  return { LEVELS: LEVELS, PLOT: PLOT, TEXT: TEXT, level: level, compare: compare, explain: explain, draw: draw, stage: stage };
});
