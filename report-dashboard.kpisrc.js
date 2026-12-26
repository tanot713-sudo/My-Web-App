/* report-dashboard.kpisrc.js — ดึงผลตัวชี้วัดจากรายงานอื่นที่บันทึกไว้ในเครื่องนี้ (window.ReportKpiSrc) ใช้คู่กับ report-dashboard.kpi.js
   ตัวเลขมาจากโมเดลเดียวกับแดชบอร์ดของรายงานนั้น (ReportView.kit.model + ReportModel.src*) จึงตรงกันเสมอ
   rv.kp.s = {ตัวชี้วัด: {r รหัสรายงาน, n ชื่อรายงาน, t แบบรายงาน, i ตัวเลข, d+v นับเฉพาะ, f ตัวคูณหน่วย}}
   rv.kp.g = {เดือน: {ตัวชี้วัด: {v ค่าที่ดึงมาบันทึก, to ข้อมูลถึงวันที่ (เดือนยังไม่จบ)}}} — ใช้รู้ว่ารายงานต้นทางเปลี่ยน ห้ามแก้ผลเดิมเอง */
(function (w) {
  'use strict';
  var K = w.ReportView.kit, M = w.ReportModel, L = K.L, esc = K.esc, num = K.num;
  var C = { rv: null, a: [], all: null };
  function kp() { return K.rv().kp || {}; } function put(k) { var o = K.rv().kp = K.rv().kp || {}; return o[k] = o[k] || {}; }
  function links() { return kp().s || {}; }
  function cur() { var d = K.m().now; return d.getFullYear() * 12 + d.getMonth(); }
  function ml(k) { return K.bLabel({ u: 'm', from: new Date(Math.floor(k / 12), k % 12, 1) }); }
  /* อ่านรายงานทั้งหมดครั้งเดียวต่อการเปิดหนึ่งครั้ง (ระหว่างเปิดหน้านี้รายงานอื่นแก้ไม่ได้) */
  function load() {
    var rv = K.rv(); if (C.rv === rv && C.all) return C.all; var c = C = { rv: rv, a: [], all: null }, me = K.app().state.reportId;
    return c.all = K.app().reports().then(function (R) {
      R.forEach(function (r) {
        if (r.id === me || !r.columns || !r.rows) return;
        try { M.fixDates(r.columns, r.rows, r.rv, r.domainOverride || ''); var m = K.model(r, r.rv || {}); if (m.rows.length && !/kpidashboard|organizational/.test(m.tpl)) c.a.push({ id: r.id, n: r.name || r.fileName || '', m: m }); } catch (e) { console.warn('kpisrc', r.id, e); }
      });
      c.ok = true; return c.a;
    });
  }
  function src(l) { var r = l && C.a.filter(function (q) { return q.id === l.r && q.m.tpl === l.t; })[0]; return r ? { m: r.m, n: r.n, s: M.srcList(r.m).filter(function (s) { return s.id === l.i; })[0] } : null; }
  /* ผลของเดือน k จากรายงานที่เชื่อมไว้ · null = ไม่มี */
  function at(q, k) { var l = links()[q.k], r = src(l), z = r && r.s && M.srcVal(r.m, r.s, k, q.step, l.d, l.v); return z ? { v: M.srcRound(z.v * l.f), to: z.to, now: z.now } : null; }
  function what(l, s) { return esc(L(s.l)) + (l.d ? ' · ' + esc(l.v) : ''); }
  function until(z) { return (z.now ? L('ค่าวันนี้ ', 'As of ') + K.day(z.now, false) : z.to ? L('ถึง ', 'Up to ') + K.day(z.to, false) : '').replace(/ /g, '\u00a0'); }
  /* บรรทัดรองในหน้าใส่ผล */
  function note(q, k, z) { var l = links()[q.k]; return [esc((src(l) || l).n), !C.ok ? '' : !src(l) || !src(l).s ? L('ไม่พบในเครื่องนี้', 'Not found on this device') : z ? until(z) : L('ยังไม่มีข้อมูล ', 'No data for ') + ml(k)].filter(Boolean).join(' · '); }
  function got(q, k) { return ((kp().g || {})[k] || {})[q.k] || null; }
  function mark(q, k, z) { if (z) put('g')[k] = Object.assign(put('g')[k] || {}, (function (o) { o[q.k] = { v: z.v }; if (z.to || z.now) o[q.k].to = K.iso(z.to || z.now); return o; })({})); else if (got(q, k)) delete kp().g[k][q.k]; }
  /* ผลที่บันทึกตอนเดือนยังไม่จบ */
  function part(q, k) { var g = got(q, k), x = q.h[k], z; if (!g || !g.to || !x || !x.raw.__add || x.act !== g.v) return ''; if (C.ok && k !== cur() && (z = at(q, k)) && !z.to && z.v === g.v) return ''; return until({ to: M.date(g.to) }); }
  /* รายงานต้นทางเปลี่ยนหลังดึงผลมาแล้ว (ผลในไฟล์ชนะเสมอ จึงดูเฉพาะผลที่ใส่ในเว็บ) */
  function changes(A) {
    var o = []; if (!C.ok || C.rv !== K.rv()) return o;
    A.forEach(function (q) { if (links()[q.k]) Object.keys(kp().g || {}).forEach(function (k) { var g = got(q, +k), x = q.h[k], z = g && x && x.raw.__add && at(q, +k); if (z && !z.now && z.v !== g.v && z.v !== x.act) o.push({ q: q, k: +k, z: z, x: x }); }); });
    return o.sort(function (a, b) { return b.k - a.k; });
  }
  function settle(A, id, use) { var c = changes(A).filter(function (z) { return z.q.k + '|' + z.k === id; })[0]; if (!c) return; if (use) c.x.raw[K.m().roles.act.key] = c.z.v; mark(c.q, c.k, c.z); K.changed(); }
  function sync(A) { if (Object.keys(links()).length && !(C.rv === K.rv() && C.all)) { var rv = K.rv(); load().then(function () { if (K.rv() === rv && K.m().tpl === 'kpidashboard' && changes(A()).length) K.app().rerender(); }); } }

  function row(at, on, t, sub, end) { return '<button type="button" class="rv-li kp-o' + (on ? ' on' : '') + '" ' + at + (on == null ? '' : ' aria-pressed="' + !!on + '"') + '>' + (on == null ? '' : '<span class="c">' + (on ? K.ic('check') : '') + '</span>') + '<span class="grow"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (end || '') + '</button>'; }
  function hd(t) { return '<div class="kp-eh">' + t + '</div>'; }
  function same(o) { return o.s.now ? L('มีแต่ค่าวันนี้', 'Today’s value only') : !o.of ? L('ไม่มีเดือนให้เทียบ', 'No months to compare') : o.n ? L('ตรงกับผลเดิม ' + num(o.n) + ' จาก ' + num(o.of) + ' เดือน', 'Matches ' + num(o.n) + ' of ' + num(o.of) + ' months') : L('ไม่ตรงกับผลเดิม', 'Does not match'); }
  function lastOf(q, m, o) { var c = cur(), z = null, l = m.last ? m.last.getFullYear() * 12 + m.last.getMonth() : c; if (!o.s.now) c = Math.min(c, l); z = M.srcVal(m, o.s, c, q.step, o.dim, o.v); return z ? num(M.srcRound(z.v * o.f), 2) : '–'; }
  function none() { return K.none(L('ยังไม่มีรายงานอื่นที่บันทึกไว้ในเครื่องนี้', 'No other saved reports on this device')); }
  function okText(d, t) { d.querySelector('[data-ok]').textContent = t; }
  function linkOf(r, o) { var l = { r: r.id, n: r.n, t: r.m.tpl, i: o.s.id, f: o.f }; if (o.dim) { l.d = o.dim; l.v = o.v; } return l; }

  /* ── เลือกที่มาของตัวชี้วัดหนึ่งตัว ── back = กลับไปหน้าต่างก่อนหน้า */
  function link(q, back) {
    var F = w.ReportClient.form(K.app()), old = links()[q.k], R = null, r = null, O = [], o = null, list = false;
    function pick(x) { r = x; O = x.f; o = null; if (old && old.r === x.id) O.forEach(function (z) { if (z.s.id === old.i && z.dim === (old.d || '') && z.v === (old.v || '')) o = z; }); if (old && old.r === x.id && !o) { var s = M.srcList(x.m).filter(function (z) { return z.id === old.i; })[0]; if (s) choose(s, old.d || '', old.v || ''); } if (!o) o = O[0] || null; }
    function choose(s, dim, v) { o = O.filter(function (z) { return z.s.id === s.id && z.dim === dim && z.v === v; })[0]; if (!o) o = { s: s, dim: dim, v: v, f: (O.filter(function (z) { return z.s.id === s.id; })[0] || { f: 1 }).f, n: 0, of: 0 }; }
    function cmp() {
      if (o.s.now) return ''; var ks = Object.keys(q.h).map(Number), l = r.m.last.getFullYear() * 12 + r.m.last.getMonth(); if (l <= cur() && ks.indexOf(l) < 0 && (l % 12 + 1) % q.step === 0) ks.push(l);
      ks = ks.sort(function (a, b) { return b - a; }).slice(0, 5); return '<table class="kp-cmp"><thead><tr><th scope="col">' + (esc(q.unit) || L('เดือน', 'Month')) + '</th><th scope="col">' + L('จากรายงาน', 'From report') + '</th><th scope="col">' + L('ผลเดิม', 'Current') + '</th></tr></thead><tbody>' + ks.map(function (k) {
        var z = M.srcVal(r.m, o.s, k, q.step, o.dim, o.v), v = z && M.srcRound(z.v * o.f), a = q.h[k] ? q.h[k].act : null; return '<tr><th scope="row">' + ml(k) + (z && z.to ? ' <small>' + until(z) + '</small>' : '') + '</th><td class="' + (z && a != null && !z.to && !M.srcSame(q, z.v * o.f, a) ? 'bad' : '') + '">' + (z ? num(v, 2) : '–') + '</td><td>' + (a == null ? L('ยังไม่มี', 'None yet') : num(a, 2)) + '</td></tr>'; }).join('') + '</tbody></table>';
    }
    function only() {
      if (!o || o.s.now) return ''; var D = r.m.dims.map(function (d) { return [d, M.srcVals(r.m, d[0])]; }).filter(function (z) { return z[1].length <= 12; }); if (!D.length) return '';
      return '<details class="disclosure"' + (list === 2 ? ' open' : '') + '><summary>' + L('นับเฉพาะ: ', 'Count only: ') + (o.dim ? esc(o.v) : L('ทั้งหมด', 'Everything')) + '</summary><div class="disclosure-body"><div class="kp-ch"><button type="button" class="chip" data-dim="" aria-pressed="' + !o.dim + '">' + L('ทั้งหมด', 'Everything') + '</button></div>' + D.map(function (z) { return '<div class="kp-ch"><small>' + esc(L(z[0][1])) + '</small>' + z[1].map(function (v) { return '<button type="button" class="chip" data-dim="' + esc(z[0][0]) + '" data-v="' + esc(v) + '" aria-pressed="' + (o.dim === z[0][0] && o.v === v) + '">' + esc(v) + '</button>'; }).join('') + '</div>'; }).join('') + '</div></details>';
    }
    function draw(d) {
      var b = d.querySelector('[data-f]'); d.querySelector('[data-ok]').disabled = list === 1 || !o; if (!R) return; if (!R.length) { b.innerHTML = none(); return; }
      if (list === 1) { b.innerHTML = '<div>' + R.map(function (x, i) { return row('data-rep="' + i + '"', x === r, esc(x.n), esc(L(x.m.spec.l)) + (x.f[0] && x.f[0].sure ? ' · ' + same(x.f[0]) : '')); }).join('') + '</div>'; return; }
      var S = O.filter(function (z) { return z.sure; }).slice(0, 3), P = S.concat(O.filter(function (z) { return !z.dim && S.indexOf(z) < 0; })); if (o && P.indexOf(o) < 0) P.unshift(o);
      b.innerHTML = '<div>' + hd(esc(r.n)) + (P.map(function (z, i) { return row('data-o="' + i + '"', z === o, esc(L(z.s.l)) + (z.dim ? ' ' + esc(z.v) : ''), z.of || z.s.now || z !== o || !z.dim ? same(z) : '', '<b class="kp-v">' + lastOf(q, r.m, z) + '</b>'); }).join('') || K.none(L('รายงานนี้ไม่มีตัวเลขที่เป็นหน่วย ', 'This report has no number in ') + esc(q.unit))) +
        (R.length > 1 ? row('data-list', null, L('เลือกจากรายงานอื่น', 'Choose another report'), '', K.ic('chevron-right')) : '') + '</div>' + (o ? only() + cmp() : '') + (old ? '<button type="button" class="btn ghost sm" data-off>' + L('เลิกเชื่อม', 'Unlink') + '</button>' : ''); b.__p = P;
    }
    F.dlg(esc(q.t) + L(' มาจากไหน', ': where does it come from?'), '<div data-f class="stack"><span class="spinner"></span></div>', function () { if (!o) return; put('s')[q.k] = linkOf(r, o); }, function (d) {
      d.classList.add('kp-d'); okText(d, L('เชื่อม', 'Link')); if (back) d.addEventListener('close', function () { setTimeout(back, 0); }); draw(d);
      load().then(function (a) {
        R = a.map(function (x) { return { id: x.id, n: x.n, m: x.m, f: M.srcFind(q, x.m) }; }).sort(function (x, y) { var g = function (z) { var t = z.f[0]; return !t ? 0 : t.sure ? 3 + t.n / t.of : t.nm ? 2 : 1; }; return g(y) - g(x); });
        if (R.length) pick(old && R.filter(function (x) { return x.id === old.r; })[0] || R[0]); draw(d);
      });
      d.addEventListener('click', function (e) {
        var g = function (s) { return e.target.closest(s); }, b; if ((b = g('[data-o]'))) { o = d.querySelector('[data-f]').__p[+b.getAttribute('data-o')]; list = false; } else if (g('[data-list]')) list = 1; else if ((b = g('[data-rep]'))) { pick(R[+b.getAttribute('data-rep')]); list = false; }
        else if ((b = g('[data-dim]'))) { choose(o.s, b.getAttribute('data-dim'), b.getAttribute('data-v') || ''); list = 2; } else if (g('[data-off]')) { delete kp().s[q.k]; d.close(); K.changed(); return; } else return;
        var at = ['data-o', 'data-rep', 'data-dim'].filter(function (n) { return b && b.hasAttribute(n); })[0], sel = at && '[' + at + '="' + b.getAttribute(at) + '"]' + (b.hasAttribute('data-v') ? '[data-v="' + w.CSS.escape(b.getAttribute('data-v')) + '"]' : ''); draw(d); var n = d.querySelector(sel || '.kp-o[aria-pressed="true"]') || d.querySelector('.kp-o'); if (n) n.focus({ preventScroll: true });
      });
    });
  }

  /* ── จับคู่ให้ทุกตัวที่ยังไม่ได้เชื่อม ── เสนอให้ ผู้ใช้กดยืนยัน */
  function auto(A, back) {
    var F = w.ReportClient.form(K.app()), G = [], no = [], go = null; A = A.filter(function (q) { return !links()[q.k]; });
    function draw(d) { var b = d.querySelector('[data-f]'); d.querySelector('[data-ok]').disabled = !G.some(function (g) { return g.on; }); b.innerHTML = !C.a.length ? none() : (G.length ? '<div>' + G.map(function (g, i) { return row('data-g="' + i + '"', g.on, esc(g.q.t), esc(g.r.n) + ' · ' + esc(L(g.o.s.l)) + (g.o.dim ? ' ' + esc(g.o.v) : '')); }).join('') + '</div>' : '') + (no.length ? '<div>' + hd(L('เลือกเอง', 'Choose yourself')) + no.map(function (q, i) { return row('data-n="' + i + '"', null, esc(q.t), '', K.ic('chevron-right')); }).join('') + '</div>' : ''); }
    F.dlg(L('ดึงผลจากรายงานอื่น', 'Take results from other reports'), '<div data-f class="stack"><span class="spinner"></span></div>', function () { G.forEach(function (g) { if (g.on) put('s')[g.q.k] = linkOf(g.r, g.o); }); }, function (d) {
      d.classList.add('kp-d'); okText(d, L('เชื่อม', 'Link')); d.querySelector('[data-ok]').disabled = true; d.addEventListener('close', function () { setTimeout(go || back, 0); });
      load().then(function (a) {
        A.forEach(function (q) { var b = null; a.forEach(function (r) { var o = M.srcFind(q, r.m)[0]; if (!o || !(o.sure || o.nm && !o.of)) return; var s = o.sure ? 1 + o.n / o.of : 0; if (!b || s > b.s) b = { q: q, r: r, o: o, s: s, on: !!o.sure }; }); if (b) G.push(b); else no.push(q); });
        G.sort(function (x, y) { return y.on - x.on; }); draw(d);
      });
      d.addEventListener('click', function (e) { var b = e.target.closest('[data-g]'), n = e.target.closest('[data-n]'); if (b) { var i = b.getAttribute('data-g'); G[i].on = !G[i].on; draw(d); d.querySelector('[data-g="' + i + '"]').focus({ preventScroll: true }); } else if (n) { var q = no[+n.getAttribute('data-n')]; go = function () { link(q, function () { auto(A, back); }); }; d.close(); } });
    });
  }
  /* แถวที่มาของผลในหน้ารายละเอียด */
  function box(q) { var l = links()[q.k], r = src(l); return row('data-src', null, l ? esc((r || l).n) : L('ดึงผลจากรายงานอื่น', 'Take results from another report'), !l ? '' : r && r.s ? what(l, r.s) : C.ok ? L('ไม่พบในเครื่องนี้', 'Not found on this device') : '', K.ic('chevron-right')).replace('<span class="grow">', K.ic('link') + '<span class="grow">'); }

  w.ReportKpiSrc = { load: load, on: function (q) { return !!links()[q.k]; }, at: at, note: note, mark: mark, part: part, changes: changes, settle: settle, sync: sync, link: link, auto: auto, box: box };
})(window);
