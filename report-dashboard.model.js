/* report-dashboard.model.js — ตรรกะของแดชบอร์ด "นำเสนอรายงาน" (ไม่มี DOM/storage; require() ได้ใน test)
   หัวคอลัมน์ → บทบาท (roles) → แถวมาตรฐาน x → ตัวเลขหลัก (kpis). หน้าจออยู่ใน report-dashboard.view.js
   แถวมาตรฐาน: id, t (ชื่อ), d (วันที่หลัก), due, end, open (true/false/null = ไม่รู้), who, dim{role: ข้อความ}, st (สถานะตามไฟล์) + ช่องเฉพาะแบบ
   มีคอลัมน์เท่าไรคำนวณเท่านั้น — ตัวเลขที่ไม่มีข้อมูลรองรับจะไม่อยู่ในรายการ (เจ้าของสั่ง) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReportModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DAY = 86400000, HOUR = 3600000;

  /* ── ค่าจากเซลล์ ── */
  function str(v) { return v == null ? '' : v instanceof Date ? '' : String(v).trim(); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = str(v).replace(/[,\s%฿]/g, '');
    return /^-?\d*\.?\d+(e-?\d+)?$/i.test(s) ? parseFloat(s) : null;
  }
  function date(v) {
    if (v instanceof Date) return isNaN(v) ? null : v;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(str(v)) , y;
    if (m) { y = +m[1]; return new Date(y > 2400 ? y - 543 : y, m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)); }
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{1,2}):(\d{2}))?/.exec(str(v)); // วัน/เดือน/ปี แบบไทย
    if (m && +m[2] <= 12) { y = +m[3]; return new Date(y > 2400 ? y - 543 : y, m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)); }
    return null;
  }
  /* SheetJS 0.18.5 + เบราว์เซอร์ที่ปัดเขตเวลาเป็นนาทีเต็ม: เวลาไทยปี 1899 คือ +6:42:04 วันที่ทุกช่องจึงช้าไป 4 วินาทีพอดี เที่ยงคืนกลายเป็น 23:59:56 ของวันก่อน
     ใช้ตอนอ่านไฟล์และตอนเปิดรายงานเก่า (report-dashboard.core.js) */
  function snap(v) { if (!(v instanceof Date) || isNaN(v)) return v; var s = ((+v % 6e4) + 6e4) % 6e4; return Math.abs(s - 56000) < 50 ? new Date(Math.round((+v + 4000) / 6e4) * 6e4) : v; }
  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function dayEnd(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999); }

  /* ── หัวคอลัมน์ → บทบาท: ตรงทั้งคำก่อน แล้วค่อย "มีคำนี้อยู่" (อังกฤษเทียบเป็นคำ กัน part ไปโดน Department) ── */
  function words(label) {
    return String(label == null ? '' : label).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[%_\-\/().,:#\s]+/g, ' ').trim();
  }
  function matchRoles(columns, defs) {
    var cols = (columns || []).map(function (c) { var w = words(c.label); return { c: c, w: w, x: w.replace(/ /g, ''), used: false }; }), roles = {};
    [0, 1].forEach(function (pass) {
      Object.keys(defs).forEach(function (role) {
        if (roles[role]) return;
        defs[role].some(function (kw) {
          var latin = /[a-z]/.test(kw), hit = cols.filter(function (c) {
            if (c.used) return false;
            return pass ? (latin ? (' ' + c.w + ' ').indexOf(' ' + kw + ' ') >= 0 : c.w.indexOf(kw) >= 0) : c.x === kw.replace(/[ \-]/g, '');
          })[0];
          if (hit) { hit.used = true; roles[role] = hit.c; }
          return !!hit;
        });
      });
    });
    return roles;
  }

  /* ── สถานะ → งานเปิดอยู่ไหม · "เปิด" มีคำว่า "ปิด" อยู่ข้างใน ต้องเช็กฝั่งเปิดก่อนเสมอ ── */
  var RX_CANCEL = /cancel|void|ยกเลิก/i,
    RX_OPEN = /ยังไม่|ไม่เสร็จ|\bnot\b|incomplete|\bopen\b|เปิด|pending|progress|ongoing|active|waiting|\bhold\b|\bnew\b|overdue|delay|late\b|track|risk|monitor|รอ|ค้าง|ระหว่าง|กำลัง|ล่าช้า|เกินกำหนด/i,
    RX_DONE = /clos|complet|done|resolv|finish|settled|\bwon\b|mitigated|เสร็จ|ปิด|สิ้นสุด|เรียบร้อย|อ่านจบ|จบแล้ว/i;
  function openOf(status, end, hasEnd) {
    var s = str(status);
    if (s) {
      if (RX_CANCEL.test(s)) return 'x';
      if (RX_OPEN.test(s) && !/^inactive$/i.test(s)) return true;
      if (RX_DONE.test(s)) return false;
    }
    return hasEnd ? !end : null;
  }

  /* ── คำนวณเล็กๆ ── */
  function sum(r, f) { var t = 0; r.forEach(function (x) { t += f(x) || 0; }); return t; }
  function avg(r, f) { var n = 0, t = 0; r.forEach(function (x) { var v = f(x); if (v != null && isFinite(v)) { n++; t += v; } }); return n ? t / n : null; }
  function some(r, f) { return r.some(function (x) { var v = f(x); return v != null && v !== false; }); }
  function count(r) { return r.length; }
  function overdue(x, now) { return x.open === true && !!x.due && dayEnd(x.due) < now; }
  function isOpen(x) { return x.open === true; }

  /* "ไม่มี" / "-" / "no" / "รอ" ในช่องข้อความ = ไม่มี */
  function has(s) { return /^(-+|no|none|n\/a|pending|ไม่มี|ไม่ใช่|ไม่|รอ.*|ยังไม่.*)$/i.test(s) ? '' : s; }

  /* ค่าเดินทาง: ct ค่ารถ · cs ที่พัก+เบี้ยเลี้ยง · tv รวม (null = ไฟล์ไม่มี) */
  function away(x, g) { var a = g.n('stay'), b = g.n('diem'); x.ct = g.n('travel'); x.km = g.n('km'); x.cs = a == null && b == null ? null : (a || 0) + (b || 0); x.tv = x.ct == null && x.cs == null ? null : (x.ct || 0) + (x.cs || 0); }

  var P = { status: ['status', 'สถานะ'] };
  /* ── แบบรายงาน ──
     roles: คำที่หาในหัวคอลัมน์ · sig: บทบาทที่บอกว่าใช่แบบนี้ (ต้องเจอ min ตัว และครบทุกตัวใน must) · dims: ตัวแยกกลุ่ม
     kpi: l ชื่อ, u หน่วย, c(rows,ctx) ค่า, dt วันที่ที่ใช้ตัดช่วง (ค่าเริ่มต้น d), snap = ณ วันนี้ (ไม่ตัดช่วง), good 1/-1 = มากดี/น้อยดี,
          add = รวมกันได้, pct = เป็น %, goal เกณฑ์, dg ทศนิยม, on(rows) มีข้อมูลพอไหม */
  var SPEC = {
    maintenance: {
      icon: 'wrench', l: ['ซ่อมบำรุง', 'Maintenance'],
      roles: {
        id: ['work order', 'work order no', 'wo no', 'ใบสั่งงาน', 'เลขที่งาน', 'เลขที่ใบงาน'], type: ['work order type', 'job type', 'ประเภทงาน', 'ชนิดงาน'],
        eqno: ['equipment no', 'equipment id', 'asset no', 'asset id', 'รหัสเครื่องจักร', 'รหัสอุปกรณ์', 'รหัสเครื่อง'], eqtype: ['equipment type', 'asset type', 'equipment', 'ประเภทเครื่องจักร', 'ประเภทอุปกรณ์', 'อุปกรณ์', 'เครื่องจักร'],
        down: ['downtime', 'เวลาหยุด', 'เวลาเครื่องหยุด', 'หยุดทำงาน'], reported: ['reported date', 'reported', 'request date', 'notified', 'วันที่แจ้ง', 'วันแจ้ง', 'เวลาแจ้ง', 'แจ้งเมื่อ'],
        pstart: ['plan start', 'plan work start', 'กำหนดเริ่ม', 'วันที่ตามแผน'], due: ['plan finish', 'plan work finish', 'due date', 'กำหนดเสร็จ', 'ครบกำหนด'],
        start: ['actual start', 'act work start', 'arrived', 'เริ่มปฏิบัติงาน', 'เริ่มจริง', 'ถึงหน้างาน'], restored: ['restored', 'service restored', 'ระบบกลับมา', 'กลับมาใช้งาน'],
        end: ['actual end', 'actual finish', 'act work end', 'เสร็จปฏิบัติงาน', 'เสร็จจริง', 'ซ่อมเสร็จ'],
        mat: ['material cost', 'mat cost', 'parts cost', 'ค่าวัสดุ', 'ค่าอะไหล่'], labor: ['labor cost', 'labour cost', 'ค่าแรง'], other: ['other cost', 'outsource cost', 'vendor cost', 'ค่าจ้างซ่อม', 'ค่าใช้จ่ายอื่น'],
        status: P.status, priority: ['priority', 'ความสำคัญ', 'ความเร่งด่วน'], fail: ['failure mode', 'cause', 'สาเหตุ', 'สาเหตุเสีย', 'อาการเสีย', 'รูปแบบการเสีย'], sub: ['subsystem', 'system', 'ระบบย่อย', 'ระบบ'],
        who: ['assignee', 'technician', 'responsible', 'ช่าง', 'ผู้รับผิดชอบ', 'ผู้ปฏิบัติงาน'], vendor: ['vendor', 'contractor', 'repair shop', 'ร้านซ่อม', 'ผู้รับเหมา', 'ส่งซ่อมที่', 'ผู้รับซ่อม'], back: ['return date', 'vendor return', 'นัดรับ', 'วันรับกลับ', 'กำหนดคืน'],
        next: ['next inspection', 'next inspection date', 'inspection due', 'certificate expiry', 'calibration due', 'ตรวจครั้งถัดไป', 'วันตรวจครั้งถัดไป', 'ครบกำหนดตรวจ', 'ครบกำหนดสอบเทียบ', 'ใบรับรองหมดอายุ'], law: ['inspection type', 'statutory inspection', 'ตรวจตามกฎหมาย', 'รายการตรวจตามกฎหมาย'],
        warranty: ['warranty end', 'warranty expiry', 'warranty until', 'warranty', 'วันหมดประกัน', 'หมดประกัน', 'ประกันถึง', 'สิ้นสุดประกัน'], installed: ['install date', 'installation date', 'installed', 'วันที่ติดตั้ง', 'วันติดตั้ง'], life: ['useful life', 'expected life', 'อายุใช้งาน', 'อายุการใช้งาน'], price: ['replacement cost', 'asset value', 'purchase price', 'ราคาเครื่อง', 'มูลค่าเครื่อง'],
        pexp: ['permit expiry', 'permit until', 'ใบอนุญาตหมดอายุ', 'วันหมดอายุใบอนุญาต'], permit: ['work permit', 'permit no', 'permit', 'เลขที่ใบอนุญาต', 'ใบอนุญาตทำงาน', 'ใบอนุญาต'], haz: ['hazard', 'high risk work', 'งานเสี่ยง', 'ประเภทงานเสี่ยง'],
        cexp: ['technician certificate expiry', 'cert expiry', 'ใบรับรองช่างหมดอายุ', 'วันหมดอายุใบรับรองช่าง'], cert: ['technician certificate', 'ใบรับรองช่าง'], stock: ['stock on hand', 'stock', 'คงเหลือ', 'สต๊อก', 'สต็อก'], smin: ['minimum stock', 'min stock', 'reorder point', 'จุดสั่งซื้อ', 'สต๊อกขั้นต่ำ', 'สต็อกขั้นต่ำ', 'ขั้นต่ำ'],
        stay: ['accommodation cost', 'accommodation', 'lodging', 'ค่าที่พัก', 'ที่พัก', 'ค่าที่พักและเบี้ยเลี้ยง'], diem: ['per diem', 'allowance', 'เบี้ยเลี้ยง'],
        travel: ['travel cost', 'travel expense', 'transport cost', 'ค่าเดินทาง'], km: ['distance', 'distance km', 'mileage', 'ระยะทาง', 'ระยะทาง กม'], cover: ['coverage', 'in contract', 'covered', 'การคิดเงิน', 'รวมในสัญญา', 'ในสัญญา'], prev: ['preventive action', 'corrective action', 'prevention', 'วิธีป้องกัน', 'แนวทางป้องกัน', 'การป้องกัน'],
        part: ['part name', 'spare part', 'part', 'ชื่ออะไหล่', 'อะไหล่'], qty: ['part qty', 'qty', 'quantity', 'จำนวนอะไหล่', 'จำนวน'],
        line: ['line', 'สาย'], region: ['region', 'ภาค'], province: ['province', 'จังหวัด'], site: ['site', 'station', 'location', 'work site', 'สถานี', 'พื้นที่ทำงาน', 'สถานที่', 'หน่วยงาน'],
        building: ['building', 'อาคาร', 'ตึก'], floor: ['floor', 'ชั้น'], room: ['room', 'ห้อง'], lat: ['latitude', 'lat', 'ละติจูด'], lng: ['longitude', 'lng', 'lon', 'long', 'ลองจิจูด'],
        desc: ['description', 'subject', 'symptom', 'อาการ', 'รายละเอียด', 'งาน'],
        res: ['resolution', 'action taken', 'repair result', 'วิธีแก้ไข', 'การแก้ไข', 'ผลการซ่อม', 'ผลการดำเนินการ'], recv: ['accepted by', 'received by', 'ผู้ตรวจรับ', 'ผู้รับงาน']
      },
      sig: ['id', 'type', 'eqno', 'eqtype', 'down', 'fail', 'mat'], min: 2,
      dims: [['eqtype', ['อุปกรณ์', 'equipment']], ['line', ['สาย', 'line']], ['province', ['จังหวัด', 'province']], ['building', ['อาคาร', 'building']], ['site', ['สถานที่', 'location']], ['fail', ['สาเหตุ', 'cause']], ['sub', ['ระบบ', 'system']], ['priority', ['ความสำคัญ', 'priority']]],
      build: function (x, g) {
        x.rep = g.d('reported'); x.start = g.d('start'); x.pstart = g.d('pstart'); x.due = g.d('due'); x.end = g.d('end'); x.rest = g.d('restored');
        x.d = x.rep || x.start || x.pstart || x.due || x.end;
        var ty = g.s('type');
        x.pm = !ty ? null : /\bpm\b|prevent|plan|inspect|calibrat|ตามแผน|ป้องกัน|ตรวจ|สอบเทียบ/i.test(ty) ? true : false;
        x.down = g.n('down');
        x.h = x.start && x.end && x.end >= x.start ? (x.end - x.start) / HOUR : null;
        x.arr = x.rep && x.start && x.start >= x.rep ? (x.start - x.rep) / HOUR : null;
        x.fix = x.rep && x.end && x.end >= x.rep ? (x.end - x.rep) / HOUR : null;
        x.back2 = x.rep && x.rest && x.rest >= x.rep ? (x.rest - x.rep) / HOUR : null;
        x.cl = g.n('labor'); x.cp = g.n('mat'); x.co = g.n('other'); away(x, g); x.cert = has(g.s('cert')); x.cexp = g.d('cexp'); x.stock = g.n('stock'); x.smin = g.n('smin');
        x.cost = x.cl == null && x.cp == null && x.co == null && x.tv == null ? null : (x.cl || 0) + (x.cp || 0) + (x.co || 0) + (x.tv || 0);
        x.next = g.d('next'); x.law = has(g.s('law')) || (/กฎหมาย|สอบเทียบ|statutory|calibrat/i.test(ty) ? ty : '');
        x.war = g.d('warranty'); x.inst = g.d('installed'); x.life = g.n('life'); x.price = g.n('price');
        x.permit = has(g.s('permit')); x.pexp = g.d('pexp'); x.haz = has(g.s('haz')); x.prev = g.s('prev');
        var cv = g.s('cover'); x.extra = !cv ? null : /คิดเพิ่ม|นอก|ไม่|extra|excl|charge|\bno\b|\bnot\b/i.test(cv);
        x.res = g.s('res'); x.recv = g.s('recv'); x.eqno = g.s('eqno'); x.pri = g.s('priority'); x.vendor = g.s('vendor'); x.back = g.d('back'); x.part = g.s('part'); x.qty = g.n('qty');
        x.region = g.s('region'); x.province = g.s('province'); x.site = g.s('site'); x.building = g.s('building'); x.floor = g.s('floor'); x.room = g.s('room'); x.lat = g.n('lat'); x.lng = g.n('lng'); x.line = g.s('line');
        x.wait = x.open === true && /part|อะไหล่/i.test(x.st);
        x.out = !!x.vendor || /vendor|outsourc|ส่งซ่อม/i.test(x.st);
        x.t = g.s('desc') || [g.s('eqtype'), x.eqno].filter(Boolean).join(' ') || x.id;
      },
      kpis: [
        { id: 'down', l: ['เวลาเครื่องหยุด', 'Downtime'], u: ['ชม.', 'h'], dg: 0, good: -1, add: 1, on: function (r) { return some(r, function (x) { return x.down; }); }, c: function (r) { return sum(r, function (x) { return x.down; }); } },
        { id: 'pmok', l: ['ตรวจตามแผนตรงเวลา', 'Preventive work on time'], u: ['%', '%'], dg: 1, good: 1, pct: 1, goal: 95, kind: 'pm', on: function (r) { return some(r, function (x) { return x.pm && x.due && x.open != null || null; }); }, c: function (r, ctx) { return pmOnTime(r, ctx.now); } },
        { id: 'fix', l: ['เวลาซ่อมเฉลี่ย', 'Average repair time'], u: ['ชม.', 'h'], dg: 1, good: -1, kind: 'cm', on: function (r) { return some(r, function (x) { return x.pm ? null : x.h; }); }, c: function (r) { return avg(r, function (x) { return x.pm ? null : x.h; }); } },
        { id: 'open', l: ['งานค้าง', 'Open jobs'], u: ['งาน', 'jobs'], snap: 1, add: 1, good: -1, on: function (r) { return some(r, function (x) { return x.open; }) || some(r, function (x) { return x.open === false || null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'cost', l: ['ค่าใช้จ่าย', 'Cost'], u: ['บาท', 'THB'], good: -1, add: 1, on: function (r) { return some(r, function (x) { return x.cost; }); }, c: function (r) { return sum(r, function (x) { return x.cost; }); } },
        { id: 'jobs', l: ['งานทั้งหมด', 'All jobs'], u: ['งาน', 'jobs'], add: 1, c: count }
      ],
      cards: ['main', 'hold', 'todo', 'contract', 'cost', 'dim0', 'dim1', 'dim2']
    },
    project: {
      icon: 'folder', l: ['โครงการ', 'Projects'], still: 1,
      roles: { project: ['project', 'project name', 'ชื่อโครงการ', 'โครงการ'], task: ['task', 'task name', 'กิจกรรม', 'งาน'], customer: ['customer', 'client', 'ลูกค้า'], who: ['owner', 'project manager', 'responsible', 'assignee', 'ผู้รับผิดชอบ', 'ผู้จัดการโครงการ'],
        start: ['start date', 'start', 'plan start', 'วันที่เริ่ม', 'เริ่ม'], due: ['end date', 'finish date', 'due date', 'finish', 'end', 'วันที่สิ้นสุด', 'กำหนดเสร็จ', 'สิ้นสุด'], end: ['actual finish', 'actual end', 'เสร็จจริง'],
        act: ['actual', 'actual progress', 'percent complete', 'progress', 'complete', 'ความคืบหน้า', 'ผลงานจริง'], plan: ['plan', 'planned progress', 'planned', 'แผน'], spi: ['spi'], status: P.status, phase: ['phase', 'เฟส'],
        cost: ['actual cost', 'cost', 'value', 'ใช้จริง', 'ค่าใช้จ่าย', 'มูลค่า'], budget: ['budget', 'งบประมาณ'],
        kind: ['row type', 'item type', 'ประเภทรายการ', 'ชนิดรายการ'], val: ['contract value', 'task value', 'มูลค่างาน', 'จำนวนเงิน', 'amount'], cdue: ['contract finish', 'contract end', 'วันส่งมอบตามสัญญา', 'วันสิ้นสุดสัญญา'], pre: ['predecessor', 'predecessors', 'depends on', 'งานก่อนหน้า', 'ต้องรองาน'], hold: ['blocked by', 'hold reason', 'ติดอยู่ที่', 'ติดอะไร'], eta: ['arrival date', 'delivery date', 'วันของถึง'], addd: ['days added', 'วันที่ขอเพิ่ม'],
        region: ['region', 'ภาค'], province: ['province', 'จังหวัด'], site: ['site', 'location', 'สถานที่', 'ไซต์'], building: ['building', 'อาคาร'], floor: ['floor', 'ชั้น'], room: ['room', 'ห้อง'], lat: ['latitude', 'lat', 'ละติจูด'], lng: ['longitude', 'lng', 'ลองจิจูด'],
        travel: ['travel cost', 'ค่าเดินทาง'], stay: ['accommodation cost', 'accommodation', 'ค่าที่พัก', 'ที่พัก', 'ค่าที่พักและเบี้ยเลี้ยง'], diem: ['per diem', 'allowance', 'เบี้ยเลี้ยง'], km: ['distance', 'distance km', 'ระยะทาง', 'ระยะทาง กม'], milestone: ['milestone', 'เป้าหมาย'], id: ['wbs', 'project id', 'รหัสโครงการ'] },
      sig: ['project', 'task', 'act', 'plan', 'spi', 'budget', 'phase'], min: 2, pctCols: ['act', 'plan'],
      dims: [['project', ['โครงการ', 'project']], ['who', ['ผู้รับผิดชอบ', 'owner']], ['st', ['สถานะ', 'status']], ['customer', ['ลูกค้า', 'customer']], ['phase', ['เฟส', 'phase']]],
      build: function (x, g) {
        x.start = g.d('start'); x.due = g.d('due'); x.end = g.d('end'); x.d = x.start || x.due; x.act = g.p('act'); x.plan = g.p('plan'); x.spi = g.n('spi'); x.cost = g.n('cost'); x.budget = g.n('budget');
        x.project = g.s('project'); x.t = g.s('task') || x.project || x.id;
        x.val = g.n('val'); x.w = x.val || x.budget || 0; x.cdue = g.d('cdue'); x.hold = /^(-+|no|none|n\/a|ไม่มี)$/i.test(g.s('hold')) ? '' : g.s('hold'); x.eta = g.d('eta'); x.addd = g.n('addd'); x.pn = g.s('pre').split(/[,;\n]+/).map(str).filter(Boolean); away(x, g);
        ['region', 'province', 'site', 'building', 'floor', 'room'].forEach(function (k) { x[k] = g.s(k); }); x.lat = g.n('lat'); x.lng = g.n('lng');
        x.kd = kindOf(g.s('kind')); if (x.kd !== 'task') { x.due = x.due || x.start; if (x.kd === 'trip') x.open = !!(x.due && x.due > g.now); return; }
        if (x.open === null && x.act != null) x.open = x.act < 100;
        if (x.act != null && x.act >= 100) x.open = false;
        x.gap = x.act != null && x.plan != null ? x.act - x.plan : null;
      },
      kpis: [
        { id: 'prog', l: ['คืบหน้าเฉลี่ย', 'Average progress'], u: ['%', '%'], pct: 1, good: 1, on: function (r) { return some(r, function (x) { return x.act; }); }, c: function (r) { return wavg(r, function (x) { return x.act; }); }, note: function (r) { var p = wavg(r, function (x) { return x.plan; }); return p == null ? null : [['แผน ', 'Plan '], p, '%']; } },
        { id: 'slip', l: ['คาดส่งช้า', 'Forecast delay'], u: ['วัน', 'days'], good: -1, bad0: 1, on: function (r) { return some(r, function (x) { return x.cdue || x.pn.length || null; }); }, c: function (r) { return Math.max.apply(null, [0].concat(projects(r).map(function (p) { return p.slip || 0; }))); } },
        { id: 'late', l: ['ช้ากว่ากำหนด', 'Late'], u: ['งาน', 'tasks'], add: 1, good: -1, bad0: 1, on: function (r) { return some(r, function (x) { return x.due; }); }, c: function (r, ctx) { return r.filter(function (x) { return overdue(x, ctx.now); }).length; } },
        { id: 'cpi', l: ['ใช้เงินเทียบผลงาน', 'Spend against work done'], u: ['%', '%'], pct: 1, good: -1, on: function (r) { return some(r, function (x) { return x.w && x.act && x.cost; }); }, c: function (r) { var e = sum(r, function (x) { return x.w * (x.act || 0) / 100; }); return e ? 100 * sum(r, function (x) { return x.cost; }) / e : null; } },
        { id: 'behind', l: ['ต่ำกว่าแผน', 'Behind plan'], u: ['งาน', 'tasks'], add: 1, good: -1, bad0: 1, on: function (r) { return some(r, function (x) { return x.gap; }); }, c: function (r) { return r.filter(function (x) { return x.open !== false && x.gap != null && x.gap < -.5; }).length; } },
        { id: 'open', l: ['ยังไม่เสร็จ', 'Not finished'], u: ['งาน', 'tasks'], add: 1, on: function (r) { return some(r, function (x) { return x.open; }) || some(r, function (x) { return x.open === false || null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'cost', l: ['ใช้เงินแล้ว', 'Spent'], u: ['บาท', 'THB'], add: 1, on: function (r) { return some(r, function (x) { return x.cost; }); }, c: function (r) { return sum(r, function (x) { return x.cost; }); }, note: function (r) { var b = sum(r, function (x) { return x.budget; }); return b ? [['งบ ', 'Budget '], b, ''] : null; } },
        { id: 'jobs', l: ['งานทั้งหมด', 'All tasks'], u: ['งาน', 'tasks'], add: 1, c: count }
      ],
      cards: ['scurve', 'projs', 'first', 'stuck', 'planact', 'dim1', 'dim2']
    },
    legal: {
      icon: 'scale', l: ['กฎหมาย', 'Legal'],
      roles: { kind: ['row type', 'item type', 'ประเภทรายการ', 'ชนิดรายการ'], room: ['courtroom', 'room', 'ห้องพิจารณา', 'บัลลังก์'], bring: ['documents to bring', 'bring', 'สิ่งที่ต้องเตรียม', 'เอกสารที่ต้องเตรียม'], tel: ['client phone', 'phone', 'เบอร์ลูกความ', 'เบอร์โทร', 'โทรศัพท์'], out: ['hearing result', 'court order', 'ผลของนัด', 'ผลนัด', 'คำสั่งศาล'], id: ['matter id', 'case no', 'case number', 'เลขคดี', 'หมายเลขคดี', 'เลขที่คดี'], opp: ['opposing party', 'opponent', 'คู่ความอีกฝ่าย', 'คู่กรณี'], client: ['client', 'ลูกความ', 'ลูกค้า'], area: ['practice area', 'case type', 'ประเภทคดี', 'ประเภทงาน'], who: ['attorney', 'lawyer', 'ทนายความ', 'ทนาย', 'ผู้รับผิดชอบ'],
        hours: ['billable hours', 'ชั่วโมงเรียกเก็บ', 'ชั่วโมงทำงาน', 'ชั่วโมง'], wip: ['unbilled amount', 'unbilled', 'work in progress', 'wip', 'ยอดที่ยังไม่วางบิล', 'ยังไม่วางบิล', 'ยังไม่เรียกเก็บ'], billed: ['amount billed', 'billed amount', 'billed', 'ยอดเรียกเก็บ', 'เรียกเก็บ'], got: ['amount collected', 'collected amount', 'collected', 'ยอดจัดเก็บ', 'จัดเก็บ', 'เก็บเงินได้'],
        budget: ['legal budget', 'budget', 'งบคดี', 'งบประมาณ'], exp: ['disbursements', 'expenses', 'court fee', 'ค่าใช้จ่ายคดี', 'ค่าธรรมเนียมศาล', 'ค่าฤชาธรรมเนียม'], trust: ['trust balance', 'retainer balance', 'เงินทดรองคงเหลือ', 'เงินลูกความคงเหลือ', 'เงินทดรอง'], val: ['claim amount', 'amount in dispute', 'ทุนทรัพย์'],
        status: P.status, start: ['open date', 'วันที่เปิดคดี', 'วันที่รับคดี'], end: ['close date', 'วันที่ปิดคดี'], lim: ['limitation date', 'statute of limitations', 'วันครบอายุความ', 'อายุความ'], filed: ['filing date', 'วันที่ยื่นฟ้อง', 'วันยื่นฟ้อง', 'วันที่ฟ้อง'], due: ['court date', 'hearing date', 'due date', 'deadline', 'นัดศาล', 'กำหนดนัด', 'นัดความ', 'วันนัด', 'วันครบกำหนด'],
        hold: ['waiting on', 'blocked by', 'รอใคร', 'ติดอยู่ที่'], role: ['role', 'ฝ่าย', 'สถานะคู่ความ'], travel: ['travel cost', 'ค่าเดินทาง'], stay: ['accommodation cost', 'accommodation', 'ค่าที่พัก', 'ที่พัก'], diem: ['per diem', 'allowance', 'เบี้ยเลี้ยง'], km: ['distance', 'distance km', 'ระยะทาง', 'ระยะทาง กม'], court: ['court', 'court name', 'ศาล', 'ชื่อศาล'], title: ['matter name', 'case name', 'ชื่อคดี', 'เรื่อง', 'item', 'รายการ'] },
      sig: ['id', 'client', 'area', 'who', 'hours', 'billed'], min: 2, must: ['id|area'],
      dims: [['area', ['ประเภทคดี', 'practice area']], ['who', ['ทนายความ', 'attorney']], ['client', ['ลูกความ', 'client']], ['role', ['ฝ่าย', 'role']]],
      build: function (x, g) {
        x.kd = lawKind(g.s('kind')); x.nid = !g.s('id'); x.start = g.d('start'); x.end = g.d('end'); x.due = g.d('due'); x.d = x.start; x.client = g.s('client'); x.t = g.s('title') || (x.kd === 'case' ? [x.id, x.client].filter(Boolean).join(' · ') : '');
        ['hours', 'billed', 'got', 'wip', 'budget', 'exp', 'trust', 'val'].forEach(function (k) { x[k] = g.n(k); }); x.lim = g.d('lim'); x.filed = g.d('filed'); x.opp = has(g.s('opp')); x.site = x.court = g.s('court'); ['room', 'bring', 'tel', 'out'].forEach(function (k) { x[k] = has(g.s(k)); }); x.hold = /^(-+|no|none|n\/a|ไม่มี)$/i.test(g.s('hold')) ? '' : g.s('hold'); away(x, g);
        var s = x.st, not = /ยังไม่|\bnot\b|\bun|ค้าง|รอ|บางส่วน|partial/i.test(s), dn = !not && (x.open === false || !!x.end || /แล้ว|\bdone\b|filed|submitted|เลื่อน|postponed|adjourned/i.test(s));
        if (x.kd === 'case') { if (/ถึงที่สุด|ถอนฟ้อง|ยอมความ|จำหน่ายคดี(?!ชั่วคราว)|dismissed/i.test(s) && !not) x.open = false; else if (x.open === null && /ดำเนิน|พิจารณา|สืบพยาน|อุทธรณ์|ฎีกา|ไกล่เกลี่ย|บังคับคดี|appeal|litigation/i.test(s)) x.open = true; return; }
        x.due = x.due || x.start; x.d = x.start || x.due;
        x.open = x.kd === 'hear' ? !dn && !!x.due && x.due >= dayStart(g.now) : x.kd === 'trip' ? !!x.due && x.due > g.now : x.kd === 'bill' ? not || !/จ่าย|รับเงิน|ชำระ|เก็บเงิน|\bpaid\b|received|collected/i.test(s) : x.kd === 'dl' || x.kd === 'task' ? !dn : false;
      },
      kpis: [
        { id: 'open', l: ['คดีที่เปิดอยู่', 'Open matters'], u: ['คดี', 'matters'], snap: 1, add: 1, on: function (r) { return some(r, function (x) { return x.open; }) || some(r, function (x) { return x.open === false || null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'soon', l: ['ต้องทำใน 7 วัน', 'Due within 7 days'], u: ['เรื่อง', 'items'], snap: 1, add: 1, flat: 1, on: function (r) { return some(r, function (x) { return x.dates.length || null; }); }, c: function (r, ctx) { return sum(r, function (x) { return x.dates.filter(function (q) { return q.late || q.next && gapDays(q.d, ctx.now) <= 7; }).length; }); } },
        { id: 'owe', l: ['ค้างรับ', 'Outstanding'], u: ['บาท', 'THB'], snap: 1, add: 1, flat: 1, good: -1, on: function (r) { return some(r, function (x) { return x.owe; }); }, c: function (r) { return sum(r, function (x) { return x.owe; }); } },
        { id: 'coll', l: ['เก็บเงินได้', 'Collected'], u: ['%', '%'], pct: 1, snap: 1, flat: 1, good: 1, on: function (r) { return some(r, function (x) { return x.billed && x.got; }); }, c: function (r) { var b = sum(r, function (x) { return x.billed; }); return b ? 100 * sum(r, function (x) { return x.got; }) / b : null; } },
        { id: 'billed', l: ['เรียกเก็บ', 'Billed'], u: ['บาท', 'THB'], add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.billed; }); }, c: function (r) { return sum(r, function (x) { return x.billed; }); } },
        { id: 'hours', l: ['ชั่วโมงทำงาน', 'Hours'], u: ['ชม.', 'h'], add: 1, on: function (r) { return some(r, function (x) { return x.hours; }); }, c: function (r) { return sum(r, function (x) { return x.hours; }); } },
        { id: 'jobs', l: ['คดีทั้งหมด', 'All matters'], u: ['คดี', 'matters'], add: 1, c: count }
      ],
      keep: 2, cards: ['todo', 'watch', 'dim0', 'dim1', 'dim2', 'main'], todo: ['นัดและกำหนดที่ใกล้ถึง', 'Upcoming dates']
    },
    risk: {
      icon: 'triangle-alert', l: ['ความเสี่ยง', 'Risk'], still: 1,
      roles: { kind: ['row type', 'item type', 'ประเภทรายการ', 'ชนิดรายการ'], item: ['item', 'action name', 'indicator name', 'รายการ', 'ชื่อรายการ'], rsev: ['residual severity', 'residual impact', 'ความรุนแรงหลังมีมาตรการ', 'ผลกระทบหลังมีมาตรการ'], rlike: ['residual likelihood', 'residual probability', 'โอกาสหลังมีมาตรการ', 'โอกาสเกิดหลังมีมาตรการ'],
        review: ['next review', 'review date', 'วันที่ทบทวน', 'วันทบทวน', 'ทบทวนครั้งถัดไป'], prog: ['progress', 'ความคืบหน้า'], cost: ['mitigation cost', 'action cost', 'cost', 'งบมาตรการ', 'ค่าใช้จ่าย'], loss: ['loss amount', 'actual loss', 'มูลค่าความเสียหาย', 'ความเสียหาย'], cur: ['current value', 'ค่าปัจจุบัน', 'ค่าล่าสุด'], warn: ['warning level', 'ระดับเฝ้าระวัง', 'ค่าเฝ้าระวัง'], lim: ['limit value', 'limit', 'ค่าที่รับได้', 'ระดับที่รับได้'], unit: ['unit', 'หน่วย'],
        resp: ['risk response', 'risk treatment', 'response', 'treatment', 'วิธีจัดการ'], site: ['site', 'department', 'หน่วยงาน', 'แผนก', 'พื้นที่'],
        t: ['risk name', 'risk', 'ความเสี่ยง', 'อันตราย'], cat: ['risk category', 'ประเภทความเสี่ยง', 'หมวดความเสี่ยง'], sev: ['severity', 'impact', 'ความรุนแรง', 'ผลกระทบ'], like: ['likelihood', 'probability', 'โอกาสเกิด', 'ความน่าจะเป็น', 'โอกาส'], level: ['risk level', 'risk score', 'risk rating', 'ระดับความเสี่ยง', 'คะแนนความเสี่ยง'],
        mit: ['mitigation', 'มาตรการ', 'แผนจัดการ', 'แผนรองรับ', 'แผนลดความเสี่ยง'], resid: ['residual', 'ระดับที่เหลือ', 'ความเสี่ยงคงเหลือ'], ref: ['reference', 'อ้างอิง'], status: P.status, who: ['risk owner', 'owner', 'ผู้รับผิดชอบ'], start: ['identified date', 'date', 'วันที่ระบุ', 'วันที่พบ', 'วันที่บันทึก'], end: ['closed date', 'mitigated date', 'วันที่ปิด'], due: ['due date', 'กำหนดเสร็จ', 'กำหนดแก้ไข'], id: ['risk id', 'รหัสความเสี่ยง'] },
      sig: ['t', 'cat', 'like', 'level', 'mit', 'resid'], min: 2, must: ['like|level|cat'],
      pctCols: ['prog'], dims: [['cat', ['ประเภท', 'category']], ['who', ['ผู้รับผิดชอบ', 'owner']], ['st', ['สถานะ', 'status']], ['site', ['หน่วยงาน', 'department']], ['resp', ['วิธีจัดการ', 'treatment']]],
      build: function (x, g) {
        x.kd = riskKind(g.s('kind')); x.nid = !g.s('id'); x.start = g.d('start'); x.end = g.d('end'); x.due = g.d('due'); x.d = x.start; x.mit = /ยังไม่มี|no plan/i.test(g.s('mit')) ? '' : has(g.s('mit')); x.prog = g.p('prog'); ['cost', 'loss', 'warn', 'lim'].forEach(function (k) { x[k] = g.n(k); }); x.v = g.n('cur'); x.unitT = g.s('unit');
        if (x.kd !== 'risk') { x.rn = g.s('t'); x.t = g.s('item') || (x.kd === 'act' ? x.mit : '') || x.rn || x.id; if (x.kd === 'act') x.open = !(x.open === false || x.end || x.prog >= 100); else { x.d = x.start || x.due; x.open = null; } return; }
        x.sev = level5(g.v('sev')); x.like = level5(g.v('like')); x.review = g.d('review'); x.rsev = level5(g.v('rsev')); x.rlike = level5(g.v('rlike')); x.rraw = g.v('resid');
        var l = num(g.v('level')); x.score = x.sev && x.like ? x.sev * x.like : l != null ? l : (level5(g.v('level')) || 0) * 5 || null;
        x.t = g.s('t') || x.id;
      },
      kpis: [
        { id: 'open', l: ['ความเสี่ยงที่เปิดอยู่', 'Open risks'], u: ['เรื่อง', 'risks'], add: 1, on: function (r) { return some(r, function (x) { return x.open; }) || some(r, function (x) { return x.open === false || null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'high', l: ['ระดับสูง', 'High'], u: ['เรื่อง', 'risks'], add: 1, bad0: 1, on: function (r) { return some(r, function (x) { return x.score; }); }, c: function (r, ctx) { var hi = ctx && ctx.hi || 15; return r.filter(function (x) { return x.open !== false && x.score >= hi; }).length; } },
        { id: 'noplan', l: ['ยังไม่มีมาตรการ', 'No mitigation'], u: ['เรื่อง', 'risks'], add: 1, bad0: 1, on: function (r) { return some(r, function (x) { return x.bare != null || null; }); }, c: function (r) { return r.filter(function (x) { return x.open !== false && x.bare; }).length; } },
        { id: 'score', l: ['คะแนนเฉลี่ย', 'Average score'], u: ['จาก 25', 'of 25'], dg: 1, on: function (r) { return some(r, function (x) { return x.sev && x.like; }); }, c: function (r) { return avg(r.filter(function (x) { return x.open !== false; }), function (x) { return x.score; }); } },
        { id: 'jobs', l: ['ทั้งหมด', 'All risks'], u: ['เรื่อง', 'risks'], add: 1, c: count }
      ],
      keep: 2, cards: ['matrix', 'todo', 'dim0', 'dim1', 'pair', 'dim3', 'dim4', 'dim2'], pair: [['พบใหม่', 'Identified'], ['ปิดแล้ว', 'Closed']], todo: ['คะแนนสูงสุดที่ยังไม่ปิด', 'Highest open risks']
    },
    finance: {
      icon: 'wallet', l: ['รายรับ-รายจ่าย', 'Income & expenses'],
      roles: { d: ['date', 'วันที่'], inc: ['income', 'revenue', 'รายรับ', 'รายได้'], exp: ['expense', 'spending', 'cost', 'รายจ่าย', 'ค่าใช้จ่าย'], amt: ['amount', 'จำนวนเงิน', 'ยอดเงิน', 'มูลค่า'], ty: ['transaction type', 'type', 'ประเภทรายการ', 'ประเภทธุรกรรม'],
        due: ['due date', 'กำหนดชำระ', 'วันครบกำหนด', 'วันที่ครบกำหนด', 'ครบกำหนด'], end: ['paid date', 'payment date', 'วันที่ชำระ', 'วันที่จ่าย'], status: ['payment status', 'status', 'สถานะการชำระ', 'สถานะ'], who: ['payee', 'vendor', 'customer', 'supplier', 'คู่ค้า', 'ผู้ขาย', 'ลูกค้า', 'ร้านค้า', 'ผู้รับเงิน'], bal: ['balance', 'ยอดคงเหลือ', 'คงเหลือ'],
        vat: ['vat', 'vat amount', 'ภาษีมูลค่าเพิ่ม'], wht: ['withholding tax', 'wht', 'ภาษีหัก ณ ที่จ่าย', 'หัก ณ ที่จ่าย'], doc: ['receipt no', 'invoice no', 'document no', 'เลขที่ใบเสร็จ', 'เลขที่ใบกำกับ', 'เลขที่เอกสาร'], cat: ['category', 'หมวดหมู่', 'หมวด'], acc: ['account', 'payment method', 'บัญชี', 'ช่องทาง', 'วิธีชำระ'], t: ['description', 'note', 'item', 'รายละเอียด', 'คำอธิบาย', 'รายการ'], budget: ['budget', 'budgeted', 'งบประมาณ', 'งบ'] },
      sig: ['inc', 'exp', 'amt', 'ty', 'acc'], min: 2, must: ['inc|exp|ty'],
      dims: [['cat', ['หมวด', 'category']], ['acc', ['บัญชี', 'account']], ['who', ['คู่ค้า', 'payee']]],
      build: function (x, g) {
        x.d = g.d('d'); x.inc = g.n('inc'); x.exp = g.n('exp'); var a = g.n('amt'), ty = g.s('ty');
        /* มีช่องรายรับ/รายจ่ายแยก = ใช้ช่องนั้น ช่องจำนวนเงินใช้เมื่อสองช่องแรกว่าง (กันนับซ้ำ) */
        if (!x.inc && !x.exp && a != null) { if (/income|revenue|รับ|รายได้|credit/i.test(ty) || (!ty && a > 0)) x.inc = Math.abs(a); else if (/expen|spend|จ่าย|debit|cost/i.test(ty) || a < 0) x.exp = Math.abs(a); }
        x.exp = x.exp ? Math.abs(x.exp) : x.exp; x.budget = g.n('budget'); x.t = g.s('t') || g.s('cat') || g.s('who') || x.id; x.open = null; x.due = g.d('due'); x.end = g.d('end'); x.bal = g.n('bal'); x.vat = g.n('vat'); x.wht = g.n('wht'); x.doc = has(g.s('doc'));
        /* โอนเงินระหว่างบัญชีตัวเอง ไม่ใช่รายรับหรือรายจ่าย */
        if (MOVE.test(ty) || MOVE.test(g.s('cat'))) { x.mv = x.inc || x.exp || Math.abs(a || 0); x.inc = x.exp = null; return; }
        x.side = x.inc ? 'in' : x.exp ? 'out' : ''; if (!x.side || !unpaid(x, g)) return;
        /* ยังไม่ได้รับ/จ่ายจริง: ไม่อยู่ในรายรับรายจ่าย ไปอยู่ที่ "รอรับและรอจ่าย" · shortcut: จ่ายบางส่วนนับเต็มยอด จนกว่าไฟล์จะมีคอลัมน์ยอดที่จ่ายแล้ว */
        x.wait = x.inc || x.exp; x.inc = x.exp = null; x.open = true;
      },
      kpis: [
        { id: 'net', l: ['คงเหลือ', 'Net'], u: ['บาท', 'THB'], add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.inc; }) && some(r, function (x) { return x.exp; }); }, c: function (r) { return sum(r, function (x) { return (x.inc || 0) - (x.exp || 0); }); } },
        { id: 'inc', l: ['รายรับ', 'Income'], u: ['บาท', 'THB'], add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.inc; }); }, c: function (r) { return sum(r, function (x) { return x.inc; }); } },
        { id: 'exp', l: ['รายจ่าย', 'Expenses'], u: ['บาท', 'THB'], add: 1, good: -1, on: function (r) { return some(r, function (x) { return x.exp; }); }, c: function (r) { return sum(r, function (x) { return x.exp; }); } },
        { id: 'save', l: ['ออมได้', 'Saved'], u: ['% ของรายรับ', '% of income'], pct: 1, good: 1, on: function (r) { return some(r, function (x) { return x.inc; }) && some(r, function (x) { return x.exp; }); }, c: function (r) { var i = sum(r, function (x) { return x.inc; }); return i ? 100 * (i - sum(r, function (x) { return x.exp; })) / i : null; } },
        { id: 'jobs', l: ['รายการ', 'Entries'], u: ['รายการ', 'entries'], add: 1, c: count }
      ],
      keep: 4, cards: ['main', 'fyear', 'dim0', 'fdue', 'budget', 'inout', 'top', 'dim1', 'dim2'], barKpi: 'exp', top: ['รายจ่ายก้อนใหญ่', 'Largest expenses', 'exp']
    },
    reading: {
      icon: 'book-open', l: ['การอ่านหนังสือ', 'Reading'],
      roles: { t: ['book title', 'title', 'book', 'ชื่อหนังสือ', 'ชื่อเรื่อง'], author: ['author', 'ผู้แต่ง', 'นักเขียน'], start: ['start date', 'date started', 'วันที่เริ่มอ่าน', 'เริ่มอ่าน'], end: ['finish date', 'date finished', 'completed date', 'วันที่อ่านจบ', 'อ่านจบ'], pages: ['pages', 'page count', 'จำนวนหน้า'], genre: ['genre', 'แนวหนังสือ', 'ประเภทหนังสือ', 'หมวดหมู่'], rate: ['rating', 'คะแนน', 'ให้ดาว'], status: P.status },
      sig: ['t', 'author', 'end', 'pages', 'genre'], min: 2, must: ['pages|author|genre'],
      dims: [['genre', ['แนว', 'genre']], ['author', ['ผู้แต่ง', 'author']]],
      build: function (x, g) { x.start = g.d('start'); x.end = g.d('end'); x.d = x.end || x.start; if (x.end) x.open = false; x.pages = g.n('pages'); x.rate = g.n('rate'); x.t = g.s('t') || x.id; x.who = g.s('author'); },
      kpis: [
        { id: 'done', l: ['อ่านจบ', 'Finished'], u: ['เล่ม', 'books'], dt: 'end', add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.end; }); }, c: count },
        { id: 'pages', l: ['หน้าที่อ่านจบ', 'Pages finished'], u: ['หน้า', 'pages'], dt: 'end', add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.end && x.pages; }); }, c: function (r) { return sum(r, function (x) { return x.pages; }); } },
        { id: 'rate', l: ['คะแนนเฉลี่ย', 'Average rating'], u: ['คะแนน', 'points'], dg: 1, dt: 'end', on: function (r) { return some(r, function (x) { return x.end && x.rate; }); }, c: function (r) { return avg(r, function (x) { return x.rate; }); } },
        { id: 'open', l: ['กำลังอ่าน', 'Reading now'], u: ['เล่ม', 'books'], snap: 1, add: 1, on: function (r) { return some(r, function (x) { return x.open; }) || some(r, function (x) { return x.open === false || null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'jobs', l: ['หนังสือทั้งหมด', 'All books'], u: ['เล่ม', 'books'], add: 1, c: count }
      ],
      cards: ['main', 'dim0', 'top', 'todo', 'dim1'], top: ['คะแนนสูงสุด', 'Highest rated', 'rate'], todo: ['กำลังอ่าน', 'Reading now']
    },
    safety: {
      icon: 'shield', l: ['ความปลอดภัย', 'Safety'],
      roles: { kind: ['row type', 'item type', 'ประเภทรายการ', 'ชนิดรายการ'], item: ['item', 'item name', 'course', 'รายการ', 'ชื่อรายการ', 'หลักสูตร'], exp: ['expiry date', 'expiry', 'valid until', 'วันหมดอายุ', 'หมดอายุ', 'ใช้ได้ถึง'], end: ['closed date', 'completed date', 'วันที่ปิด', 'วันที่แก้เสร็จ', 'วันที่เสร็จ'], lost: ['lost days', 'days lost', 'lost work days', 'วันหยุดงาน', 'จำนวนวันหยุดงาน', 'วันที่ต้องหยุดงาน'], hrs: ['working hours', 'man hours', 'hours worked', 'ชั่วโมงทำงาน', 'ชั่วโมงการทำงาน'],
        cause: ['root cause', 'cause', 'สาเหตุ'], body: ['body part', 'injured part', 'อวัยวะ', 'อวัยวะที่บาดเจ็บ', 'ส่วนที่บาดเจ็บ'], per: ['injured person', 'employee name', 'person', 'ผู้บาดเจ็บ', 'ผู้ประสบเหตุ', 'ชื่อพนักงาน'], res: ['inspection result', 'result', 'ผลตรวจ', 'ผลการตรวจ'], area: ['location', 'area', 'จุดเกิดเหตุ', 'สถานที่เกิดเหตุ', 'บริเวณ'], fix: ['corrective action', 'การแก้ไข', 'มาตรการแก้ไข', 'วิธีแก้ไข'],
        due: ['due date', 'กำหนดปิด', 'กำหนดแก้ไข', 'กำหนดเสร็จ'], start: ['incident date', 'event date', 'วันที่เกิดเหตุ', 'date', 'วันที่'], ty: ['incident type', 'event type', 'ประเภทเหตุการณ์', 'ประเภทอุบัติเหตุ'], sev: ['severity', 'ความรุนแรง'], dept: ['department', 'แผนก', 'หน่วยงาน', 'สายงาน'], status: P.status, project: ['project', 'โครงการ', 'สถานที่'], t: ['finding', 'description', 'ประเด็น', 'รายละเอียด'], who: ['responsible', 'owner', 'ผู้รับผิดชอบ'], id: ['incident no', 'incident id', 'เลขที่เหตุการณ์', 'เลขที่เหตุ'] },
      sig: ['ty', 'sev', 'dept', 'start'], min: 2, must: ['ty'],
      dims: [['ty', ['ประเภท', 'type']], ['dept', ['แผนก', 'department']], ['sev', ['ความรุนแรง', 'severity']], ['project', ['โครงการ', 'project']]],
      build: function (x, g) {
        x.kd = safeKind(g.s('kind')); x.nid = !g.s('id'); x.start = x.d = g.d('start'); x.due = g.d('due'); x.end = g.d('end'); x.dept = g.s('dept'); x.per = g.s('per');
        if (x.kd !== 'inc') {
          x.t = g.s('item') || (x.kd === 'act' ? g.s('fix') : '') || g.s('t') || x.id;
          if (x.kd === 'act') { x.open = !(x.open === false || x.end); return; }
          x.open = null; x.exp = g.d('exp'); x.hrs = g.n('hrs'); var q = g.s('res') || x.st; x.ok = !q ? null : /ไม่ผ่าน|ไม่ปกติ|ชำรุด|ต้องแก้|\bnot\b|fail|defect|reject/i.test(q) ? false : /ผ่าน|ปกติ|เรียบร้อย|pass|\bok\b|normal/i.test(q) ? true : null; return;
        }
        x.t = g.s('t') || g.s('ty') || x.id; x.lost = g.n('lost'); x.cause = g.s('cause'); x.body = g.s('body'); x.area = g.s('area'); x.fix = /ยังไม่มี|none yet/i.test(g.s('fix')) ? '' : has(g.s('fix'));
        x.tier = x.lost > 0 ? 3 : safeTier(g.s('ty') + ' ' + g.s('sev'));
      },
      kpis: [
        { id: 'jobs', l: ['เหตุการณ์', 'Incidents'], u: ['ครั้ง', 'events'], add: 1, good: -1, on: function (r) { return some(r, function (x) { return x.kd === 'inc'; }); }, c: count },
        { id: 'open', l: ['ยังไม่ปิด', 'Open'], u: ['เรื่อง', 'items'], snap: 1, add: 1, on: function (r) { return some(r, function (x) { return x.kd === 'inc' && x.open != null; }); }, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'late', l: ['เลยกำหนดแก้ไข', 'Overdue fixes'], u: ['เรื่อง', 'items'], snap: 1, add: 1, bad0: 1, on: function (r) { return some(r, function (x) { return x.kd === 'inc' && x.hasDue; }); }, c: function (r, ctx) { return safeLate(r, r === ctx.all ? ctx.xt : null, ctx.now).length; } },
        { id: 'since', l: ['ไม่มีเหตุหยุดงาน', 'Since last lost-time'], u: ['วัน', 'days'], snap: 1, on: function (r) { return some(r, function (x) { return x.tier === 3 && x.d ? 1 : null; }); }, c: function (r, ctx) { var m = 0; r.forEach(function (x) { if (x.tier === 3 && x.d && x.d <= ctx.now) m = Math.max(m, +x.d); }); return m ? gapDays(ctx.now, new Date(m)) : null; } }
      ],
      cards: ['main', 'pyramid', 'todo', 'dim0', 'dim1', 'dim2', 'dim3'], todo: ['ต้องแก้ก่อน', 'Fix first']
    },
    hr: {
      icon: 'users', l: ['บุคคล', 'People'],
      roles: { kind: ['row type', 'item type', 'ประเภทรายการ', 'ชนิดรายการ'], prob: ['probation end', 'probation end date', 'วันครบทดลองงาน', 'วันที่ครบทดลองงาน', 'ครบทดลองงาน', 'สิ้นสุดทดลองงาน'], cend: ['contract end', 'contract end date', 'contract expiry', 'วันสิ้นสุดสัญญา', 'วันที่สิ้นสุดสัญญา', 'วันหมดสัญญา', 'หมดสัญญา'], why: ['exit reason', 'leaving reason', 'reason for leaving', 'เหตุผลที่ลาออก', 'สาเหตุที่ลาออก', 'เหตุผลลาออก'],
        ltype: ['leave type', 'ประเภทการลา', 'ประเภทลา', 'ประเภทวันลา'], lvs: ['leave start', 'leave from', 'วันที่เริ่มลา', 'วันเริ่มลา', 'ลาวันที่'], lve: ['leave end', 'leave to', 'วันที่สิ้นสุดลา', 'วันสุดท้ายที่ลา', 'ลาถึงวันที่'], bal: ['leave balance', 'remaining leave', 'วันลาคงเหลือ', 'สิทธิลาคงเหลือ'], days: ['leave days', 'days taken', 'จำนวนวันลา', 'วันลา'],
        plan: ['approved headcount', 'planned headcount', 'อัตราที่อนุมัติ', 'อัตรากำลัง', 'จำนวนอัตรา'], cand: ['candidates', 'applicants', 'จำนวนผู้สมัคร', 'ผู้สมัคร'], opened: ['date opened', 'วันที่เปิดรับ', 'วันเปิดรับ'], need: ['needed by', 'target hire date', 'วันที่ต้องการ', 'ต้องการภายใน'], exp: ['expiry date', 'expiry', 'valid until', 'วันหมดอายุ', 'หมดอายุ'], item: ['course', 'course name', 'item', 'หลักสูตร', 'รายการ', 'ชื่อรายการ', 'ชื่อเอกสาร'],
        id: ['employee id', 'emp id', 'รหัสพนักงาน'], t: ['employee name', 'full name', 'name', 'ชื่อพนักงาน', 'ชื่อ-สกุล', 'ชื่อ'], dept: ['department', 'แผนก', 'หน่วยงาน', 'สายงาน'], pos: ['position', 'job title', 'ตำแหน่ง'], start: ['join date', 'hire date', 'start date', 'วันที่เริ่มงาน', 'วันเข้างาน'], end: ['exit date', 'resign date', 'termination date', 'last day', 'วันที่ลาออก', 'วันพ้นสภาพ'], status: ['employment status', 'status', 'สถานะ'], ety: ['employment type', 'contract type', 'ประเภทการจ้าง'], train: ['training status', 'training', 'สถานะการอบรม', 'การอบรม'] },
      sig: ['id', 't', 'start', 'end', 'status', 'ety', 'train', 'pos'], min: 3, must: ['id|t', 'end|train|ety|prob|cend|kind'],
      dims: [['dept', ['แผนก', 'department']], ['pos', ['ตำแหน่ง', 'position']], ['ety', ['ประเภทการจ้าง', 'employment type']]],
      build: function (x, g) {
        x.kd = hrKind(g.s('kind')); x.nid = !g.s('id'); x.nm = g.s('t'); x.dept = g.s('dept'); x.open = null;
        if (x.kd !== 'emp') {
          x.t = x.nm || g.s('item') || x.id; x.d = null; x.item = g.s('item'); x.exp = g.d('exp'); x.end = null;
          if (x.kd === 'lv') {
            x.d = g.d('lvs') || g.d('start'); x.to = g.d('lve'); x.days = g.n('days'); x.ltype = g.s('ltype') || x.item; x.no = /ไม่อนุมัติ|ไม่อนุญาต|reject|denied|declin/i.test(x.st); x.wait = !x.no && /รอ|ขอ|pending|request|submitted/i.test(x.st);
            /* ไม่มีจำนวนวัน: นับวันทำงานของช่วงที่ลา (หักวันหยุดใน hrWeb) */
            if (x.d && !x.to) x.to = x.days > 1 ? plus(x.d, Math.ceil(x.days) - 1) : x.d;
            if (x.days == null && x.d && x.to >= x.d) { x.auto = 1; x.days = hrDays(x, function (d) { return !(d.getDay() % 6); }); }
          }
          if (x.kd === 'job') { x.t = g.s('pos') || x.item || x.id; x.d = g.d('opened') || g.d('start'); x.due = g.d('need'); x.end = g.d('end'); x.cand = g.n('cand'); x.open = !(x.end || /ได้คน|บรรจุ|filled|hired/i.test(x.st) || openOf(x.st, null, false) === false); }
          if (x.kd === 'plan') x.n = g.n('plan');
          if (x.kd === 'tr') { x.ok = trained(g.s('train') || x.st); x.d = g.d('start'); }
          return;
        }
        x.start = x.d = g.d('start'); x.end = g.d('end'); x.gone = !!x.end || /resign|terminat|left|exit|ลาออก|พ้นสภาพ/i.test(x.st); x.t = x.nm || x.id; x.who = g.s('pos'); x.train = g.s('train') || null; x.prob = g.d('prob'); x.cend = g.d('cend'); x.why = g.s('why'); x.bal = g.n('bal'); x.onprob = /ทดลองงาน|probation/i.test(x.st);
      },
      kpis: [
        { id: 'head', l: ['พนักงาน', 'Employees'], u: ['คน', 'people'], snap: 1, add: 1, on: function (r) { return some(r, function (x) { return x.kd === 'emp'; }); }, at: function (r, d) { return r.filter(function (x) { return hrIn(x, d); }).length; }, c: function (r, ctx) { return r.filter(function (x) { return hrIn(x, ctx.now); }).length; } },
        { id: 'hire', l: ['เข้าใหม่', 'Joined'], u: ['คน', 'people'], add: 1, y1: 1, on: function (r) { return some(r, function (x) { return x.start; }); }, c: count },
        { id: 'exit', l: ['ลาออก', 'Left'], u: ['คน', 'people'], dt: 'end', add: 1, y1: 1, good: -1, on: function (r) { return some(r, function (x) { return x.kd === 'emp' && x.end; }); }, c: count },
        { id: 'train', l: ['อบรมครบ', 'Training done'], u: ['%', '%'], pct: 1, good: 1, snap: 1, on: function (r) { return some(r, function (x) { return x.train; }); }, c: function (r) { var a = r.filter(function (x) { return !x.gone && x.train; }); return a.length ? 100 * a.filter(function (x) { return trained(x.train); }).length / a.length : null; } }
      ],
      cards: ['hrtodo', 'dim0', 'main', 'pair', 'dim1', 'dim2'], pair: [['เข้าใหม่', 'Joined'], ['ลาออก', 'Left']], barKpi: 'head'
    },
    itops: {
      icon: 'cpu', l: ['งานไอที', 'IT support'],
      roles: { id: ['ticket id', 'ticket no', 'ticket', 'เลขที่ ticket', 'เลขที่แจ้ง'], sys: ['system', 'service', 'application', 'ระบบ', 'แอปพลิเคชัน'], pri: ['priority', 'severity', 'ความสำคัญ'], status: P.status, start: ['opened date', 'open date', 'created date', 'date reported', 'วันที่แจ้ง', 'วันที่เปิด'], end: ['closed date', 'resolved date', 'resolution date', 'วันที่ปิด', 'วันที่แก้ไข'], due: ['due date', 'กำหนดเสร็จ'], who: ['assignee', 'owner', 'ผู้รับผิดชอบ'], t: ['subject', 'title', 'description', 'หัวข้อ', 'รายละเอียด'], cat: ['issue type', 'problem type', 'issue category', 'ประเภทปัญหา', 'หมวดปัญหา', 'ประเภท'] },
      sig: ['id', 'sys', 'pri', 'start', 'end'], min: 3, must: ['id|sys'],
      dims: [['sys', ['ระบบ', 'system']], ['pri', ['ความสำคัญ', 'priority']], ['who', ['ผู้รับผิดชอบ', 'assignee']]],
      build: function (x, g) { x.start = x.d = g.d('start'); x.end = g.d('end'); x.due = g.d('due'); x.h = x.start && x.end && x.end >= x.start ? (x.end - x.start) / HOUR : null; x.t = g.s('t') || x.id; x.nid = !g.s('id'); x.cat = g.s('cat'); x.pri = g.s('pri'); x.rep = x.start; x.fix = x.h; x.who0 = x.who; x.crit = itRank(x.pri) === 0; },
      kpis: [
        { id: 'open', l: ['ยังไม่ปิด', 'Open'], u: ['เรื่อง', 'tickets'], snap: 1, add: 1, good: -1, c: function (r) { return r.filter(isOpen).length; } },
        { id: 'jobs', l: ['แจ้งเข้ามา', 'Opened'], u: ['เรื่อง', 'tickets'], add: 1, good: -1, c: count },
        { id: 'crit', l: ['ด่วนมากที่ยังไม่ปิด', 'Critical open'], u: ['เรื่อง', 'tickets'], snap: 1, add: 1, bad0: 1, on: function (r) { return some(r, function (x) { return x.crit; }); }, c: function (r) { return r.filter(function (x) { return x.crit && x.open === true; }).length; } },
        { id: 'done', l: ['ปิดแล้ว', 'Closed'], u: ['เรื่อง', 'tickets'], dt: 'end', add: 1, good: 1, on: function (r) { return some(r, function (x) { return x.end; }); }, c: count },
        { id: 'fix', l: ['เวลาแก้เฉลี่ย', 'Average time to close'], u: ['ชม.', 'h'], dg: 1, dt: 'end', good: -1, on: function (r) { return some(r, function (x) { return x.h; }); }, c: function (r) { return avg(r, function (x) { return x.h; }); } }
      ],
      cards: ['todo', 'pair', 'dim0', 'dim1', 'main', 'dim2'], keep: 2, pair: [['แจ้งเข้ามา', 'Opened'], ['ปิดแล้ว', 'Closed']]
    },
    kpidashboard: {
      icon: 'target', l: ['ตัวชี้วัด', 'KPIs'], still: 1,
      roles: { t: ['kpi name', 'kpi', 'indicator', 'ตัวชี้วัด'], w: ['weight', 'น้ำหนัก'], tg: ['target', 'เป้าหมาย', 'เป้า'], act: ['actual', 'result', 'ผลจริง', 'ค่าจริง'], min: ['min', 'ค่าต่ำสุด'], max: ['max', 'ค่าสูงสุด'], freq: ['frequency', 'ความถี่'], dir: ['direction', 'ทิศทาง'], unit: ['unit', 'หน่วย'], who: ['owner', 'ผู้รับผิดชอบ', 'ผู้ดูแล'],
        cat: ['category', 'perspective', 'หมวด', 'มุมมอง', 'กลุ่ม'], mo: ['month', 'period', 'เดือน', 'งวด'], yr: ['year', 'ปี'], ytg: ['annual target', 'yearly target', 'เป้าทั้งปี', 'เป้าปี'], agg: ['aggregation', 'yearly result', 'วิธีคิดผลทั้งปี'], cause: ['cause', 'root cause', 'สาเหตุ'], plan: ['action plan', 'corrective action', 'แผนแก้', 'แผนแก้ไข', 'แนวทางแก้ไข'], pdue: ['action due', 'plan due', 'กำหนดแผนแก้'] },
      sig: ['t', 'tg', 'act', 'w', 'dir'], min: 3, must: ['t', 'tg|act'],
      dims: [['cat', ['หมวด', 'category']], ['who', ['ผู้รับผิดชอบ', 'owner']], ['freq', ['ความถี่', 'frequency']]],
      build: function (x, g) {
        x.t = g.s('t') || x.id; x.w = g.n('w'); x.tg = g.n('tg'); x.act = g.n('act'); x.unit = g.s('unit'); x.low = /low|less|down|น้อย|ต่ำ|ลด/i.test(g.s('dir')); x.open = null; x.cat = g.s('cat'); x.mo = kpMonth(g.v('mo'), g.s('yr'), g.now, g.y0, g.fy && !x.raw.__add); x.ytg = g.n('ytg'); x.freq = g.s('freq'); x.agg = g.s('agg'); x.cause = g.s('cause'); x.plan = g.s('plan'); x.pdue = g.d('pdue');
        /* น้อยยิ่งดี: เป้า/จริง · มากยิ่งดี: จริง/เป้า */
        x.r = kpRatio(x.act, x.tg, x.low);
      },
      kpis: [
        /* มีหลายเดือนในไฟล์ = นับเฉพาะเดือนที่เลือก (ไม่ได้เลือก = ล่าสุด) ไม่เฉลี่ยรวมทุกเดือน */
        { id: 'score', l: ['คะแนนรวม', 'Total score'], u: ['%', '%'], pct: 1, dg: 1, good: 1, c: function (r, ctx) { return kpScore(kpNow(r, ctx)); } },
        { id: 'hit', l: ['ถึงเป้า', 'On target'], u: ['ตัว', 'KPIs'], add: 1, c: function (r, ctx) { return kpNow(r, ctx).filter(function (x) { return x.r >= 100; }).length; } },
        { id: 'near', l: ['ขาดไม่เกิน 5%', 'Within 5%'], u: ['ตัว', 'KPIs'], add: 1, c: function (r, ctx) { return kpNow(r, ctx).filter(function (x) { return x.r != null && x.r < 100 && x.r >= 95; }).length; } },
        { id: 'miss', l: ['ต่ำกว่าเป้า', 'Off target'], u: ['ตัว', 'KPIs'], add: 1, bad0: 1, c: function (r, ctx) { return kpNow(r, ctx).filter(function (x) { return x.r != null && x.r < 95; }).length; } }
      ],
      cards: ['bullets', 'gap', 'dim0', 'dim1'], barKpi: 'score'
    },
    organizational: {
      icon: 'network', l: ['ผังองค์กร', 'Org chart'], still: 1,
      roles: { id: ['employee id', 'emp id', 'staff id', 'รหัสพนักงาน'], t: ['employee name', 'full name', 'name', 'ชื่อ-นามสกุล', 'ชื่อพนักงาน', 'ชื่อ'], nick: ['nickname', 'ชื่อเล่น'], pos: ['position', 'job title', 'ตำแหน่ง'], lev: ['job level', 'level', 'grade', 'ระดับตำแหน่ง', 'ระดับ'], team: ['team', 'department', 'division', 'แผนก', 'ทีม', 'สายงาน', 'หน่วยงาน'], sys: ['system', 'ระบบงาน'], site: ['work site', 'site', 'location', 'พื้นที่ปฏิบัติงาน', 'สถานที่', 'พื้นที่'],
        start: ['start date', 'join date', 'hire date', 'วันที่เริ่มงาน', 'เริ่มงาน'], mid: ['manager id', 'supervisor id', 'reports to id', 'รหัสหัวหน้า'], mname: ['manager name', 'manager', 'supervisor', 'reports to', 'หัวหน้างาน', 'หัวหน้า', 'ผู้บังคับบัญชา'], dob: ['date of birth', 'birthday', 'วันเกิด'], email: ['email', 'อีเมล'], phone: ['phone', 'tel', 'mobile', 'เบอร์โทร'], gender: ['gender', 'เพศ'], status: ['employment status', 'status', 'สถานะ'] },
      sig: ['mid', 'mname'], min: 1, must: ['id|t'],
      dims: [['team', ['ทีม', 'team']], ['lev', ['ระดับ', 'level']], ['site', ['สถานที่', 'work site']], ['pos', ['ตำแหน่ง', 'position']]],
      build: function (x, g) { x.start = x.d = g.d('start'); x.t = g.s('t') || x.id; x.who = g.s('pos'); x.mid = g.s('mid'); x.mname = g.s('mname'); x.open = null; x.nid = !g.s('id'); x.nick = g.s('nick'); x.tel = g.s('phone'); x.mail = g.s('email'); x.vac = /^(ตำแหน่ง)?ว่าง|vacan/i.test(x.st) || /^(ตำแหน่ง)?ว่าง|^vacan/i.test(g.s('t')) || !g.s('t') && !g.s('id'); x.gone = !x.vac && /ลาออก|พ้นสภาพ|เลิกจ้าง|เกษียณ|resign|terminat|retired|former/i.test(x.st); },
      kpis: [
        { id: 'head', l: ['พนักงาน', 'Employees'], u: ['คน', 'people'], add: 1, c: function (r) { return r.filter(function (x) { return !x.vac; }).length; } },
        { id: 'lead', l: ['หัวหน้างาน', 'Managers'], u: ['คน', 'people'], add: 1, c: function (r, ctx) { return r.filter(function (x) { return !x.vac && x.sub.some(function (y) { return !y.vac; }); }).length; } },
        { id: 'ten', l: ['อายุงานเฉลี่ย', 'Average tenure'], u: ['ปี', 'years'], dg: 1, on: function (r) { return some(r, function (x) { return x.start; }); }, c: function (r, ctx) { return avg(r, function (x) { return x.start && x.start <= ctx.now ? (ctx.now - x.start) / DAY / 365.25 : null; }); } },
        { id: 'new', l: ['เข้าใหม่ปีนี้', 'Joined this year'], u: ['คน', 'people'], add: 1, on: function (r) { return some(r, function (x) { return x.start; }); }, c: function (r, ctx) { return r.filter(function (x) { return x.start && x.start.getFullYear() === ctx.now.getFullYear(); }).length; } }
      ],
      cards: ['dim0', 'dim1', 'dim2']
    }
  };
  var ORDER = Object.keys(SPEC);

  function level5(v) {
    var n = num(v), s = str(v).toLowerCase();
    if (n != null) return n >= 1 && n <= 5 ? Math.round(n) : null;
    var W = [[5, /catastroph|almost certain|very high|วิกฤต|สูงมาก|เกือบแน่นอน|บ่อยมาก/], [4, /critical|^likely|high|major|ร้ายแรง|สูง|บ่อย/], [2, /minor|unlikely|low|เล็กน้อย|ต่ำ|น้อย/], [1, /rare|negligible|insignificant|ต่ำมาก|น้อยมาก|แทบไม่/], [3, /moderate|medium|possible|ปานกลาง/]];
    if (W[3][1].test(s)) return 1;
    for (var i = 0; i < W.length; i++) if (W[i][1].test(s)) return W[i][0];
    return null;
  }
  /* PM ตรงเวลา = เสร็จไม่เกินวันครบกำหนด ÷ งานที่ถึงกำหนดแล้ว (เสร็จแต่ไม่มีวันเสร็จในไฟล์ = ถือว่าตรง) */
  function pmOnTime(rows, now) {
    var a = rows.filter(function (x) { return x.pm && x.due && x.open != null && (x.open === false || overdue(x, now)); });
    return a.length ? 100 * a.filter(function (x) { return x.open === false && (!x.end || x.end <= dayEnd(x.due)); }).length / a.length : null;
  }

  function detect(columns) {
    var best = null;
    ORDER.forEach(function (id) {
      var s = SPEC[id], r = matchRoles(columns, s.roles), hit = s.sig.filter(function (k) { return r[k]; }).length;
      if (hit < s.min) return;
      if ((s.must || []).some(function (m) { return !m.split('|').some(function (k) { return r[k]; }); })) return;
      var score = Object.keys(r).length + hit * .5;
      if (!best || score > best.score) best = { id: id, score: score };
    });
    return best ? best.id : null;
  }

  /* ไฟล์ทั่วไปที่ไม่ตรงแบบไหน: นับแถว + ผลรวมคอลัมน์ตัวเลข แยกตามคอลัมน์ที่ค่าซ้ำบ่อย */
  function genericSpec(columns, rows) {
    var by = function (t) { return columns.filter(function (c) { return c.type === t; }); };
    var nums = by('number').filter(function (c) { return !/\b(id|no|year|lat|lng)\b|รหัส|เลขที่|^ปี|ลำดับ/.test(words(c.label)); }).slice(0, 4), dates = by('date');
    var cats = columns.filter(function (c) { return c.type !== 'number' && c.type !== 'date'; }).map(function (c) { var s = {}; rows.forEach(function (r) { s[str(r[c.key])] = 1; }); return { c: c, n: Object.keys(s).length }; });
    var title = cats.slice().sort(function (a, b) { return b.n - a.n; })[0];
    var dims = cats.filter(function (q) { return q.n > 1 && q.n <= Math.max(12, rows.length * .5); }).sort(function (a, b) { return a.n - b.n; }).slice(0, 3);
    var kp = nums.map(function (c) {
      var mean = /percent|rate|score|rating|average|avg|ร้อยละ|อัตรา|คะแนน|เฉลี่ย|%/.test(words(c.label) + (/%/.test(c.label) ? '%' : ''));
      return { id: 'n_' + c.key, l: [c.label, c.label], u: mean ? ['เฉลี่ย', 'average'] : ['รวม', 'total'], dg: 0, add: mean ? 0 : 1, auto: 1, c: function (r) { return (mean ? avg : sum)(r, function (x) { return num(x.raw[c.key]); }); }, on: function (r) { return some(r, function (x) { return num(x.raw[c.key]); }); } };
    });
    kp.push({ id: 'jobs', l: ['จำนวนแถว', 'Rows'], u: ['แถว', 'rows'], add: 1, c: count });
    var spec = { icon: 'table', l: ['ทั่วไป', 'General'], roles: {}, dims: dims.map(function (q) { return [q.c.key, [q.c.label, q.c.label]]; }), kpis: kp.slice(0, 4), cards: ['main', 'dim0', 'top', 'dim1', 'dim2'], still: !dates.length,
      build: function (x) { x.d = dates.length ? date(x.raw[dates[0].key]) : null; x.t = title ? str(x.raw[title.c.key]) || x.id : x.id; x.open = null; x.top = nums.length ? num(x.raw[nums[0].key]) : null; } };
    if (nums.length) spec.top = [nums[0].label + ' สูงสุด', 'Highest ' + nums[0].label, 'top'];
    return spec;
  }

  /* ── ขั้นตอนคดี ── เจ้าของยืนยัน 7 ก.ย. 2569: ในลิสต์ 37 ขั้นของคดีแพ่ง มี 5 ข้อที่เป็นของฝ่ายเดียว */
  var SIDE = { 3: ['p', /บอกกล่าว|ทวงถาม|notice/i], 4: ['p', /คำฟ้อง|plaint/i], 5: ['d', /คำให้การ|answer/i], 6: ['d', /ฟ้องแย้ง|counter/i], 9: ['d', /ขาดนัด|default/i] };
  /* ขั้นที่อยู่ = ขั้นถัดจากขั้นล่าสุดที่มีวันที่แล้ว (ขั้นที่ข้ามไปไม่นับว่าค้าง) · ช้ากว่าแผน = วันที่เปิดคดี + วันตามแผนสะสมถึงขั้นนี้ */
  var STEP = /^\s*(\d{1,2})[.)]\s*(.+)/;
  function caseSteps(m, x, raw, g) {
    var r = g.s('role'), side = /defendant|จำเลย/i.test(r) ? 'd' : /plaintiff|โจทก์/i.test(r) ? 'p' : '', last = -1, sum = 0;
    x.steps = m.stages.filter(function (s) { return !side || !s.side || s.side === side; }).map(function (s) { var d = date(raw[s.key]); return { s: s, d: d, done: !!d && d <= m.now, plan: s.plan ? num(raw[s.plan]) : null }; });
    x.steps.forEach(function (q, i) { if (q.done) last = i; });
    x.at = x.open === false || last === x.steps.length - 1 ? null : last + 1;
    if (last >= 0) x.since = x.steps[last].d;
    if (x.at == null || !x.start) return;
    for (var i = 0; i <= x.at; i++) { if (x.steps[i].plan == null) return; sum += x.steps[i].plan; }
    x.late = Math.floor((m.now - x.start) / DAY) - sum;
  }

  /* ── สร้างโมเดลของรายงาน ── */
  function build(columns, rows, tpl, now, y0) {
    now = now || new Date();
    var id = tpl === 'none' ? null : tpl && SPEC[tpl] ? tpl : detect(columns), spec = id ? SPEC[id] : genericSpec(columns, rows);
    /* คอลัมน์ขั้นตอนคดี "1. รับเรื่อง" เป็นวันที่ ห้ามไปแย่งบทบาทอื่น */
    var roles = matchRoles(id === 'legal' ? columns.filter(function (c) { return !STEP.test(c.label); }) : columns, spec.roles), m = { tpl: id || 'none', spec: spec, roles: roles, now: now, columns: columns, y0: y0 || 0 }; m.fyCol = !!(y0 && roles.yr && /งบ|fiscal/i.test(roles.yr.label));
    var scale = {};
    (spec.pctCols || []).forEach(function (r) { // 0.45 กับ 45 หมายถึงเท่ากัน ดูจากค่าสูงสุดของทั้งคอลัมน์
      if (!roles[r]) return; var mx = 0; rows.forEach(function (q) { mx = Math.max(mx, Math.abs(num(q[roles[r].key]) || 0)); }); scale[r] = mx > 0 && mx <= 1.0001 ? 100 : 1;
    });
    /* คดีที่มีขั้นตอน: คอลัมน์ "1. รับเรื่อง" = วันที่ทำเสร็จ, "Plan 1"/"แผน 1" = วันมาตรฐาน */
    var stages = [];
    if (id === 'legal') columns.forEach(function (c) { var q = STEP.exec(c.label); if (q) stages.push({ n: +q[1], l: q[2].trim(), key: c.key, plan: (columns.filter(function (p) { return new RegExp('^\\s*(plan|แผน)\\s*' + q[1] + '\\s*$', 'i').test(p.label); })[0] || {}).key }); });
    m.stages = stages.sort(function (a, b) { return a.n - b.n; });
    m.stages.forEach(function (s) { var q = SIDE[s.n]; if (q && q[1].test(s.l)) s.side = q[0]; });
    m.rows = [];
    rows.forEach(function (raw, i) {
      if (columns.every(function (c) { return raw[c.key] == null || raw[c.key] === ''; })) return; // แถวว่างท้ายไฟล์
      var g = { now: now, y0: m.y0, fy: m.fyCol,
        v: function (r) { return roles[r] ? raw[roles[r].key] : null; }, s: function (r) { return str(g.v(r)); }, n: function (r) { return num(g.v(r)); }, d: function (r) { return date(g.v(r)); },
        has: function (r) { return roles[r]; }, p: function (r) { var v = g.n(r); return v == null ? null : v * (scale[r] || 1); }
      };
      var x = { i: i, key: raw.__id != null ? raw.__id : i, raw: raw, id: g.s('id') || '#' + (i + 1), st: g.s('status'), who: g.s('who'), dim: {}, due: null, end: null };
      x.open = openOf(x.st, g.d('end'), !!roles.end);
      if (x.open === 'x') return; // ยกเลิกแล้วไม่นับ
      spec.build(x, g);
      spec.dims.forEach(function (d) { x.dim[d[0]] = d[0] === 'st' ? x.st : id ? g.s(d[0]) : str(raw[d[0]]); });
      if (m.stages.length && x.kd === 'case') caseSteps(m, x, raw, g);
      m.rows.push(x);
    });
    /* โครงการ: แถวงวดเงิน/ของที่สั่ง/เอกสาร/งานเพิ่มลด/งานแก้/การเดินทาง แยกออกจากงาน ไม่ให้ปนตัวเลขคืบหน้า */
    m.xt = []; if (id === 'project' && roles.kind && m.rows.some(function (x) { return x.kd === 'task'; })) { m.xt = m.rows.filter(function (x) { return x.kd !== 'task'; }); m.rows = m.rows.filter(function (x) { return x.kd === 'task'; }); }
    if (id === 'legal') lawLink(m); if (id === 'risk') riskLink(m); if (id === 'safety') safeLink(m); if (id === 'hr') hrLink(m); if (id === 'kpidashboard') kpLink(m); if (id === 'organizational') orgLink(m);
    if (id === 'project') schedule(m.rows, m.xt, now);
    m.ctx = { now: now, kids: {} }; if (id === 'risk') riskLevels(m);
    m.kpis = spec.kpis.filter(function (k) { return (!k.has || roles[k.has]) && (!k.on || k.on(m.rows)); }).slice(0, 4);
    m.dims = spec.dims.filter(function (d) { var s = {}; m.rows.forEach(function (x) { if (x.dim[d[0]]) s[x.dim[d[0]]] = 1; }); return Object.keys(s).length > 1; });
    /* ช่วงเวลาของข้อมูล: จบที่เดือนล่าสุดที่มีข้อมูลและไม่เกินวันนี้ */
    var lo = Infinity, hi = -Infinity, hiAll = -Infinity;
    m.rows.forEach(function (x) { [x.d, x.end].forEach(function (d) { if (!d) return; lo = Math.min(lo, +d); hiAll = Math.max(hiAll, +d); if (d <= now) hi = Math.max(hi, +d); }); });
    if (hi === -Infinity) hi = hiAll; else if (id === 'hr') hi = +now; // ทะเบียนพนักงานดู ณ วันนี้ ไม่ใช่วันเข้า–ออกล่าสุด
    m.dated = lo !== Infinity; m.first = m.dated ? new Date(Math.min(lo, hi)) : null; m.last = m.dated ? new Date(hi) : null;
    m.span = m.dated ? mi(m.last) - mi(m.first) + 1 : 0;
    m.unit = !m.dated ? null : (m.last - m.first) / DAY <= 45 ? 'd' : m.span > 36 ? 'y' : 'm';
    return m;
  }
  function dt(k) { return new Date(Math.floor(k / 12), k % 12, 1); }
  function mi(d) { return d.getFullYear() * 12 + d.getMonth(); }

  /* ปีของเดือน/วันที่ ตามวิธีนับปีของรายงาน: y0 = จำนวนเดือนที่ปีเริ่มก่อน ม.ค. (0 ปีปฏิทิน · 3 ปีงบประมาณ เริ่ม ต.ค. ปีก่อนหน้า) */
  function yrOf(k, y0) { return Math.floor(((k instanceof Date ? mi(k) : k) + (y0 || 0)) / 12); }
  /* 'y2027' ทั้งปี · 'y2027.2' ไตรมาส 2 → [เดือนแรก, เดือนสุดท้าย] · ไม่ใช่แบบนี้ = null */
  function yPer(m, per) { var z = /^y(\d{4})(?:\.([1-4]))?$/.exec(per), a = z && z[1] * 12 - (m.y0 || 0) + (z[2] ? (z[2] - 1) * 3 : 0); return z && [a, a + (z[2] ? 2 : 11)]; }
  function perOk(m, per) { var q = yPer(m, per); return !/^y/.test(per) || !!(q && m.dated && m.unit !== 'd' && q[0] <= mi(m.last) && q[1] >= mi(m.first)); }
  /* ── ช่วงเวลา ── per: 'all' จำนวนเดือน หรือ 'y…' (ช่วงก่อนหน้า = ช่วงเดียวกันของปีก่อน เดือนนี้ยังไม่จบเทียบถึงวันเดียวกัน) · p = 1 คือช่วงก่อนหน้า (null = ข้อมูลไปไม่ถึง เทียบไม่ได้) */
  function range(m, per, p) {
    if (!m.dated) return null;
    if (per === 'all') return p ? null : [new Date(m.first.getFullYear(), m.first.getMonth(), 1), new Date(m.last.getFullYear(), m.last.getMonth() + 1, 0, 23, 59, 59, 999)];
    var q = yPer(m, per), s, e;
    if (q) {
      s = q[0]; e = Math.min(q[1], mi(m.last)); if (!p) return [dt(Math.max(s, mi(m.first))), new Date(dt(e + 1) - 1)];
      if (s - 12 < mi(m.first)) return null; var z = dt(e - 11); return [dt(s - 12), new Date((e === mi(m.now) ? Math.min(z, new Date(m.now.getFullYear() - 1, m.now.getMonth(), m.now.getDate() + 1)) : z) - 1)];
    }
    e = mi(m.last) - per * (p || 0); s = e - per + 1;
    if (p && s < mi(m.first)) return null;
    return [new Date(Math.floor(s / 12), s % 12, 1), new Date(Math.floor(e / 12), e % 12 + 1, 0, 23, 59, 59, 999)];
  }
  function inRange(x, r, dt) { var d = x[dt || 'd']; return !!d && (!r || d >= r[0] && d <= r[1]); }
  function value(m, k, rows, r) {
    /* r = null คือ "ทั้งหมด": รวมแถวที่ไม่มีวันที่ด้วย ไม่งั้นยอดไม่ตรงกับไฟล์ */
    var a = m.spec.still || k.snap || !m.dated ? rows : rows.filter(function (x) { return r ? inRange(x, r, k.dt) : !k.dt || !!x[k.dt]; });
    return k.c(a, m.ctx);
  }
  function buckets(m, per) {
    if (!m.dated) return [];
    var r = range(m, per), out = [], d = new Date(r[0]), u = per === 'all' ? m.unit : m.unit === 'd' ? 'd' : 'm';
    if (u === 'd') { d = dayStart(m.first); r = [d, dayEnd(m.last)]; }
    if (u === 'y') d = dt(yrOf(d, m.y0) * 12 - (m.y0 || 0));
    while (d <= r[1]) {
      var e = u === 'd' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) : u === 'y' ? new Date(d.getFullYear() + 1, d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth() + 1, 1);
      out.push({ u: u, from: d, to: new Date(e - 1) }); d = e;
    }
    return out;
  }
  function group(rows, dim, f) {
    var o = {}; rows.forEach(function (x) { var k = x.dim[dim]; if (k) (o[k] = o[k] || []).push(x); });
    return Object.keys(o).map(function (k) { return { k: k, v: f(o[k]), rows: o[k] }; });
  }
  function defaultPer(m) { return m.tpl === 'hr' && m.span > 12 ? 12 : m.span >= 12 && m.unit === 'm' ? 6 : 'all'; }

  /* ── SLA ── เป้า {arrive, restore, fix} เป็นชั่วโมง แยกตามความสำคัญ ('*' = ทุกระดับ) · เหลือกี่ชั่วโมงนับจากเวลาแจ้ง */
  var SLA = [['arrive', 'arr', 'start'], ['restore', 'back2', 'rest'], ['fix', 'fix', 'end']];
  function slaTarget(sla, pri, kind) { var a = sla && sla[pri] || {}, b = sla && sla['*'] || {}; return a[kind] > 0 ? a[kind] : b[kind] > 0 ? b[kind] : null; }
  function slaOf(x, sla, now) {
    return SLA.map(function (k) {
      var t = slaTarget(sla, x.pri, k[0]); if (t == null || !x.rep) return null;
      if (x[k[1]] != null) return { kind: k[0], target: t, used: x[k[1]], ok: x[k[1]] <= t, done: true };
      if (x.open !== true) return null; // ปิดแล้วแต่ไฟล์ไม่มีเวลา = ไม่รู้ ไม่นับ
      var u = x.el != null ? x.el : (now - x.rep) / HOUR; return { kind: k[0], target: t, used: u, ok: u <= t, done: false, left: t - u };
    }).filter(Boolean);
  }

  /* ── ตัวชี้วัด ── เดือนเป็นเลขเดียว ปี ค.ศ.*12+เดือน(0–11) · แถวละหนึ่งผลต่อตัวต่อเดือน · ไฟล์ไม่มีคอลัมน์เดือน = null ทุกแถว (ผลครั้งเดียว) */
  var MTH = ['ม.?ค|jan', 'ก.?พ|กุม|feb', 'มี.?ค|มีน|mar', 'เม.?ย|เมษ|apr', 'พ.?ค|พฤษภ|may', 'มิ.?ย|มิถ|jun', 'ก.?ค|กรก|jul', 'ส.?ค|สิง|aug', 'ก.?ย|กัน|sep', 'ต.?ค|ตุล|oct', 'พ.?ย|พฤศ|nov', 'ธ.?ค|ธัน|dec'].map(function (q) { return new RegExp('^(' + q.replace(/\.\?/g, '\\.?') + ')', 'i'); });
  /* y0 = นับปีงบประมาณ: ไตรมาสในไฟล์เป็นไตรมาสของปีงบ (ไตรมาส 1 = ต.ค.–ธ.ค.) · fy = คอลัมน์ปีเขียนว่าปีงบ เดือน ต.ค.–ธ.ค. จึงเป็นของปีก่อนหน้า */
  function kpMonth(v, yr, now, y0, fy) {
    var d = date(v), s = str(v), q, k = null, y = null, th = false, qt = false; if (d) return d.getFullYear() * 12 + d.getMonth(); if (!s) return null;
    var full = ['มกรา', 'กุมภา', 'มีนา', 'เมษา', 'พฤษภา', 'มิถุนา', 'กรกฎา', 'สิงหา', 'กันยา', 'ตุลา', 'พฤศจิกา', 'ธันวา'];
    if ((q = /^(\d{4})[-\/.](\d{1,2})$/.exec(s))) { y = +q[1]; k = q[2] - 1; }
    else if ((q = /^(\d{1,2})[-\/.](\d{4})$/.exec(s))) { y = +q[2]; k = q[1] - 1; }
    else if ((q = /^(?:q|ไตรมาส(?:ที่)?)\s*([1-4])\D*(\d{2,4})?$/i.exec(s))) { qt = !!y0; k = q[1] * 3 - 1; y = q[2] ? +q[2] : null; th = /^ไ/.test(s); }
    else if (/^\d{1,2}$/.test(s)) k = s - 1;
    else { full.some(function (n, i) { if (s.indexOf(n) === 0) { k = i; return true; } }); if (k == null) MTH.some(function (n, i) { if (n.test(s)) { k = i; return true; } }); th = /^[ก-ฮเ]/.test(s); q = /(\d{4}|\d{2})\D*$/.exec(s); if (q) y = +q[1]; }
    if (k == null || k < 0 || k > 11) return null; if (y == null && yr) { q = /\d+/.exec(yr); y = q ? +q[0] : null; if (fy && !qt && k > 11 - y0) k -= 12; if (y < 100) th = y > 50; }
    if (qt) k -= y0; if (y == null && qt) { y = yrOf(now, y0) * 12 + k; return y > mi(now) ? y - 12 : y; }
    if (y == null) return now.getFullYear() * 12 + k - (k > now.getMonth() ? 12 : 0); // ไม่บอกปี = ครั้งล่าสุดของเดือนนั้น
    if (y < 100) y += th ? 2500 : 2000; if (y > 2400) y -= 543; return y * 12 + k;
  }
  /* น้อยยิ่งดี: เป้า/จริง · มากยิ่งดี: จริง/เป้า · คืน % */
  function kpRatio(act, tg, low) { return tg == null || act == null ? null : low ? (act <= 0 ? 100 : 100 * tg / act) : tg ? 100 * act / tg : null; }
  function kpScore(a) { var r = a.filter(function (x) { return x.r != null; }), w = function (x) { return x.w == null ? 1 : x.w; }, t = sum(r, w); return t ? sum(r, function (x) { return w(x) * Math.max(0, Math.min(x.r, 100)); }) / t : null; }
  /* ชื่อเดียวกันหลายแถวในเดือนเดียว (เช่น ยอดขายของแต่ละคน) = คนละตัว แยกด้วยหมวดและผู้ดูแล · แถวที่ใส่ในเว็บไม่นับ */
  function kpLink(m) { var n = {}, dup = {}, dt = m.rows.some(function (x) { return x.mo != null; }); m.rows.forEach(function (x) { if (x.raw.__add) return; var k = x.t + '\n' + x.mo, v = x.cat + '|' + x.who; if (n[k] == null) n[k] = v; else if (n[k] !== v) dup[x.t] = 1; }); m.rows.forEach(function (x) { x.kk = dup[x.t] ? x.t + '|' + x.cat + '|' + x.who : x.t; if (!dt) x.mo = 0; }); m.kpDated = dt; }
  function kpList(rows) {
    var by = {}, A = [], ms = {};
    rows.forEach(function (x) {
      if (x.mo == null) return; var q = by[x.kk]; if (!q) A.push(q = by[x.kk] = { k: x.kk, t: x.t, h: {}, tgs: {}, last: x });
      var p = x.act == null ? 0 : x.raw.__add ? 1 : 2, o = q.h[x.mo]; if (x.tg != null) q.tgs[x.mo] = x.tg; // ผลในไฟล์ชนะผลที่ใส่ในเว็บ
      if (p && (!o || p >= (o.raw.__add ? 1 : 2))) q.h[x.mo] = x; if (p) ms[x.mo] = 1;
      if (x.mo >= q.last.mo) q.last = x;
    });
    A.forEach(function (q) {
      var all = rows.filter(function (x) { return x.kk === q.k && x.mo != null; }).sort(function (a, b) { return b.mo - a.mo; }), f = function (k) { for (var i = 0; i < all.length; i++) if (all[i][k] != null && all[i][k] !== '') return all[i][k]; return null; };
      q.cat = f('cat') || ''; q.who = f('who') || ''; q.unit = f('unit') || ''; q.w = f('w'); q.ytg = f('ytg'); q.low = q.last.low; var fr = f('freq') || '', g = f('agg') || '';
      q.step = q.last.mo === 0 ? 1 : /half|semi|ครึ่ง|6\s*เดือน/i.test(fr) ? 6 : /quarter|ไตรมาส|3\s*เดือน/i.test(fr) ? 3 : /annual|year|ปี/i.test(fr) ? 12 : 1;
      q.agg = /sum|total|รวม|บวก|สะสม/i.test(g) ? 'sum' : /av(era)?g|mean|เฉลี่ย/i.test(g) ? 'avg' : /last|latest|ล่าสุด|สิ้น/i.test(g) ? 'last' : '';
    });
    return { A: A, M: Object.keys(ms).map(Number).sort(function (a, b) { return a - b; }) };
  }
  /* ผลที่ใช้ของเดือน c: รายไตรมาส/รายปีใช้ผลล่าสุดในรอบของมัน */
  function kpAt(q, c) { for (var k = c; k > c - q.step; k--) if (q.h[k]) return q.h[k]; return null; }
  function kpMode(q, a) { return a && a[q.k] || q.agg; }
  /* ผลทั้งปี (ถึงเดือน c) ตามวิธีที่เลือก · ยังไม่เลือก = null ไม่เดา
     full = เป้าเต็มปีของตัวที่บวกกัน: คอลัมน์เป้าทั้งปี > ผลรวมเป้าทุกงวด (งวดที่ยังไม่มีเป้าใช้เป้าล่าสุด → est)
     y0 = 3 นับปีงบประมาณ ต.ค.–ก.ย. */
  function kpYear(q, y, c, mode, y0) {
    if (!mode) return null; var a = [], i, x, T = null, n = 12 / q.step, slot = [], done = 0, full = 0, est = false, s0 = y * 12 - (y0 || 0);
    for (i = s0; i <= Math.min(s0 + 11, c); i++) if ((x = q.h[i]) && x.tg != null) a.push(x); if (!a.length) return null;
    var act = sum(a, function (z) { return z.act; }), tg = sum(a, function (z) { return z.tg; }); if (mode === 'avg') { act /= a.length; tg /= a.length; } if (mode === 'last') { x = a[a.length - 1]; act = x.act; tg = x.tg; }
    var o = { act: act, tg: tg, r: kpRatio(act, tg, q.low), n: a.length }; if (mode !== 'sum') return o;
    a.forEach(function (z) { slot[Math.floor((z.mo - s0) / q.step)] = 1; T = z.tg; });
    for (i = 0; i < n; i++) { x = null; for (var k = 0; k < q.step; k++) if (q.tgs[s0 + i * q.step + k] != null) x = q.tgs[s0 + i * q.step + k]; if (slot[i]) done++; if (x == null) { est = true; x = T; } full += x; }
    if (q.ytg != null) { full = q.ytg; est = false; } o.full = full; o.est = est; o.left = n - done; o.need = full - act; return o;
  }
  /* งวดที่ดูอยู่: kp.at = 'm<เดือน>' | 'y<ปี>' · ไม่มีหรือไฟล์ใหม่ไม่มีเดือนนั้น = เดือนล่าสุดที่ไม่เกินวันนี้ */
  function kpSel(m, kp) {
    var Q = kpList(m.rows), cur = m.now.getFullYear() * 12 + m.now.getMonth(), P = Q.M.filter(function (k) { return k <= cur; }), at = String(kp && kp.at || ''), n = +at.slice(1), y = Q.M.filter(function (k) { return yrOf(k, m.y0) === n; }), l = (P.length ? P : Q.M).slice(-1)[0];
    if (at[0] === 'y' && m.kpDated && y.length) return { y: n, c: y[y.length - 1], a: kp.a, latest: l }; return { y: null, c: at[0] === 'm' && Q.M.indexOf(n) >= 0 ? n : l, a: kp && kp.a, latest: l };
  }
  /* ── ดึงผลตัวชี้วัดจากรายงานอื่น ── ใช้สูตรเดียวกับแดชบอร์ดของรายงานนั้น
     now = มีแต่ค่าวันนี้: ตัวที่เป็นยอดค้าง หรือวันที่ในแถวเป็นวันเริ่ม ไม่ใช่วันที่เกิดผล (โครงการ ความเสี่ยง คดี) */
  function srcList(m) {
    var st = m.spec.still || !m.dated || /^(project|risk|legal|organizational)$/.test(m.tpl), A = m.spec.kpis.filter(function (k) { return (!k.has || m.roles[k.has]) && (!k.on || k.on(m.rows)); });
    if (m.tpl === 'safety' && some(m.rows, function (x) { return x.kd === 'inc'; })) A = A.concat({ id: 'lost', l: ['เหตุหยุดงาน', 'Lost-time incidents'], u: ['ครั้ง', 'events'], add: 1, c: function (r) { return r.filter(function (x) { return x.tier === 3; }).length; } });
    if (m.tpl === 'hr' && some(m.rows, function (x) { return x.end; })) A = A.concat({ id: 'turn', l: ['อัตราลาออก', 'Turnover rate'], u: ['%', '%'], pct: 1, rg: function (r, a, b) { var h = (r.filter(function (x) { return hrIn(x, a); }).length + r.filter(function (x) { return hrIn(x, b); }).length) / 2; return h ? 100 * r.filter(function (x) { return inRange(x, [a, b], 'end'); }).length / h : null; } });
    return A.map(function (k) { return { id: k.id, l: k.l, u: k.u, k: k, now: !!(st || k.snap && !k.at) }; });
  }
  /* ผลของเดือน c (รวม step เดือน) เฉพาะแถวที่ dim = v · เดือนที่ข้อมูลไปไม่ถึง = null ไม่ใช่ 0 · to = เดือนยังไม่จบ มีข้อมูลถึงวันนี้เท่านั้น */
  function srcVal(m, s, c, step, dim, v) {
    var cur = mi(m.now), k = s.k, R = dim ? m.rows.filter(function (x) { return x.dim[dim] === v; }) : m.rows, n;
    if (s.now) { if (c > cur || c < cur - 1) return null; n = k.c(R, m.ctx); return n == null || !isFinite(n) ? null : { v: n, now: m.now }; }
    var a = c - (step || 1) + 1; if (c > mi(m.last) || a < mi(m.first)) return null;
    var from = new Date(Math.floor(a / 12), a % 12, 1), to = new Date(Math.floor(c / 12), c % 12 + 1, 0, 23, 59, 59, 999), e = to > m.now ? m.now : to;
    n = k.rg ? k.rg(R, from, e) : k.at ? k.at(R, e) : k.c(R.filter(function (x) { return inRange(x, [from, e], k.dt); }), m.ctx);
    return n == null || !isFinite(n) ? null : { v: n, to: c === cur ? m.last > m.now ? m.now : m.last : null };
  }
  /* ตัวคูณแปลงหน่วยจากรายงานเป็นหน่วยของตัวชี้วัด · null = คนละชนิด */
  function srcUnit(a, b) {
    a = String(a || '').toLowerCase(); b = String(b || '').trim().toLowerCase(); if (!b || /^(รวม|เฉลี่ย|total|average)$/.test(a)) return 1;
    var kind = function (t) { return /%|percent|ร้อยละ/.test(t) ? 'p' : /บาท|thb|baht|฿/.test(t) ? 'm' : /ชั่วโมง|ชม|hour|hr|^h$|นาที|min|วัน|day/.test(t) ? 't' : 'n'; }, k = kind(a); if (k !== kind(b)) return null;
    if (k === 'm') return /ล้าน|million|^m\b|mthb/.test(b) ? 1e-6 : /แสน/.test(b) ? 1e-5 : /หมื่น/.test(b) ? 1e-4 : /พัน|thousand|^k\b|kthb/.test(b) ? 1e-3 : 1;
    if (k === 't') { var h = function (t) { return /นาที|min/.test(t) ? 1 / 60 : /วัน|day/.test(t) ? 24 : 1; }; return h(a) / h(b); } return 1;
  }
  function srcRound(v, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round(v * p + (v < 0 ? -1e-9 : 1e-9)) / p; }
  /* ตรงกับผลเดิมไหม: ปัดตามทศนิยมที่ไฟล์ใช้เฉพาะตอนเทียบ ค่าที่ดึงมาใช้เก็บ 2 ตำแหน่งเสมอ */
  function srcSame(q, v, a) { var d = 0; Object.keys(q.h).forEach(function (k) { d = Math.max(d, (String(q.h[k].act).split('.')[1] || '').length); }); return Math.abs(srcRound(v, Math.min(d, 2)) - srcRound(a)) < 1e-6; }
  /* ตัวเลขในรายงานที่ใช้กับตัวชี้วัดนี้ได้ เรียงจากตรงกับผลเดิมมากสุด · n จาก of เดือน · sure = ตรงพอที่จะเสนอให้
     (ตรงอย่างน้อย 2 เดือนและ 60% ของที่เทียบได้ และไม่ใช่ศูนย์ทุกเดือน) · nm = ชื่อตรงกัน */
  function srcFind(q, m) {
    var ks = Object.keys(q.h).map(Number).sort(function (a, b) { return b - a; }).slice(0, 12), c = function (s) { return String(s).toLowerCase().replace(/[\s().,%\-]/g, ''); }, t = c(q.t), out = [];
    srcList(m).forEach(function (s) {
      var f = srcUnit(s.u[0], q.unit), l = s.l.map(c), nm = l.some(function (z) { return z && (t.indexOf(z) >= 0 || z.indexOf(t) >= 0); }); if (f == null) return;
      var add = function (dim, v) {
        var o = { s: s, dim: dim, v: v, f: f, n: 0, of: 0, nm: nm }, nz = 0;
        if (!s.now) ks.forEach(function (k) { var z = srcVal(m, s, k, q.step, dim, v), a = q.h[k].act; if (!z || z.to) return; o.of++; if (srcSame(q, z.v * f, a)) { o.n++; if (a) nz++; } });
        o.sure = o.n > 1 && nz > 0 && o.n >= o.of * .6; if (!dim || o.sure) out.push(o);
      };
      add('', ''); if (!s.now && ks.length > 1) m.dims.forEach(function (d) { var V = srcVals(m, d[0]); if (V.length <= 12) V.forEach(function (v) { add(d[0], v); }); });
    });
    return out.sort(function (a, b) { return (b.sure || 0) - (a.sure || 0) || (a.sure ? b.n / b.of - a.n / a.of || b.nm - a.nm : b.nm - a.nm) || (a.dim ? 1 : 0) - (b.dim ? 1 : 0) || b.n - a.n || (a.dim ? (a.s.id === 'net') - (b.s.id === 'net') : 0); }); // หมวดเดียวที่มีแต่รายรับ: คงเหลือ = รายรับ ให้ชื่อที่ตรงกว่าขึ้นก่อน
  }
  function srcVals(m, dim) { var o = {}; m.rows.forEach(function (x) { if (x.dim[dim]) o[x.dim[dim]] = (o[x.dim[dim]] || 0) + 1; }); return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }); }

  /* ── ผังองค์กร ── x.up/x.sub จากรหัสหัวหน้า ไม่มีรหัสค่อยหาจากชื่อ · x.lv ชั้น (1 = บนสุด) · x.ky คีย์ที่ใช้ผูกรูปและคนทำแทน (รหัส ไม่มีใช้ชื่อ)
     คนลาออกที่ยังมีลูกทีม = ตำแหน่งว่าง ไม่มีลูกทีม = ไม่อยู่ในผัง · m.bad = ข้อมูลหัวหน้าที่ต้องแก้ในไฟล์ */
  function orgLink(m) {
    var by = {}, nm = {}, A = m.rows, bad = []; m.bad = [];
    A.forEach(function (x) { x.ky = x.nid ? x.t : x.id; x.sub = []; x.up = null; if (by[x.id]) bad.push([x, 'dup']); else by[x.id] = x; if (!x.vac) (nm[x.t] = nm[x.t] || []).push(x); });
    A.forEach(function (x) {
      var n = nm[x.mname] || [], u = x.mid && by[x.mid] || (n.length === 1 ? n[0] : null); if (!u && n.length > 1) bad.push([x, 'two', x.mname]);
      else if (!u && (x.mid || x.mname)) bad.push([x, 'miss', x.mid || x.mname]); else if (u === x) bad.push([x, 'loop']); else x.up = u;
    });
    A.forEach(function (x) { var u = x.up, s = [x]; while (u && s.indexOf(u) < 0) { s.push(u); u = u.up; } if (u === x) { x.up = null; bad.push([x, 'loop']); } }); // วงวน: ตัดที่คนแรกที่เจอ
    A.forEach(function (x) { if (x.up) x.up.sub.push(x); });
    A.forEach(function (x) { if (!x.gone) return; if (x.sub.some(function (y) { return !y.gone || y.sub.length; })) { x.vac = true; bad.push([x, 'gone', x.t]); } else if (x.up) x.up.sub.splice(x.up.sub.indexOf(x), 1); });
    m.rows = A = A.filter(function (x) { return !x.gone || x.vac; });
    A.forEach(function (x) { var u = x, n = 0; while (u) { n++; u = u.up; } x.lv = n; });
    m.top = A.filter(function (x) { return !x.up && x.sub.length; }).sort(function (a, b) { return orgAll(b).length - orgAll(a).length; });
    if (m.top.length) A.forEach(function (x) { if (!x.up && !x.sub.length && !x.vac && !bad.some(function (q) { return q[0] === x; })) bad.push([x, 'none']); });
    m.bad = bad.filter(function (q) { return A.indexOf(q[0]) >= 0; });
  }
  function orgAll(x) { return x.sub.reduce(function (a, y) { return a.concat(y, orgAll(y)); }, []); }
  /* ตำแหน่งที่มีคนทำคนเดียวและยังไม่ได้เลือกคนทำแทน (dep = {คีย์: คีย์ของคนแทน}) */
  function orgDep(m, dep, x) { var k = (dep || {})[x.ky]; return k && m.rows.filter(function (y) { return y.ky === k && !y.vac && y !== x; })[0] || null; }
  function orgSolo(m, rows, dep) { var n = {}; m.rows.forEach(function (x) { if (!x.vac && x.who) n[x.who] = (n[x.who] || 0) + 1; }); return rows.filter(function (x) { return !x.vac && n[x.who] === 1 && !orgDep(m, dep, x); }); }
  /* จับคู่ไฟล์รูปกับคนจากชื่อไฟล์: คืนคีย์เมื่อเหลือคนเดียวเท่านั้น · P = [[คีย์, รหัส, ชื่อ, ชื่อเล่น]]
     ไม่อ้างอะไรนอกฟังก์ชัน เพราะฝังตัวมันเองลงในไฟล์ HTML ที่ส่งลูกค้าด้วย */
  function orgMatch(file, P) {
    var c = function (s) { return String(s || '').normalize('NFC').toLowerCase().replace(/^(นางสาว|นาย|นาง|น\.ส\.|คุณ|mrs?\.?\s|ms\.?\s)\s*/, '').replace(/[\s_.\-()]+/g, ''); };
    var raw = String(file).replace(/\.[^.]+$/, ''), f = c(raw), w = raw.normalize('NFC').toLowerCase().split(/[\s_.\-()]+/), T = [
      function (p) { return p[1] && c(p[1]) === f; }, function (p) { return c(p[2]) === f; }, function (p) { return p[1] && w.indexOf(String(p[1]).toLowerCase()) >= 0; },
      function (p) { return c(p[2]).length > 3 && f.indexOf(c(p[2])) >= 0; }, function (p) { return p[3] && c(p[3]) === f; }, function (p) { return c(String(p[2]).replace(/^(นางสาว|นาย|นาง|คุณ)\s*/, '').split(/\s+/)[0]) === f; }];
    for (var i = 0; i < T.length; i++) { var h = f ? P.filter(T[i]) : []; if (h.length) return h.length === 1 ? h[0][0] : null; }
    return null;
  }
  function kpSet(m, kp) { m.ctx.kp = kpSel(m, kp); m.ctx.y0 = m.y0; }
  function kpNow(rows, ctx) { var Q = kpList(rows), s = ctx && ctx.kp || { c: Q.M[Q.M.length - 1] }; return Q.A.map(function (q) { var x = s.y != null ? kpYear(q, s.y, s.c, kpMode(q, s.a), ctx.y0) : kpAt(q, s.c); return { q: q, w: q.w, x: x, r: x ? x.r : null }; }); }
  /* ตัวที่ถึงรอบของเดือน c แล้วยังไม่มีผล · เลิกใช้เกิน 12 เดือนแล้วไม่นับ */
  function kpTurn(q, c, y0) { return ((c + (y0 || 0)) % 12 + 1) % q.step === 0; }
  function kpDue(Q, c, y0) { return Q.A.filter(function (q) { return kpTurn(q, c, y0) && q.last.mo > c - 12; }); }

  /* ── วันที่ในรายงานเก่าที่ช้าไป 4 วินาที (snap) ── สิ่งที่กดไว้ในเว็บบางอย่างผูกด้วยวันที่ จึงย้ายชื่อผูกตามไปด้วย: สร้างโมเดลก่อนและหลังแก้ แล้วจับคู่ทีละแถว
     ชื่อใหม่มีของอยู่แล้ว = ไม่ทับ เก็บของเดิมไว้ใต้ชื่อเดิม · คืนจำนวนช่องที่แก้ */
  function webKeys(columns, rows, tpl, now) {
    var m = build(columns, rows, tpl, now), t = m.tpl, o = { ev: [], iw: [], lv: [], due: [], rr: [], hr: [], ym: m.last ? isoDay(m.last).slice(0, 7) : '' }; if (t === 'legal') lawNotes(m, {});
    m.rows.concat(m.xt).forEach(function (x) {
      o.ev.push(t === 'safety' ? safeKey(x) : t === 'itops' && x.raw.__ev ? itKey(x) : m.roles.id ? x.id : x.t + '|' + (x.d ? +x.d : '')); if (t === 'itops') o.iw.push(itKey(x));
      if (t === 'hr') { o.lv.push(x.kd === 'lv' ? hrKey(x, 'lv') : ''); ['prob', 'cend', 'exp'].forEach(function (k) { o.due.push([hrKey(x, k), x[k] ? isoDay(x[k]) : '']); }); }
      if (t === 'risk') o.rr.push([riskKey(x), x.review ? isoDay(x.review) : '']);
    });
    if (t === 'legal') m.rows.forEach(function (c) { c.dates.forEach(function (q) { o.hr.push([q.nk, isoDay(q.d)]); }); }); return o;
  }
  function fixDates(columns, rows, rv, tpl, now) {
    var bad = []; (rows || []).forEach(function (r) { Object.keys(r).forEach(function (k) { var v = snap(r[k]); if (v !== r[k]) bad.push([r, k, v]); }); }); if (!bad.length) return 0;
    var A = webKeys(columns, rows, tpl, now), B; bad.forEach(function (q) { q[0][q[1]] = q[2]; }); B = webKeys(columns, rows, tpl, now); rv = rv || {};
    var move = function (H, a, b) { // a[i] → b[i] · ชื่อที่ต่อท้ายด้วย "|>" (นัดต่อ/งานต่อของคดี) ตามไปด้วย
      if (!H || a.length !== b.length) return; var to = {}, O = {}, late = []; a.forEach(function (k, i) { if (k && k !== b[i]) to['$' + k] = b[i]; });
      Object.keys(H).forEach(function (k) { var c = k.indexOf('|>'), h = c < 0 ? k : k.slice(0, c), n = to['$' + h]; if (n == null) O[k] = H[k]; else late.push([k, n + k.slice(h.length)]); });
      late.forEach(function (q) { O[O[q[1]] === undefined ? q[1] : q[0]] = H[q[0]]; }); Object.keys(H).forEach(function (k) { delete H[k]; }); Object.keys(O).forEach(function (k) { H[k] = O[k]; });
    }, first = function (q) { return q[0]; }, days = function (H, a, b, f) { var ok = []; if (H && a.length === b.length) a.forEach(function (q, i) { var h = H[q[0]]; if (h && q[1] !== b[i][1]) [].concat(h).forEach(function (e) { if (e && e[f] === q[1] && ok.indexOf(e) < 0) { e[f] = b[i][1]; ok.push(e); } }); }); };
    days((rv.hw || {}).due, A.due, B.due, 'fr'); days(rv.rr, A.rr, B.rr, 'fr'); days(rv.hr, A.hr, B.hr, 'd');
    move((rv.client || {}).ev, A.ev, B.ev); move(rv.iw, A.iw, B.iw); move((rv.hw || {}).lv, A.lv, B.lv); move(rv.hr, A.hr.map(first), B.hr.map(first));
    var P = (rv.client || {}).p; if (P && A.ym !== B.ym && P[A.ym] && !P[B.ym]) P[B.ym] = JSON.parse(JSON.stringify(P[A.ym])); // ข้อความที่เขียนไว้ของงวดล่าสุด
    return bad.length;
  }

  /* ── งานไอที ── ลำดับความเร่ง 0 ด่วนมาก … 4 ไม่ระบุ */
  function itRank(p) { p = str(p); return !p ? 4 : /critical|urgent|emergency|\bp[01]\b|sev(erity)?[\s-]*1|สูงมาก|สูงสุด|ด่วนมาก|ด่วนที่สุด|วิกฤ/i.test(p) ? 0 : /high|\bp2\b|sev(erity)?[\s-]*2|สูง|ด่วน/i.test(p) && !/ไม่ด่วน/.test(p) ? 1 : /medium|normal|moderate|\bp3\b|sev(erity)?[\s-]*3|กลาง|ปกติ/i.test(p) ? 2 : 3; }
  /* ชื่อที่ผูกการรับ/ปิดงานในเว็บไว้กับแถว · ไม่มีเลขที่แจ้ง = หัวข้อ + เวลาที่แจ้ง (เลขแถวใช้ไม่ได้ ไฟล์ใหม่เรียงใหม่แล้วจะไปปิดเรื่องอื่น) */
  function itKey(x) { return x.raw.__ev ? 'ev|' + x.raw.__ev : x.nid ? x.t + '|' + (x.start ? +x.start : '') : x.id; }
  /* รับงาน/ปิดงานในเว็บ (rv.iw): ไฟล์ปิดแล้ว = ยึดไฟล์ · ไฟล์เปลี่ยนคนรับหลังกดรับ = ยึดไฟล์ */
  function itWeb(m, W) {
    var R = m.roles, late = null; W = W || {};
    m.rows.forEach(function (x) {
      var e = W[itKey(x)], c; if (!e) return; x.web = e;
      if (e.w && x.who === (e.f || '')) { x.who = e.w; if (R.who) { x.dim.who = e.w; x.ov = (x.ov || []).concat(R.who.key); } }
      c = e.c && x.open !== false && new Date(e.c); if (!c || isNaN(c) || x.start && c < x.start) return;
      x.open = false; x.shut = true; x.end = c; x.fix = x.h = x.start ? (c - x.start) / HOUR : null; if (R.status) x.ov = (x.ov || []).concat(R.status.key); if (c <= m.now && (!late || c > late)) late = c;
    });
    if (late && m.dated && late > m.last) { m.last = late; m.span = mi(m.last) - mi(m.first) + 1; m.unit = (m.last - m.first) / DAY <= 45 ? 'd' : m.span > 36 ? 'y' : 'm'; }
  }

  /* ── เวลาทำการ ── cal = { from, to (ชั่วโมงของวัน เช่น 8.5), off(วันที่) = วันหยุด } · สัญญาที่รับแจ้งเฉพาะเวลาทำการนับ SLA เฉพาะช่วงนี้ */
  function atH(d, h) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, Math.round(h * 60)); }
  function nextDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
  function workHours(a, b, cal) {
    var t = 0; for (var d = dayStart(a); d <= b; d = nextDay(d)) if (!cal.off(d)) t += Math.max(0, Math.min(b, atH(d, cal.to)) - Math.max(a, atH(d, cal.from)));
    return t / HOUR;
  }
  function addWork(a, h, cal) {
    if (!cal) return new Date(+a + h * HOUR);
    for (var d = dayStart(a), i = 0; i < 3660; i++, d = nextDay(d)) {
      if (cal.off(d)) continue; var s = Math.max(a, atH(d, cal.from)), w = Math.max(0, atH(d, cal.to) - s) / HOUR;
      if (h <= w) return new Date(s + h * HOUR); h -= w;
    }
    return null;
  }
  function clock(rows, cal, now) {
    rows.forEach(function (x) { if (!x.rep) return; [['arr', 'start'], ['back2', 'rest'], ['fix', 'end']].forEach(function (q) { if (x[q[0]] != null) x[q[0]] = workHours(x.rep, x[q[1]], cal); }); if (x.open === true) x.el = workHours(x.rep, now, cal); });
  }
  /* เตือนก่อนเกิน SLA: ใช้เวลาไป 75% = ช่าง · 90% = หัวหน้า (เฉพาะเวลาที่ยังไม่ผ่าน) */
  function slaAlerts(rows, sla, now, cal) {
    var a = []; rows.forEach(function (x) {
      if (x.open !== true) return;
      slaOf(x, sla, now).forEach(function (q) { if (!q.done) [[.75, 1], [.9, 2]].forEach(function (p) { var d = addWork(x.rep, q.target * p[0], cal); if (d && d > now) a.push({ x: x, kind: q.kind, lv: p[1], at: d, end: addWork(x.rep, q.target, cal) }); }); });
    });
    return a.sort(function (p, q) { return p.at - q.at; });
  }

  /* ── ต่อเครื่อง ── claim = ค่าอะไหล่+ค่าจ้างซ่อมของงานที่เสียตอนยังมีประกัน · why = เหตุที่ควรเปลี่ยน: เกินอายุใช้งาน หรือค่าซ่อมสะสมถึงครึ่งของราคาเครื่อง */
  function units(rows, now) {
    var o = {}; rows.forEach(function (x) { if (x.eqno) (o[x.eqno] = o[x.eqno] || []).push(x); });
    return Object.keys(o).map(function (k) {
      var r = o[k], cm = r.filter(function (x) { return x.pm === false; }), pick = function (f, up) { var v = r.map(function (x) { return x[f]; }).filter(function (q) { return q != null; }); return v.length ? v.reduce(function (p, q) { return (up ? q > p : q < p) ? q : p; }) : null; };
      var u = { k: k, r: r, cm: cm, ty: (r[0].dim || {}).eqtype || '', war: pick('war', 1), inst: pick('inst'), life: pick('life', 1), price: pick('price', 1), rep: sum(cm, function (x) { return (x.cl || 0) + (x.cp || 0) + (x.co || 0); }), why: [] };
      u.age = u.inst ? (now - u.inst) / DAY / 365.25 : null;
      u.claim = u.war ? sum(cm.filter(function (x) { return x.d && x.d <= dayEnd(u.war); }), function (x) { return (x.cp || 0) + (x.co || 0); }) : 0;
      if (u.life > 0 && u.age != null && u.age >= u.life) u.why.push('age'); if (u.price > 0 && u.rep >= u.price * .5) u.why.push('cost');
      return u;
    });
  }
  /* ── การเดินทาง ── ช่างคนเดียวไปที่เดียวในวันเดียวหลายงาน = เที่ยวเดียว */
  function placeOf(x) { return x.site || x.province || x.building || ''; }
  function trips(rows) {
    var o = {}; rows.forEach(function (x) { if (!x.tv && !x.km) return; var d = x.start || x.d; o[[x.who, placeOf(x), d ? +dayStart(d) : x.i].join('|')] = 1; }); return Object.keys(o).length;
  }
  /* งานที่ยังไม่เสร็จในที่เดียวกันและกำหนดห่างกันไม่เกิน 7 วัน → ไปเที่ยวเดียวได้ */
  function together(rows, near) {
    var o = {}, out = []; rows.forEach(function (x) { var p = placeOf(x); if (x.open === true && x.due && p) (o[p] = o[p] || []).push(x); });
    Object.keys(o).forEach(function (p) { var g = []; o[p].sort(function (a, b) { return a.due - b.due; }).concat(null).forEach(function (x) { if (x && (!g.length || x.due - g[0].due <= (near || 7) * DAY)) { g.push(x); return; } if (g.length > 1) out.push({ k: p, r: g }); g = [x]; }); });
    return out.sort(function (a, b) { return b.r.length - a.r.length; });
  }
  /* งานตรวจตามกฎหมาย/สอบเทียบ: หนึ่งแถวต่อเครื่องต่อรายการ ใช้งานที่ยังเปิดก่อน ไม่งั้นวันตรวจครั้งถัดไปล่าสุด */
  function inspections(rows) {
    var o = {}; rows.forEach(function (x) {
      if (!x.law && !x.next) return; var k = (x.eqno || x.t) + '|' + x.law, d = x.open === true ? x.due || x.next : x.next, p = o[k]; if (!d) return;
      if (!p || (x.open === true) !== (p.x.open === true) ? !p || x.open === true : x.open === true ? d < p.d : d > p.d) o[k] = { x: x, d: d };
    });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return a.d - b.d; });
  }

  /* ── โครงการ ── */
  function kindOf(s) { return !s ? 'task' : /งวด|milestone|payment|invoice|วางบิล/i.test(s) ? 'bill' : /ซื้อ|purchas|material|สั่งของ/i.test(s) ? 'buy' : /เพิ่มลด|change|variation/i.test(s) ? 'cr' : /งานแก้|defect|punch|snag/i.test(s) ? 'def' : /เดินทาง|trip|travel/i.test(s) ? 'trip' : /เอกสาร|ใบอนุญาต|document|permit|insurance|ประกัน/i.test(s) ? 'doc' : 'task'; }
  /* ถ่วงน้ำหนักด้วยมูลค่างาน (ไม่มีมูลค่า = เฉลี่ยเท่ากัน) */
  function wavg(r, f) { r = r.filter(function (x) { return f(x) != null; }); var w = sum(r, function (x) { return x.w; }); return w ? sum(r, function (x) { return x.w * f(x); }) / w : avg(r, f); }
  function plus(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function gapDays(a, b) { return Math.round((dayStart(a) - dayStart(b)) / DAY); }
  /* คาดวันเสร็จ (fe): เริ่มได้หลังงานก่อนหน้าเสร็จ แล้วใช้เวลาตามส่วนที่เหลือของระยะเวลาตามแผน · ไม่เร็วกว่ากำหนดเดิม */
  function schedule(rows, xt, now) {
    var by = {}, key = function (x, s) { return x.project + '|' + String(s).toLowerCase(); };
    rows.forEach(function (x) { by[key(x, x.id)] = x; if (!by[key(x, x.t)]) by[key(x, x.t)] = x; });
    var link = function (x) { x.pre = x.pn.map(function (s) { return by[key(x, s)]; }).filter(function (q) { return q && q !== x; }); }; rows.forEach(link); xt.forEach(link);
    var run = {}; function fe(x) {
      if (x.fe !== undefined) return x.fe; if (run[x.i]) return x.due; run[x.i] = 1;
      var pr = x.pre.map(fe).filter(Boolean), last = pr.length ? plus(new Date(Math.max.apply(null, pr)), 1) : null, r = x.due;
      if (x.open === false) r = x.end || x.due;
      else if (x.due) {
        var st = x.start || x.due, len = gapDays(x.due, st) + 1, go = new Date(Math.max(+st, last ? +last : 0, x.act || st < now ? +dayStart(now) : 0));
        r = plus(go, Math.max(1, Math.ceil(len * (1 - (x.act || 0) / 100))) - 1); if (x.act == null && !last) r = x.due < now ? dayStart(now) : x.due; if (r < x.due) r = x.due;
      }
      return x.fe = r || null;
    }
    rows.forEach(fe);
    rows.forEach(function (x) { x.pl = x.plan != null ? x.plan : x.start && x.due ? 100 * Math.max(0, Math.min(1, (gapDays(now, x.start) + 1) / Math.max(1, gapDays(x.due, x.start) + 1))) : null; x.post = []; });
    rows.forEach(function (x) { x.pre.forEach(function (p) { p.post.push(x); }); });
    rows.forEach(function (x) { var s = {}, q = [x], n = -1, c; while ((c = q.pop())) { if (s[c.i]) continue; s[c.i] = 1; n++; q = q.concat(c.post); } x.nx = n; });
  }
  function projects(rows) {
    var o = {}; rows.forEach(function (x) { (o[x.project] = o[x.project] || []).push(x); });
    return Object.keys(o).map(function (k) {
      var r = o[k], mx = function (f) { var a = r.map(function (x) { return x[f]; }).filter(Boolean); return a.length ? new Date(Math.max.apply(null, a)) : null; }, p = { n: k, r: r, cdue: mx('cdue'), end: mx('cdue') || mx('due'), fe: mx('fe'), act: wavg(r, function (x) { return x.act; }), pl: wavg(r, function (x) { return x.pl; }), w: sum(r, function (x) { return x.w; }), spent: sum(r, function (x) { return x.cost; }) };
      p.ev = sum(r, function (x) { return x.w * (x.act || 0) / 100; }); p.slip = p.end && p.fe ? gapDays(p.fe, p.end) : null; p.done = r.every(function (x) { return x.open === false; }); return p;
    });
  }
  /* งวดเงิน: paid รับเงินแล้ว · billed วางบิลแล้ว · can งานของงวดเสร็จแล้ว · wait ยังไม่ถึง */
  function billOf(x) { var s = x.st; if (!/ยังไม่|\bnot\b|unpaid/i.test(s)) { if (/จ่าย|รับเงิน|\bpaid\b|received/i.test(s)) return 'paid'; if (/วางบิล|billed|invoiced/i.test(s)) return 'billed'; } return x.pre.length && x.pre.every(function (q) { return q.open === false; }) ? 'can' : 'wait'; }

  /* ── กฎหมาย ── ชนิดแถวจากคอลัมน์ "ประเภทรายการ": case คดี · hear นัด · dl กำหนดยื่น · task งานที่ต้องทำ · bill บิล · exp ค่าใช้จ่าย · time ชั่วโมง · trip เดินทาง */
  /* ── ความเสี่ยง ── แถวย่อยผูกกับความเสี่ยงด้วยรหัส ไม่มีรหัสใช้ชื่อความเสี่ยง
     x.score = ก่อนมีมาตรการ, x.rs = หลังมีมาตรการ (null = ไฟล์ไม่บอก), x.acts/kris/evs = แถวย่อย, x.bare = ยังไม่มีมาตรการ (null = ไฟล์ไม่มีข้อมูลเรื่องนี้) */
  function riskKind(s) { return /มาตรการ|แผน|งาน|action|task|treatment/i.test(s) ? 'act' : /สัญญาณ|ตัวชี้|เตือน|\bkri\b|indicator/i.test(s) ? 'kri' : /เหตุ|event|incident|loss/i.test(s) ? 'ev' : 'risk'; }
  function riskLink(m) {
    var by = {}, nm = {}, low = function (s) { return String(s).toLowerCase(); }, top = 0;
    m.xt = m.rows.filter(function (x) { return x.kd !== 'risk'; }); m.rows = m.rows.filter(function (x) { return x.kd === 'risk'; }); if (!m.rows.length) { m.rows = m.xt; m.xt = []; }
    m.rows.forEach(function (x) { x.acts = []; x.kris = []; x.evs = []; if (!x.nid && !by[low(x.id)]) by[low(x.id)] = x; if (!nm[low(x.t)]) nm[low(x.t)] = x; top = Math.max(top, num(x.rraw) || 0); });
    m.xt.forEach(function (x) { var r = x.nid ? nm[low(x.rn)] : by[low(x.id)]; if (!r) return; x.of = r; x.who = x.who || r.who; r[{ act: 'acts', kri: 'kris', ev: 'evs' }[x.kd]].push(x); });
    var plan = !!m.roles.mit || m.xt.some(function (x) { return x.kd === 'act'; });
    m.rows.forEach(function (x) {
      x.bare = plan ? !x.mit && !x.acts.length : null; var n = num(x.rraw);
      /* ช่อง "คงเหลือ" ที่ทั้งคอลัมน์ไม่เกิน 5 บอกไม่ได้ว่าเป็นคะแนนหรือระดับ จึงไม่เอามาเทียบ */
      x.rs = x.rsev && x.rlike ? x.rsev * x.rlike : n != null ? top > 5 ? n : null : level5(x.rraw) ? level5(x.rraw) * 5 : null;
    });
  }
  /* เกณฑ์ระดับ (rv.rk): hi = เริ่มสูง, md = เริ่มปานกลาง */
  function riskLevels(m, k) { m.hi = m.ctx.hi = k && k.hi || 15; m.md = k && k.md || 6; }
  /* การทบทวนที่ผู้ใช้จด (rv.rr): { รหัสหรือชื่อความเสี่ยง: [{ d วันที่, a 1 = ให้คะแนนหลังมีมาตรการ, s รุนแรง, l โอกาส, z คะแนนใหม่ (ว่าง = เท่าเดิม), p คะแนนก่อนทบทวน, n เหตุผล, nx ทบทวนครั้งหน้า, f คะแนนในไฟล์ตอนนั้น, fr วันทบทวนในไฟล์ตอนนั้น }] } เรียงเก่า→ใหม่
     ไฟล์ยังเหมือนตอนที่จด = ใช้ค่าที่จด · ไฟล์เปลี่ยนแล้ว = ใช้ค่าไฟล์ ประวัติยังอยู่ · x.pts = คะแนนทุกครั้ง, x.dz = เปลี่ยนจากครั้งก่อนเท่าไร (null = ยังไม่มีให้เทียบ) */
  function riskKey(x) { return x.nid ? x.t : x.id; }
  function riskNow(x) { return x.rs != null ? x.rs : x.score; }
  function riskReviews(m, H) {
    H = H || {}; var R = m.roles, key = function (a) { return a.map(function (k) { return R[k] && R[k].key; }).filter(Boolean); };
    m.rows.forEach(function (x) {
      if (x.kd !== 'risk') return; x.fk = [x.sev, x.like, x.rsev, x.rlike, x.score, x.rs].map(function (v) { return v || ''; }).join('-'); x.fr = x.review ? isoDay(x.review) : ''; x.hist = H[riskKey(x)] || []; x.pts = null; x.dz = null; x.ov = []; var z = x.hist.filter(function (e) { return e.z != null; }), last = x.hist[x.hist.length - 1];
      z.forEach(function (e) { if (e.f !== x.fk) return; if (e.a) { x.rsev = e.s; x.rlike = e.l; x.rs = e.z; } else { x.sev = e.s; x.like = e.l; x.score = e.z; } x.ov = x.ov.concat(key(e.a ? ['rsev', 'rlike', 'resid'] : ['sev', 'like', 'level'])); });
      if (last && last.fr === x.fr) { x.review = date(last.nx); x.ov = x.ov.concat(key(['review'])); }
      if (!z.length) return; x.pts = (z[0].p != null ? [{ z: z[0].p }] : []).concat(z.map(function (e) { return { d: e.d, z: e.z }; })); var c = riskNow(x), n = x.pts.length; if (c && c !== x.pts[n - 1].z) { x.pts.push({ z: c }); n++; } if (n > 1) x.dz = x.pts[n - 1].z - x.pts[n - 2].z;
    });
  }
  /* ── ความปลอดภัย ── ชนิดแถวจากคอลัมน์ "ประเภทรายการ": inc เหตุการณ์ · act งานแก้ไข · chk ผลตรวจ · exp อบรม/ใบรับรองที่มีวันหมดอายุ · hrs ชั่วโมงทำงานของเดือน
     x.tier 3 หยุดงาน/เสียชีวิต, 2 รักษาโดยแพทย์, 1 ปฐมพยาบาล, 0 เกือบเกิดเหตุ, null ไฟล์ไม่บอก · งานแก้ไขผูกกับเหตุการณ์ด้วยเลขที่ */
  /* "ไม่หยุดงาน" มีคำว่า "หยุดงาน" อยู่ข้างใน ต้องเอาออกก่อนดูระดับ */
  function safeTier(s) {
    s = s.toLowerCase().replace(/ไม่(ถึงขั้น|ถึงกับ|ต้อง)?หยุดงาน|(non?|without)[ -]lost[ -]?time/g, '');
    return /lost ?-?time|\blti\b|fatal|หยุดงาน|เสียชีวิต/.test(s) ? 3 : /medical|รักษาโดยแพทย์|พบแพทย์/.test(s) ? 2 : /first ?-?aid|ปฐมพยาบาล/.test(s) ? 1 : /near ?-?miss|เกือบ/.test(s) ? 0 : null;
  }
  function safeKind(s) { return /ชั่วโมง|hours/i.test(s) ? 'hrs' : /อบรม|ใบรับรอง|ใบอนุญาต|หมดอายุ|training|certif|licen[cs]e|permit/i.test(s) ? 'exp' : /แก้ไข|มาตรการ|ป้องกัน|action|\bcapa\b/i.test(s) ? 'act' : /ตรวจ|inspect|audit|checklist/i.test(s) ? 'chk' : 'inc'; }
  function safeLink(m) {
    var by = {}, low = function (s) { return String(s).toLowerCase(); };
    m.xt = m.rows.filter(function (x) { return x.kd !== 'inc'; }); m.rows = m.rows.filter(function (x) { return x.kd === 'inc'; }); if (!m.rows.length) m.rows = m.xt;
    m.rows.forEach(function (x) { x.acts = []; if (x.kd === 'inc' && !x.nid && !by[low(x.id)]) by[low(x.id)] = x; });
    m.xt.forEach(function (x) { var r = x.kd === 'act' && !x.nid && by[low(x.id)]; if (r) { x.of = r; r.acts.push(x); } });
    var plan = !!m.roles.fix || m.xt.some(function (x) { return x.of; }), due = m.xt.some(function (x) { return x.kd === 'act' && x.due; });
    m.rows.forEach(function (x) { x.hasDue = !!x.due || due; x.bare = x.kd === 'inc' && plan ? !x.fix && !x.acts.length : null; if (x.open == null && x.acts.length) x.open = x.acts.some(isOpen); });
  }
  /* ชื่อที่ผูกรูปและการปิดงานไว้กับแถว · แถวที่แจ้งจากในเว็บมี __ev ของตัวเอง แก้ข้อความแล้วรูปไม่หลุด */
  function safeKey(x) { return x.raw.__ev ? 'ev|' + x.raw.__ev : [x.kd, x.nid ? '' : x.id, x.t, x.d ? +dayStart(x.d) : ''].join('|'); }
  /* ปิดจากในเว็บ (rv.client.ev[..].c = วันที่แก้เสร็จ): ไฟล์ยังบอกว่าเปิด = ใช้ที่ปิดในเว็บ · อยู่นอกตารางจึงไม่หายตอนอัปเดตด้วยไฟล์ใหม่ */
  function safeClose(m, ev) {
    m.rows.concat(m.xt).forEach(function (x) { var e = ev && (x.kd === 'inc' || x.kd === 'act') && ev[safeKey(x)]; if (e && e.c && x.open !== false) { x.open = false; x.end = date(e.c); x.web = true; } });
    m.rows.forEach(function (x) { if (x.kd === 'inc' && !x.st && !x.web && !x.end && x.acts.length) x.open = x.acts.some(isOpen); });
  }
  /* งานแก้ไขทั้งหมด: แถวงานแก้ไข + เหตุการณ์ที่ไม่มีแถวงานแก้ไขแต่รู้ว่าปิดหรือยัง */
  function safeActs(rows, xt) { return (xt || []).filter(function (x) { return x.kd === 'act'; }).concat(rows.filter(function (x) { return x.kd === 'inc' && !x.acts.length && x.open != null && (x.due || x.end || x.open || x.fix); })); }
  function safeLate(rows, xt, now) { var a = safeActs(rows, xt); if (!xt) rows.forEach(function (x) { a = a.concat(x.acts || []); }); return a.filter(function (x) { return overdue(x, now); }); }
  /* อัตราต่อชั่วโมงทำงาน 12 เดือนล่าสุดที่มีชั่วโมง · นับเหตุเฉพาะเดือนที่มีชั่วโมง ไม่งั้นอัตราสูงเกินจริง
     อัตรา = จำนวน × base ÷ ชั่วโมงทำงาน (base 1,000,000 ตามที่ใช้ในไทย/ILO, 200,000 ตาม OSHA) · p = 12 เดือนก่อนหน้า มีเมื่อชั่วโมงครบ 12 เดือน */
  function safeRates(rows, xt, base, now) {
    var h = {}, ks; xt.forEach(function (x) { if (x.kd === 'hrs' && x.hrs > 0 && x.d && x.d <= now) h[mi(x.d)] = (h[mi(x.d)] || 0) + x.hrs; }); ks = Object.keys(h).map(Number).sort(function (a, b) { return b - a; }); if (!ks.length) return null;
    var M1 = function (k) { var r = rows.filter(function (x) { return x.kd === 'inc' && x.d && x.d <= now && mi(x.d) === k; }); return { d: new Date(Math.floor(k / 12), k % 12, 1), h: h[k], l: r.filter(function (x) { return x.tier === 3; }).length, r: r.filter(function (x) { return x.tier >= 2; }).length, days: sum(r, function (x) { return x.lost; }) }; };
    var F = function (a) { var t = { n: a.length }; ['h', 'l', 'r', 'days'].forEach(function (k) { t[k] = sum(a, function (q) { return q[k]; }); }); ['l', 'r', 'days'].forEach(function (k) { t[k + 'r'] = t[k] * base / t.h; }); return t; };
    var a = ks.filter(function (k) { return k > ks[0] - 12; }).map(M1), b = ks.filter(function (k) { return k <= ks[0] - 12 && k > ks[0] - 24; }).map(M1), o = F(a); o.m = a; o.p = a.length === 12 && b.length === 12 ? F(b) : null; return o;
  }
  /* ของที่มีวันหมดอายุ: ชื่อเดียวกันคนเดียวกันต่ออายุแล้ว = ดูใบล่าสุด */
  function safeExp(xt) { var g = {}; xt.forEach(function (x) { if (x.kd !== 'exp' || !x.exp) return; var k = x.t + '|' + (x.per || x.who || x.dept); if (!g[k] || g[k].exp < x.exp) g[k] = x; }); return Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return a.exp - b.exp; }); }
  /* ── บุคคล ── ชนิดแถวจากคอลัมน์ "ประเภทรายการ": emp พนักงาน · lv การลา · tr อบรม · doc เอกสารที่มีวันหมดอายุ · job ตำแหน่งว่าง · plan อัตราที่อนุมัติของแผนก
     แถวย่อยผูกกับพนักงานด้วยรหัส ไม่มีรหัสใช้ชื่อ */
  function hrKind(s) { return /ตำแหน่งว่าง|รับสมัคร|สรรหา|vacan|recruit|opening/i.test(s) ? 'job' : /อัตรา|headcount|manpower/i.test(s) ? 'plan' : /ลาออก|resign/i.test(s) ? 'emp' : /ลา|leave|absen/i.test(s) ? 'lv' : /อบรม|training|course/i.test(s) ? 'tr' : /ใบ|เอกสาร|วีซ่า|visa|permit|certif|licen[cs]e|document/i.test(s) ? 'doc' : 'emp'; }
  function trained(s) { return !s ? null : RX_DONE.test(s) && !/ยังไม่|not |incomplete/i.test(s) || /^(?!.*(ไม่ผ่าน|not )).*(pass|ผ่าน|สำเร็จ)/i.test(s); }
  /* ทำงานอยู่ ณ วันนั้น · ออกแล้วแต่ไม่มีวันที่ = ไม่นับเลย (ไม่รู้ว่าออกเมื่อไร) */
  function hrIn(x, d) { return x.kd === 'emp' && (!x.start || x.start <= d) && !(x.gone && (!x.end || x.end <= d)); }
  function hrLink(m) {
    var by = {}, nm = {}, low = function (s) { return String(s).toLowerCase(); };
    m.xt = m.rows.filter(function (x) { return x.kd !== 'emp'; }); m.rows = m.rows.filter(function (x) { return x.kd === 'emp'; }); if (!m.rows.length) { m.rows = m.xt; }
    m.rows.forEach(function (x) { x.subs = []; if (x.kd !== 'emp') return; if (!x.nid) by[low(x.id)] = x; if (x.nm) nm[low(x.nm)] = x; });
    m.xt.forEach(function (x) { var r = /lv|tr|doc/.test(x.kd) && (!x.nid && by[low(x.id)] || x.nm && nm[low(x.nm)]); if (!r || r === x) return; x.of = r; r.subs.push(x); x.t = r.t; x.dept = x.dept || r.dept; });
    m.xt = m.xt.filter(function (x) { return !x.no; });
  }
  /* อัตราลาออก 12 เดือนล่าสุด = คนที่ออก ÷ จำนวนพนักงานเฉลี่ย (เฉลี่ยยอด ณ ต้นช่วงและสิ้นทุกเดือน 13 จุด) · ต้องมีข้อมูลย้อนครบ 12 เดือนและไฟล์มีวันที่ลาออก ไม่งั้นไม่คำนวณ */
  function hrTurn(rows, now, back) {
    var e = back ? new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59) : now, s = new Date(e.getFullYear() - 1, e.getMonth(), e.getDate(), 23, 59, 59), first = Infinity, h = 0;
    rows.forEach(function (x) { if (x.start) first = Math.min(first, +x.start); }); if (first > s || !rows.some(function (x) { return x.end; })) return null;
    for (var i = 0; i <= 12; i++) h += rows.filter(function (x) { return hrIn(x, i === 12 ? e : new Date(s.getFullYear(), s.getMonth() + i, s.getDate(), 23, 59, 59)); }).length;
    var out = rows.filter(function (x) { return x.end && x.end > s && x.end <= e; }); h /= 13;
    return h ? { n: out.length, avg: h, r: 100 * out.length / h, out: out, early: out.filter(function (x) { return x.start && x.end - x.start < 365 * DAY; }).length } : null;
  }
  /* วันที่ต้องตัดสินใจหรือต่ออายุ เฉพาะคนที่ยังทำงานอยู่ · ครบทดลองงานที่ผ่านไปแล้วนับเมื่อสถานะยังเป็นทดลองงานเท่านั้น · เอกสารชื่อเดียวกันของคนเดียวกันดูใบล่าสุด */
  function hrDue(rows, xt, now) {
    var a = [], g = {}, on = function (x) { return !x.gone || x.end && x.end > now; };
    rows.forEach(function (x) { if (x.kd !== 'emp' || !on(x)) return; if (x.prob && (x.onprob || dayEnd(x.prob) >= now)) a.push({ k: 'prob', d: x.prob, x: x }); if (x.cend) a.push({ k: 'cend', d: x.cend, x: x }); });
    xt.forEach(function (x) { if (!x.exp || x.kd !== 'tr' && x.kd !== 'doc' || x.of && !on(x.of)) return; var k = x.item + '|' + (x.of ? x.of.i : x.nm || x.dept); if (!g[k] || g[k].d < x.exp) g[k] = { k: 'exp', d: x.exp, x: x }; });
    return a.concat(Object.keys(g).map(function (k) { return g[k]; }).filter(function (q) { return !q.x.drop; })).sort(function (p, q) { return p.d - q.d; });
  }
  function hrDays(x, off) { var n = 0; for (var q = dayStart(x.d); q <= x.to; q = plus(q, 1)) if (!off(q)) n++; return n; }
  /* วันหยุดของบริษัท: H = {no: วันหยุดราชการที่บริษัทไม่หยุด ('12-10' หรือ '2026-3-3'), add: {'2026-12-28': ชื่อ}, sat: 1 = ทำงานวันเสาร์} */
  function hrOff(H, fix, lunar) {
    H = H || {}; var no = H.no || {}, add = H.add || {}, k = function (d) { return (d.getMonth() + 1) + '-' + d.getDate(); }, set = function (d) { return fix[k(d)] && !no[k(d)]; };
    return function (d) {
      var w = d.getDay(), y = d.getFullYear() + '-' + k(d); if (!w || w === 6 && !H.sat || add[isoDay(d)] != null || lunar[y] && !no[y] || set(d)) return true;
      return w === 1 && !!(set(plus(d, -1)) || !H.sat && set(plus(d, -2)));   // ชดเชยวันจันทร์
    };
  }
  /* สิ่งที่กดในเว็บ (rv.hw, อยู่นอกตารางจึงไม่หายตอนอัปเดตด้วยไฟล์ใหม่): W.lv[key] = {s:'ok'|'no', d, n} ใช้ขณะไฟล์ยังบอกว่ารออนุมัติ
     W.due[key] = [{d วันที่กด, r:'pass'|'ext'|'no', nx วันใหม่หรือวันสุดท้าย, fr วันในไฟล์ตอนกด, n}] ใช้ขณะวันในไฟล์ยังเป็น fr ไม่งั้นยึดไฟล์ */
  function hrKey(x, k) { var p = x.of || x, w = p.nid ? 'n|' + (p.nm || p.dept) : p.id; return k === 'lv' ? [w, x.ltype, x.d ? isoDay(x.d) : ''].join('|') : k + '|' + w + (k === 'exp' ? '|' + x.item : ''); }
  function hrWeb(m, W, off) {
    W = W || {}; var R = m.roles, hide = function (x, r) { x.ov = (x.ov || []).concat(R[r] ? R[r].key : []); };
    function due(x, k) {
      var H = (W.due || {})[hrKey(x, k)] || [], fr = x[k] ? isoDay(x[k]) : '', e; x.fr[k] = fr; if (k === 'exp') H = H.filter(function (q) { return q.fr === fr; });
      x.hist = x.hist.concat(H.map(function (q) { return { k: k, e: q }; })); e = H[H.length - 1]; if (!e || e.fr !== fr) return; hide(x, k); x.web = e;
      if (e.r === 'ext') x[k] = date(e.nx); else if (e.r === 'pass') { x.prob = null; x.onprob = false; hide(x, 'status'); } else if (k === 'exp') x.drop = 1; else { x.prob = x.cend = null; x.onprob = false; if (!x.end) { x.end = date(e.nx); x.gone = true; x.why = x.why || e.n || ''; } }
    }
    m.rows.concat(m.xt).forEach(function (x) {
      x.hist = []; x.fr = {}; if (x.kd === 'emp') { due(x, 'prob'); due(x, 'cend'); } if (x.exp && (x.kd === 'tr' || x.kd === 'doc')) due(x, 'exp'); if (x.kd !== 'lv') return;
      if (x.auto) x.days = hrDays(x, off); var e = x.wait && (W.lv || {})[hrKey(x, 'lv')]; if (e) { x.wait = false; x.no = e.s === 'no'; x.web = e; hide(x, 'status'); }
    });
    m.kpis = m.spec.kpis.filter(function (k) { return !k.on || k.on(m.rows); });
  }
  /* อัตราที่อนุมัติเทียบคนจริงต่อแผนก */
  function hrGap(rows, xt, now) { var g = {}, o = []; xt.forEach(function (x) { if (x.kd === 'plan' && x.n != null && x.dept) { if (!g[x.dept]) o.push(g[x.dept] = { k: x.dept, n: 0 }); g[x.dept].n += x.n; } }); o.forEach(function (q) { q.v = rows.filter(function (x) { return x.dept === q.k && hrIn(x, now); }).length; q.z = q.v - q.n; }); return o.sort(function (a, b) { return a.z - b.z; }); }

  /* ── รายรับ-รายจ่าย ── */
  var MOVE = /^(โอน|โอนเงิน|transfer)$|ระหว่างบัญชี|โอนย้าย|between accounts|internal transfer/i,
    RX_UNPAID = /ยังไม่|ค้าง|รอ|บางส่วน|เกินกำหนด|เลยกำหนด|unpaid|pending|overdue|outstanding|partial|not |\bopen\b|\bdue\b/i, RX_PAID = /paid|received|settled|clear|complet|done|จ่ายแล้ว|ชำระแล้ว|รับแล้ว|โอนแล้ว|เรียบร้อย|เสร็จ|ครบ/i;
  /* จ่ายหรือยัง: ดูสถานะก่อน แล้ววันที่ชำระ แล้ววันครบกำหนดที่ยังมาไม่ถึง · ไม่มีข้อมูลเลย = จ่ายแล้ว */
  function unpaid(x, g) {
    if (RX_UNPAID.test(x.st)) return true; if (RX_PAID.test(x.st) || x.end) return false;
    return !!x.due && (!!g.has('end') || dayEnd(x.due) > g.now);
  }
  function inMonth(r, d) { var k = mi(d); return r.filter(function (x) { return x.d && mi(x.d) === k; }); }
  /* งบต่อหมวด: own = { หมวด: บาทต่อเดือน } ที่ผู้ใช้ตั้ง ชนะค่าในไฟล์ · whole = งบในไฟล์เป็นงบของทั้งช่วง ไม่ใช่ต่อเดือน
     งบในไฟล์ใช้ค่าของเดือนนั้น ไม่มีใช้เดือนล่าสุดก่อนหน้า ไม่มีอีกใช้เดือนแรกที่มี */
  function finBudget(rows, d, own, whole) {
    own = own || {}; var o = {}, end = d && new Date(d.getFullYear(), d.getMonth() + 1, 1); rows.forEach(function (x) { var c = x.dim.cat; if (c) (o[c] = o[c] || []).push(x); }); Object.keys(own).forEach(function (c) { if (!o[c]) o[c] = []; });
    return Object.keys(o).map(function (c) {
      var r = o[c], b = r.filter(function (x) { return x.budget > 0; }), use = whole || !d ? r : inMonth(r, d), lim = null, w = !!whole && !own[c];
      if (own[c] > 0) { lim = own[c]; use = d ? inMonth(r, d) : r; } else if (b.length) {
        if (!whole && d) { var t = b.filter(function (x) { return x.d; }).sort(function (p, q) { return p.d - q.d; }), p = t.filter(function (x) { return x.d < end; }), k = p.length ? p[p.length - 1] : t[0]; if (k) b = inMonth(b, k.d); }
        lim = Math.max.apply(null, b.map(function (x) { return x.budget; }));
      } else if (whole) use = d ? inMonth(r, d) : r;
      return { k: c, r: use, v: sum(use, function (x) { return x.exp; }), lim: lim, whole: w && lim != null };
    }).filter(function (q) { return q.lim != null || q.v; }).sort(function (p, q) { return (q.lim ? q.v / q.lim : -1) - (p.lim ? p.v / p.lim : -1) || q.v - p.v; });
  }
  /* งบทั้งปี y = รวมงบของทุกเดือน · q = แต่ละไตรมาส {v ใช้, l งบ, a เดือนแรก} · ข้อมูลไม่ได้เริ่มตั้งแต่ต้นปี = null เพราะยอดใช้จะต่ำกว่าจริง */
  function finYear(m, rows, y, own) {
    var a = y * 12 - (m.y0 || 0), Q = [0, 1, 2, 3].map(function (i) { return { v: 0, l: 0, a: a + i * 3 }; }); if (!m.dated || a < mi(m.first) || a > mi(m.last)) return null;
    for (var i = 0; i < 12; i++) finBudget(rows, dt(a + i), own, false).forEach(function (b) { if (b.lim == null) return; var z = Q[Math.floor(i / 3)]; z.v += b.v; z.l += b.lim; });
    var l = sum(Q, function (z) { return z.l; }); return l ? { y: y, a: a, v: sum(Q, function (z) { return z.v; }), l: l, q: Q } : null;
  }
  /* เดือนนี้เทียบค่าเฉลี่ยของเดือนก่อนหน้า (ไม่เกิน 6 เดือน) ต่อหมวด · n = จำนวนเดือนที่เอามาเฉลี่ย */
  function finChange(m, rows, d) {
    var e = mi(d), n = Math.min(6, e - mi(m.first)); if (n < 1) return { n: 0, a: [] };
    return { n: n, a: group(rows, 'cat', function (r) { return [sum(r.filter(function (x) { return x.d && mi(x.d) === e; }), function (x) { return x.exp; }), sum(r.filter(function (x) { return x.d && mi(x.d) < e && mi(x.d) >= e - n; }), function (x) { return x.exp; }) / n]; }).map(function (q) { return { k: q.k, v: q.v[0], p: q.v[1], z: q.v[0] - q.v[1] }; }).filter(function (q) { return q.v || q.p; }).sort(function (a, b) { return b.z - a.z; }) };
  }
  /* จ่ายประจำ: ชื่อเดียวกัน เดือนละครั้ง ติดกันอย่างน้อย 3 เดือน ยอดไม่ต่างจากค่ากลางเกิน 20% และครั้งล่าสุดไม่เก่ากว่าเดือนก่อน · ups = ครั้งล่าสุดต่างจากครั้งก่อน */
  function finRegular(m, rows) {
    var o = {}; rows.forEach(function (x) { if (x.exp && x.d && x.t !== x.id) { var k = x.t.toLowerCase(); (o[k] = o[k] || []).push(x); } });
    return Object.keys(o).map(function (k) {
      var r = o[k].sort(function (a, b) { return a.d - b.d; }), t = r.slice(-3), v = r.map(function (x) { return x.exp; }).sort(function (a, b) { return a - b; }), md = v[v.length >> 1], l = r[r.length - 1];
      if (r.length < 3 || r.some(function (x, i) { return i && mi(x.d) === mi(r[i - 1].d); }) || mi(t[2].d) - mi(t[0].d) !== 2 || mi(m.last) - mi(l.d) > 1 || v[v.length - 1] - md > .2 * md || md - v[0] > .2 * md) return null;
      return { k: l.t, x: l, v: l.exp, n: r.length, ups: l.exp - r[r.length - 2].exp };
    }).filter(Boolean).sort(function (a, b) { return b.v - a.v; });
  }
  /* เงินในบัญชี: ยอดคงเหลือของแถวล่าสุดของแต่ละบัญชี (วันเดียวกันใช้แถวล่างกว่า) ณ วันที่ at */
  function finAccounts(rows, at) {
    var o = {}; rows.forEach(function (x) { if (x.bal == null || x.open === true || !x.d || at && x.d > at) return; var k = x.dim.acc || '', p = o[k]; if (!p || x.d >= p.x.d) o[k] = { k: k, v: x.bal, x: x }; });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.v - a.v; });
  }

  /* งานที่ต้องทำ: แถวมาตรการ + ความเสี่ยงที่ไม่มีแถวมาตรการแต่บอกวันครบกำหนดหรือความคืบหน้า */
  function riskActs(rows, xt) { return xt.filter(function (x) { return x.kd === 'act'; }).concat(rows.filter(function (x) { return x.kd === 'risk' && !x.acts.length && (x.due || x.prog != null); })); }
  /* สัญญาณเตือนตัวเดียวกันหลายวัน: ใช้ค่าล่าสุด p = ค่าก่อนหน้า · s 2 เกินที่รับได้, 1 เฝ้าระวัง, 0 ปกติ, null ไม่มีเกณฑ์ · ค่าที่รับได้ต่ำกว่าค่าเฝ้าระวัง = ยิ่งต่ำยิ่งแย่ */
  function riskKris(xt) {
    var g = {}, o = []; xt.forEach(function (x) { if (x.kd !== 'kri' || x.v == null) return; var k = (x.of ? x.of.i : '') + '|' + x.t; if (!g[k]) o.push(g[k] = []); g[k].push(x); });
    return o.map(function (a) {
      a.sort(function (p, q) { return (p.d || 0) - (q.d || 0); }); var x = a[a.length - 1], dn = x.lim != null && x.warn != null && x.lim < x.warn, over = function (v, t) { return t != null && (dn ? v < t : v > t); };
      return { x: x, p: a.length > 1 ? a[a.length - 2].v : null, dn: dn, s: x.lim == null && x.warn == null ? null : over(x.v, x.lim) ? 2 : x.warn != null && (dn ? x.v <= x.warn : x.v >= x.warn) ? 1 : 0 };
    }).sort(function (a, b) { return (b.s == null ? -1 : b.s) - (a.s == null ? -1 : a.s); });
  }
  /* เหตุผลที่ต้องดู [รหัส, 2 ด่วน | 1 ควรดู, จำนวน] */
  function riskWatch(m, x) {
    var o = [], now = m.now, k = riskKris(x.kris), late = riskActs([x], x.acts).filter(function (a) { return a.open !== false && a.due && dayEnd(a.due) < now; }).map(function (a) { return gapDays(now, a.due); }), n = function (s) { return k.filter(function (q) { return q.s === s; }).length; };
    if (x.open === false) return o;
    if (n(2)) o.push(['kri', 2, n(2)]); if (late.length) o.push(['late', 2, Math.max.apply(null, late)]); if (x.bare) o.push(['bare', x.score >= m.hi ? 2 : 1, 0]);
    if (x.dz > 0) o.push(['up', riskNow(x) >= m.hi ? 2 : 1, x.dz]);
    if (x.review && x.review < dayStart(now)) o.push(['rev', 1, gapDays(now, x.review)]); if (x.rs >= m.hi) o.push(['still', 1, x.rs]); if (n(1)) o.push(['warn', 1, n(1)]);
    return o.sort(function (a, b) { return b[1] - a[1]; });
  }

  function lawKind(s) {
    return !s ? 'case' : /เดินทาง|trip|travel/i.test(s) ? 'trip' : /ค่า|expense|disburse|\bfees?\b|\bcosts?\b/i.test(s) ? 'exp' : /บิล|แจ้งหนี้|เก็บเงิน|invoice|\bbill/i.test(s) ? 'bill' : /ชั่วโมง|เวลา|\btime\b|\bhours?\b/i.test(s) ? 'time' :
      /ยื่น|อายุความ|deadline|filing|limitation/i.test(s) ? 'dl' : /นัด|ศาล|hearing|court|trial/i.test(s) ? 'hear' : /กำหนด|\bdue\b/i.test(s) ? 'dl' : /คดี|\bcase\b|matter/i.test(s) ? 'case' : 'task';
  }
  /* ผูกแถวย่อยเข้ากับคดีด้วยเลขคดี · แถวย่อยละเอียดกว่า จึงใช้แทนยอดในแถวคดี ไม่บวกซ้ำ
     x.dates = [{ k ชนิด, d วันที่, x แถว, c คดี, done, late, next }] · x.due = วันที่ต้องทำที่ใกล้สุด (นัดที่ผ่านแล้วไม่ใช่เลยกำหนด) */
  function lawLink(m) {
    var by = {}, key = function (x) { return x.id.toLowerCase(); }, now = m.now, dl = m.roles.due && !/นัด|court|hearing/i.test(m.roles.due.label);
    m.xt = m.rows.filter(function (x) { return x.kd !== 'case'; }); m.rows = m.rows.filter(function (x) { return x.kd === 'case'; });
    m.rows.forEach(function (c) { c.kids = []; if (!by[key(c)]) by[key(c)] = c; });
    m.xt.forEach(function (x) {
      if (x.nid) return; var c = by[key(x)];
      if (!c) m.rows.push(c = by[key(x)] = { i: x.i, key: x.key, raw: x.raw, kd: 'case', id: x.id, t: [x.id, x.client].filter(Boolean).join(' · '), st: '', open: null, who: x.who, client: x.client, dim: x.dim, d: null, kids: [] }); // ไฟล์มีแต่แถวย่อยของคดีนี้
      x.of = c; x.who = x.who || c.who; x.site = x.court = x.court || c.court || ''; c.kids.push(x);
    });
    m.xt.forEach(function (x) { if (x.kd !== 'bill') return; if (x.open === false && x.got == null) x.got = x.billed; x.left = x.open === false ? 0 : Math.max(0, (x.billed || 0) - (x.got || 0)); if (x.billed && !x.left) x.open = false; });
    m.rows.forEach(function (c) {
      var up = function (f, a) { a = a.filter(function (x) { return x[f] != null; }); if (a.length) c[f] = sum(a, function (x) { return x[f]; }); }, bl = c.bills = c.kids.filter(function (x) { return x.kd === 'bill'; }), live = c.open !== false, D = c.dates = [];
      ['hours', 'exp', 'wip'].forEach(function (f) { up(f, c.kids); }); if (bl.length) { c.billed = c.got = null; up('billed', bl); up('got', bl); }
      c.owe = bl.length ? sum(bl, function (x) { return x.left; }) : c.billed != null && m.roles.got ? Math.max(0, c.billed - (c.got || 0)) : null;
      c.used = c.billed == null && c.wip == null ? null : (c.billed || 0) + (c.wip || 0); c.over = c.budget > 0 && c.used != null ? 100 * c.used / c.budget : null;
      c.kids.forEach(function (x) { if (x.due && /^(hear|dl|task)$/.test(x.kd) && (live || x.open && x.kd !== 'hear')) D.push({ k: x.kd, d: x.due, x: x, done: !x.open }); });
      if (live && c.due && !D.some(function (q) { return +dayStart(q.d) === +dayStart(c.due); })) D.push({ k: dl ? 'dl' : 'hear', d: c.due, x: c, done: !dl && c.due < dayStart(now) });
      /* ฟ้องแล้วหรือเป็นฝ่ายจำเลย อายุความไม่ใช่กำหนดที่ต้องระวังอีก */
      var sued = c.filed && c.filed <= now || /defendant|จำเลย/i.test(c.dim.role || '') || (c.steps || []).some(function (q) { return q.done && /ยื่น(คำ)?ฟ้อง|^filing\b|file (the )?(complaint|plaint|claim)/i.test(q.s.l); });
      if (live && c.lim && !sued) D.push({ k: 'lim', d: c.lim, x: c, done: false });
      lawSettle(c, now);
    });
    m.lawDated = m.rows.some(function (c) { return c.dates.length; });
  }
  function lawSettle(c, now) {
    c.dates.forEach(function (q) { q.c = c; q.next = !q.done && q.d >= dayStart(now); q.late = !q.done && !q.next; }); c.dates.sort(function (a, b) { return a.d - b.d; });
    var o = c.dates.filter(function (q) { return !q.done; })[0]; c.due = o ? o.d : null;
  }
  /* สิ่งที่จดไว้ของแต่ละนัด (rv.hr): { คีย์: { c เลขคดี, k, t ชื่อนัด, d วันที่, rm ห้อง, it[] ของที่ต้องเตรียม, ok{} ที่พร้อมแล้ว,
       r ผล ok|post|deal, o ศาลสั่งว่า, n ต้องทำต่อ, nd ภายใน, dn ทำแล้ว, nx วันเวลานัดถัดไป, nt นัดเพื่อ, show ออกฉบับลูกค้า } }
     คีย์ผูกกับเลขคดี+วันที่+ชื่อนัด ไม่ใช่เลขแถว อัปเดตไฟล์ใหม่แล้วยังอยู่ · งาน/นัดที่จดเพิ่มเป็นแถว x.nt (i ติดลบ) · ไฟล์มีนัดวันเดียวกันแล้ว = ใช้ของไฟล์ ไม่ซ้ำ */
  function lawId(c) { return c.nid ? c.t : c.id; }
  function isoDay(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function lawNotes(m, H) {
    var by = {}, now = m.now, n = 0; H = H || {}; m.rows.forEach(function (c) { by[lawId(c)] = by[lawId(c)] || c; c.notes = []; });
    m.rows.forEach(function (c) { c.dates.forEach(function (q) { q.nk = [lawId(c), q.k, isoDay(q.d), q.x === c ? '' : q.x.t].join('|'); }); });
    Object.keys(H).forEach(function (k) {
      var e = H[k], c = by[e.c]; if (!c) return; c.notes.push([k, e]);
      /* ไฟล์เลื่อนวันนัดก่อนถึงวัน: ของที่เตรียมไว้ตามไปวันใหม่ */
      if (e.r || k.slice(-3) === '|>n' || !e.d || date(e.d) < dayStart(now) || c.dates.some(function (q) { return q.nk === k; })) return;
      var to = c.dates.filter(function (q) { return q.k === e.k && !q.done && (q.x === c ? '' : q.x.t) === e.t && !H[q.nk]; }); if (to.length === 1) to[0].nk = k;
    });
    m.rows.forEach(function (c) {
      if (c.open !== false) c.notes.forEach(function (p) {
        var e = p[1], add = function (k, t, d, nk, done) { var x = { i: -(++n), key: nk, raw: {}, nt: p[0], kd: k, id: c.id, t: t, st: '', open: !done, due: d, d: d, of: c, who: c.who, client: c.client, dim: c.dim, court: c.court, site: c.court, room: '', priv: !e.show }; m.xt.push(x); c.kids.push(x); c.dates.push({ k: k, d: d, x: x, done: !!done, nk: nk }); };
        var nd = date(e.nd), nx = date(e.nx), same = nx && c.dates.filter(function (q) { return q.k === 'hear' && +dayStart(q.d) === +dayStart(nx); })[0];
        if (e.n && nd && !c.dates.some(function (q) { return q.x.t === e.n && +dayStart(q.d) === +dayStart(nd); })) add('task', e.n, nd, p[0] + '|>t', e.dn);
        if (same) { if (H[p[0] + '|>n'] && !H[same.nk]) same.nk = p[0] + '|>n'; } else if (nx) add('hear', e.nt || '', nx, p[0] + '|>n', nx < dayStart(now));
      });
      c.dates.forEach(function (q) { q.e = H[q.nk] || {}; if (q.k === 'hear' && q.e.r) { q.done = true; if (q.x !== c) q.x.open = false; } }); lawSettle(c, now);
      c.notes.sort(function (a, b) { return a[1].d < b[1].d ? 1 : -1; });
    });
    m.lawDated = m.rows.some(function (c) { return c.dates.length; });
  }
  function lawDates(rows) { return [].concat.apply([], rows.map(function (c) { return c.dates; })).sort(function (a, b) { return a.d - b.d; }); }
  /* คดีที่ต้องดู: [ชนิดเหตุ, ระดับ 2 แดง 1 เหลือง, ตัวเลข] เรียงจากหนักสุด · บอกเฉพาะเรื่องที่ไฟล์มีข้อมูล */
  function lawWatch(m, c) {
    var a = [], now = m.now, lt = c.dates.filter(function (q) { return q.late; }), bd = c.bills.filter(function (x) { return x.left > 0 && x.due && gapDays(x.due, now) < 0; }), live = c.open !== false;
    if (lt.length) a.push(['miss', 2, gapDays(now, lt[0].d)]);
    if (live && c.late > 0) a.push(['plan', 2, c.late]);
    if (live && c.over > 100) a.push(['over', 2, c.over - 100]);
    if (bd.length) a.push(['owe', 2, sum(bd, function (x) { return x.left; })]);
    if (live && c.trust != null && c.trust <= 0) a.push(['trust', 1, c.trust]);
    if (live && c.over > 80 && c.over <= 100) a.push(['near', 1, c.over]);
    if (c.open === true && m.lawDated && !c.due) a.push(['quiet', 1, 0]);
    return a;
  }
  /* อายุหนี้ของบิลที่ยังไม่รับเงินครบ นับจากวันครบกำหนด */
  function aging(bills, now) {
    var o = [0, 0, 0, 0, 0, 0]; bills.forEach(function (x) { if (!(x.left > 0)) return; if (!x.due) { o[5] += x.left; return; } var n = gapDays(now, x.due); o[n <= 0 ? 0 : n <= 30 ? 1 : n <= 60 ? 2 : n <= 90 ? 3 : 4] += x.left; }); return o;
  }
  /* เวลาจริงเฉลี่ยของแต่ละขั้นเทียบแผน: นับเฉพาะขั้นที่รู้ทั้งวันเสร็จของขั้นก่อนหน้าและของขั้นนี้ */
  function stepTimes(m, rows) {
    var o = {}; rows.forEach(function (x) { (x.steps || []).forEach(function (q, i) { var p = i ? x.steps[i - 1].done && x.steps[i - 1].d : x.start, n = q.done && p ? gapDays(q.d, p) : -1; if (n >= 0) (o[q.s.n] = o[q.s.n] || []).push([n, q.plan]); }); });
    return m.stages.filter(function (s) { return o[s.n]; }).map(function (s) { return { s: s, n: o[s.n].length, avg: avg(o[s.n], function (q) { return q[0]; }), plan: avg(o[s.n], function (q) { return q[1]; }) }; });
  }

  /* ค่าปรับ SLA ต่องาน: เวลาที่เกินมากสุดข้อเดียว · u = job ต่อครั้ง | hour ต่อชั่วโมง | day ต่อวัน (เศษปัดขึ้น) · dh = ชั่วโมงของหนึ่งวันตามสัญญา */
  function fine(x, sla, now, rate, u, dh) {
    var o = Math.max.apply(null, [0].concat(slaOf(x, sla, now).map(function (q) { return q.used - q.target; }))); if (o <= 0 || !rate) return 0;
    return rate * (u === 'hour' ? Math.ceil(o) : u === 'day' ? Math.ceil(o / (dh || 24)) : 1);
  }
  /* คลังอะไหล่: ค่าล่าสุดของแต่ละรายการ · low = ถึงจุดที่ต้องสั่ง */
  function stockOf(rows) {
    var o = {}; rows.forEach(function (x) { if (!x.part || x.stock == null) return; var p = o[x.part]; if (!p || (x.d || 0) >= (p.x.d || 0)) o[x.part] = { x: x, k: x.part, n: x.stock, min: x.smin != null ? x.smin : p ? p.min : null }; });
    return Object.keys(o).map(function (k) { var p = o[k]; p.low = p.min != null && p.n <= p.min; return p; }).sort(function (a, b) { return (b.low - a.low) || (a.n - (a.min || 0)) - (b.n - (b.min || 0)); });
  }
  /* ใบรับรองช่าง: ใบที่หมดช้าสุดของแต่ละคน+ชื่อใบ */
  function certs(rows) { var o = {}; rows.forEach(function (x) { if (!x.who || !x.cexp) return; var k = x.who + '|' + x.cert; if (!o[k] || x.cexp > o[k].d) o[k] = { who: x.who, c: x.cert, d: x.cexp }; }); return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return a.d - b.d; }); }

  return { srcList: srcList, srcVal: srcVal, srcUnit: srcUnit, srcRound: srcRound, srcSame: srcSame, srcFind: srcFind, srcVals: srcVals, orgAll: orgAll, orgDep: orgDep, orgSolo: orgSolo, orgMatch: orgMatch, snap: snap, fixDates: fixDates, kpMonth: kpMonth, kpList: kpList, kpAt: kpAt, kpMode: kpMode, kpYear: kpYear, kpSet: kpSet, kpNow: kpNow, kpScore: kpScore, kpDue: kpDue, kpTurn: kpTurn, yrOf: yrOf, yPer: yPer, perOk: perOk, finYear: finYear, itRank: itRank, itKey: itKey, itWeb: itWeb, hrOff: hrOff, hrDays: hrDays, hrKey: hrKey, hrWeb: hrWeb, isoDay: isoDay, trained: trained, hrIn: hrIn, hrTurn: hrTurn, hrDue: hrDue, hrGap: hrGap, safeTier: safeTier, safeKey: safeKey, safeClose: safeClose, safeActs: safeActs, safeLate: safeLate, safeRates: safeRates, safeExp: safeExp, finBudget: finBudget, finChange: finChange, finRegular: finRegular, finAccounts: finAccounts, riskKey: riskKey, riskNow: riskNow, riskReviews: riskReviews, riskLevels: riskLevels, riskActs: riskActs, riskKris: riskKris, riskWatch: riskWatch, lawNotes: lawNotes, lawId: lawId, lawDates: lawDates, lawWatch: lawWatch, aging: aging, stepTimes: stepTimes, projects: projects, billOf: billOf, gapDays: gapDays, plus: plus, fine: fine, stockOf: stockOf, certs: certs, wavg: wavg, workHours: workHours, addWork: addWork, clock: clock, slaAlerts: slaAlerts, units: units, trips: trips, together: together, inspections: inspections, placeOf: placeOf, SPEC: SPEC, ORDER: ORDER, detect: detect, matchRoles: matchRoles, build: build, range: range, inRange: inRange, value: value, buckets: buckets, group: group, defaultPer: defaultPer, overdue: overdue, pmOnTime: pmOnTime, openOf: openOf, slaOf: slaOf, slaTarget: slaTarget, date: date, num: num, sum: sum, avg: avg, dayStart: dayStart, dayEnd: dayEnd, DAY: DAY, HOUR: HOUR };
});
