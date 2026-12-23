/* cad-legacy.js — แปลงแบบ 2 มิติที่ cad.html เก็บไว้ (localStorage tanot:cad:autosave) เป็น .dxf ให้โปรแกรมเต็ม (cad-pro.html "เปิดงานเดิม")
   ฟังก์ชันล้วน ไม่แตะ storage/DOM · UMD: window.TanotCadLegacy { hasWork(saved), toDxf(saved) → {text, count, skipped} } (Node: require)
   ต่างจากปุ่มส่งออก DXF ของ cad.js (แตกทุกอย่างเป็นเส้นบนเลเยอร์ 0): ที่นี่เก็บเลเยอร์/สี/ซ่อน/ล็อก และเขียนมิติ แรเงา สปไลน์ บล็อก
   เป็นชนิดจริง แก้ต่อได้ · ไม่ตามมา: ข้อจำกัด (constraints) และโฟลเดอร์เลเยอร์ (ซ่อน/ล็อกของโฟลเดอร์ลงที่เลเยอร์ลูก)
   รูปแบบข้อมูลต่อ type ดูคอมเมนต์ใน cad.js — BLOCKS ด้านล่างเป็นสำเนาของ BLOCK_LIBRARY ที่นั่น (tests/cad-legacy.spec.js เทียบให้ตรง)
   อักษรนอก ASCII = \U+XXXX (ไม่ขึ้นกับ code page); นอก BMP = คู่ surrogate ไม่มีใน DXF จึงเป็น "?" */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TanotCadLegacy = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PI = Math.PI, DEG = 180 / PI;

  function L(x1, y1, x2, y2) { return { type: 'line', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }; }
  function R(x1, y1, x2, y2) { return { type: 'rect', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 } }; }
  function C(x, y, r) { return { type: 'circle', center: { x: x, y: y }, radius: r }; }
  function A(x, y, r, a0, a1) { return { type: 'arc', center: { x: x, y: y }, radius: r, startAngle: a0, endAngle: a1 }; }
  var BLOCKS = {
    door1: { name: 'ประตูบานเดี่ยว', entities: [L(0, 0, 0, 900), A(0, 0, 900, 0, PI / 2)] },
    door2: { name: 'ประตูบานคู่', entities: [L(0, 0, 0, 900), A(0, 0, 900, 0, PI / 2), L(1800, 0, 1800, 900), A(1800, 0, 900, PI / 2, PI)] },
    window1: { name: 'หน้าต่าง', entities: [R(0, -50, 1200, 50), L(0, -16.667, 1200, -16.667), L(0, 16.667, 1200, 16.667)] },
    toilet: { name: 'โถสุขภัณฑ์', entities: [R(-200, 400, 200, 550), C(0, 150, 180)] },
    sink: { name: 'อ่างล้างหน้า', entities: [R(-250, 0, 250, 400), C(0, 200, 150)] },
    bathtub: { name: 'อ่างอาบน้ำ', entities: [R(0, 0, 700, 1600), R(60, 60, 640, 1540)] },
    outlet: { name: 'เต้ารับไฟฟ้า', entities: [C(0, 0, 75), L(-50, -50, 50, 50), L(-50, 50, 50, -50)] },
    switch: { name: 'สวิตช์ไฟ', entities: [C(0, 0, 75), { type: 'text', p: { x: 20, y: -20 }, text: 'S', height: 100 }] },
    light: { name: 'โคมไฟเพดาน', entities: [C(0, 0, 150), L(-106, -106, 106, 106), L(-106, 106, 106, -106)] }
  };

  function num(v) { if (typeof v !== 'number' || !isFinite(v)) throw new Error('number'); return String(+v.toFixed(6)); }
  function pos(v, dflt) { return typeof v === 'number' && isFinite(v) && v > 0 ? v : dflt; }
  /* ข้อความบรรทัดเดียวของ DXF: ขึ้นบรรทัด/อักขระควบคุมทำให้โครงไฟล์พัง → เว้นวรรค · %% และ ^ เป็นรหัสพิเศษของ TEXT */
  function str(s) {
    return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/%%/g, '%%%%%%').replace(/\^/g, '^ ')
      .replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, '?')
      .replace(/[^\x00-\x7f]/g, function (c) { return '\\U+' + ('0000' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-4); });
  }
  function pt(code, p) { return [code, num(p.x), code + 10, num(p.y), code + 20, '0']; }
  function pt2(code, p) { return [code, num(p.x), code + 10, num(p.y)]; }
  function polar(c, r, a) { return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }; }
  function span(a0, a1) { var s = (a1 - a0) % (2 * PI); return s < 0 ? s + 2 * PI : s; }
  function fmtMm(v) { return Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : v.toFixed(1); }

  function line(ly, a, b) { return [0, 'LINE', 8, ly].concat(pt(10, a), pt(11, b)); }
  function poly(ly, pts, closed) {
    return pts.reduce(function (o, p) { return o.concat(pt2(10, p)); }, [0, 'LWPOLYLINE', 8, ly, 90, pts.length, 70, closed ? 1 : 0]);
  }
  function text(ly, p, h, s, center) {
    if (!String(s == null ? '' : s).trim()) return [];
    var o = [0, 'TEXT', 8, ly].concat(pt(10, p), [40, num(pos(h, 3)), 1, str(s)]);
    return center ? o.concat([72, 1], pt(11, p), [73, 2]) : o;
  }
  /* ค่าของมิติต่อชิ้น (cad.js เก็บขนาดตัวอักษร/หัวลูกศรแยกทุกชิ้น) = override ใน XDATA "DSTYLE" */
  function dstyle(e, post) {
    var o = [1001, 'ACAD', 1000, 'DSTYLE', 1002, '{'];
    var real = function (c, v) { o.push(1070, c, 1040, num(v)); }, int = function (c, v) { o.push(1070, c, 1070, v); };
    if (post) o.push(1070, 3, 1000, str(post));
    real(40, 1); real(41, pos(e.arrowSize, 2.5)); real(42, 0); real(44, 0); real(140, pos(e.textHeight, 3)); real(147, pos(e.textHeight, 3) * 0.25);
    int(73, 0); int(74, 0); int(77, 0); int(78, 8); int(79, 2); int(172, 1); int(179, 1); int(271, 1);
    return o.concat([1002, '}']);
  }
  function dim(ly, type, e, o) {
    return [0, 'DIMENSION', 8, ly, 3, 'Standard', 70, type + 32 + (o.x ? 64 : 0)].concat(pt(10, o.def), pt(11, o.mid), [42, num(o.value), 1, str(o.text || '')],
      o.p13 ? pt(13, o.p13) : [], o.p14 ? pt(14, o.p14) : [], o.p15 ? pt(15, o.p15) : [], dstyle(e, o.post));
  }
  function leader(ly, h, tip, end) {
    return [0, 'LEADER', 8, ly, 3, 'Standard', 71, 1, 72, 0, 73, 3, 76, 2].concat(pt(10, tip), pt(10, end), dstyle({ arrowSize: pos(h, 3) * 0.5, textHeight: h }));
  }
  /* Catmull-Rom ของ cad.js → เบซิเยร์ลูกบาศก์ต่อกัน = SPLINE ดีกรี 3 ปมซ้อน 3 (เส้นเดียวกันเป๊ะ) */
  function spline(ly, pts, closed) {
    var n = pts.length;
    if (n < 3) return poly(ly, pts, false);
    var at = function (i) { return closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; };
    var segs = closed ? n : n - 1, cp = [pts[0]], knots = [0, 0, 0, 0];
    for (var i = 0; i < segs; i++) {
      var a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      cp.push({ x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 }, { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 }, c);
      knots.push(i + 1, i + 1, i + 1);
    }
    knots.push(segs);
    var o = [0, 'SPLINE', 8, ly, 70, closed ? 9 : 8, 71, 3, 72, knots.length, 73, cp.length, 74, 0];
    knots.forEach(function (k) { o.push(40, k); });
    return cp.reduce(function (out, p) { return out.concat(pt(10, p)); }, o);
  }
  function hatch(ly, e) {
    var pts = e.points, sp = Math.max(0.1, e.spacing || 5);
    if (pts.length < 3) throw new Error('hatch');
    var o = [0, 'HATCH', 8, ly, 10, 0, 20, 0, 30, 0, 210, 0, 220, 0, 230, 1, 2, '_USER', 70, 0, 71, 0, 91, 1, 92, 3, 72, 0, 73, 1, 93, pts.length];
    pts.forEach(function (p) { o = o.concat(pt2(10, p)); });
    return o.concat([97, 0, 75, 0, 76, 0, 52, num((e.angle || 0) * DEG), 41, num(sp), 77, 0, 78, 0, 98, 0]);
  }

  function entity(e, ly, used) {
    var u, v, len, c, r, a, h;
    switch (e.type) {
      case 'line': return line(ly, e.p1, e.p2);
      case 'polyline': return poly(ly, e.points, !!e.closed);
      case 'rect': return poly(ly, [e.p1, { x: e.p2.x, y: e.p1.y }, e.p2, { x: e.p1.x, y: e.p2.y }], true);
      case 'circle': return [0, 'CIRCLE', 8, ly].concat(pt(10, e.center), [40, num(e.radius)]);
      case 'arc': return [0, 'ARC', 8, ly].concat(pt(10, e.center), [40, num(e.radius), 50, num(e.startAngle * DEG), 51, num(e.endAngle * DEG)]);
      case 'spline': return spline(ly, e.points, !!e.closed);
      case 'text': return text(ly, e.p, e.height, e.text);
      case 'hatch': return hatch(ly, e);
      case 'block':
        if (!Object.prototype.hasOwnProperty.call(BLOCKS, e.blockId)) throw new Error('block');
        used[e.blockId] = 1;
        r = pos(e.scale, 1);
        return [0, 'INSERT', 8, ly, 2, str(BLOCKS[e.blockId].name)].concat(pt(10, e.p), [41, num(e.mirrored ? -r : r), 42, num(r), 43, num(r), 50, num((e.rotation || 0) * DEG)]);
      case 'dim':
        u = { x: e.p2.x - e.p1.x, y: e.p2.y - e.p1.y }; len = Math.hypot(u.x, u.y);
        v = len ? { x: -u.y / len * e.offset, y: u.x / len * e.offset } : { x: 0, y: e.offset };
        return dim(ly, 1, e, { def: { x: e.p2.x + v.x, y: e.p2.y + v.y }, mid: { x: e.p1.x + u.x / 2 + v.x, y: e.p1.y + u.y / 2 + v.y }, value: len, p13: e.p1, p14: e.p2, post: '<> มม.' });
      case 'raddim':
        a = polar(e.center, e.radius, e.angle);
        return dim(ly, 4, e, { def: e.center, mid: polar(e.center, e.radius + pos(e.textHeight, 3) * 2, e.angle), value: e.radius, p15: a });
      case 'diadim':
        a = polar(e.center, e.radius, e.angle);
        return dim(ly, 3, e, { def: polar(e.center, e.radius, e.angle + PI), mid: polar(e.center, e.radius + pos(e.textHeight, 3) * 2, e.angle), value: e.radius * 2, p15: a });
      case 'angdim':
        r = span(e.startAngle, e.endAngle); c = polar(e.center, e.radius, e.startAngle + r / 2);
        return dim(ly, 5, e, { def: c, mid: c, value: r, p13: polar(e.center, e.radius, e.startAngle), p14: polar(e.center, e.radius, e.endAngle), p15: e.center });
      case 'ordinate':
        r = e.axis === 'x' ? e.p.x : e.p.y;
        return dim(ly, 6, e, { x: e.axis === 'x', def: { x: 0, y: 0 }, mid: e.leaderEnd, value: r, p13: e.p, p14: e.leaderEnd, text: (e.axis === 'x' ? 'X' : 'Y') + fmtMm(r) });
      case 'centermark':
        c = e.center; r = e.size;
        return line(ly, { x: c.x - r, y: c.y }, { x: c.x + r, y: c.y }).concat(line(ly, { x: c.x, y: c.y - r }, { x: c.x, y: c.y + r }));
      case 'leader': return leader(ly, e.height, e.p1, e.p2).concat(text(ly, e.p2, e.height, e.text));
      case 'multileader': return leader(ly, e.height, e.p1a, e.p2).concat(leader(ly, e.height, e.p1b, e.p2), text(ly, e.p2, e.height, e.text));
      case 'textleader':
        h = pos(e.height, 3);
        return String(e.text || '').split('\n').reduce(function (o, ln, i) { return o.concat(text(ly, { x: e.p2.x, y: e.p2.y - i * h * 1.3 }, h, ln)); }, line(ly, e.p1, e.p2));
      case 'surfacefinish':
        h = pos(e.height, 3); a = { x: e.p.x + h * 0.6, y: e.p.y - h * 0.6 }; c = { x: e.p.x + h * 1.6, y: e.p.y + h * 1.2 };
        return poly(ly, [e.p, a, c], false).concat(text(ly, c, h, e.text));
      case 'balloon':
        return leader(ly, e.height, e.p1, e.p2).concat([0, 'CIRCLE', 8, ly], pt(10, e.p2), [40, num(pos(e.height, 3) * 0.9)], text(ly, e.p2, e.height, e.text, true));
      default: throw new Error('type');
    }
  }

  /* เลเยอร์ → {id: ชื่อใน DXF} + ระเบียน LAYER · ชื่อซ้ำเติม _2, อักขระที่ชื่อเลเยอร์ห้ามใช้ = "_" · สี null (ตามธีม) = ACI 7 */
  function layers(saved) {
    var src = saved.layers && typeof saved.layers === 'object' ? saved.layers : {}, names = {}, taken = {}, rows = [];
    var ids = Object.keys(src).filter(function (id) { return src[id] && !src[id].isFolder; });
    if (ids.indexOf('0') < 0) ids.unshift('0');
    ids.forEach(function (id) {
      var ly = src[id] || {}, up = ly.parentId && src[ly.parentId];
      var base = String(ly.name || id).replace(/[<>\/\\":;?*|=`,\u0000-\u001f]/g, '_').trim().slice(0, 80) || id;
      if (id === '0' && /^(เลเยอร์|Layer) 0$/.test(base)) base = '0';
      var nm = base, k = 2;
      while (taken[nm.toLowerCase()]) nm = base + '_' + k++;
      taken[nm.toLowerCase()] = 1; names[id] = str(nm);
      var off = ly.visible === false || (up && up.visible === false), lock = ly.locked || (up && up.locked);
      var m = /^#([0-9a-f]{6})$/i.exec(ly.color || ''), row = [0, 'LAYER', 2, names[id], 70, lock ? 4 : 0, 62, off ? -7 : 7, 6, 'CONTINUOUS'];
      rows.push(m ? row.concat([420, parseInt(m[1], 16)]) : row);
    });
    if (!taken['0']) rows.unshift([0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS']);
    return { names: names, rows: rows };
  }

  function hasWork(saved) { return !!(saved && Array.isArray(saved.entities) && saved.entities.length); }

  function toDxf(saved) {
    var ly = layers(saved), used = {}, body = [], count = 0, skipped = 0;
    saved.entities.forEach(function (e) {
      // ชิ้นที่ข้อมูลเสีย/ชนิดที่ไม่รู้จัก = ข้ามแล้วนับ ไม่ทิ้งทั้งแบบ
      try { body.push(entity(e, ly.names[e.layer] || ly.names['0'], used)); count++; } catch (err) { skipped++; }
    });
    var out = [0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 9, '$MEASUREMENT', 70, 1, 0, 'ENDSEC',
      0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, ly.rows.length];
    var add = function (chunk) { for (var i = 0; i < chunk.length; i++) out.push(chunk[i]); };
    ly.rows.forEach(add);
    add([0, 'ENDTAB', 0, 'TABLE', 2, 'APPID', 70, 1, 0, 'APPID', 2, 'ACAD', 70, 0, 0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS']);
    Object.keys(used).forEach(function (id) {
      add([0, 'BLOCK', 8, '0', 2, str(BLOCKS[id].name), 70, 0, 10, 0, 20, 0, 30, 0]);
      BLOCKS[id].entities.forEach(function (s) { add(entity(s, '0', used)); });
      add([0, 'ENDBLK', 8, '0']);
    });
    add([0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES']);
    body.forEach(add);
    add([0, 'ENDSEC', 0, 'EOF']);
    return { text: out.join('\r\n') + '\r\n', count: count, skipped: skipped };
  }

  return { hasWork: hasWork, toDxf: toDxf, BLOCKS: BLOCKS };
});
