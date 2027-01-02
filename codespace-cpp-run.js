/* codespace-cpp-run.js — ตัวรัน C++ ขนาดเล็กของเกม Homeward: แปลง ตรวจชนิด แล้วรันในเบราว์เซอร์ (ไม่ใช้เน็ต ไม่แตะ DOM) · กฎ: docs/rules/codespace.md
   รู้จักเฉพาะส่วนที่ใช้เรียน: int double bool char string vector<T> struct/class (เมธอด ตัวสร้าง private) reference pointer const auto if while do for ·
   ของที่ C++ จริงมีแต่ที่นี่ไม่มี = error 'clater' (ไม่บอกว่าผู้เล่นผิด) · ของที่ C++ ปล่อยให้พังเงียบ (ช่องเกิน, nullptr, ตัวแปรไม่มีค่า) ที่นี่บอกตรงๆ
   ผลถูกเทียบกับ g++ จริงใน tests/codespace-cpp-runs.json · run(src) → {ok, out, error: {why, v, n, got, line}}
   ทุกตัวแปร ช่อง และฟิลด์เป็นกล่อง {v: ค่า} — reference กับ pointer คือการถือกล่องเดียวกัน · ข้อความเก็บเป็นไบต์ UTF-8 ให้ size() ตรงกับของจริง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CodeSpaceCppRun = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LATER = /^(alignas|asm|case|catch|cin|cerr|concept|constexpr|consteval|decltype|default|delete|dynamic_cast|enum|explicit|extern|float|friend|goto|inline|long|mutable|new|noexcept|operator|printf|protected|register|reinterpret_cast|scanf|short|signed|sizeof|static|switch|template|throw|try|typedef|typename|union|unsigned|virtual|volatile)$/;
  var WORD = /^(auto|bool|break|char|class|const|continue|do|double|else|false|for|if|int|namespace|nullptr|private|public|return|static_cast|struct|this|true|using|void|while)$/;
  var STD = /^(cout|endl|string|vector|max|min|abs|swap|to_string)$/, BASE = /^(int|double|bool|char)$/, BIG = 18446744073709551616;
  function fail(why, line, more) { throw Object.assign({ cpp: true, why: why, line: line || 0 }, more); }
  function bytes(s) { return unescape(encodeURIComponent(s)); }
  function words(s) { try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }

  function lex(src) {
    var re = /(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(#[^\n]*)|([A-Za-z_]\w*)|(\d+\.\d*|\.\d+|\d+)([A-Za-z_'.]?)|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|(<<=|>>=|<=>|\+\+|--|->|::|&&|\|\||<<|>>|[-+*\/%<>=!&|^]=|[-+*\/%<>=!?:;,.(){}\[\]&|^~])/y, line = 1, out = [], m, std = false, inc = {};
    function esc(s) { return s.replace(/\\(.)/g, function (a, c) { return { n: '\n', t: '\t', '"': '"', "'": "'", '\\': '\\', 0: '\0' }[c] || fail('csyntax', line); }); }
    while (re.lastIndex < src.length) {
      var at = re.lastIndex; m = re.exec(src);
      if (!m) { if (src[at] === '"') fail('cstring', line); if (src[at] === "'") fail('cquote', line); fail('csyntax', line); }
      if (m[2]) { var h = /^#\s*include\s*<([\w.]+)>\s*(\/\/.*)?$/.exec(m[2].trim()); if (!h) fail(/^#\s*(define|if|endif|pragma|ifdef|ifndef|else|undef)\b/.test(m[2]) ? 'clater' : 'csyntax', line, { v: m[2].split(/\s/)[0] }); if (!/^(iostream|string|vector|algorithm|cmath)$/.test(h[1])) fail('clater', line, { v: '<' + h[1] + '>' }); inc[h[1]] = true; }
      else if (m[3]) { if (m[3] === 'std') std = true; else { if (LATER.test(m[3])) fail('clater', line, { v: m[3] }); out.push({ k: WORD.test(m[3]) ? 'word' : 'id', v: m[3], line: line, std: std === 2 }); std = false; } }
      else if (m[4]) { if (m[5]) fail(/[.]/.test(m[5]) ? 'csyntax' : 'clater', line, { v: m[0] }); if (m[4].indexOf('.') < 0 && +m[4] > 2147483647) fail('clater', line, { v: m[4] }); if (/^0\d/.test(m[4])) fail('clater', line, { v: m[4] }); out.push({ k: 'num', v: m[4], line: line }); }
      else if (m[6] != null) out.push({ k: 'str', v: bytes(esc(m[6])), line: line });
      else if (m[7] != null) { var c = bytes(esc(m[7])); if (c.length !== 1) fail('cquote', line); out.push({ k: 'chr', v: c.charCodeAt(0), line: line }); }
      else if (m[8]) { if (std === true && m[8] === '::') std = 2; else { if (/^(<<=|>>=|<=>|[&|^]=|[|^~])$/.test(m[8]) || m[8] === '::') fail('clater', line, { v: m[8] }); std = false; out.push({ k: 'op', v: m[8], line: line }); } }
      line += m[0].split('\n').length - 1;
    }
    out.push({ k: 'end', v: '', line: line }); out.inc = inc; return out;
  }

  function parse(src) {
    var ts = lex(src), i = 0, open = false, types = Object.create(null);
    function is(v) { return ts[i].v === v && (ts[i].k === 'op' || ts[i].k === 'word'); }
    function eat(v) { if (is(v)) { i++; return true; } return false; }
    function prev() { return ts[Math.max(0, i - 1)].line; }
    function need(v) { if (!eat(v)) fail(v === ';' ? 'csemi' : ts[i].k === 'end' && v === '}' ? 'cbrace' : 'csyntax', i ? prev() : 1); }
    function stray() { fail('csyntax', ts[i].k === 'end' || /^[;)}\]]$/.test(ts[i].v) ? prev() : ts[i].line); }
    function ours(t) { // ชื่อใน std ต้องมี using namespace std หรือ std:: และต้อง include
      if (!open && !t.std) fail('cstd', t.line, { v: t.v }); if (t.v === 'vector' && !ts.inc.vector) fail('cimport', t.line, { v: '<vector>' }); if (/^(cout|endl)$/.test(t.v) && !ts.inc.iostream) fail('cimport', t.line, { v: '<iostream>' }); if (/^(string|to_string)$/.test(t.v) && !ts.inc.string && !ts.inc.iostream) fail('cimport', t.line, { v: '<string>' });
    }
    function id() { if (ts[i].k !== 'id') stray(); return ts[i++].v; }
    function typed(t) { return t.k === 'word' && (BASE.test(t.v) || t.v === 'auto') || t.k === 'id' && (t.v === 'string' || t.v === 'vector' || types[t.v]); }
    function base() { // ชนิดโดยไม่รวม * และ & · null = ตรงนี้ไม่ใช่ชนิด
      var t = ts[i], n; if (!typed(t)) return null; i++; n = t.v; if (t.k === 'id' && !types[n]) ours(t);
      if (n === 'vector') { if (!eat('<')) fail('clater', t.line, { v: 'vector' }); var a = base(); if (!a) unknown(); while (eat('*')) a += '*'; if (is('>>')) ts[i] = { k: 'op', v: '>', line: ts[i].line }; else if (!eat('>')) stray(); n += '<' + a + '>'; }
      return n;
    }
    function unknown() { if (ts[i].k === 'id') fail('cname', ts[i].line, { v: ts[i].v }); stray(); }
    function decl(b, k, field) { // ส่วนหลังชนิด: *p  &r  ชื่อ  ค่าเริ่ม
      var d = { s: 'var', type: b, konst: k }; while (is('*')) { if (k) fail('clater', ts[i].line, { v: 'const *' }); i++; d.type += '*'; } if (eat('&')) d.ref = true; if (is('&&')) fail('clater', ts[i].line, { v: '&&' }); d.line = ts[i].line; d.name = id(); if (is('[')) fail('clater', ts[i].line, { v: '[ ]' });
      if (eat('=')) d.init = value(); else if (is('{')) d.init = brace(); else if (is('(') && !field) { d.args = args(); if (!d.args.length) fail('csyntax', d.line); } return d;
    }
    function decls(k) { var b = base(), a = []; if (!b) unknown(); do a.push(decl(b, k)); while (eat(',')); return a; }
    function starts() { // บรรทัดนี้เป็นการประกาศตัวแปรไหม
      if (is('const')) return true; if (typed(ts[i])) return !(ts[i + 1].k === 'op' && /^[({]$/.test(ts[i + 1].v)); if (ts[i].k === 'id' && ts[i + 1].k === 'id') fail('cname', ts[i].line, { v: ts[i].v }); return false;
    }

    function unit() {
      var top = [];
      while (ts[i].k !== 'end') {
        if (eat(';')) continue; if (eat('using')) { if (!is('namespace')) fail('clater', ts[i].line, { v: 'using' }); i++; if ( ts[i].k !== 'op' && ts[i].k !== 'id' && ts[i].k !== 'end') stray(); continue; }
        if (is('struct') || is('class')) { top.push(klass()); continue; }
        var k = eat('const'), ln = ts[i].line, t = eat('void') ? 'void' : base(); if (!t) { if (ts[i].k === 'id' && ts[i + 1].v === '(') fail('cret', ln, { v: ts[i].v }); unknown(); }
        var from = i; while (eat('*')) t += '*'; if (is('&')) fail('clater', ts[i].line, { v: '&' });
        if (ts[i].k === 'id' && ts[i + 1].v === '(' && (t === 'void' || !(ts[i + 2].k === 'num' || ts[i + 2].k === 'str'))) { top.push(func({ type: t, name: id(), line: ts[i - 1].line })); continue; }
        if (t === 'void') stray(); i = from; t = t.replace(/\*+$/, ''); do top.push(decl(t, k)); while (eat(',')); need(';');
      }
      top.inc = ts.inc; return top;
    }
    function func(m) {
      need('('); m.s = 'func'; m.params = []; if (is('void') && ts[i + 1].v === ')') i++;
      if (!is(')')) do { var k = eat('const'), b = base(); if (!b) unknown(); var p = { type: b, konst: k, line: ts[i].line }; if (b === 'auto') fail('clater', p.line, { v: 'auto' }); while (is('*')) { if (k) fail('clater', p.line, { v: 'const *' }); i++; p.type += '*'; } if (eat('&')) p.ref = true; if (ts[i].k === 'id') p.name = id(); if (is('=') || is('[')) fail('clater', ts[i].line, { v: ts[i].v === '=' ? '=' : '[ ]' }); m.params.push(p); } while (eat(','));
      need(')'); if (eat('const')) m.konst = true;
      if (m.ctor && eat(':')) { m.list = []; do { var n = { line: ts[i].line, name: id() }; if (is('{')) n.init = brace(); else n.args = args(); m.list.push(n); } while (eat(',')); }
      if (eat(';')) return m; if (!is('{')) fail(ts[i].k === 'op' ? 'csyntax' : 'csemi', prev()); m.body = block(); m.end = prev(); return m;
    }
    function klass() {
      var shut = ts[i++].v === 'class', c = { s: 'class', line: ts[i].line, name: id(), fields: [], methods: [], ctors: [] }; types[c.name] = true; if (is(':')) fail('clater', ts[i].line, { v: 'class … : …' }); need('{');
      while (!is('}')) {
        if (ts[i].k === 'end') fail('cbrace', prev()); if (is('public') || is('private')) { shut = ts[i++].v === 'private'; need(':'); continue; } if (eat(';')) continue;
        if (ts[i].k === 'id' && ts[i].v === c.name && ts[i + 1].v === '(') { var f = func({ ctor: true, name: id(), line: ts[i - 1].line, shut: shut }); if (!f.body) fail('clater', f.line, { v: c.name + '::' + c.name }); c.ctors.push(f); continue; }
        var k = eat('const'), ln = ts[i].line, t = eat('void') ? 'void' : base(), from; if (!t) { if (ts[i].k === 'id' && ts[i + 1].v === '(') fail('cret', ln, { v: ts[i].v }); unknown(); } if (t === 'auto') fail('clater', ln, { v: 'auto' });
        from = i; while (eat('*')) t += '*'; if (ts[i].k === 'id' && ts[i + 1].v === '(') { var m = func({ type: t, name: id(), line: ts[i - 1].line, shut: shut }); if (!m.body) fail('clater', m.line, { v: c.name + '::' + m.name }); c.methods.push(m); continue; }
        if (t === 'void') stray(); i = from; t = t.replace(/\*+$/, ''); do { var d = decl(t, k, true); if (d.ref) fail('clater', d.line, { v: '&' }); d.shut = shut; c.fields.push(d); } while (eat(',')); need(';');
      }
      need('}'); need(';'); return c;
    }

    function block() { var line = ts[i].line, b = []; need('{'); while (!is('}')) { if (ts[i].k === 'end') fail('cbrace', prev()); b.push(stmt()); } i++; return { s: 'block', body: b, line: line }; }
    function simple() { if (starts()) { var k = eat('const'); return { s: 'vars', list: decls(k), line: ts[i].line }; } var line = ts[i].line; return { s: 'do', x: expr(), line: line }; }
    function cond() { need('('); var x = expr(); need(')'); return x; }
    function stmt() {
      var t = ts[i], n; if (is('{')) return block(); if (eat(';')) return { s: 'block', body: [], line: t.line };
      if (eat('if')) { n = { s: 'if', x: cond(), line: t.line }; n.a = stmt(); if (eat('else')) n.b = stmt(); return n; }
      if (eat('while')) { n = { s: 'for', x: cond(), line: t.line }; n.body = stmt(); return n; }
      if (eat('do')) { n = { s: 'for', first: true, line: t.line, body: stmt() }; if (!eat('while')) stray(); n.x = cond(); need(';'); return n; }
      if (eat('for')) {
        need('('); n = { s: 'for', line: t.line }; if (ts[i].k === 'id' && ts[i + 1].v === ':') fail('cvar', ts[i].line, { v: ts[i].v }); if (!is(';')) { n.init = simple(); if (n.init.s === 'vars' && n.init.list.length === 1 && !n.init.list[0].init && eat(':')) { n.s = 'each'; n.v = n.init.list[0]; n.x = expr(); need(')'); n.body = stmt(); return n; } } need(';');
        if (!is(';')) n.x = expr(); need(';'); if (!is(')')) { n.next = []; do n.next.push(expr()); while (eat(',')); } need(')'); n.body = stmt(); return n;
      }
      if (eat('return')) { n = { s: 'return', line: t.line }; if (!is(';')) n.x = value(); need(';'); return n; }
      if (eat('break') || eat('continue')) { need(';'); return { s: t.v, line: t.line }; }
      if (is('struct') || is('class')) fail('clater', t.line, { v: t.v }); if (is('else')) fail('csyntax', t.line); if (is('using')) fail('clater', t.line, { v: 'using' });
      n = simple(); need(';'); return n;
    }
    function value() { return is('{') ? brace() : expr(); }
    function brace() { var line = ts[i].line, a = []; need('{'); while (!is('}')) { a.push(value()); if (!eat(',')) break; } need('}'); return { e: 'brace', items: a, line: line }; }
    function expr() {
      var a = tern(), t = ts[i]; if (t.k === 'op' && /^([-+*\/%]?=)$/.test(t.v)) { i++; return { e: 'set', op: t.v.slice(0, -1), a: a, b: value(), line: t.line }; } return a;
    }
    function tern() { var x = bin(0), t = ts[i]; if (!eat('?')) return x; var a = tern(); need(':'); return { e: 'tern', x: x, a: a, b: tern(), line: t.line }; }
    var LEVEL = [['||'], ['&&'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    function bin(l) { if (l === LEVEL.length) return unary(); var a = bin(l + 1), t; while (ts[i].k === 'op' && LEVEL[l].indexOf(ts[i].v) >= 0) { t = ts[i++]; if (t.v === '&') fail('clater', t.line, { v: '&' }); a = { e: 'bin', op: t.v, a: a, b: bin(l + 1), line: t.line }; } return a; }
    function unary() {
      var t = ts[i], x; if (t.k !== 'op') return post();
      if (eat('++') || eat('--')) { x = unary(); return { e: 'step', d: t.v === '++' ? 1 : -1, pre: true, a: x, line: t.line }; }
      if (eat('-') || eat('+') || eat('!') || eat('*') || eat('&')) return { e: 'un', op: t.v, a: unary(), line: t.line };
      if (is('(') && ts[i + 1].k === 'word' && BASE.test(ts[i + 1].v) && ts[i + 2].v === ')') { i += 3; return { e: 'cast', type: ts[i - 2].v, a: unary(), line: t.line }; } return post();
    }
    function args() { var a = []; need('('); if (!is(')')) do a.push(value()); while (eat(',')); need(')'); return a; }
    function post() {
      var x = prim(), t; for (;;) {
        t = ts[i]; if (t.k !== 'op') return x;
        if (eat('.') || eat('->')) { var ln = ts[i].line, n = id(); x = is('(') ? { e: 'call', obj: x, name: n, args: args(), line: ln, to: t.v } : { e: 'field', obj: x, name: n, line: ln, to: t.v }; }
        else if (eat('[')) { x = { e: 'index', obj: x, at: expr(), line: t.line }; need(']'); }
        else if (eat('++') || eat('--')) x = { e: 'step', d: t.v === '++' ? 1 : -1, a: x, line: t.line }; else return x;
      }
    }
    function prim() {
      var t = ts[i], x; if (typed(t) && t.v !== 'auto') { var b = base(); if (is('{')) return { e: 'make', type: b, init: brace(), line: t.line }; if (is('(')) return { e: 'make', type: b, args: args(), line: t.line }; stray(); }
      i++; if (t.k === 'num') return { e: 'lit', type: t.v.indexOf('.') < 0 ? 'int' : 'double', v: +t.v, line: t.line }; if (t.k === 'str') return { e: 'lit', type: 'cstr', v: t.v, line: t.line }; if (t.k === 'chr') return { e: 'lit', type: 'char', v: t.v, line: t.line };
      if (t.k === 'word') {
        if (t.v === 'true' || t.v === 'false') return { e: 'lit', type: 'bool', v: t.v === 'true', line: t.line }; if (t.v === 'nullptr') return { e: 'lit', type: 'null', v: null, line: t.line }; if (t.v === 'this') return { e: 'this', line: t.line };
        if (t.v === 'static_cast') { need('<'); var ty = base(); if (!ty || !BASE.test(ty)) fail('clater', t.line, { v: 'static_cast' }); need('>'); need('('); x = expr(); need(')'); return { e: 'cast', type: ty, a: x, line: t.line }; }
      }
      if (t.v === '(' && t.k === 'op') { x = expr(); need(')'); return x; } if (t.v === '[' && t.k === 'op') fail('clater', t.line, { v: '[ ]' });
      if (t.k === 'id') { var s = STD.test(t.v) && t.std; if (t.v === 'NULL') return { e: 'lit', type: 'null', v: null, line: t.line }; return is('(') ? { e: 'call', name: t.v, args: args(), line: t.line, std: open || s } : { e: 'name', name: t.v, line: t.line, std: open || s, tok: t }; }
      i--; stray();
    }
    /* using namespace std; — หาไว้ก่อน เพราะ id() ไม่รู้จัก std (ตัวตัดคำกลืนไปแล้ว) */
    var at = ts.map(function (t, k) { return t.v === 'using' && ts[k + 1].v === 'namespace' ? k : -1; }).filter(function (k) { return k >= 0; })[0];
    if (at != null) { if (/using\s+namespace\s+std\b/.test(src)) open = true; else fail('cname', ts[at].line, { v: ts[at + 2].v }); if (ts[at + 2].v !== ';') fail('csemi', ts[at + 1].line); }
    var u = unit(); u.ours = ours; return u;
  }

  /* ── ค่า ── vector = {a: [กล่อง]} · struct = {c: แบบ, f: {ชื่อ: กล่อง}} */
  function Box(v) { this.v = v; }
  function copy(v) { if (v && v.a) return { a: v.a.map(function (b) { return new Box(copy(b.v)); }) }; if (v && v.f) { var o = { c: v.c, f: Object.create(null) }; for (var k in v.f) o.f[k] = new Box(copy(v.f[k].v)); return o; } return v; }
  function put(box, v) { // เก็บค่าลงกล่องเดิมทีละฟิลด์ reference ที่ชี้เข้าไปข้างในจึงยังตรง
    if (v && v.f && box.v && box.v.f) { for (var k in v.f) put(box.v.f[k], copy(v.f[k].v)); } else if (v && v.a && box.v && box.v.a) { if (v.a !== box.v.a) box.v.a = copy(v).a; } else box.v = v;
  }
  function dbl(v) { // แบบ cout: 6 หลัก ตัดศูนย์ท้าย
    if (!isFinite(v)) return isNaN(v) ? 'nan' : v > 0 ? 'inf' : '-inf'; if (!v) return Object.is(v, -0) ? '-0' : '0'; var e = v.toExponential(5).split('e'), x = +e[1];
    if (x < -4 || x > 5) return e[0].replace(/\.?0+$/, '') + 'e' + (x < 0 ? '-' : '+') + (Math.abs(x) < 10 ? '0' : '') + Math.abs(x); var s = v.toFixed(5 - x); return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, '');
  }

  function compile(top) {
    var C = Object.create(null), F = Object.create(null), G = [], out = [], steps = 0, MAX = 3e6, depth = 0, start = [], outer = { v: Object.create(null), up: null, g: true };
    function tick() { if (++steps > MAX) fail('cslow', 0); }
    function boom(why, line, more) { fail('ccrash' + why, line, more); }
    function num(t) { return BASE.test(t) || t === 'size'; }
    function ptr(t) { return /\*$/.test(t); }
    function vec(t) { return /^vector<.*>$/.test(t) ? t.slice(7, -1) : null; }
    function nice(t) { return t === 'size' ? 'size_t' : t === 'cstr' ? 'string' : t === 'null' ? 'nullptr' : t; }
    function bad(to, got, line) { fail('ctype', line, { n: nice(to), got: nice(got) }); }
    function fits(a, b) { return a === b || num(a) && num(b) || a === 'cstr' && b === 'string' || a === 'null' && ptr(b) || b === 'bool' && ptr(a) || a === 'brace' && (!!vec(b) || !!C[b] || num(b) || b === 'string'); }
    function turn(from, to) { // ตัวแปลงค่า หรือ null = ใช้ค่าเดิมได้
      if (from === to) return to === 'string' || num(to) || ptr(to) ? null : copy; if (to === 'bool') return function (v) { return !!v; }; if (to === 'double') return from === 'bool' ? Number : null;
      if (to === 'int') return from === 'bool' ? Number : from === 'char' ? null : function (v) { return Math.abs(v) < 2147483649 ? Math.trunc(v) | 0 : from === 'size' ? v | 0 : -2147483648; }; if (to === 'char') return function (v) { return Math.trunc(v) & 255; }; if (to === 'size') return function (v) { v = Math.trunc(+v); return v < 0 ? v + BIG : v; }; return null;
    }
    function give(x, to, line) { if (x.t === 'void') fail('cvoid', line); if (!fits(x.t, to)) bad(to, x.t, line); var c = turn(x.t, to); return { t: to, run: c ? function (f) { return c(x.run(f)); } : x.run }; }
    function truth(x, line) { return give(x, 'bool', line); }
    function zero(t) { return num(t) ? t === 'bool' ? false : 0 : t === 'string' ? '' : vec(t) ? { a: [] } : C[t] ? build(C[t], null, [], true) : null; }
    function blank(t) { return num(t) || ptr(t) ? undefined : C[t] ? build(C[t], C[t].none, []) : zero(t); } // ตัวแปรที่ยังไม่ได้ใส่ค่า
    function build(c, ct, cells, clean) { // ฟิลด์ตามลำดับ → ตัวสร้าง
      tick(); var s = { c: c, f: Object.create(null) }, me = new Box(s), fr = { self: me, v: cells };
      c.fields.forEach(function (d) { var go = ct && ct.set[d.name] || d.go; s.f[d.name] = new Box(go ? go(ct && ct.set[d.name] ? fr : { self: me, v: [] }) : clean ? zero(d.type) : blank(d.type)); }); if (ct) { if (++depth > 900) fail('cslow', 0); ct.run(fr); depth--; } return s;
    }

    /* ── ชื่อ ── ctx: {scope, m, cls, loop, count} */
    function look(ctx, n) { for (var s = ctx.scope; s; s = s.up) if (s.v[n]) return s.v[n]; return null; }
    function seen(ctx, n) { for (var s = ctx.scope; s && !s.v[n]; s = s.up) if (s.g) return null; return s && s.g ? null : s && s.v[n]; } // เฉพาะตัวแปรในฟังก์ชัน
    function declare(ctx, n, t, line, k) { if (ctx.scope.v[n]) fail('ctwice', line, { v: n }); return (ctx.scope.v[n] = { slot: ctx.scope.g ? G.length : ctx.count++, g: ctx.scope.g, t: t, k: k }); }
    function inner(ctx, f) { ctx.scope = { v: Object.create(null), up: ctx.scope }; var r = f(); ctx.scope = ctx.scope.up; return r; }
    function field(c, n) { return c.fields.filter(function (d) { return d.name === n; })[0]; }
    function peek(c, n) { return c.methods.some(function (m) { return m.name === n; }); }
    function spot(t, k, cell, line, name) { return { t: t, k: k, cell: cell, run: function (f) { var v = cell(f).v; if (v === undefined) fail('cunset', line, { v: name || '' }); return v; } }; } // ที่เก็บค่า (lvalue)

    /* ใส่ค่าเริ่มให้ชนิด T */
    function into(node, T, ctx, line) { return node.e === 'brace' ? braced(node, T, ctx) : give(expr(node, ctx), T, line || node.line); }
    function braced(node, T, ctx) {
      var ln = node.line, it = node.items, el = vec(T), a, c = C[T];
      if (el) { a = it.map(function (y) { return into(y, el, ctx); }); return { t: T, run: function (f) { return { a: a.map(function (y) { return new Box(y.run(f)); }) }; } }; }
      if (c && (!c.ctors.length || !it.length)) {
        if (!it.length) return make(c, [], ctx, ln); if (it.length === 1 && it[0].e !== 'brace') { a = expr(it[0], ctx); if (a.t === T) return give(a, T, ln); } if (it.length > c.fields.length) fail('cargs', ln, { v: T, n: c.fields.length, got: it.length }); c.fields.forEach(function (d) { if (d.shut) fail('cprivate', ln, { v: d.name }); });
        a = it.map(function (y, i) { return into(y, c.fields[i].type, ctx); }); return { t: T, run: function (f) { var s = build(c, null, [], true); a.forEach(function (y, i) { s.f[c.fields[i].name].v = y.run(f); }); return s; } };
      }
      if (c) return make(c, it, ctx, ln); if (it.length > 1) fail('csyntax', ln); if (!it.length) return { t: T, run: function () { return zero(T); } };
      a = expr(it[0], ctx); if (a.t === 'double' && T !== 'double' && num(T)) fail('cnarrow', ln, { n: T }); return give(a, T, ln);
    }
    function make(c, nodes, ctx, ln) { // ตัวสร้าง
      if (!c.ctors.length) { if (nodes.length === 1) { var x = expr(nodes[0], ctx); if (x.t === c.name) return give(x, c.name, ln); } if (nodes.length) fail('cargs', ln, { v: c.name, n: 0, got: nodes.length }); return { t: c.name, run: function () { return build(c, null, [], true); } }; }
      var as = nodes.map(function (y) { return arg(y, ctx); }); if (as.length === 1 && as[0].t === c.name) return give(as[0], c.name, ln); var m = pick(c.ctors, as, c.name, ln); if (m.shut && ctx.cls !== c) fail('cprivate', ln, { v: c.name }); var v = pass(m, as, ctx, ln); return { t: c.name, run: function (f) { return build(c, m, v(f)); } };
    }
    function vector(T, nodes, ctx, ln) { // vector<int> v(3) · v(3, 7)
      var el = vec(T), n, x; if (nodes.length === 1) { x = expr(nodes[0], ctx); if (x.t === T) return give(x, T, ln); n = give(x, 'int', ln); } else if (nodes.length === 2) { n = give(expr(nodes[0], ctx), 'int', ln); x = into(nodes[1], el, ctx); } else if (nodes.length) fail('clater', ln, { v: 'vector(…)' }); else return { t: T, run: function () { return { a: [] }; } };
      return { t: T, run: function (f) { var k = n.run(f), a = []; if (k < 0 || k > 1e6) fail('cslow', ln); while (a.length < k) a.push(new Box(nodes.length > 1 ? x.run(f) : zero(el))); return { a: a }; } };
    }
    function fresh(T, d, ctx, line) { // ค่าของ T(…) และ T{…}
      if (d.init) return braced(d.init, T, ctx); if (vec(T)) return vector(T, d.args, ctx, line); if (C[T]) return make(C[T], d.args, ctx, line);
      if (!d.args.length) return { t: T, run: function () { return zero(T); } }; if (d.args.length > 1) fail(T === 'string' ? 'clater' : 'csyntax', line, { v: 'string(…)' }); return into(d.args[0], T, ctx, line);
    }

    /* ── เรียกฟังก์ชัน ── */
    function arg(y, ctx) { if (y.e === 'brace') return { t: 'brace', node: y }; var x = expr(y, ctx); if (x.t === 'void') fail('cvoid', y.line); x.line = y.line; return x; }
    function pick(list, as, name, line) {
      var best = null, top = -1; list.forEach(function (m) { if (m.params.length !== as.length) return; var s = 0; if (!m.params.every(function (p, j) { if (as[j].t === p.type) s += 2; else if (as[j].t === 'bool' && p.type === 'int' || as[j].t === 'char' && p.type === 'int') s++; return fits(as[j].t, p.type) && (!p.ref || p.konst || as[j].cell && !as[j].k && as[j].t === p.type); })) return; if (s > top) { top = s; best = m; } });
      if (best) return best; var m = list.filter(function (y) { return y.params.length === as.length; })[0]; if (!m) fail('cargs', line, { v: name, n: list[0].params.length, got: as.length });
      m.params.forEach(function (p, j) { if (!fits(as[j].t, p.type) || p.ref && !p.konst && as[j].cell && as[j].t !== p.type) bad(p.type, as[j].t, line); if (p.ref && !p.konst) { if (as[j].k) fail('cconst', line, { v: as[j].name || p.type }); if (!as[j].cell) fail('cref', line); } }); fail('csyntax', line);
    }
    function pass(m, as, ctx, ln) { // → ฟังก์ชันที่สร้างกล่องของพารามิเตอร์
      var go = m.params.map(function (p, j) { var x = as[j]; if (p.ref && x.cell && x.t === p.type) return x.cell; var y = x.t === 'brace' ? braced(x.node, p.type, ctx) : give(x, p.type, ln); return function (f) { return new Box(y.run(f)); }; });
      return function (f) { return go.map(function (g) { return g(f); }); };
    }
    function invoke(m, self, cells) {
      tick(); if (++depth > 900) fail('cslow', 0); if (!m.run) fail('cname', m.line, { v: m.name }); var r = m.run({ self: self, v: cells }); depth--; if (r && r.ret) return r.v; if (m.type !== 'void' && m.name !== 'main') fail('creturn', m.line, { v: m.name, n: m.type });
    }
    function use(m, as, ctx, ln, self) { var v = pass(m, as, ctx, ln); return { t: m.type, run: function (f) { var me = self && self(f); return invoke(m, me, v(f)); } }; }
    function whole(o) { return o.cell || function (f) { return new Box(o.run(f)); }; }
    function takes(as, types, name, ln) { if (as.length !== types.length) fail('cargs', ln, { v: name, n: types.length, got: as.length }); return types.map(function (t, j) { return as[j].t === 'brace' ? null : give(as[j], t, ln); }); }

    function call(x, ctx) {
      var ln = x.line, as, o, c, m, n = x.name, t, g;
      if (!x.obj) {
        if (ctx.cls && !seen(ctx, n) && peek(ctx.cls, n)) { as = x.args.map(function (y) { return arg(y, ctx); }); m = pick(ctx.cls.methods.filter(function (y) { return y.name === n; }), as, n, ln); if (ctx.m.konst && !m.konst) fail('cconst', ln, { v: 'this' }); return use(m, as, ctx, ln, function (f) { return f.self; }); }
        if (look(ctx, n)) fail('cnotfn', ln, { v: n }); as = x.args.map(function (y) { return arg(y, ctx); });
        if (F[n]) return use(pick(F[n], as, n, ln), as, ctx, ln);
        if (/^(sqrt|pow|round|floor|ceil|stoi|stod|sort|find|count|reverse|getline|move|make_unique|make_shared|rand|accumulate)$/.test(n)) fail('clater', ln, { v: n }); if (!STD.test(n)) fail('cname', ln, { v: n }); if (!x.std) fail('cstd', ln, { v: n });
        if (n === 'max' || n === 'min') { if (as.length !== 2) fail('cargs', ln, { v: n, n: 2, got: as.length }); if (as[0].t !== as[1].t || !num(as[0].t)) { if (num(as[0].t) || num(as[1].t)) bad(as[0].t, as[1].t, ln); fail('clater', ln, { v: n }); } return { t: as[0].t, run: function (f) { var a = as[0].run(f), b = as[1].run(f); return (n === 'max' ? a < b : b < a) ? b : a; } }; }
        if (n === 'abs') { takes(as, [num(as[0] && as[0].t) && as[0].t === 'double' ? 'double' : 'int'], n, ln); return { t: as[0].t === 'double' ? 'double' : 'int', run: function (f) { return Math.abs(as[0].run(f)); } }; }
        if (n === 'to_string') { takes(as, ['double'], n, ln); t = as[0].t; return { t: 'string', run: function (f) { var v = as[0].run(f); return t === 'double' ? v.toFixed(6) : String(+v); } }; }
        if (n === 'swap') { if (as.length !== 2) fail('cargs', ln, { v: n, n: 2, got: as.length }); if (as[0].t !== as[1].t) bad(as[0].t, as[1].t, ln); as.forEach(function (a) { if (!a.cell) fail('cref', ln); if (a.k) fail('cconst', ln, { v: a.name || '' }); }); return { t: 'void', run: function (f) { var a = as[0].cell(f), b = as[1].cell(f), v = copy(a.v); put(a, copy(b.v)); put(b, v); } }; }
        fail('cnotfn', ln, { v: n });
      }
      o = owner(x, ctx); c = C[o.t]; as = x.args.map(function (y) { return arg(y, ctx); }); g = whole(o);
      if (c) {
        if (!peek(c, n)) fail(field(c, n) ? 'cnotfn' : 'cnomember', ln, { v: n, got: o.t }); m = pick(c.methods.filter(function (y) { return y.name === n; }), as, n, ln); if (m.shut && ctx.cls !== c) fail('cprivate', ln, { v: n }); if (o.k && !m.konst) fail('cconst', ln, { v: o.name || o.t }); return use(m, as, ctx, ln, g);
      }
      var el = vec(o.t), L = el ? { size: [[], 'size', function (b) { return b.v.a.length; }], empty: [[], 'bool', function (b) { return !b.v.a.length; }], push_back: [[el], 'void', function (b, v) { if (b.v.a.length > 1e6) fail('cslow', ln); b.v.a.push(new Box(v)); }, 1], pop_back: [[], 'void', function (b) { some(b.v.a.length, ln); b.v.a.pop(); }, 1], clear: [[], 'void', function (b) { b.v.a = []; }, 1], back: [[], el, function (b) { some(b.v.a.length, ln); return b.v.a[b.v.a.length - 1]; }, 2], front: [[], el, function (b) { some(b.v.a.length, ln); return b.v.a[0]; }, 2], at: [['int'], el, function (b, i) { return slot(b.v.a, i, ln); }, 2] }
        : o.t === 'string' ? { size: [[], 'size', function (b) { return b.v.length; }], length: [[], 'size', function (b) { return b.v.length; }], empty: [[], 'bool', function (b) { return !b.v; }], push_back: [['char'], 'void', function (b, v) { b.v += String.fromCharCode(v); }, 1], clear: [[], 'void', function (b) { b.v = ''; }, 1], substr: as.length > 1 ? [['int', 'int'], 'string', function (b, i, k) { if (i < 0 || i > b.v.length) boom('index', ln, { n: b.v.length, got: i }); return b.v.substr(i, k < 0 ? undefined : k); }] : [['int'], 'string', function (b, i) { if (i < 0 || i > b.v.length) boom('index', ln, { n: b.v.length, got: i }); return b.v.substr(i); }] } : null;
      if (!L) fail('cnomember', ln, { v: n, got: nice(o.t) }); var d = Object.prototype.hasOwnProperty.call(L, n) ? L[n] : null;
      if (!d) fail(/^(begin|end|insert|erase|resize|reserve|assign|data|capacity|emplace_back|find|rfind|replace|append|compare|c_str|swap|starts_with|ends_with|rbegin|rend)$/.test(n) ? 'clater' : 'cnomember', ln, { v: n, got: nice(o.t) }); if (d[3] === 1) { if (o.k) fail('cconst', ln, { v: o.name || o.t }); }
      var v = takes(as, d[0], n, ln).map(function (y, j) { return y || braced(as[j].node, d[0][j], ctx); }), go = function (f) { var b = g(f); return d[2].apply(null, [b].concat(v.map(function (y) { return y.run(f); }))); }; return d[3] === 2 ? spot(d[1], o.k, go, ln, n) : { t: d[1], run: go };
    }
    function some(n, ln) { if (!n) boom('index', ln, { n: 0, got: 0 }); }
    function slot(a, i, ln) { if (!(i >= 0 && i < a.length)) boom('index', ln, { n: a.length, got: back(i) }); return a[i]; }
    function back(i) { return i >= BIG / 2 ? i - BIG || -1 : i; } // size_t ที่วนจากติดลบ · BIG - 1 ปัดเป็น BIG ในเลขของ JS
    function owner(x, ctx) { // สิ่งที่อยู่หน้า . หรือ ->
      var o = expr(x.obj, ctx), ln = x.line; if (x.to === '.') { if (ptr(o.t)) fail('carrow', ln, { v: o.name || o.t }); return o; }
      if (!ptr(o.t)) fail('cdot', ln, { v: o.name || nice(o.t) }); return spot(o.t.slice(0, -1), o.kk, function (f) { var b = o.run(f); if (!b) boom('null', ln); return b; }, ln);
    }

    function math(op, a, b, line) {
      var s = function (t) { return t === 'string' || t === 'cstr'; };
      if (op === '+' && (a === 'string' || b === 'string') && (s(a) || a === 'char') && (s(b) || b === 'char')) return { t: 'string', f: function (x, y) { return (a === 'char' ? String.fromCharCode(x) : x) + (b === 'char' ? String.fromCharCode(y) : y); } };
      if (a === 'cstr' && num(b) || b === 'cstr' && num(a) || ptr(a) && num(b)) fail('clater', line, { v: nice(a) + ' ' + op + ' ' + nice(b) }); if (!num(a) || !num(b) || op === '%' && (a === 'double' || b === 'double')) fail('cop', line, { v: op, n: nice(a), got: nice(b) });
      if (a === 'double' || b === 'double') return { t: 'double', f: { '+': function (x, y) { return +x + +y; }, '-': function (x, y) { return x - y; }, '*': function (x, y) { return x * y; }, '/': function (x, y) { return x / y; } }[op] };
      var z = a === 'size' || b === 'size', fix = z ? function (v) { v %= BIG; return v < 0 ? v + BIG : v; } : function (v) { return v | 0; }, lift = z ? function (v) { v = +v; return v < 0 ? v + BIG : v; } : Number;
      return { t: z ? 'size' : 'int', f: { '+': function (x, y) { return fix(+x + +y); }, '-': function (x, y) { return fix(x - y); }, '*': z ? function (x, y) { return fix(x * y); } : Math.imul, '/': function (x, y) { if (!+y) boom('zero', line); return fix(Math.trunc(lift(x) / lift(y))); }, '%': function (x, y) { if (!+y) boom('zero', line); return fix(lift(x) % lift(y)); } }[op] };
    }
    var CMP = { '==': function (x, y) { return x === y; }, '!=': function (x, y) { return x !== y; }, '<': function (x, y) { return x < y; }, '>': function (x, y) { return x > y; }, '<=': function (x, y) { return x <= y; }, '>=': function (x, y) { return x >= y; } };
    function text(t, line) { // ตัวเขียนค่าลงจอแบบ cout
      if (t === 'void') fail('cvoid', line); if (t === 'double') return dbl; if (t === 'bool') return function (v) { return v ? '1' : '0'; }; if (t === 'char') return function (v) { return String.fromCharCode(v); }; if (t === 'size') return function (v) { return v === BIG ? '18446744073709551615' : String(v); }; if (num(t) || t === 'string' || t === 'cstr') return String; if (ptr(t) || t === 'null') fail('cprintp', line); fail('cprint', line, { got: t });
    }
    function expr(x, ctx) {
      var ln = x.line, a, b, m, v, c, p;
      switch (x.e) {
        case 'lit': v = x.v; return { t: x.type, run: function () { return v; } };
        case 'brace': fail('csyntax', ln); break;
        case 'this': if (!ctx.cls) fail('csyntax', ln); return { t: ctx.cls.name + '*', kk: ctx.m && ctx.m.konst, name: 'this', run: function (f) { return f.self; } };
        case 'name':
          v = look(ctx, x.name); if (ctx.cls && !seen(ctx, x.name) && (c = field(ctx.cls, x.name))) { return Object.assign(spot(c.type, c.konst || ctx.m && ctx.m.konst, function (f) { return f.self.v.f[x.name]; }, ln, x.name), { name: x.name }); }
          if (v) return Object.assign(spot(v.t, v.k, v.g ? function () { return G[v.slot]; } : function (f) { return f.v[v.slot]; }, ln, x.name), { name: x.name });
          if (x.name === 'cout' || x.name === 'endl') { top.ours(x.tok); return { t: x.name, run: function () { return '\n'; } }; } if (F[x.name] || ctx.cls && peek(ctx.cls, x.name)) fail('ccall', ln, { v: x.name }); fail('cname', ln, { v: x.name }); break;
        case 'field':
          a = owner(x, ctx); c = C[a.t]; if (!c) fail('cnomember', ln, { v: x.name, got: nice(a.t) }); m = field(c, x.name); if (!m) { if (peek(c, x.name)) fail('ccall', ln, { v: x.name }); fail('cnomember', ln, { v: x.name, got: a.t }); } if (m.shut && ctx.cls !== c) fail('cprivate', ln, { v: x.name });
          b = function (f) { return (a.cell ? a.cell(f).v : a.run(f)).f[x.name]; }; v = spot(m.type, a.k || m.konst, b, ln, x.name); v.name = x.name; if (!a.cell) delete v.cell; return v;
        case 'index':
          a = expr(x.obj, ctx); b = expr(x.at, ctx); give(b, 'int', ln); b = b.t === 'int' || b.t === 'size' ? b : give(b, 'int', ln); if ((m = vec(a.t))) { v = spot(m, a.k, function (f) { return slot(a.run(f).a, b.run(f), ln); }, ln, a.name); return v; } if (a.t !== 'string') fail('cindex', ln, { got: nice(a.t) });
          return { t: 'char', k: a.k, run: function (f) { var s = a.run(f), i = b.run(f); if (!(i >= 0 && i <= s.length)) boom('index', ln, { n: s.length, got: back(i) }); return i === s.length ? 0 : s.charCodeAt(i); }, cell: a.cell && function (f) { var h = a.cell(f), i = b.run(f); if (!(i >= 0 && i < h.v.length)) boom('index', ln, { n: h.v.length, got: back(i) }); return { get v() { return h.v.charCodeAt(i); }, set v(y) { h.v = h.v.slice(0, i) + String.fromCharCode(y) + h.v.slice(i + 1); } }; } };
        case 'cast': a = expr(x.a, ctx); if (!num(a.t)) bad(x.type, a.t, ln); return give(a, x.type, ln);
        case 'make': return fresh(x.type, x, ctx, ln);
        case 'un':
          a = expr(x.a, ctx); if (a.t === 'void') fail('cvoid', ln);
          if (x.op === '&') { if (!a.cell) fail('cref', ln); if (a.k) fail('clater', ln, { v: 'const *' }); return { t: a.t + '*', run: a.cell }; }
          if (x.op === '*') { if (!ptr(a.t)) fail('cstar', ln, { v: a.name || nice(a.t), got: nice(a.t) }); return spot(a.t.slice(0, -1), a.kk, function (f) { var p2 = a.run(f); if (!p2) boom('null', ln); return p2; }, ln, a.name); }
          if (x.op === '!') { b = truth(a, ln); return { t: 'bool', run: function (f) { return !b.run(f); } }; } if (!num(a.t)) fail('cop', ln, { v: x.op, n: nice(a.t), got: nice(a.t) }); m = a.t === 'double' || a.t === 'size' ? a.t : 'int'; return { t: m, run: x.op === '+' ? function (f) { return +a.run(f); } : m === 'int' ? function (f) { return -a.run(f) | 0; } : function (f) { v = -a.run(f); return m === 'size' && v < 0 ? v + BIG : v; } };
        case 'tern': p = truth(expr(x.x, ctx), ln); a = expr(x.a, ctx); b = expr(x.b, ctx); m = a.t === b.t ? a.t : num(a.t) && num(b.t) ? math('+', a.t, b.t, ln).t : fits(a.t, b.t) ? b.t : fits(b.t, a.t) ? a.t : bad(a.t, b.t, ln); if (m === 'void') return { t: m, run: function (f) { (p.run(f) ? a : b).run(f); } }; a = give(a, m, ln); b = give(b, m, ln); return { t: m, run: function (f) { return p.run(f) ? a.run(f) : b.run(f); } };
        case 'bin':
          a = expr(x.a, ctx);
          if (x.op === '<<' && a.t === 'cout') { b = expr(x.b, ctx); p = b.t === 'endl' ? String : text(b.t, ln); return { t: 'cout', run: function (f) { a.run(f); if (out.length > 5000) fail('cslow', 0); out.push(p(b.run(f))); } }; }
          if (x.op === '>>' && a.t === 'cout') fail('cstream', ln); b = expr(x.b, ctx); if (a.t === 'void' || b.t === 'void') fail('cvoid', ln);
          if (x.op === '<<' || x.op === '>>') { if (num(a.t) && num(b.t)) fail('clater', ln, { v: x.op }); fail('cop', ln, { v: x.op, n: nice(a.t), got: nice(b.t) }); }
          if (x.op === '&&' || x.op === '||') { a = truth(a, ln); b = truth(b, ln); return { t: 'bool', run: x.op === '&&' ? function (f) { return a.run(f) && b.run(f); } : function (f) { return a.run(f) || b.run(f); } }; }
          if (CMP[x.op]) {
            p = CMP[x.op]; if (num(a.t) && num(b.t)) { m = math('+', a.t, b.t, ln).t; if (m === 'size') { a = give(a, 'size', ln); b = give(b, 'size', ln); } return { t: 'bool', run: function (f) { return p(+a.run(f), +b.run(f)); } }; }
            if (a.t === 'cstr' && b.t === 'cstr') fail('clater', ln, { v: '"…" ' + x.op + ' "…"' }); if (!((a.t === 'string' || b.t === 'string') && fits(a.t, 'string') && fits(b.t, 'string') || /^[!=]=$/.test(x.op) && (ptr(a.t) || ptr(b.t)) && (a.t === b.t || a.t === 'null' || b.t === 'null'))) { if (vec(a.t) && a.t === b.t) fail('clater', ln, { v: x.op }); fail('cop', ln, { v: x.op, n: nice(a.t), got: nice(b.t) }); }
            return { t: 'bool', run: function (f) { return p(a.run(f), b.run(f)); } };
          }
          m = math(x.op, a.t, b.t, ln); return { t: m.t, run: function (f) { var y = a.run(f); return m.f(y, b.run(f)); } };
        case 'set':
          a = expr(x.a, ctx); if (!a.cell) fail('cassign', ln); if (a.k) fail('cconst', ln, { v: a.name || a.t });
          if (!x.op) { b = into(x.b, a.t, ctx, ln); return { t: a.t, cell: function (f) { var y = b.run(f), h = a.cell(f); put(h, y); return h; }, run: function (f) { var y = b.run(f); put(a.cell(f), y); return y; } }; }
          b = expr(x.b, ctx); m = a.t === 'string' && b.t === 'int' ? fail('clater', ln, { v: 'string += int' }) : math(x.op, a.t, b.t, ln); p = give({ t: m.t, run: function (v2) { return v2; } }, a.t, ln); v = function (f) { var y = b.run(f), h = a.cell(f); if (h.v === undefined) fail('cunset', ln, { v: a.name || '' }); h.v = p.run(m.f(h.v, y)); return h; }; return { t: a.t, cell: v, run: function (f) { return v(f).v; } };
        case 'step':
          a = expr(x.a, ctx); if (!a.cell) fail('cassign', ln); if (a.k) fail('cconst', ln, { v: a.name || a.t }); if (ptr(a.t)) fail('clater', ln, { v: x.d > 0 ? '++' : '--' }); if (!num(a.t) || a.t === 'bool') fail('cop', ln, { v: x.d > 0 ? '++' : '--', n: nice(a.t), got: nice(a.t) }); m = math('+', a.t, 'int', ln); p = give({ t: m.t, run: function (v2) { return v2; } }, a.t, ln);
          v = function (f) { var h = a.cell(f), y = h.v; if (y === undefined) fail('cunset', ln, { v: a.name || '' }); h.v = p.run(m.f(y, x.d)); return x.pre ? h : y; }; return x.pre ? { t: a.t, cell: v, run: function (f) { return v(f).v; } } : { t: a.t, run: v };
        case 'call': return call(x, ctx);
      }
    }

    var BRK = { brk: 1 }, CNT = { cnt: 1 };
    function local(d, ctx) { // ตัวแปรหนึ่งตัว → ฟังก์ชันที่วางกล่อง
      var T = d.type, ln = d.line, x, go, v, star = /^auto(\**)$/.exec(T);
      if (star) { if (!d.init || d.init.e === 'brace') fail(d.init ? 'clater' : 'cauto', ln, { v: 'auto' }); x = expr(d.init, ctx); T = x.t; if (T === 'void') fail('cvoid', ln); if (T === 'cstr' || T === 'null') fail('clater', ln, { v: 'auto' }); if (star[1] && !ptr(T)) bad('*', T, ln); }
      if (d.ref) { if (!d.init) fail('crefinit', ln, { v: d.name }); x = x || (d.init.e === 'brace' ? braced(d.init, T, ctx) : expr(d.init, ctx)); if (x.cell && x.t === T) { if (x.k && !d.konst) { if (star) d.konst = true; else fail('cconst', ln, { v: x.name || T }); } go = x.cell; } else { if (!d.konst) { if (x.cell) bad(T, x.t, ln); fail('cref', ln); } x = give(x, T, ln); } }
      else if (x) x = give(x, T, ln); else if (d.init) x = into(d.init, T, ctx, ln); else if (d.args) x = fresh(T, d, ctx, ln); else { if (d.konst && (num(T) || ptr(T))) fail('cnoinit', ln, { v: d.name }); if (C[T]) { if (C[T].ctors.length && !C[T].none) fail('cargs', ln, { v: T, n: C[T].ctors[0].params.length, got: 0 }); } }
      v = declare(ctx, d.name, T, ln, d.konst); if (v.g) G.push(null); return function (f) { var b = go ? go(f) : new Box(x ? x.run(f) : blank(T)); if (v.g) G[v.slot] = b; else f.v[v.slot] = b; };
    }
    function stmt(s, ctx) {
      var x, a, b, c, v, ln = s.line;
      switch (s.s) {
        case 'block': return inner(ctx, function () { return seq(s.body, ctx); });
        case 'vars': a = s.list.map(function (d) { return local(d, ctx); }); return function (f) { for (var i = 0; i < a.length; i++) a[i](f); };
        case 'do': x = expr(s.x, ctx); return function (f) { (x.cell && s.x.e !== 'set' && s.x.e !== 'step' ? x.cell : x.run)(f); };
        case 'if': x = truth(expr(s.x, ctx), s.x.line); a = alone(s.a, ctx); b = s.b && alone(s.b, ctx); return function (f) { return x.run(f) ? a(f) : b ? b(f) : undefined; };
        case 'for': return inner(ctx, function () {
          a = s.init && stmt(s.init, ctx); if (!s.first) x = s.x && truth(expr(s.x, ctx), s.x.line); c = s.next && s.next.map(function (y) { return expr(y, ctx); }); ctx.loop++; b = alone(s.body, ctx); ctx.loop--; if (s.first) x = truth(expr(s.x, ctx), s.x.line); var skip = s.first;
          return function (f) { var r, one = skip; if (a) a(f); while (one || !x || x.run(f)) { one = false; tick(); r = b(f); if (r === BRK) break; if (r && r.ret) return r; if (c) for (var i = 0; i < c.length; i++) c[i].run(f); } };
        });
        case 'each': return inner(ctx, function () {
          x = expr(s.x, ctx); var el = vec(x.t) || (x.t === 'string' ? 'char' : fail('ceach', ln, { got: nice(x.t) })), d = s.v, T = d.type === 'auto' ? el : d.type, conv; if (d.ref && !d.konst) { if (x.k) { if (d.type === 'auto') d.konst = true; else fail('cconst', ln, { v: x.name || x.t }); } else if (!x.cell) fail('cref', ln); if (T !== el) bad(T, el, ln); if (x.t === 'string') fail('clater', ln, { v: 'char&' }); }
          if (!fits(el, T)) bad(T, el, ln); conv = turn(el, T); v = declare(ctx, d.name, T, d.line, d.konst); ctx.loop++; b = alone(s.body, ctx); ctx.loop--;
          return function (f) { var l = x.run(f), n, r; if (typeof l === 'string') l = { a: l.split('').map(function (q) { return new Box(q.charCodeAt(0)); }) }; n = l.a.length; for (var i = 0; i < n; i++) { tick(); f.v[v.slot] = d.ref && T === el ? l.a[i] : new Box(conv ? conv(l.a[i].v) : l.a[i].v); r = b(f); if (r === BRK) break; if (r && r.ret) return r; if (l.a.length !== n) boom('change', ln); } };
        });
        case 'return':
          if (ctx.m.ctor || ctx.m.type === 'void') { if (s.x) fail('cnoret', ln); return function () { return { ret: true }; }; } if (!s.x) fail('creturnv', ln, { n: ctx.m.type }); x = into(s.x, ctx.m.type, ctx, ln); return function (f) { return { ret: true, v: x.run(f) }; };
        case 'break': case 'continue': if (!ctx.loop) fail('csyntax', ln); v = s.s === 'break' ? BRK : CNT; return function () { return v; };
      }
    }
    function alone(s, ctx) { return inner(ctx, function () { return stmt(s, ctx); }); }
    function seq(list, ctx) { var all = list.map(function (s) { return stmt(s, ctx); }); return function (f) { for (var i = 0; i < all.length; i++) { var r = all[i](f); if (r) return r; } }; }
    function known(t, line) { var b = t.replace(/\*+$/, ''), e = vec(b); if (e) known(e, line); else if (!BASE.test(b) && !/^(string|void|auto)$/.test(b) && !C[b]) fail('cname', line, { v: b }); }
    function body(m, c) {
      var ctx = { cls: c, m: m, count: 0, loop: 0, scope: { v: Object.create(null), up: outer } }; m.params.forEach(function (p) { if (p.name) declare(ctx, p.name, p.type, p.line, p.konst); else ctx.count++; });
      if (m.ctor) { m.set = Object.create(null); (m.list || []).forEach(function (n) { var d = field(c, n.name); if (!d) fail('cnomember', n.line, { v: n.name, got: c.name }); if (m.set[n.name]) fail('ctwice', n.line, { v: n.name }); m.set[n.name] = fresh(d.type, n, ctx, n.line).run; }); }
      m.run = seq(m.body.body, ctx);
    }
    function sig(m) { return m.params.map(function (p) { return p.type + (p.ref ? '&' : ''); }).join(); }

    /* C++ อ่านจากบนลงล่าง ใช้ชื่อก่อนประกาศไม่ได้ จึงตรวจไปพร้อมกับประกาศ */
    top.forEach(function (d) {
      if (d.s === 'var') { var go = local(d, { scope: outer, count: 0, loop: 0 }); start.push(go); return; }
      if (d.s === 'class') {
        if (C[d.name]) fail('ctwice', d.line, { v: d.name }); var names = {}; d.fields.forEach(function (y) { if (y.type === d.name) fail('csyntax', y.line); known(y.type, y.line); if (names[y.name]) fail('ctwice', y.line, { v: y.name }); names[y.name] = 1; }); C[d.name] = d;
        names = {}; d.methods.concat(d.ctors).forEach(function (m) { var k = m.name + '(' + sig(m) + ')'; if (names[k] || field(d, m.name)) fail('ctwice', m.line, { v: m.name }); names[k] = 1; }); d.none = d.ctors.filter(function (m) { return !m.params.length; })[0] || null;
        d.fields.forEach(function (y) { if (y.init) y.go = into(y.init, y.type, { cls: d, scope: { v: Object.create(null), up: outer }, count: 0, loop: 0 }, y.line).run; }); d.methods.concat(d.ctors).forEach(function (m) { body(m, d); }); return;
      }
      if (d.type === 'auto') fail('clater', d.line, { v: 'auto' }); var list = F[d.name] = F[d.name] || [], old = list.filter(function (m) { return sig(m) === sig(d); })[0]; if (old && (old.body && d.body || old.type !== d.type)) fail('ctwice', d.line, { v: d.name }); if (outer.v[d.name]) fail('ctwice', d.line, { v: d.name });
      if (!old) list.push(old = d); else if (d.body) { old.params = d.params; old.body = d.body; old.line = d.line; } if (d.body) body(old);
    });
    return { out: out, go: function () { var m = F.main && F.main[0]; if (!m || !m.body) fail('cmain', 0); start.forEach(function (g) { g({ v: [] }); }); invoke(m, null, []); } };
  }

  function run(src) {
    var p = null; try { p = compile(parse(src)); p.go(); return { ok: true, out: words(p.out.join('')) }; }
    catch (e) { if (e instanceof RangeError) e = { cpp: true, why: 'cslow', line: 0 }; if (!e.cpp) throw e; return { ok: false, out: p ? words(p.out.join('')) : '', error: { why: e.why, v: e.v, n: e.n, got: e.got, line: e.line } }; }
  }
  return { run: run };
});
