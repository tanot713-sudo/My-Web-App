/* report-dashboard.org.js — แดชบอร์ดผังองค์กรของ "นำเสนอรายงาน" (window.ReportOrg)
   หมวด: ผัง · ทีม · โครงสร้าง · รายชื่อ (og/ot/os/ol) · การผูกหัวหน้า ชั้น คนทำแทน และจับคู่ชื่อไฟล์รูปอยู่ใน report-dashboard.model.js (org*)
   state.rv.og = { ph{คีย์คน: รูปย่อ 192px}, dep{คีย์คน: คีย์คนทำแทน} } · rv.ogr = คนบนสุดที่กำลังดู · rv.ogo = {คีย์: กางอยู่ (จอแคบ)} */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, L = K.L, esc = K.esc, num = K.num, tag = K.tag, scr = K.scr, pill = w.ReportMnt.pill;
  function rows() { return K.m().rows; }
  function all() { return K.memo().all; }
  function rv() { return K.rv(); }
  function og() { return rv().og || {}; }
  function put(k) { var o = rv().og = rv().og || {}; return o[k] = o[k] || {}; }
  function ph(x) { return (og().ph || {})[x.ky]; }
  function real(a) { return a.filter(function (x) { return !x.vac; }); }
  function people(x) { return real(M.orgAll(x)).length; }
  function nm(x) { return x.vac ? L('ตำแหน่งว่าง', 'Vacant') : esc(x.t); }
  function pos(x) { return esc(x.who) || nm(x); }
  function sub(x) { return x.who ? nm(x) : esc(x.dim.team); }
  function ppl(n) { return num(n) + L(' คน', n === 1 ? ' person' : ' people'); }
  /* สีประจำทีม · คนบนสุดที่ไม่มีใครร่วมทีม = เทา */
  function teams() { return K.uniq(rows().map(function (x) { return x.dim.team; })).filter(function (t) { return rows().some(function (x) { return x.dim.team === t && x !== K.m().top[0]; }); }); }
  function col(x) { var i = teams().indexOf(x.dim.team); return 'ogc' + (i < 0 ? 0 : i % 5 + 1); }
  function av(x, c, p) { p = p === false ? '' : ph(x); return '<i class="og-a ' + col(x) + (c || '') + '" aria-hidden="true">' + (x.vac ? K.ic('plus') : p ? '<img src="' + esc(p) + '" alt="">' : esc(x.t.replace(/^(นางสาว|นาย|นาง|คุณ)\s*/, '').replace(/^[เแโใไ]/, '').charAt(0))) + '</i>'; }
  function li(x, b, s, e) { return '<button type="button" class="rv-li list-row' + (x.vac ? ' vac' : '') + '" data-row="' + x.i + '">' + av(x) + '<span class="grow"><b>' + b + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</span>' + (e || '') + '</button>'; }
  function mgrs(a) { return real(a).map(function (x) { return { x: x, n: real(x.sub).length }; }).filter(function (q) { return q.n; }).sort(function (p, q) { return q.n - p.n; }); }

  function secs() {
    var S = []; if (K.m().top.length) S.push(['og', L('ผัง', 'Chart')]); if (teams().length > 1) S.push(['ot', L('ทีม', 'Teams')]);
    if (K.m().top.length) S.push(['os', L('โครงสร้าง', 'Structure')]); S.push(['ol', L('รายชื่อ', 'Directory')]); return S;
  }
  function bar(sec) { return sec !== 'og' && sec !== 'ol' ? '' : '<div class="rc-bar rc-ed">' + (sec === 'og' ? '<button type="button" class="btn" data-a="ogq">' + K.ic('search') + L('หาคน', 'Find a person') + '</button>' : '') + '<button type="button" class="btn" data-a="ogph">' + K.ic('camera') + L('แนบรูป', 'Add photos') + '</button></div>'; }

  /* ── ผัง ── */
  function node(x, big, on) { var n = people(x); return '<button type="button" class="og-n ' + (big ? 'tile big ' : 'list-row ') + col(x) + (x.vac ? ' vac' : '') + (on[x.i] ? '' : ' off') + '" data-row="' + x.i + '">' + av(x) + '<span><b>' + pos(x) + '</b><small>' + sub(x) + '</small></span>' + (n ? '<em>' + num(n) + '</em>' : '') + '</button>'; }
  function tree(r, on) {
    return '<div class="og-t"><div class="og-r">' + node(r, 1, on) + '</div><div class="og-c' + (r.sub.length > 6 ? ' many' : r.sub.length > 3 ? ' mid' : '') + '" style="--n:' + r.sub.length + '">' + r.sub.map(function (h) {
      return '<div class="og-k ' + col(h) + '">' + node(h, 1, on) + (h.sub.length ? '<div class="og-l' + (h.sub.length > 9 ? ' rv-x' : '') + '">' + h.sub.map(function (y) { return node(y, 0, on); }).join('') + '</div>' : '') + '</div>'; }).join('') + '</div></div>';
  }
  function fold(x, l, on) {
    var o = !l || (rv().ogo || {})[x.ky] || rows().length <= 15, n = people(x);
    return '<div class="og-m"><div class="og-mr' + (x.vac ? ' vac' : '') + (on[x.i] ? '' : ' off') + '"><button type="button" class="og-x list-row" data-row="' + x.i + '">' + av(x) + '<span><b>' + pos(x) + '</b><small>' + sub(x) + '</small></span></button>' + (x.sub.length && l && rows().length > 15 ? '<button type="button" class="btn ghost sm og-o" data-a="ogo" data-val="' + esc(x.ky) + '" aria-expanded="' + !!o + '">' + ppl(n) + K.ic(o ? 'chevron-up' : 'chevron-down') + '</button>' : '') + '</div>' +
      (x.sub.length && o ? '<div class="og-s">' + x.sub.map(function (y) { return fold(y, l + 1, on); }).join('') + '</div>' : '') + '</div>';
  }
  function why(q) { return { dup: L('รหัสซ้ำกับคนอื่น', 'Duplicate ID'), two: L('หัวหน้าชื่อซ้ำกันหลายคน: ', 'Several people share the manager name: ') + esc(q[2]), miss: L('ไม่พบหัวหน้าในไฟล์: ', 'Manager not in the file: ') + esc(q[2]), loop: L('หัวหน้าวนกลับมาที่ตัวเอง', 'Reporting line loops back'), gone: L('ลาออกแล้วแต่ยังมีลูกทีม: ', 'Left but still has a team: ') + esc(q[2]), none: L('ไม่ได้ระบุหัวหน้า', 'No manager listed') }[q[1]]; }
  function root() { return rv().ogr && rows().filter(function (x) { return x.ky === rv().ogr && x.sub.length; })[0] || null; }
  K.SEC.og = function () {
    var on = {}, a = all(), r = root(), T = r ? [r] : K.m().top, p = [], u = r, B = K.m().bad, v = a.filter(function (x) { return x.vac; }).length; a.forEach(function (x) { on[x.i] = 1; }); while (u) { p.unshift(u); u = u.up; }
    return K.strip([[L('พนักงาน', 'Employees'), num(real(a).length), L('คน', '')], [L('หัวหน้า', 'Managers'), num(mgrs(a).length), L('คน', '')], v && [L('ตำแหน่งว่าง', 'Vacancies'), num(v), L('ตำแหน่ง', ''), '', 'bad'], [L('ลำดับชั้น', 'Levels'), num(Math.max.apply(null, rows().map(function (x) { return x.lv; }))), L('ชั้น', '')]]) +
      (B.length ? '<details class="disclosure og-bad"><summary><b>' + L('ข้อมูลที่ต้องแก้ในไฟล์', 'To fix in the file') + '</b> ' + pill('warn', ppl(B.length)) + '</summary><div class="disclosure-body">' + scr(B.map(function (q) { return li(q[0], q[0].vac ? pos(q[0]) : esc(q[0].t), why(q)); })) + '</div></details>' : '') +
      K.grid([[12, r ? '<nav class="rv-crumb"><button type="button" data-a="ogr" data-val="">' + L('ทั้งองค์กร', 'Everyone') + '</button>' + p.map(function (x) { return K.ic('chevron-right') + (x === r ? '<b>' + pos(x) + '</b>' : '<button type="button" data-a="ogr" data-val="' + esc(x.ky) + '">' + pos(x) + '</button>'); }).join('') + '</nav>' : L('ผังองค์กร', 'Org chart'),
        '<div class="og-w">' + T.map(function (t) { return tree(t, on); }).join('') + '</div><div class="og-mw">' + T.map(function (t) { return fold(t, 0, on); }).join('') + '</div>']]);
  };

  /* ── ทีม ── */
  function lead(t) { return real(rows()).filter(function (x) { return x.dim.team === t && x.sub.length; }).sort(function (a, b) { return a.lv - b.lv || people(b) - people(a); })[0]; }
  K.SEC.ot = function () {
    var y = K.m().now.getFullYear(), a = all(), T = teams().filter(function (t) { return a.some(function (x) { return x.dim.team === t; }); }); if (!T.length) return K.none(L('ไม่มีข้อมูลตามตัวกรอง', 'Nothing matches the filter'));
    return K.grid(T.map(function (t) {
      var r = a.filter(function (x) { return x.dim.team === t; }), P = real(r), v = r.length - P.length, h = lead(t), n = P.filter(function (x) { return x.start && x.start.getFullYear() === y; }).length;
      return [4, '<span class="og-dot ' + col(r[0]) + '"></span>' + esc(t), '<div class="og-h"><b>' + num(P.length) + '<small>' + L(' คน', '') + '</small></b>' + (v ? pill('err', L('ว่าง ', 'Vacant ') + num(v)) : '') + (n ? pill('', L('เข้าใหม่ปีนี้ ', 'New this year ') + num(n)) : '') + '</div>' + (h ? li(h, esc(h.t), esc(h.who)) : '') +
        '<div class="og-b">' + scr(K.per1(P.filter(function (x) { return x !== h; }), function (x) { return x.who; }).map(function (q) { return '<div><span>' + esc(q.k) + '</span><b>' + num(q.r.length) + '</b></div>'; }), 6) + '</div>'];
    }));
  };

  /* ── โครงสร้าง ── */
  K.SEC.os = function () {
    var a = all(), G = mgrs(a), mx = G.length ? G[0].n : 0, s = M.orgSolo(K.m(), a, og().dep), V = a.filter(function (x) { return x.vac; }), lv = {}, dp = real(a).filter(function (x) { return M.orgDep(K.m(), og().dep, x); });
    real(a).forEach(function (x) { if (x.up || x.sub.length) lv[x.lv] = (lv[x.lv] || 0) + 1; }); var ks = Object.keys(lv), lm = Math.max.apply(null, ks.map(function (k) { return lv[k]; }).concat(1));
    return K.strip([G.length && [L('ลูกทีมต่อหัวหน้า', 'Team size per manager'), num(M.sum(G, function (q) { return q.n; }) / G.length, 1), L('คน', ''), L('เฉลี่ย', 'average')], G.length && [L('ดูแลมากที่สุด', 'Largest team'), num(mx), L('คน', ''), esc(G[0].x.t)], [L('ยังไม่มีคนทำแทน', 'No stand-in'), num(s.length), L('ตำแหน่ง', ''), '', s.length ? 'bad' : '']]) + K.grid([
      G.length && [7, L('หัวหน้าแต่ละคนดูแลกี่คน', 'People managed') + tag(G.length), '<div class="og-sp">' + scr(G.map(function (q) { return '<button type="button" class="og-q list-row ' + col(q.x) + '" data-row="' + q.x.i + '"><span><b>' + esc(q.x.t) + '</b><small>' + esc(q.x.who) + '</small></span><i aria-hidden="true">' + (mx > 24 ? '<s style="width:' + (100 * q.n / mx).toFixed(1) + '%"></s>' : Array(q.n + 1).join('<u></u>')) + '</i><b>' + num(q.n) + '</b></button>'; }), 9) + '</div>'],
      ks.length && [5, L('จำนวนคนแต่ละชั้น', 'People per level'), '<div class="og-py">' + ks.map(function (k) { return '<div><span>' + L('ชั้น ', 'Level ') + k + '</span><i style="width:' + Math.max(9, 100 * lv[k] / lm).toFixed(1) + '%">' + num(lv[k]) + '</i></div>'; }).join('') + '</div>'],
      s.length && [6, L('ขาดคนนี้แล้วไม่มีคนทำแทน', 'No one to cover') + tag(s.length), scr(s.map(function (x) { return li(x, esc(x.t), [esc(x.who), esc(x.dim.team)].filter(Boolean).join(' · ')); }))],
      dp.length && [6, L('คนทำแทนที่เลือกไว้', 'Stand-ins') + tag(dp.length), scr(dp.map(function (x) { return li(x, esc(x.t), L('แทนโดย ', 'Covered by ') + esc(M.orgDep(K.m(), og().dep, x).t)); }))],
      V.length && [6, L('ตำแหน่งว่าง', 'Vacancies') + tag(V.length), scr(V.map(function (x) { return li(x, pos(x), [esc(x.dim.team), x.up && !x.up.vac ? L('ขึ้นกับ ', 'Reports to ') + esc(x.up.t) : ''].filter(Boolean).join(' · ')); }))]
    ].filter(Boolean));
  };

  /* ── รายชื่อ ── */
  function tel(x) { return x.tel ? '<a class="btn ghost icon" href="tel:' + esc(x.tel.replace(/[^\d+]/g, '')) + '" aria-label="' + L('โทรหา ', 'Call ') + esc(x.t) + '">' + K.ic('phone') + '</a>' : ''; }
  K.SEC.ol = function () {
    var P = real(all()), T = teams().filter(function (t) { return P.some(function (x) { return x.dim.team === t; }); }), o = P.filter(function (x) { return T.indexOf(x.dim.team) < 0; }), G = T.map(function (t) { return [t, P.filter(function (x) { return x.dim.team === t; })]; }); if (T.length < 2) G = [['', P]]; else if (o.length) G.unshift([K.uniq(o.map(function (x) { return x.dim.team; })).join(', ') || L('ไม่ระบุทีม', 'No team'), o]);
    return '<input class="input og-f rc-ed" id="ogFind" type="search" autocomplete="off" aria-label="' + L('หาคน', 'Find a person') + '" placeholder="' + L('ชื่อ ตำแหน่ง ทีม หรือเบอร์โทร', 'Name, position, team or phone') + '">' + K.grid(G.map(function (g) { return [G.length > 1 ? 6 : 12, (g[0] ? '<span class="og-dot ' + col(g[1][0]) + '"></span>' + esc(g[0]) : L('รายชื่อ', 'Directory')) + tag(g[1].length), scr(g[1].map(function (x) { return '<div class="og-pr" data-q="' + esc([x.t, x.nick, x.who, x.dim.team, x.nid ? '' : x.id, x.tel, x.tel.replace(/\D/g, '')].join(' ').toLowerCase()) + '">' + li(x, esc(x.t), esc(x.who)) + tel(x) + '</div>'; }), G.length > 1 ? 5 : 12)]; })) + '<p class="rv-none" id="ogNone" hidden>' + L('ไม่พบคนนี้', 'No one found') + '</p>';
  };
  function sync() {
    var f = document.getElementById('ogFind'); if (!f) return;
    f.oninput = function () {
      var s = f.value.trim().toLowerCase().split(/\s+/), n = 0;
      document.querySelectorAll('#rdView .rv-c').forEach(function (c) { var k = 0; c.querySelectorAll('.og-pr').forEach(function (r) { var t = r.getAttribute('data-q'), h = s.every(function (p) { return t.indexOf(p) >= 0; }); r.hidden = !h; if (h) k++; }); c.hidden = !k; n += k; }); document.getElementById('ogNone').hidden = !!n;
    };
  }

  /* ── รายละเอียดของคน (อยู่ในกล่อง detail กลาง) ── */
  function extra(x) {
    var p = [], u = x, y = !x.vac && x.start && x.start <= K.m().now ? (K.m().now - x.start) / M.DAY / 365.25 : null, d = M.orgDep(K.m(), og().dep, x);
    while (u) { p.unshift(u); u = u.up; }
    return '<div class="og-dh">' + av(x, ' xl') + '<div><b>' + pos(x) + '</b><small>' + [esc(x.dim.team), esc(x.dim.site)].filter(Boolean).join(' · ') + '</small></div></div>' +
      (x.tel || x.mail ? '<div class="og-ac">' + (x.tel ? '<a class="btn" href="tel:' + esc(x.tel.replace(/[^\d+]/g, '')) + '">' + K.ic('phone') + esc(x.tel) + '</a>' : '') + (x.mail ? '<a class="btn" href="mailto:' + esc(x.mail) + '">' + K.ic('mail') + L('อีเมล', 'Email') + '</a>' : '') + '</div>' : '') +
      K.kvl([y != null && [L('อายุงาน', 'Tenure'), y >= 1 ? num(y, 1) + L(' ปี', ' years') : num(y * 12) + L(' เดือน', ' months')], !x.vac && [L('คนทำแทน', 'Stand-in'), d ? esc(d.t) : L('ยังไม่ได้เลือก', 'Not chosen')]].filter(Boolean)) +
      (p.length > 1 ? '<h3 class="sub-head">' + L('สายบังคับบัญชา', 'Reporting line') + '</h3><ol class="og-ch">' + p.map(function (v) { return '<li class="' + col(v) + (v === x ? ' me' : '') + '"><b>' + pos(v) + '</b><small>' + nm(v) + '</small></li>'; }).join('') + '</ol>' : '') +
      (x.sub.length ? '<h3 class="sub-head">' + L('ลูกทีม ', 'Team ') + ppl(real(x.sub).length) + '</h3>' + scr(x.sub.map(function (v) { return li(v, v.vac ? pos(v) : esc(v.t), v.vac ? nm(v) : esc(v.who)); }), 4) : '');
  }
  function foot(d, x, show) {
    var add = function (c, i, t, f) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + c; b.innerHTML = K.ic(i) + t; b.onclick = f; d.querySelector('.dialog-foot').appendChild(b); };
    if (x.sub.length && x !== root() && (x.up || K.m().top.length > 1)) add('', 'network', L('ดูผังทีมนี้', 'View this team'), function () { d.close(); rv().ogr = x.ky; rv().sec = 'og'; K.changed(); });
    if (!x.vac) add('primary', 'pencil', L('แก้ไข', 'Edit'), function () { d.close(); edit(x, function () { var y = rows().filter(function (q) { return q.i === x.i; })[0]; if (y) show(y); }); });
  }
  function opts(v, no) { return '<option value="">' + L('ยังไม่เลือก', 'Not chosen') + '</option>' + real(rows()).filter(function (y) { return y !== no; }).sort(function (a, b) { return a.t.localeCompare(b.t, 'th'); }).map(function (y) { return '<option value="' + esc(y.ky) + '"' + (y.ky === v ? ' selected' : '') + '>' + esc(y.t + (y.who ? ' · ' + y.who : '')) + '</option>'; }).join(''); }
  function edit(x, then) {
    var F = w.ReportClient.form(K.app()), o = { p: ph(x) }, d0 = M.orgDep(K.m(), og().dep, x);
    F.dlg(esc(x.t), F.photo('p', L('รูป', 'Photo'), o.p) + '<div class="field"><label for="rc-dep">' + L('คนทำแทน', 'Stand-in') + '</label><select class="select" id="rc-dep">' + opts(d0 && d0.ky, x) + '</select></div>', function (d) {
      var P = put('ph'), D = put('dep'), v = F.val(d, 'dep'); if (o.p) P[x.ky] = o.p; else delete P[x.ky]; if (v) D[x.ky] = v; else delete D[x.ky]; setTimeout(then, 0);
    }, function (d) { F.wirePhotos(d, o, 0, '', face); });
  }

  /* ── รูปพนักงาน ── ตัดเป็นสี่เหลี่ยมจัตุรัสแล้วย่อ 192px (~10 KB ต่อคน) รูปแนวตั้งเอาส่วนบนเพราะหน้าคนอยู่บน
     ไม่อ้างอะไรนอกฟังก์ชัน เพราะฝังตัวมันเองลงในไฟล์ที่ส่งลูกค้าด้วย */
  function face(f) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(f), i = new Image(); i.onerror = function () { URL.revokeObjectURL(u); no(); };
      i.onload = function () { var a = i.naturalWidth, b = i.naturalHeight, s = Math.min(a, b), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 192; g.fillStyle = 'white'; g.fillRect(0, 0, 192, 192); g.drawImage(i, (a - s) / 2, (b - s) * .15, s, s, 0, 0, 192, 192); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .82)); }; i.src = u;
    });
  }
  /* เลือกหลายรูปพร้อมกัน: ชื่อไฟล์ตรงกับรหัสหรือชื่อ = ผูกให้ ที่เหลือเลือกคนเอง */
  function photos() {
    var f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = true; f.id = 'ogFiles'; f.hidden = true; document.body.appendChild(f);
    f.oncancel = function () { f.remove(); };
    f.onchange = function () {
      var A = [].slice.call(f.files), P = real(rows()).map(function (x) { return [x.ky, x.nid ? '' : x.id, x.t, x.nick]; }), bad = 0; f.remove(); if (!A.length) return;
      Promise.all(A.map(function (q) { return face(q).then(function (u) { return { u: u, n: q.name, k: M.orgMatch(q.name, P) }; }, function () { bad++; return null; }); })).then(function (R) {
        R = R.filter(Boolean).sort(function (a, b) { return !!a.k - !!b.k; }); if (bad) w.tanotToast(L('เปิดไม่ได้ ' + num(bad) + ' รูป ลองไฟล์ JPG หรือ PNG', num(bad) + ' images could not be opened. Try JPG or PNG.'), 'err'); if (!R.length) return;
        var F = w.ReportClient.form(K.app()), un = R.filter(function (q) { return !q.k; }).length;
        F.dlg(L('แนบรูป ', 'Add photos ') + num(R.length) + (un ? ' ' + pill('warn', L('ต้องเลือกคน ', 'Choose a person for ') + num(un)) : ''), R.map(function (q, i) { return '<div class="og-pk"><img src="' + q.u + '" alt=""><div class="field"><label class="rv-cut" for="rc-w' + i + '">' + esc(q.n) + '</label><select class="select" id="rc-w' + i + '">' + opts(q.k) + '</select></div></div>'; }).join(''), function (d) {
          var V = R.map(function (q, i) { return F.val(d, 'w' + i); }), two = V.filter(function (v, i) { return v && V.indexOf(v) !== i; })[0]; if (two) return L('เลือกคนซ้ำกัน: ', 'Chosen twice: ') + rows().filter(function (x) { return x.ky === two; })[0].t;
          var n = 0, H = put('ph'); V.forEach(function (v, i) { if (v) { H[v] = R[i].u; n++; } }); if (!n) return L('เลือกคนอย่างน้อยหนึ่งรูป', 'Choose a person for at least one photo'); w.tanotToast(L('แนบแล้ว ' + num(n) + ' รูป', num(n) + ' photos added'), 'ok');
        });
      });
    };
    f.click();
  }
  function act(a, v) {
    if (a === 'ogph') { photos(); return true; }
    if (a === 'ogr') rv().ogr = v || null; else if (a === 'ogo') { var o = rv().ogo = rv().ogo || {}; o[v] = !o[v]; }
    else if (a === 'ogq') { rv().sec = 'ol'; K.changed(); var f = document.getElementById('ogFind'); if (f) f.focus(); return true; }
    else return false;
    K.changed(); return true;
  }

  /* ── ฉบับลูกค้า ── ผังแผ่นเดียว: ตำแหน่ง ชื่อ รูป เท่านั้น (ไม่มีเบอร์ อีเมล รหัส อายุงาน คนทำแทน และตำแหน่งที่ยังว่าง) · กรองทีมไว้ = ส่งเฉพาะสายของทีมนั้น */
  function client(add, C, btn) {
    var on = {}, names = C.names !== false, pic = names && C.pho !== false; all().forEach(function (x) { on[x.i] = 1; });
    var vis = function (x) { return on[x.i] && !x.vac || x.sub.some(vis); }, n1 = function (x) { return '<div class="og-n ' + col(x) + (x.sub.length ? ' big' : '') + '"' + (names && !x.vac ? ' data-nm="' + esc(x.t) + '"' : '') + '>' + (x.vac || !names ? '' : av(x, '', pic)) + '<span><b>' + pos(x) + '</b>' + (names && !x.vac && x.who ? '<small>' + nm(x) + '</small>' : '') + '</span></div>'; };
    var list = function (x) { var z = x.sub.filter(vis); return z.length ? '<div class="og-l">' + z.map(function (y) { return n1(y) + list(y); }).join('') + '</div>' : ''; };
    add('og', 12, '', K.m().top.filter(vis).map(function (t) { var z = t.sub.filter(vis); return '<div class="og-t"><div class="og-r">' + n1(t) + '</div><div class="og-c' + (z.length > 6 ? ' many' : z.length > 3 ? ' mid' : '') + '" style="--n:' + z.length + '">' + z.map(function (h) { return '<div class="og-k ' + col(h) + '">' + n1(h).replace('og-n ', 'og-n big ') + list(h) + '</div>'; }).join('') + '</div></div>'; }).join('') || K.none(L('ไฟล์นี้ไม่มีข้อมูลหัวหน้า จึงยังวาดผังไม่ได้', 'This file has no managers, so there is no chart to draw')), pic ? btn : '');
  }
  /* สคริปต์ในไฟล์ HTML ที่ส่งลูกค้า: ลูกค้าแตะคนเพื่อใส่รูป หรือเลือกหลายรูปพร้อมกัน แล้วบันทึกเป็นไฟล์ใหม่ที่มีรูปติดไปด้วย
     ปุ่มสร้างโดยสคริปต์เอง ที่ไหนไม่รันสคริปต์ (ตัวอย่างไฟล์ในแอปอีเมล/ไฟล์ของ iPhone) จึงเห็นเป็นผังเปล่าๆ ไม่มีปุ่มที่กดไม่ได้ */
  function live(face, match, T) {
    var N = [].slice.call(document.querySelectorAll('.og-n[data-nm]')), Q = [], one = null, dirty = false, bar = document.createElement('div'), inp = document.createElement('input'), msg, sv; if (!N.length) return;
    function btn(t, c, f) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + c; b.textContent = t; b.onclick = f; return b; }
    function set(n, u) { var i = n.querySelector('.og-a'), g = document.createElement('img'); g.src = u; g.alt = ''; i.textContent = ''; i.appendChild(g); dirty = true; sv.disabled = false; }
    function draw(t) {
      msg.textContent = ''; bar.classList.toggle('on', !!Q.length); if (!Q.length) { msg.textContent = t || ''; return; }
      var g = document.createElement('img'), s = document.createElement('span'); g.src = Q[0].u; g.alt = Q[0].n; s.textContent = T.who + (Q.length > 1 ? ' (' + Q.length + ')' : ''); msg.appendChild(g); msg.appendChild(s); msg.appendChild(btn(T.skip, ' ghost sm', function () { Q.shift(); draw(); }));
    }
    function pick(n) { if (Q.length) { set(n, Q.shift().u); draw(); return; } one = n; inp.multiple = false; inp.click(); }
    inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true; bar.className = 'og-ed'; msg = document.createElement('div'); msg.className = 'og-ms'; msg.setAttribute('role', 'status');
    sv = btn(T.save, ' primary', function () {
      var c = document.documentElement.cloneNode(true), a = document.createElement('a'); c.querySelector('.og-ed').remove(); [].forEach.call(c.querySelectorAll('.og-n[data-nm]'), function (n) { n.removeAttribute('role'); n.removeAttribute('tabindex'); });
      a.href = URL.createObjectURL(new Blob(['<!DOCTYPE html>' + c.outerHTML], { type: 'text/html' })); a.download = document.title + '.html'; document.body.appendChild(a); a.click(); a.remove(); dirty = false; draw(T.done);
    }); sv.disabled = true;
    bar.appendChild(btn(T.add, '', function () { one = null; inp.multiple = true; inp.click(); })); bar.appendChild(sv); bar.appendChild(msg); bar.appendChild(inp); document.body.insertBefore(bar, document.body.firstChild);
    N.forEach(function (n) { n.setAttribute('role', 'button'); n.tabIndex = 0; n.onclick = function () { pick(n); }; n.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n); } }; });
    inp.onchange = function () {
      var F = [].slice.call(inp.files), P = N.map(function (n, i) { return [String(i), '', n.getAttribute('data-nm'), '']; }), bad = 0, ok = 0, to = one; inp.value = '';
      Promise.all(F.map(function (f) { return face(f).then(function (u) { var k = to ? null : match(f.name, P); if (to) set(to, u); else if (k != null) set(N[+k], u); else { Q.push({ u: u, n: f.name }); return; } ok++; }, function () { bad++; }); })).then(function () { draw([ok ? T.ok + ' ' + ok : '', bad ? T.bad + ' ' + bad : ''].filter(Boolean).join(' · ')); });
    };
    window.addEventListener('beforeunload', function (e) { if (dirty) e.preventDefault(); });
  }
  function embed() {
    var T = { add: L('ใส่รูปหลายคน', 'Add several photos'), save: L('บันทึกไฟล์', 'Save file'), who: L('แตะคนที่เป็นเจ้าของรูปนี้', 'Tap the person in this photo'), skip: L('ข้าม', 'Skip'), ok: L('ใส่รูปแล้ว', 'Photos added:'), bad: L('เปิดไม่ได้', 'Could not open:'), done: L('บันทึกเป็นไฟล์ใหม่แล้ว', 'Saved as a new file') };
    return '<script>(' + live + ')(' + face + ',' + M.orgMatch + ',' + JSON.stringify(T).replace(/</g, '\\u003c') + ')<\/script>';
  }

  /* ── ไฟล์ตัวอย่างใน "แม่แบบไฟล์" ── */
  function sample(en) {
    var T = function (a, b) { return en ? b : a; }, y = new Date().getFullYear(), P = T(['ผลิต', 'ขาย', 'บริหาร'], ['Production', 'Sales', 'Management']), O = [T(['รหัสพนักงาน', 'ชื่อ', 'ชื่อเล่น', 'ตำแหน่ง', 'ระดับ', 'ทีม', 'สถานที่', 'วันที่เริ่มงาน', 'รหัสหัวหน้า', 'อีเมล', 'เบอร์โทร', 'สถานะ'], ['Employee ID', 'Full Name', 'Nickname', 'Position', 'Job Level', 'Team', 'Work Site', 'Start Date', 'Manager ID', 'Email', 'Phone', 'Status'])];
    [['ผู้จัดการทั่วไป', 'General manager', 2, '', 8], ['ผู้จัดการฝ่ายผลิต', 'Production manager', 0, 'E001', 6], ['ผู้จัดการฝ่ายขาย', 'Sales manager', 1, 'E001', 5], ['หัวหน้ากะ', 'Shift lead', 0, 'E002', 4], ['พนักงานผลิต', 'Operator', 0, 'E004', 2], ['พนักงานผลิต', 'Operator', 0, 'E004', 1], ['พนักงานขาย', 'Sales representative', 1, 'E003', 3], ['พนักงานขาย', 'Sales representative', 1, 'E003', 0, 1]].forEach(function (q, i) {
      O.push(['E00' + (i + 1), q[5] ? '' : T('พนักงาน ', 'Employee ') + (i + 1), '', T(q[0], q[1]), i ? i < 4 ? T('หัวหน้า', 'Lead') : T('พนักงาน', 'Staff') : T('บริหาร', 'Executive'), P[q[2]], T('สำนักงานใหญ่', 'Head office'), q[5] ? '' : new Date(y - q[4], i, 1), q[3], '', '', q[5] ? T('ว่าง', 'Vacant') : T('ทำงานอยู่', 'Active')]);
    });
    return O;
  }
  w.ReportOrg = { sample: sample, secs: secs, bar: bar, act: act, sync: sync, extra: extra, foot: foot, photos: photos, client: client, embed: embed };
})(window);
