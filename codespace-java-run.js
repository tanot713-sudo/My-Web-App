/* codespace-java-run.js — ตัวรัน Java ขนาดเล็กของเกม Homeward: แปลง ตรวจชนิด แล้วรันในเบราว์เซอร์ (ไม่ใช้เน็ต ไม่แตะ DOM) · กฎ: docs/rules/codespace.md
   รู้จักเฉพาะส่วนที่ใช้เรียน: int double boolean String อาร์เรย์ ArrayList<T> class/extends/static/private/final if for while ·
   ของที่ Java จริงมีแต่ที่นี่ไม่มี = error 'jlater' (ไม่บอกว่าผู้เล่นผิด) · ผลถูกเทียบกับ javac/java จริงใน tests/codespace-java-runs.json
   run(src) → {ok, out, error: {why, v, n, got, line}} */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CodeSpaceJavaRun = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var LATER = /^(abstract|assert|byte|case|catch|char|default|do|enum|finally|float|implements|instanceof|interface|long|record|short|switch|synchronized|throw|throws|transient|try|volatile|yield|package)$/;
  var WORD = /^(boolean|break|class|continue|double|else|extends|false|final|for|if|import|int|new|null|private|protected|public|return|static|super|this|true|void|while)$/;
  function fail(why, line, more) { throw Object.assign({ java: true, why: why, line: line || 0 }, more); }

  function lex(src) {
    var re = /(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|([A-Za-z_$][\w$]*)|(\d+\.\d+|\d+)([A-Za-z_]?)|"((?:[^"\\\n]|\\.)*)"|(\+\+|--|->|::|&&|\|\||[-+*\/%<>=!]=|[-+*\/%<>=!?:;,.(){}\[\]@&|^~])/y, line = 1, out = [], m;
    while (re.lastIndex < src.length) {
      var at = re.lastIndex; m = re.exec(src);
      if (!m) { if (src[at] === '"') fail('jstring', line); if (src[at] === "'") fail('jquote', line); fail('jsyntax', line); }
      if (m[2]) { if (LATER.test(m[2])) fail('jlater', line, { v: m[2] }); out.push({ k: WORD.test(m[2]) ? 'word' : 'id', v: m[2], line: line }); }
      else if (m[3]) { if (m[4]) fail(/[lLfFdDxXbB_]/.test(m[4]) ? 'jlater' : 'jsyntax', line, { v: m[0] }); if (m[3].indexOf('.') < 0 && +m[3] > 2147483647) fail('jbig', line, { v: m[3] }); out.push({ k: 'num', v: m[3], line: line }); }
      else if (m[5] != null) out.push({ k: 'str', v: m[5].replace(/\\(.)/g, function (a, c) { return { n: '\n', t: '\t', '"': '"', "'": "'", '\\': '\\' }[c] || fail('jsyntax', line); }), line: line });
      else if (m[6]) { if (/^(->|::|[&|^~])$/.test(m[6])) fail('jlater', line, { v: m[6] }); out.push({ k: 'op', v: m[6], line: line }); }
      line += m[0].split('\n').length - 1;
    }
    out.push({ k: 'end', v: '', line: line }); return out;
  }

  function parse(src) {
    var ts = lex(src), i = 0;
    function is(v) { return ts[i].v === v && ts[i].k !== 'str'; }
    function eat(v) { if (is(v)) { i++; return true; } return false; }
    function need(v) { if (!eat(v)) fail(v === ';' ? 'jsemi' : 'jsyntax', i ? ts[i - 1].line : 1); }
    function id() { if (ts[i].k !== 'id') fail('jsyntax', ts[i].k === 'end' || !i ? ts[Math.max(0, i - 1)].line : ts[i].line); return ts[i++].v; }
    function type() { // null = ตรงนี้ไม่ใช่ชนิด (ไม่ขยับตำแหน่ง)
      var from = i, t = ts[i]; if (!(t.k === 'id' || /^(int|double|boolean)$/.test(t.v) && t.k === 'word')) return null; i++; var n = t.v === 'Integer' ? 'int' : t.v === 'Double' ? 'double' : t.v === 'Boolean' ? 'boolean' : t.v;
      if (is('<')) { i++; if (eat('>')) n += '<>'; else { var raw = ts[i].v, a = type(); if (!a || !eat('>')) { i = from; return null; } if (/^(int|double|boolean)$/.test(raw)) fail('jprim', t.line, { v: raw }); n += '<' + a + '>'; } }
      while (is('[') && ts[i + 1].v === ']') { i += 2; n += '[]'; } return n;
    }
    function unit() {
      var classes = []; while (eat('import')) { var p = id(); while (eat('.')) p += '.' + (eat('*') ? '*' : id()); need(';'); if (!/^java\.util\.(ArrayList|\*)$/.test(p)) fail('jlater', ts[i - 1].line, { v: p }); classes.list = true; }
      while (ts[i].k !== 'end') { eat('public'); eat('final'); if (!is('class')) fail('jclass', ts[i].line); classes.push(klass()); } return classes;
    }
    function klass() {
      var line = ts[i].line; need('class'); var c = { name: id(), line: line, fields: [], methods: [], ctors: [], sup: null }; if (eat('extends')) c.sup = id(); need('{');
      while (!is('}')) {
        if (ts[i].k === 'end') fail('jbrace', ts[i - 1].line); if (eat(';')) continue;
        if (is('@')) { i++; if (id() !== 'Override') fail('jlater', ts[i - 1].line, { v: '@' + ts[i - 1].v }); c.over = ts[i - 1].line; }
        var m = { line: ts[i].line, over: c.over || 0 }; c.over = false; while (/^(public|private|protected|static|final)$/.test(ts[i].v) && ts[i].k === 'word') m[ts[i++].v] = true;
        if (is('class')) fail('jlater', ts[i].line, { v: 'class' }); m.line = ts[i].line;
        if (ts[i].k === 'id' && ts[i + 1].v === '(') { m.name = id(); if (m.name !== c.name) fail('jret', m.line, { v: m.name }); m.ctor = true; params(m); c.ctors.push(m); continue; }
        m.type = eat('void') ? 'void' : type(); if (!m.type) fail('jsyntax', ts[i].line); m.name = id();
        if (is('(')) { params(m); c.methods.push(m); } else { m.init = eat('=') ? init(m.type) : null; need(';'); c.fields.push(m); }
      }
      need('}'); return c;
    }
    function params(m) { need('('); m.params = []; if (!is(')')) do { eat('final'); var t = type(); if (!t) fail('jsyntax', ts[i].line); m.params.push({ type: t, name: id() }); } while (eat(',')); need(')'); m.body = block(); m.end = ts[i - 1].line; }
    function block() { var line = ts[i].line, b = []; need('{'); while (!is('}')) { if (ts[i].k === 'end') fail('jbrace', ts[i - 1].line); b.push(stmt()); } i++; return { s: 'block', body: b, line: line }; }
    function local() { // int x = 1  ·  null = ไม่ใช่การประกาศ
      var from = i, fin = eat('final'), t = type(); if (!t || ts[i].k !== 'id') { i = from; return null; } var d = { s: 'var', type: t, final: fin, line: ts[i].line, name: id() }; if (is(':')) return d;
      d.init = eat('=') ? init(t) : null; if (is(',')) fail('jlater', ts[i].line, { v: ',' }); return d;
    }
    function init(t) { return is('{') ? list(/\[\]$/.test(t) ? t : fail('jsyntax', ts[i].line)) : expr(); }
    function list(t) { var line = ts[i].line, a = []; need('{'); while (!is('}')) { a.push(init(t.slice(0, -2))); if (!eat(',')) break; } need('}'); return { e: 'array', type: t, items: a, line: line }; }
    function act() { var line = ts[i].line, x = expr(); if (!/^(set|step|call|new)$/.test(x.e)) fail('jstmt', line); return { s: 'do', x: x, line: line }; }
    function stmt() {
      var t = ts[i], n, x; if (is('{')) return block(); if (eat(';')) return { s: 'block', body: [], line: t.line };
      if (eat('if')) { need('('); x = expr(); need(')'); n = { s: 'if', x: x, a: stmt(), line: t.line }; if (eat('else')) n.b = stmt(); return n; }
      if (eat('while')) { need('('); x = expr(); need(')'); return { s: 'for', x: x, body: stmt(), line: t.line }; }
      if (eat('for')) {
        need('('); n = { s: 'for', line: t.line }; if (!is(';')) { n.init = local(); if (n.init && eat(':')) { n.s = 'each'; n.x = expr(); need(')'); n.body = stmt(); return n; } n.init = n.init || act(); } need(';');
        if (!is(';')) n.x = expr(); need(';'); if (!is(')')) n.next = act(); need(')'); n.body = stmt(); return n;
      }
      if (eat('return')) { n = { s: 'return', line: t.line }; if (!is(';')) n.x = expr(); need(';'); return n; }
      if (eat('break') || eat('continue')) { need(';'); return { s: t.v, line: t.line }; }
      if (is('else')) fail('jsyntax', t.line);
      n = local() || act(); need(';'); return n;
    }
    function expr() {
      var a = tern(), t = ts[i]; if (t.k === 'op' && /^([-+*\/%]?=)$/.test(t.v)) { i++; if (!/^(name|field|index)$/.test(a.e)) fail('jstmt', t.line); return { e: 'set', op: t.v.slice(0, -1), a: a, b: expr(), line: t.line }; } return a;
    }
    function tern() { var x = bin(0), t = ts[i]; if (!eat('?')) return x; var a = tern(); need(':'); return { e: 'tern', x: x, a: a, b: tern(), line: t.line }; }
    var LEVEL = [['||'], ['&&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
    function bin(l) { if (l === LEVEL.length) return unary(); var a = bin(l + 1), t; while (ts[i].k === 'op' && LEVEL[l].indexOf(ts[i].v) >= 0) { t = ts[i++]; a = { e: 'bin', op: t.v, a: a, b: bin(l + 1), line: t.line }; } return a; }
    function unary() {
      var t = ts[i], x; if (t.k !== 'op') return post();
      if (eat('++') || eat('--')) { x = unary(); return { e: 'step', d: t.v === '++' ? 1 : -1, pre: true, a: x, line: t.line }; }
      if (eat('-') || eat('+') || eat('!')) return { e: 'un', op: t.v, a: unary(), line: t.line };
      if (is('(') && /^(int|double)$/.test(ts[i + 1].v) && ts[i + 2].v === ')') { i += 3; return { e: 'cast', type: ts[i - 2].v, a: unary(), line: t.line }; } return post();
    }
    function args() { var a = []; need('('); if (!is(')')) do a.push(expr()); while (eat(',')); need(')'); return a; }
    function post() {
      var x = prim(), t; for (;;) {
        t = ts[i]; if (t.k !== 'op') return x;
        if (eat('.')) { var ln = ts[i].line, n = id(); x = is('(') ? { e: 'call', obj: x, name: n, args: args(), line: ln } : { e: 'field', obj: x, name: n, line: ln }; }
        else if (eat('[')) { x = { e: 'index', obj: x, at: expr(), line: t.line }; need(']'); }
        else if (eat('++') || eat('--')) x = { e: 'step', d: t.v === '++' ? 1 : -1, a: x, line: t.line }; else return x;
      }
    }
    function prim() {
      var t = ts[i++], ty; if (t.k === 'num') return { e: 'lit', type: t.v.indexOf('.') < 0 ? 'int' : 'double', v: +t.v, line: t.line }; if (t.k === 'str') return { e: 'lit', type: 'String', v: text(t.v), line: t.line };
      if (t.v === 'true' || t.v === 'false') return { e: 'lit', type: 'boolean', v: t.v === 'true', line: t.line }; if (t.v === 'null') return { e: 'lit', type: 'null', v: null, line: t.line };
      if (t.v === '(' && t.k === 'op') { var x = expr(); need(')'); return x; } if (t.v === 'this' || t.v === 'super') { if (is('(')) return { e: 'call', name: t.v, up: t.v, args: args(), line: t.line }; return { e: t.v, line: t.line }; }
      if (t.v === 'new' && t.k === 'word') {
        ty = type(); if (!ty) fail('jsyntax', t.line); if (/\[\]$/.test(ty)) return list(ty);
        if (eat('[')) { var n = expr(); need(']'); return { e: 'size', type: ty + '[]', n: n, line: t.line }; } return { e: 'new', type: ty, args: args(), line: t.line };
      }
      if (t.k === 'id') return is('(') ? { e: 'call', name: t.v, args: args(), line: t.line } : { e: 'name', name: t.v, line: t.line };
      i--; fail('jsyntax', t.k === 'end' || t.v === ';' || t.v === ')' || t.v === '}' ? ts[Math.max(0, i - 1)].line : t.line);
    }
    return unit();
  }

  /* ข้อความเป็นวัตถุ เพื่อให้ == เทียบ "ชิ้นเดียวกัน" แบบ Java · ข้อความในโค้ดที่เหมือนกันคือชิ้นเดียวกัน */
  var pool = Object.create(null);
  function Str(s) { this.s = s; }
  function text(s) { return pool['$' + s] || (pool['$' + s] = new Str(s)); }

  function compile(classes) {
    var C = Object.create(null), out = [], steps = 0, MAX = 3e6, depth = 0;
    classes.forEach(function (c) { if (C[c.name]) fail('jtwice', c.line, { v: c.name }); C[c.name] = c; });
    function known(t, line) { var b = t.replace(/(\[\])+$/, ''), m = /^(\w+)<(.*)>$/.exec(b); if (m) { if (m[1] !== 'ArrayList') fail('jname', line, { v: m[1] }); known('ArrayList', line); if (m[2]) known(m[2], line); return t; } if (b === 'ArrayList' && !classes.list) fail('jimport', line, { v: b }); if (!/^(int|double|boolean|String|void|ArrayList)$/.test(b) && !C[b]) fail('jname', line, { v: b }); return t; }
    function kin(a, b) { for (var c = C[a]; c; c = C[c.sup]) if (c.name === b) return true; return false; }
    function num(t) { return t === 'int' || t === 'double'; }
    function fits(from, to) { return from === to || from === 'int' && to === 'double' || from === 'null' && !num(to) && to !== 'boolean' || kin(from, to) || to === 'Object' || from === 'ArrayList<>' && /^ArrayList</.test(to); }
    function give(x, to, line) { if (!fits(x.t, to)) fail(x.t === 'double' && to === 'int' ? 'jlossy' : 'jtype', line, { n: to, got: x.t }); return x; } // ค่าทุกตัวเป็น number ของ JS อยู่แล้ว int → double จึงไม่ต้องแปลง
    function find(c, kind, name) { for (; c; c = C[c.sup]) for (var i = 0; i < c[kind].length; i++) if (c[kind][i].name === name) return c[kind][i]; return null; }
    function pick(c, name, args, line, from) {
      var any = null; for (var k = c; k; k = C[k.sup]) for (var i = 0; i < k.methods.length; i++) { var m = k.methods[i]; if (m.name !== name) continue; any = any || m; if (m.params.length === args.length && m.params.every(function (p, j) { return fits(args[j].t, p.type); })) { if (m.private && k !== from) fail('jprivate', line, { v: name }); return m; } }
      return any ? mismatch(any, args, name, line) : fail('jname', line, { v: name });
    }
    function mismatch(m, args, name, line) { if (m.params.length === args.length) m.params.forEach(function (p, j) { if (!fits(args[j].t, p.type)) give(args[j], p.type, line); }); fail('jargs', line, { v: name, n: m.params.length, got: args.length }); }
    function show(v, t) { if (v === null || v === undefined) return 'null'; if (v instanceof Str) return v.s; if (t === 'double') return dbl(v); if (Array.isArray(v)) return v.list ? '[' + v.map(function (x) { return show(x, v.of); }).join(', ') + ']' : '[I@1'; if (v.cls) { var m = find(v.cls, 'methods', 'toString'); return m && !m.params.length ? show(invoke(m, v, [])) : v.cls.name + '@1'; } return String(v); }
    function dbl(v) { if (!isFinite(v)) return String(v); var a = Math.abs(v); if (a && (a < 1e-3 || a >= 1e7)) { var p = v.toExponential().split('e'); return (p[0].indexOf('.') < 0 ? p[0] + '.0' : p[0]) + 'E' + (+p[1]); } return Object.is(v, -0) ? '-0.0' : v % 1 ? String(v) : v + '.0'; }
    function boom(name, line, more) { fail('jcrash', line, Object.assign({ v: name }, more)); }
    function some(v, line) { if (v === null || v === undefined) boom('null', line); return v; }
    function tick() { if (++steps > MAX) fail('jslow', 0); }
    function invoke(m, self, args) { tick(); if (++depth > 900) fail('jslow', 0); var f = { self: self, v: args.slice() }, r = m.run(f); depth--; return r && r.ret ? r.v : undefined; }
    function virtual(m, self) { for (var c = self.cls; c; c = C[c.sup]) for (var i = 0; i < c.methods.length; i++) { var x = c.methods[i]; if (x.name === m.name && x.params.length === m.params.length && x.params.every(function (p, j) { return p.type === m.params[j].type; })) return x; } return m; }

    function make(c, args, self, line) { // super → ค่าเริ่มของฟิลด์ → ตัวสร้าง
      var ct = c.ctors.length ? args.ctor : null, body = ct ? ct.body.body : [], first = body[0], calls = first && first.s === 'do' && first.x.up; self = self || { cls: c, f: Object.create(null) };
      var frame = { self: self, v: args.slice() };
      if (calls !== 'this') { if (c.sup) { if (calls) ct.up(frame); else { var none = []; none.ctor = C[c.sup].ctors.filter(function (x) { return !x.params.length; })[0]; make(C[c.sup], none, self, line); } } c.fields.forEach(function (f) { if (!f.static) self.f[f.name] = zero(f.type); }); c.fields.forEach(function (f) { if (!f.static && f.go) self.f[f.name] = f.go(frame); }); }
      if (ct) { tick(); ct.run(frame); } return self;
    }
    function zero(t) { return num(t) ? 0 : t === 'boolean' ? false : null; }
    function choose(c, args, line) { if (!c.ctors.length) { if (args.length) fail('jargs', line, { v: c.name, n: 0, got: args.length }); return null; } var m = c.ctors.filter(function (x) { return x.params.length === args.length && x.params.every(function (p, j) { return fits(args[j].t, p.type); }); })[0]; return m || mismatch(c.ctors[0], args, c.name, line); }

    /* ── ตรวจชนิดพร้อมสร้างฟังก์ชันรัน ── ctx: {cls, static, scope, m, loop} */
    function look(ctx, n) { for (var s = ctx.scope; s; s = s.up) if (Object.prototype.hasOwnProperty.call(s.v, n)) return s.v[n]; return null; }
    function declare(ctx, n, t, line, fin) { if (look(ctx, n)) fail('jtwice', line, { v: n }); return (ctx.scope.v[n] = { slot: ctx.count++, t: t, final: fin }); }
    function inner(ctx, f) { ctx.scope = { v: {}, up: ctx.scope }; var r = f(); ctx.scope = ctx.scope.up; return r; }
    function fieldOf(c, name, line, ctx, stat) {
      var f = find(c, 'fields', name); if (!f) fail('jname', line, { v: name }); if (f.private && f.home !== ctx.cls) fail('jprivate', line, { v: name }); if (stat && !f.static) fail('jstatic', line, { v: name });
      return f.static ? { t: f.type, f: f, get: function () { return f.val; }, set: function (_, v) { f.val = v; } } : { t: f.type, f: f };
    }
    function place(x, ctx, write) { // ที่เก็บค่า: {t, open(frame) → [get, set]}
      var v, f, o, at, ln = x.line;
      if (x.e === 'name') {
        v = look(ctx, x.name); if (v) { if (write && v.final) fail('jfinal', ln, { v: x.name }); return { t: v.t, open: function (fr) { return { get: function () { if (fr.v[v.slot] === undefined) fail('junset', ln, { v: x.name }); return fr.v[v.slot]; }, set: function (y) { fr.v[v.slot] = y; } }; } }; }
        f = fieldOf(ctx.cls, x.name, ln, ctx, ctx.static); o = function (fr) { return fr.self; };
      } else if (x.e === 'field') {
        if (x.obj.e === 'name' && !look(ctx, x.obj.name) && !find(ctx.cls, 'fields', x.obj.name) && C[x.obj.name]) { f = fieldOf(C[x.obj.name], x.name, ln, ctx, true); o = null; }
        else { v = expr(x.obj, ctx); if (/\[\]$/.test(v.t) && x.name === 'length') { if (write) fail('jfinal', ln, { v: 'length' }); return { t: 'int', open: function (fr) { var a = some(v.run(fr), ln); return { get: function () { return a.length; } }; } }; } if (!C[v.t]) fail('jname', ln, { v: x.name }); f = fieldOf(C[v.t], x.name, ln, ctx); o = v.run; }
      } else if (x.e === 'index') {
        o = expr(x.obj, ctx); at = give(expr(x.at, ctx), 'int', ln); if (!/\[\]$/.test(o.t)) fail('jindex', ln, { got: o.t });
        return { t: o.t.slice(0, -2), open: function (fr) { var a = some(o.run(fr), ln), i = at.run(fr); function ok() { if (i < 0 || i >= a.length) boom('index', ln, { n: a.length, got: i }); } return { get: function () { ok(); return a[i]; }, set: function (y) { ok(); a[i] = y; } }; } };
      } else fail('jstmt', ln);
      if (write && f.f.final && !(ctx.m && ctx.m.ctor && f.f.home === ctx.cls && !f.f.init)) fail('jfinal', ln, { v: f.f.name });
      if (f.get) return { t: f.t, open: function () { return { get: f.get, set: function (y) { f.set(0, y); } }; } };
      return { t: f.t, open: function (fr) { var b = some(o(fr), ln).f; return { get: function () { return b[x.name]; }, set: function (y) { b[x.name] = y; } }; } };
    }
    function math(op, a, b, line) { // ชนิดของผล + วิธีคิด
      if (op === '+' && (a === 'String' || b === 'String')) { if (a === 'void' || b === 'void') fail('jvoid', line); return { t: 'String', f: function (x, y) { return new Str(show(x, a) + show(y, b)); } }; }
      if (!num(a) || !num(b)) fail('jop', line, { v: op, n: a, got: b }); if (a === 'int' && b === 'int') return { t: 'int', f: { '+': function (x, y) { return x + y | 0; }, '-': function (x, y) { return x - y | 0; }, '*': Math.imul, '/': function (x, y) { if (!y) boom('zero', line); return x / y | 0; }, '%': function (x, y) { if (!y) boom('zero', line); return x % y | 0; } }[op] };
      return { t: 'double', f: { '+': function (x, y) { return x + y; }, '-': function (x, y) { return x - y; }, '*': function (x, y) { return x * y; }, '/': function (x, y) { return x / y; }, '%': function (x, y) { return x % y; } }[op] };
    }
    function toInt(v) { return isNaN(v) ? 0 : Math.max(-2147483648, Math.min(2147483647, Math.trunc(v))); }
    function expr(x, ctx, want) {
      var ln = x.line, a, b, p, m, r, v;
      switch (x.e) {
        case 'lit': v = x.v; return { t: x.type, run: function () { return v; }, lit: x.type === 'String' || x.type === 'boolean' };
        case 'this': if (ctx.static) fail('jstatic', ln, { v: 'this' }); return { t: ctx.cls.name, run: function (f) { return f.self; } };
        case 'super': if (ctx.static) fail('jstatic', ln, { v: 'super' }); if (!ctx.cls.sup) fail('jname', ln, { v: 'super' }); return { t: ctx.cls.sup, run: function (f) { return f.self; }, sup: true };
        case 'name': if (!look(ctx, x.name) && !find(ctx.cls, 'fields', x.name)) fail('jname', ln, { v: x.name });
        /* falls through */
        case 'field': case 'index': p = place(x, ctx); return { t: p.t, run: function (f) { return p.open(f).get(); } };
        case 'array': m = x.type.slice(0, -2); known(m, ln); a = x.items.map(function (y) { return give(expr(y, ctx), m, y.line); }); return { t: x.type, run: function (f) { return a.map(function (y) { return y.run(f); }); } };
        case 'size': m = known(x.type.slice(0, -2), ln); a = give(expr(x.n, ctx), 'int', ln); return { t: x.type, run: function (f) { var n = a.run(f); if (n < 0) boom('index', ln, { n: 0, got: n }); if (n > 1e6) fail('jslow', ln); return Array(n).fill(zero(m)); } };
        case 'cast': a = expr(x.a, ctx); if (!num(a.t)) fail('jtype', ln, { n: x.type, got: a.t }); return { t: x.type, run: x.type === 'int' ? function (f) { return toInt(a.run(f)); } : a.run };
        case 'un': a = expr(x.a, ctx); if (x.op === '!' ? a.t !== 'boolean' : !num(a.t)) fail('jtype', ln, { n: x.op === '!' ? 'boolean' : 'int', got: a.t }); return { t: a.t, run: x.op === '!' ? function (f) { return !a.run(f); } : x.op === '-' ? a.t === 'int' ? function (f) { return -a.run(f) | 0; } : function (f) { return -a.run(f); } : a.run };
        case 'tern': p = give(expr(x.x, ctx), 'boolean', ln); a = expr(x.a, ctx); b = expr(x.b, ctx); m = fits(a.t, b.t) ? b.t : fits(b.t, a.t) ? a.t : fail('jtype', ln, { n: a.t, got: b.t }); return { t: m, run: function (f) { return p.run(f) ? a.run(f) : b.run(f); } };
        case 'bin':
          a = expr(x.a, ctx); b = expr(x.b, ctx);
          if (x.op === '&&' || x.op === '||') { if (a.t !== 'boolean' || b.t !== 'boolean') fail('jop', ln, { v: x.op, n: a.t, got: b.t }); return { t: 'boolean', run: x.op === '&&' ? function (f) { return a.run(f) && b.run(f); } : function (f) { return a.run(f) || b.run(f); } }; }
          if (x.op === '==' || x.op === '!=') { if (!(num(a.t) && num(b.t)) && !(a.t !== 'void' && !(num(a.t) || num(b.t)) && (fits(a.t, b.t) || fits(b.t, a.t)))) fail('jop', ln, { v: x.op, n: a.t, got: b.t }); return { t: 'boolean', run: function (f) { return (a.run(f) === b.run(f)) === (x.op === '=='); } }; }
          if (/[<>]/.test(x.op)) { if (!num(a.t) || !num(b.t)) fail('jop', ln, { v: x.op, n: a.t, got: b.t }); p = { '<': function (y, z) { return y < z; }, '>': function (y, z) { return y > z; }, '<=': function (y, z) { return y <= z; }, '>=': function (y, z) { return y >= z; } }[x.op]; return { t: 'boolean', run: function (f) { return p(a.run(f), b.run(f)); } }; }
          m = math(x.op, a.t, b.t, ln); if (m.t === 'String' && a.lit && b.lit) { v = text(show(a.run()) + show(b.run())); return { t: 'String', lit: true, run: function () { return v; } }; } return { t: m.t, run: function (f) { return m.f(a.run(f), b.run(f)); } };
        case 'set':
          p = place(x.a, ctx, true); b = expr(x.b, ctx, p.t);
          if (!x.op) { give(b, p.t, ln); return { t: p.t, run: function (f) { var o = p.open(f), y = b.run(f); o.set(y); return y; } }; }
          m = math(x.op, p.t, b.t, ln); if (m.t === 'String' && p.t !== 'String') fail('jtype', ln, { n: p.t, got: 'String' }); return { t: p.t, run: function (f) { var o = p.open(f), y = m.f(o.get(), b.run(f)); if (p.t === 'int') y = toInt(y); o.set(y); return y; } };
        case 'step': p = place(x.a, ctx, true); if (!num(p.t)) fail('jop', ln, { v: x.d > 0 ? '++' : '--', n: p.t, got: p.t }); return { t: p.t, run: function (f) { var o = p.open(f), y = o.get(), z = p.t === 'int' ? y + x.d | 0 : y + x.d; o.set(z); return x.pre ? z : y; } };
        case 'new':
          a = x.args.map(function (y) { return expr(y, ctx); }); if (x.type === 'String') { if (a.length > 1) fail('jargs', ln, { v: 'String', n: 1, got: a.length }); if (a[0]) give(a[0], 'String', ln); return { t: 'String', run: function (f) { return new Str(a[0] ? some(a[0].run(f), ln).s : ''); } }; }
          known(x.type, ln); if (/^ArrayList/.test(x.type)) { if (a.length) fail('jlater', ln, { v: 'ArrayList(...)' }); m = x.type === 'ArrayList<>' && want ? want : x.type; return { t: x.type === 'ArrayList<>' && /^ArrayList</.test(m) ? m : x.type, run: function () { var l = []; l.list = true; l.of = m.slice(10, -1); return l; } }; }
          if (!C[x.type]) fail('jname', ln, { v: x.type }); m = C[x.type]; r = choose(m, a, ln); return { t: x.type, run: function (f) { var y = a.map(function (z) { return z.run(f); }); y.ctor = r; return make(m, y, null, ln); } };
        case 'call': return call(x, ctx);
      }
    }
    function call(x, ctx) {
      var ln = x.line, args = x.args.map(function (y) { return expr(y, ctx); }), o, m, c, t; args.forEach(function (a) { if (a.t === 'void') fail('jvoid', ln); });
      function vals(f) { return args.map(function (a) { return a.run(f); }); }
      function takes(types) { if (args.length !== types.length) fail('jargs', ln, { v: x.name, n: types.length, got: args.length }); types.forEach(function (ty, i) { give(args[i], ty, ln); }); }
      if (x.up) fail('jsyntax', ln); // super(...)/this(...) ใช้ได้เฉพาะบรรทัดแรกของตัวสร้าง (จัดการใน body)
      if (x.obj && x.obj.e === 'field' && x.obj.obj.e === 'name' && x.obj.obj.name === 'System' && !look(ctx, 'System')) {
        if (x.obj.name !== 'out') fail('jname', ln, { v: x.obj.name }); if (x.name !== 'println' && x.name !== 'print') fail(x.name === 'printf' ? 'jlater' : 'jname', ln, { v: x.name }); if (args.length > 1 || x.name === 'print' && !args.length) fail('jargs', ln, { v: x.name, n: 1, got: args.length });
        return { t: 'void', run: function (f) { var v = args[0] ? show(args[0].run(f), args[0].t) : ''; if (out.length > 5000) fail('jslow', 0); out.push(v + (x.name === 'println' ? '\n' : '')); } };
      }
      if (x.obj && x.obj.e === 'name' && x.obj.name === 'Math' && !look(ctx, 'Math')) {
        if (!/^(max|min|abs)$/.test(x.name)) fail(/^(pow|sqrt|random|round|floor|ceil)$/.test(x.name) ? 'jlater' : 'jname', ln, { v: x.name }); t = args.some(function (a) { return a.t === 'double'; }) ? 'double' : 'int'; takes(x.name === 'abs' ? [t] : [t, t]); return { t: t, run: function (f) { var r = Math[x.name].apply(null, vals(f)); return t === 'int' ? r | 0 : r; } };
      }
      if (!x.obj) {
        m = pick(ctx.cls, x.name, args, ln, ctx.cls); if (!m.static && ctx.static) fail('jstatic', ln, { v: x.name });
        return { t: m.type, run: function (f) { return m.static ? invoke(m, null, vals(f)) : invoke(m.private ? m : virtual(m, f.self), f.self, vals(f)); } };
      }
      if (x.obj.e === 'name' && !look(ctx, x.obj.name) && !find(ctx.cls, 'fields', x.obj.name) && C[x.obj.name]) { m = pick(C[x.obj.name], x.name, args, ln, ctx.cls); if (!m.static) fail('jstatic', ln, { v: x.name }); return { t: m.type, run: function (f) { return invoke(m, null, vals(f)); } }; }
      o = expr(x.obj, ctx); c = C[o.t];
      if (c) { if (x.name === 'equals' && !find(c, 'methods', 'equals')) { takes(['Object']); return { t: 'boolean', run: function (f) { return some(o.run(f), ln) === args[0].run(f); } }; } m = pick(c, x.name, args, ln, ctx.cls); return { t: m.type, run: function (f) { var s = some(o.run(f), ln), v = vals(f); return invoke(m.static || m.private || o.sup ? m : virtual(m, s), s, v); } }; }
      var S = { length: [[], 'int', function (s) { return s.s.length; }], equals: [['Object'], 'boolean', function (s, y) { return y instanceof Str && y.s === s.s; }], equalsIgnoreCase: [['String'], 'boolean', function (s, y) { return !!y && y.s.toLowerCase() === s.s.toLowerCase(); }], isEmpty: [[], 'boolean', function (s) { return !s.s; }], toUpperCase: [[], 'String', function (s) { return new Str(s.s.toUpperCase()); }], toLowerCase: [[], 'String', function (s) { return new Str(s.s.toLowerCase()); }], contains: [['String'], 'boolean', function (s, y) { return s.s.indexOf(some(y, ln).s) >= 0; }], startsWith: [['String'], 'boolean', function (s, y) { return s.s.indexOf(some(y, ln).s) === 0; }] };
      function inside(a, i, top) { if (i < 0 || i >= top) boom('index', ln, { n: a.length, got: i }); }
      function same(a, b) { return a === b || a instanceof Str && b instanceof Str && a.s === b.s; }
      var T = o.t.slice(10, -1), L = { size: [[], 'int', function (a) { return a.length; }], isEmpty: [[], 'boolean', function (a) { return !a.length; }], get: [['int'], T, function (a, i) { inside(a, i, a.length); return a[i]; }], add: args.length > 1 ? [['int', T], 'void', function (a, i, v) { inside(a, i, a.length + 1); a.splice(i, 0, v); }] : [[T], 'boolean', function (a, v) { a.push(v); return true; }], set: [['int', T], T, function (a, i, v) { inside(a, i, a.length); var w = a[i]; a[i] = v; return w; }], remove: args[0] && args[0].t !== 'int' ? [['Object'], 'boolean', function (a, v) { var i = a.findIndex(function (w) { return same(w, v); }); if (i >= 0) a.splice(i, 1); return i >= 0; }] : [['int'], T, function (a, i) { inside(a, i, a.length); return a.splice(i, 1)[0]; }], contains: [['Object'], 'boolean', function (a, v) { return a.some(function (w) { return same(w, v); }); }], clear: [[], 'void', function (a) { a.length = 0; }] };
      var set = o.t === 'String' ? S : /^ArrayList</.test(o.t) ? L : null, d = set && Object.prototype.hasOwnProperty.call(set, x.name) ? set[x.name] : null;
      if (!d) { if (set && /^(charAt|substring|indexOf|split|trim|replace|format|compareTo|forEach|stream|sort|addAll|endsWith|repeat|toString|hashCode|concat)$/.test(x.name)) fail('jlater', ln, { v: x.name }); fail(num(o.t) || o.t === 'boolean' ? 'jnomethod' : 'jname', ln, { v: x.name, got: o.t }); }
      takes(d[0]); return { t: d[1], run: function (f) { var s = some(o.run(f), ln), v = vals(f); return d[2].apply(null, [s].concat(v)); } };
    }

    var BRK = { brk: 1 }, CNT = { cnt: 1 };
    /* คำสั่ง → {run(frame) → สัญญาณ, ends: ไปต่อบรรทัดถัดไปไม่ได้, brk: มี break ที่ออกจากลูปชั้นนี้} */
    function stmt(s, ctx) {
      var x, a, b, c, v, ln = s.line, d;
      switch (s.s) {
        case 'block': return inner(ctx, function () { return seq(s.body, ctx); });
        case 'var':
          if (s.type === 'var') { if (!s.init) fail('jsyntax', ln); x = expr(s.init, ctx); if (x.t === 'void' || x.t === 'null') fail('jvoid', ln); s.type = x.t; } else { known(s.type, ln); if (look(ctx, s.name)) fail('jtwice', ln, { v: s.name }); x = s.init && give(expr(s.init, ctx, s.type), s.type, s.init.line); }
          v = declare(ctx, s.name, s.type, ln, s.final && !!s.init); return { run: function (f) { f.v[v.slot] = x ? x.run(f) : undefined; } };
        case 'do': x = expr(s.x, ctx); return { run: function (f) { x.run(f); } };
        case 'if': x = give(expr(s.x, ctx), 'boolean', s.x.line); a = alone(s.a, ctx); b = s.b && alone(s.b, ctx); return { ends: !!(b && a.ends && b.ends), brk: a.brk || b && b.brk, run: function (f) { return x.run(f) ? a.run(f) : b ? b.run(f) : undefined; } };
        case 'for': return inner(ctx, function () {
          a = s.init && stmt(s.init, ctx); x = s.x && give(expr(s.x, ctx), 'boolean', s.x.line); if (s.x && s.x.e === 'lit' && !s.x.v) fail('junreach', ln); c = s.next && stmt(s.next, ctx); ctx.loop++; b = alone(s.body, ctx); ctx.loop--; d = !s.x || s.x.e === 'lit' && s.x.v;
          return { ends: d && !b.brk, run: function (f) { var r; if (a) a.run(f); while (!x || x.run(f)) { tick(); r = b.run(f); if (r === BRK) break; if (r && r.ret) return r; if (c) c.run(f); } } };
        });
        case 'each': return inner(ctx, function () {
          x = expr(s.x, ctx); var t = /\[\]$/.test(x.t) ? x.t.slice(0, -2) : /^ArrayList</.test(x.t) ? x.t.slice(10, -1) : fail('jeach', ln, { got: x.t }); if (s.init.type !== 'var') { known(s.init.type, ln); if (!fits(t, s.init.type)) fail('jtype', ln, { n: s.init.type, got: t }); } v = declare(ctx, s.init.name, s.init.type === 'var' ? t : s.init.type, ln); ctx.loop++; b = alone(s.body, ctx); ctx.loop--;
          return { run: function (f) { var l = some(x.run(f), ln), n = l.length, r; for (var i = 0; i < l.length; i++) { tick(); if (l.length !== n) boom('change', ln); f.v[v.slot] = l[i]; r = b.run(f); if (r === BRK) break; if (r && r.ret) return r; } } };
        });
        case 'return':
          if (ctx.m.type === 'void' || ctx.m.ctor) { if (s.x) fail('jnoret', ln); return { ends: true, run: function () { return { ret: true }; } }; }
          if (!s.x) fail('jreturn', ln, { n: ctx.m.type }); x = expr(s.x, ctx, ctx.m.type); if (x.t === 'void') fail('jvoid', ln); give(x, ctx.m.type, s.x.line); return { ends: true, run: function (f) { return { ret: true, v: x.run(f) }; } };
        case 'break': if (!ctx.loop) fail('jsyntax', ln); return { ends: true, brk: true, run: function () { return BRK; } };
        case 'continue': if (!ctx.loop) fail('jsyntax', ln); return { ends: true, run: function () { return CNT; } };
      }
    }
    function alone(s, ctx) { if (s.s === 'var') fail('jsyntax', s.line); var r = stmt(s, ctx); return s.s === 'for' || s.s === 'each' ? { run: r.run, ends: r.ends } : r; }
    function seq(list, ctx) {
      var ends = false, brk = false, all = list.map(function (s) { if (ends) fail('junreach', s.line); var r = stmt(s, ctx); ends = !!r.ends; if (s.s !== 'for' && s.s !== 'each') brk = brk || r.brk; return r; });
      return { ends: ends, brk: brk, run: function (f) { for (var i = 0; i < all.length; i++) { var r = all[i].run(f); if (r) return r; } } };
    }
    function body(m, c) {
      var ctx = { cls: c, static: !!m.static, m: m, count: 0, loop: 0, scope: { v: {}, up: null } }, list = m.body.body, x = list[0]; m.params.forEach(function (p) { declare(ctx, p.name, p.type, m.line); });
      if (m.ctor && x && x.s === 'do' && x.x.up) {
        list = list.slice(1); if (x.x.up === 'this') fail('jlater', x.line, { v: 'this(...)' }); if (!c.sup) fail('jsyntax', x.line); var a = x.x.args.map(function (y) { return expr(y, ctx); }), s = C[c.sup], k = choose(s, a, x.line);
        m.up = function (f) { var y = a.map(function (z) { return z.run(f); }); y.ctor = k; make(s, y, f.self, x.line); };
      } else if (m.ctor && c.sup && C[c.sup].ctors.length && !C[c.sup].ctors.some(function (k) { return !k.params.length; })) fail('jsuper', m.line, { v: c.sup });
      var r = seq(list, ctx); if (!m.ctor && m.type !== 'void' && !r.ends) fail('jreturn', m.end, { n: m.type }); m.run = r.run;
    }

    classes.forEach(function (c) { if (c.sup) { if (!C[c.sup]) fail('jname', c.line, { v: c.sup }); for (var k = C[c.sup], n = 0; k; k = C[k.sup]) if (k === c || ++n > 50) fail('jsyntax', c.line); } });
    classes.forEach(function (c) {
      var seen = {}; c.fields.forEach(function (f) { f.home = c; known(f.type, f.line); if (seen[f.name]) fail('jtwice', f.line, { v: f.name }); seen[f.name] = 1; if (f.static) f.val = zero(f.type); });
      seen = {}; c.methods.concat(c.ctors).forEach(function (m) { m.home = c; if (m.type) known(m.type, m.line); m.params.forEach(function (p) { known(p.type, m.line); }); var k = m.name + '(' + m.params.map(function (p) { return p.type; }) + ')'; if (seen[k]) fail('jtwice', m.line, { v: m.name }); seen[k] = 1; });
    });
    classes.forEach(function (c) { c.methods.forEach(function (m) { var up = null, k; for (k = C[c.sup]; k && !up; k = C[k.sup]) up = k.methods.filter(function (y) { return y.name === m.name && !y.private && y.params.map(function (p) { return p.type; }).join() === m.params.map(function (p) { return p.type; }).join(); })[0]; if (m.over && !up && !(m.name === 'toString' && !m.params.length)) fail('jover', m.over, { v: m.name }); if (up && up.type !== m.type && !kin(m.type, up.type)) fail('jtype', m.line, { n: up.type, got: m.type }); }); });
    classes.forEach(function (c) {
      if (!c.ctors.length && c.sup && C[c.sup].ctors.length && !C[c.sup].ctors.some(function (k) { return !k.params.length; })) fail('jsuper', c.line, { v: c.sup });
      c.fields.forEach(function (f) { if (f.init) f.go = give(expr(f.init, { cls: c, static: !!f.static, scope: { v: {}, up: null }, count: 0, loop: 0 }, f.type), f.type, f.init.line).run; }); c.methods.concat(c.ctors).forEach(function (m) { body(m, c); });
    });
    return {
      out: out,
      go: function () { // main ของคลาสท้ายสุดที่มี (โค้ดตรวจของเกมต่อท้ายเสมอ)
        var c = classes.filter(function (k) { return k.methods.some(function (m) { return m.name === 'main' && m.static; }); }).pop(); if (!c) fail('jmain', 0);
        classes.forEach(function (k) { k.fields.forEach(function (f) { if (f.static && f.go) f.val = f.go({ self: null, v: [] }); }); }); invoke(c.methods.filter(function (m) { return m.name === 'main' && m.static; })[0], null, [[]]);
      }
    };
  }

  function run(src) {
    var p = null; try { p = compile(parse(src)); p.go(); return { ok: true, out: p.out.join('') }; }
    catch (e) { if (e instanceof RangeError) e = { java: true, why: 'jslow', line: 0 }; if (!e.java) throw e; return { ok: false, out: p ? p.out.join('') : '', error: { why: e.why, v: e.v, n: e.n, got: e.got, line: e.line } }; }
  }
  return { run: run };
});
