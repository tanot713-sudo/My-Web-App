/* codespace-make.js — หน้าสร้างของใช้จริงทีละขั้น (codespace-make.html): ของที่สร้างอยู่เต็มจอ แผ่นโค้ดอยู่ล่าง · จบแล้วเปิดใช้จากหน้าเดียวกัน
   #examdays = ใช้งาน (หรือขั้นที่ค้าง) · #examdays/3 = แก้ขั้น 3 · #flashcards = แฟลชการ์ดคำสั่งโค้ด (codespace-make-cards.js)
   ขั้น/ตัวรัน/ตัวตรวจ: codespace-make-core.js · กฎ: docs/rules/codespace.md */
(function (root) {
  'use strict';
  var WORK = { examdays: root.CodeSpaceMake, flashcards: root.CodeSpaceCards }, M = WORK.examdays, N = M.STEPS.length, DRAFTS = 'tanot:codespace:workdrafts', DAY = 864e5, page = document.getElementById('mk');
  function T(k, v) { return M.text && k in M.text ? M.T(k, v) : G(k, v); } // ข้อความของชิ้นงานมาก่อนข้อความกลาง
  var G = root.OME_I18N.scope('csmake', {
    th: {
      name: 'ตัวนับวันสอบ', base: 'ฐาน', all: 'โค้ดทั้งหมด', close: 'ปิด', check: 'ตรวจ', checking: 'กำลังตรวจ', next: 'ขั้นต่อไป', use: 'เปิดใช้', hint: 'คำใบ้', reveal: 'ดูเฉลย', reset: 'เริ่มขั้นนี้ใหม่', editor: 'โค้ดของขั้นนี้', keys: 'คำสั่ง', edit: 'แก้', line: 'บรรทัด {n}', of: 'ขั้น {n} จาก {all}', bolt: 'Bolt ต่อให้',
      add: 'เพิ่มวันสอบ', subject: 'วิชา', date: 'วันสอบ', save: 'บันทึก', cancel: 'ยกเลิก', del: 'ลบ {v}', need: 'ใส่ชื่อวิชาและวันสอบ', full: 'พื้นที่เก็บเต็ม บันทึกไม่ได้', broken: 'โค้ดนี้ยังทำงานไม่ได้', times: 'ดูเมื่อถึงวัน', t0: 'ตอนนี้', t1: 'วันสอบ', t2: 'หลังสอบ', today: 'วันนี้',
      s1: 'ชื่อวิชา', s2: 'วันสอบ', s3: 'เวลาที่เหลือ', s4: 'นับเป็นวัน', s5: 'วันสอบและหลังสอบ', s6: 'เลือกวันและจำไว้', s7: 'หลายวิชา', s8: 'ใกล้สุดขึ้นก่อน',
      b1: 'มาสร้างตัวนับวันสอบไว้ใช้จริงกัน ใส่ชื่อวิชาในเครื่องหมายคำพูด', b2: 'ใส่วันสอบไว้หน้า `T00:00` เรียงเป็น ปี ค.ศ.-เดือน-วัน', b3: '`now` คือตอนนี้ เอาวันสอบ `exam` ลบด้วย `now` จะได้เวลาที่เหลือ', b4: '`gap` เป็นมิลลิวินาที หารด้วย `DAY` แล้วปัดขึ้นด้วย `Math.ceil()`',
      b5: 'ถึงวันสอบให้ขึ้นว่า วันนี้ แทนเลข 0 แล้วต่อ `else if` ให้หลังสอบขึ้นว่า สอบแล้ว', b6: 'เลือกวันบนจอได้แล้วแต่ยังไม่จำ เก็บ `picker.value` ลง `localStorage` ชื่อ `"exam"`', b7: 'ปุ่มเพิ่มวันสอบมาแล้ว ใช้ `push` ใส่วิชาใหม่ลงในรายการ `exams`', b8: '`sort` เทียบทีละสองวิชา ส่งกลับวันของ `a` ลบวันของ `b` วิชาที่ใกล้สุดจะขึ้นก่อน',
      h11: 'แตะระหว่างเครื่องหมายคำพูดแล้วพิมพ์ชื่อวิชา', h12: '`title.textContent = "สอบปลายภาค";`', h21: 'ปี ค.ศ. = ปี พ.ศ. ลบ 543 เดือนกับวันใช้เลขสองหลัก', h22: '`new Date("{date}T00:00")`', h31: 'ใส่หลัง `const gap =` ใช้เครื่องหมายลบ', h32: '`const gap = exam - now;`', h41: 'ในวงเล็บของ `Math.ceil()` คือ `gap / DAY`', h42: '`const days = Math.ceil(gap / DAY);`',
      h51: 'เลยวันสอบแล้ว `days` จะน้อยกว่า 0', h52: '`else if (days < 0) { count.textContent = "สอบแล้ว"; unit.textContent = ""; }`', h61: '`setItem` รับสองค่า ชื่อที่เก็บ แล้วตามด้วยค่า', h62: '`localStorage.setItem("exam", picker.value);`', h71: 'แต่ละวิชาเก็บสองอย่าง `{ name: ..., date: ... }`', h72: '`exams.push({ name: form.subject.value, date: form.date.value });`', h81: 'ทำเหมือนขั้น 3 แต่ลบวันของสองวิชา', h82: '`return new Date(a.date) - new Date(b.date);`',
      d1: 'ชื่อขึ้นจอแล้ว', d2: 'วันสอบขึ้นจอแล้ว', d3: 'ถูกแล้ว แต่เลขยาวไป ขั้นหน้าจะทำให้เป็นวัน', d4: 'นับถอยหลังได้แล้ว', d5: 'พร้อมสำหรับวันสอบแล้ว', d6: 'เลือกวันบนจอได้เลย ปิดหน้าแล้วก็ยังจำ', d7: 'กดเพิ่มวันสอบได้เลย', d8: 'เสร็จแล้ว ตัวนับวันสอบที่คุณเขียนเองอยู่ในผลงานของฉัน', saved: 'แก้แล้ว',
      eloop: 'โค้ดวนไม่จบ', eworker: 'เบราว์เซอร์นี้รันโค้ดในกรอบแยกไม่ได้', ename: 'ไม่รู้จัก {v} ดูตัวสะกดอีกที', efn: '{v} ใช้เป็นคำสั่งไม่ได้', econst: 'ชื่อที่ประกาศด้วย const เปลี่ยนค่าไม่ได้', esyntax: 'โค้ดยังไม่ครบ ดูวงเล็บ เครื่องหมายคำพูด และเครื่องหมายคำนวณ',
      etitle: 'ยังไม่มีชื่อวิชาบนจอ', edate: 'อ่านวันนี้ไม่ออก เขียนแบบ {date} เดือนกับวันต้องมีสองหลัก', eyear: 'ใช้ปี ค.ศ. เช่น ปี 2570 คือ 2027', emidnight: 'เก็บ `T00:00` ไว้หลังวันที่ ไม่อย่างนั้นวันจะเริ่มผิดเวลา', efuture: 'วันนี้ผ่านไปแล้ว ใส่วันสอบที่ยังมาไม่ถึง', eswap: 'ได้เลขติดลบ สลับที่กัน เอาวันสอบตั้งแล้วลบด้วยตอนนี้', egap: '`gap` ยังไม่ใช่วันสอบลบตอนนี้', ecount: 'ตัวเลขบนจอยังไม่ตรงกับที่คิดได้', efloor: 'ปัดลงแล้ววันหายไปหนึ่งวัน ใช้ `Math.ceil()` ปัดขึ้น', eround: 'ยังเป็นทศนิยม ใช้ `Math.ceil()` ปัดขึ้น', edays: '`days` ยังไม่ใช่จำนวนวัน ลองหาร `gap` ด้วย `DAY`', eunit: 'ใส่หน่วยไว้ใต้ตัวเลขด้วย',
      etoday: 'ถึงวันสอบแล้วจอยังไม่ขึ้นคำว่าวันนี้', epast: 'หลังวันสอบยังไม่มีข้อความของมันเอง ต่อด้วย `else if (days < 0)`', eblank: 'ล้างหน่วยด้วย `unit.textContent = "";` ทั้งสองกรณี', enormal: 'วันก่อนสอบต้องยังนับเป็นตัวเลขเหมือนเดิม', esave: 'เลือกวันแล้วยังไม่ได้เก็บลงชื่อ `"exam"`', esaveWrong: 'ค่าที่เก็บไม่ใช่วันที่เลือก ใช้ `picker.value`', ereload: 'เก็บแล้วจอยังไม่เปลี่ยน อย่าลบบรรทัดสุดท้าย', epush: 'กดเพิ่มแล้วรายการยังไม่ยาวขึ้น', epushWrong: 'วิชาที่เพิ่มยังขาดชื่อหรือวัน ใช้ `name:` กับ `date:`', ereverse: 'เรียงกลับด้าน สลับ `a` กับ `b`', eorder: 'ลำดับยังไม่ถูก ลบวันของ `b` ออกจากวันของ `a`', elater: 'ขั้นนี้ผ่าน แต่ขั้น {n} ใช้ชื่อหรือค่าเดิมอยู่ จึงทำงานต่อไม่ได้'
    },
    en: {
      name: 'Exam countdown', base: 'Base', all: 'Full code', close: 'Close', check: 'Check', checking: 'Checking', next: 'Next step', use: 'Use it', hint: 'Hint', reveal: 'Show answer', reset: 'Restart this step', editor: 'Code for this step', keys: 'Commands', edit: 'Edit', line: 'Line {n}', of: 'Step {n} of {all}', bolt: 'Added by Bolt',
      add: 'Add an exam', subject: 'Subject', date: 'Exam date', save: 'Save', cancel: 'Cancel', del: 'Delete {v}', need: 'Enter a subject and a date', full: 'Storage is full, so this was not saved', broken: 'This code does not run yet', times: 'Preview the day', t0: 'Now', t1: 'Exam day', t2: 'After', today: 'Today',
      s1: 'Subject', s2: 'Exam date', s3: 'Time left', s4: 'Count in days', s5: 'Exam day and after', s6: 'Pick and remember', s7: 'More subjects', s8: 'Nearest first',
      b1: 'Let’s build an exam countdown you can really use. Put the subject between the quotes', b2: 'Put your exam date before `T00:00`, written as year-month-day', b3: '`now` is this moment. Take `exam` minus `now` to get the time left', b4: '`gap` is in milliseconds. Divide it by `DAY`, then round up with `Math.ceil()`',
      b5: 'On exam day show Today instead of 0. Then add an `else if` that shows Done after the exam', b6: 'You can pick a date on screen now, but it is forgotten. Store `picker.value` in `localStorage` as `"exam"`', b7: 'There is an Add button now. Use `push` to put the new subject into `exams`', b8: '`sort` compares two subjects at a time. Return the date of `a` minus the date of `b` to put the nearest first',
      h11: 'Tap between the quotes and type a subject', h12: '`title.textContent = "Final exam";`', h21: 'Use two digits for the month and the day', h22: '`new Date("{date}T00:00")`', h31: 'It goes after `const gap =` and uses a minus sign', h32: '`const gap = exam - now;`', h41: 'Inside `Math.ceil()` goes `gap / DAY`', h42: '`const days = Math.ceil(gap / DAY);`',
      h51: 'After the exam, `days` is less than 0', h52: '`else if (days < 0) { count.textContent = "Done"; unit.textContent = ""; }`', h61: '`setItem` takes two values: the name, then the value', h62: '`localStorage.setItem("exam", picker.value);`', h71: 'Each subject holds two things: `{ name: ..., date: ... }`', h72: '`exams.push({ name: form.subject.value, date: form.date.value });`', h81: 'Like step 3, but subtract the dates of two subjects', h82: '`return new Date(a.date) - new Date(b.date);`',
      d1: 'Your subject is on screen', d2: 'Your exam date is on screen', d3: 'Correct, but that number is long. Next we turn it into days', d4: 'It counts down now', d5: 'Ready for exam day', d6: 'Pick a date on screen. It stays even after you close the page', d7: 'Try adding an exam', d8: 'Done. The countdown you wrote is now in My creations', saved: 'Updated',
      eloop: 'The code never stops looping', eworker: 'This browser cannot run code in a separate sandbox', ename: '{v} is not a known name. Check the spelling', efn: '{v} cannot be used as a command', econst: 'A name declared with const cannot be changed', esyntax: 'The code is incomplete. Check brackets, quotes and operators',
      etitle: 'There is no subject on screen yet', edate: 'That date cannot be read. Write it like {date}, with two digits for month and day', eyear: 'Use the international year, such as 2027', emidnight: 'Keep `T00:00` after the date, or the day starts at the wrong time', efuture: 'That day has passed. Use an exam that is still ahead', eswap: 'The number is negative. Swap them: the exam first, minus now', egap: '`gap` is not the exam minus now yet', ecount: 'The number on screen does not match the result', efloor: 'Rounding down loses a day. Round up with `Math.ceil()`', eround: 'It still has decimals. Round up with `Math.ceil()`', edays: '`days` is not a number of days yet. Divide `gap` by `DAY`', eunit: 'Show the unit under the number too',
      etoday: 'On exam day the screen does not show Today yet', epast: 'After the exam there is no message of its own. Add `else if (days < 0)`', eblank: 'Clear the unit with `unit.textContent = "";` in both cases', enormal: 'Before the exam it must still show a number', esave: 'The picked date is not stored under `"exam"` yet', esaveWrong: 'The stored value is not the picked date. Use `picker.value`', ereload: 'It is stored, but the screen did not update. Keep the last line', epush: 'After adding, the list did not grow', epushWrong: 'The new subject is missing its name or date. Use `name:` and `date:`', ereverse: 'The order is reversed. Swap `a` and `b`', eorder: 'The order is not right yet. Subtract the date of `b` from the date of `a`', elater: 'This step passes, but step {n} still uses the old name or value and stops working'
    }
  });

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function icon(n) { var s = el('span'); s.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; return s.firstChild; }
  function btn(cls, label, fn) { var b = el('button', 'btn ' + cls, label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function ibtn(name, label, fn) { var b = btn('icon', null, fn); b.append(icon(name)); b.setAttribute('aria-label', label); b.title = label; return b; }
  function rich(node, s) { s.split('`').forEach(function (x, i) { node.append(i % 2 ? el('code', null, x) : x); }); return node; }
  function drafts() { try { return JSON.parse(localStorage.getItem(DRAFTS)) || {}; } catch (e) { return {}; } }
  function draft(i, v) { var o = drafts(), d = o[M.ID] || (o[M.ID] = {}); if (v == null) delete d[i]; else d[i] = v; try { localStorage.setItem(DRAFTS, JSON.stringify(o)); } catch (e) { /* จำร่างไม่ได้ก็เขียนต่อได้ */ } }

  var P = null, S = null, liveNo = 0, line = Promise.resolve(), timer = 0, mine = 0; // S = null ตอนใช้งาน · {i, code, fails, hints, peek, msg, ok, busy, time}
  function codes() { var c = P.code.slice(); if (S) c[S.i] = S.code; return c; }
  function level() { return S ? S.i + 1 : N; }
  function list() { return M.parts(codes(), level(), M.ctx(P)); }

  /* ── ของที่สร้าง: รันโค้ดแล้ววาดจากข้อความที่ได้ ── */
  function run() { return M.view ? M.view.run(ui) : days(); }
  async function days() { // รันสด · ระหว่างพิมพ์โค้ดยังไม่ครบ = คงภาพล่าสุดไว้
    var no = ++liveNo, cfg = { store: P.store, now: null };
    if (S && S.time) { var e = await M.once(M.program(list()), cfg); if (no !== liveNo) return; if (e.error || !e.vars.exam) return; cfg.now = e.vars.exam + DAY * (S.time === 1 ? .4 : 1.4); }
    var r = await M.once(M.program(list()), cfg); if (no !== liveNo) return;
    if (r.error) {
      if (S && S.i && !page.querySelector('.mk-tool').firstChild) { // ช่องว่างของขั้นนี้ยังไม่ได้เติม = โชว์ของที่ทำได้ถึงขั้นก่อน
        var o = await M.once(M.program(M.parts(P.code, S.i, M.ctx(P))), cfg); if (no !== liveNo) return; draw(o.error ? null : o.state); return;
      }
      if (!S || !page.querySelector('.mk-tool').firstChild) draw(null);
      if (!S) page.querySelector('.mk-tool').append(el('p', 'd', T('broken'))); return;
    }
    draw(r.state);
  }
  function later() { clearTimeout(timer); timer = setTimeout(run, 350); }
  function act(ev) { // เรียงคิวทีละเหตุการณ์ และรันจากข้อมูลล่าสุดเสมอ — กดระหว่างที่โค้ดกำลังรันใหม่ก็ไม่หาย
    line = line.then(async function () {
      var me = S, r = await M.once(M.program(list()), { store: P.store }, ev), v = r.kept || r.store;
      if (!r.error || r.kept) { if (!v || !store(v)) root.tanotToast(T('full'), 'err'); }
      if (S !== me || r.error) { run(); return; } liveNo++; draw(r.state); // รันที่ค้างอยู่ใช้ข้อมูลก่อนเหตุการณ์นี้ จึงต้องทิ้ง
    });
  }
  var ui = { T: T, el: el, btn: btn, ibtn: ibtn, icon: icon, dialog: dialog, store: store, list: list, state: function () { return S; }, work: function () { return P; }, box: function () { return page.querySelector('.mk-tool'); } };
  function store(v) { if (JSON.stringify(v) === JSON.stringify(P.store)) return true; var old = P.store; P.store = v; mine = Date.now(); if (M.keep(v)) return true; P.store = old; return false; }
  function draw(s) {
    var box = page.querySelector('.mk-tool'), kids = [], prev = box.dataset.n || ''; if (!s) s = { title: '', count: '', unit: '', day: '', rows: [] };
    var nm = el('div', 'mk-name'); nm.append(el('h1', null, s.title || (S ? '' : T('name')))); if (s.form && s.remove && s.rows.length) nm.append(gone(s.title, 0)); kids.push(nm);
    if (s.count) kids.push(el('div', 'n' + (s.count.length > 8 ? ' long' : s.count.length > 4 || /[^\d-]/.test(s.count) ? ' mid' : ''), s.count)); else kids.push(el('i', 'slot'));
    if (s.unit) kids.push(el('p', null, s.unit)); if (s.day) kids.push(el('p', 'd', s.day));
    if (s.picker) { var w = el('div', 'mk-pick'), p = el('input', 'input'); p.type = 'date'; p.value = s.date; p.id = 'mk-date'; p.setAttribute('aria-label', T('date')); p.addEventListener('change', function () { if (p.value) act({ type: 'pick', date: p.value }); }); w.append(p); kids.push(w); }
    if (s.rows.length) {
      var ul = el('ul', 'mk-rows'); s.rows.forEach(function (r, i) { var li = el('li'), b = el('b', null, r[1] === '0' ? T('today') : r[1]); if (r[1] !== '0') b.append(el('small', null, s.unit && !isNaN(s.count) ? s.unit : S ? '' : unit())); li.append(el('span', null, r[0]), b); if (s.remove) li.append(gone(r[0], i + 1)); ul.append(li); }); kids.push(ul);
    }
    if (s.form) { var a = el('div', 'mk-act'); a.append(btn('', T('add'), add)); a.firstChild.id = 'mk-add'; kids.push(a); }
    if (S && M.STEPS[S.i].times) {
      var g = el('div', 'segmented mk-times'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', T('times'));
      [0, 1, 2].forEach(function (k) { var b = el('button', null, T('t' + k)); b.type = 'button'; b.setAttribute('aria-pressed', String((S.time || 0) === k)); b.addEventListener('click', function () { S.time = k; run(); }); g.append(b); }); kids.push(g);
    }
    var on = document.activeElement, keep = on && box.contains(on) && on.id; box.replaceChildren.apply(box, kids); box.dataset.n = s.count; box.setAttribute('data-i18n-skip', '');
    if (keep && document.getElementById(keep)) document.getElementById(keep).focus();
    if (prev && prev !== s.count) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
  }
  function unit() { var m = /unit\.textContent = "([^"]+)"/.exec(P.code[3] || ''); return m ? m[1] : ''; } // วิชาแรกสอบวันนี้ หน่วยถูกล้าง แถวอื่นยังต้องมี
  function gone(name, i) { var b = ibtn('trash-2', T('del', { v: name }), async function () { if (await root.tanotConfirmDelete(name)) act({ type: 'remove', i: i }); }); b.classList.add('ghost', 'gone'); return b; }
  function dialog(cls, title) {
    var d = el('dialog', 'dialog game space ' + cls), h = el('div', 'dialog-head'), x = ibtn('x', T('close'), function () { d.close(); }); x.classList.add('ghost');
    h.append(el('h2', null, title), x); d.append(h); d.setAttribute('aria-label', title); d.addEventListener('close', function () { d.remove(); }); document.body.append(d); return d;
  }
  function add() {
    var d = dialog('dialog-form', T('add')), f = el('form'), fb = el('div', 'dialog-body'), msg = el('p', 'form-msg'), foot = el('div', 'dialog-foot'), field = function (k, type) { var w = el('label', 'field', T(k)), n = el('input', 'input'); n.type = type; n.name = k; n.maxLength = 80; w.append(n); fb.append(w); return n; };
    f.append(fb); f.noValidate = true; var n = field('subject', 'text'), v = field('date', 'date'), ok = btn('primary', T('save')); n.autocomplete = 'off'; ok.type = 'submit'; msg.setAttribute('role', 'alert');
    foot.append(btn('', T('cancel'), function () { d.close(); }), ok); fb.append(msg); f.append(foot); d.append(f);
    f.addEventListener('submit', function (e) { e.preventDefault(); if (!n.value.trim() || !v.value) { msg.textContent = T('need'); (n.value.trim() ? v : n).focus(); return; } d.close(); act({ type: 'add', name: n.value.trim(), date: v.value }); });
    d.showModal(); n.focus();
  }
  function whole() { // โค้ดทั้งหมด: ของผู้เรียนสีหลัก ของ Bolt สีจาง · แก้ขั้นไหนก็ได้ที่ยังอยู่ในโปรแกรม
    var d = dialog('mk-code', T('all')), ol = el('ol'), seen = {}; ol.setAttribute('data-i18n-skip', '');
    list().forEach(function (p) {
      var li = el('li'), h = el('div', 'h'), pre = el('pre'); if (p.own) { h.append(el('h3', null, p.step + 1 + '. ' + T('s' + (p.step + 1)))); if (p.step < P.step && (!S || S.i !== p.step)) { var b = btn('ghost', T('edit'), function () { d.close(); location.hash = M.ID + '/' + (p.step + 1); }); b.setAttribute('aria-label', T('edit') + ' ' + T('s' + (p.step + 1))); h.append(b); } pre.textContent = p.text; seen[p.step] = 1; li.append(h, pre); }
      else { var s = el('span', null, p.text); s.title = T('bolt'); pre.append(s); li.append(pre); }
      ol.append(li);
    }); d.append(ol); d.showModal();
  }

  /* ── หน้าจอ ── */
  function layout() {
    var box = el('div', 'mk'), top = el('div', 'mk-top' + (S ? ' two' : '')), stage = el('div', 'mk-stage'), back = el('a', 'btn icon'); back.href = 'codespace.html#js'; back.id = 'mk-back'; back.setAttribute('aria-label', T('base')); back.append(icon('arrow-left'));
    var code = ibtn('code', T('all'), whole); code.id = 'mk-all'; top.append(back, code); stage.append(el('div', 'mk-tool')); box.append(top, stage); if (S) box.append(sheet());
    page.replaceChildren(box); document.title = (S ? T('s' + (S.i + 1)) + ' | ' : '') + T('name') + ' | Tanot'; if (S) { fit(); paint(); } run();
  }
  function ta() { return document.getElementById('mk-code'); }
  function fit() { var t = ta(); t.style.height = '0'; t.style.height = t.scrollHeight + 2 + 'px'; }
  function sheet() {
    var s = M.STEPS[S.i], box = el('section', 'mk-sheet'), seg = el('div', 'mk-seg'), talk = el('div', 'g-talk'), im = el('img'), bub = el('div', 'g-bub'), say = el('p', 'mk-say'), t = el('textarea', 'textarea mk-ed'), keys = el('div', 'mk-keys'), tip = el('div', 'g-tip'), hints = el('ul', 'mk-hints'), bar = el('div', 'mk-bar');
    box.setAttribute('aria-label', T('s' + (S.i + 1))); seg.setAttribute('role', 'img'); seg.setAttribute('aria-label', T('of', { n: S.i + 1, all: N })); for (var k = 0; k < N; k++) seg.append(el('i', k === S.i ? 'now' : k < P.step ? 'on' : ''));
    im.alt = ''; im.width = im.height = 60; talk.id = 'mk-talk'; say.id = 'mk-say'; say.setAttribute('role', 'status'); bub.append(say); talk.append(im, bub);
    t.id = 'mk-code'; t.value = S.code; t.rows = 1; t.spellcheck = false; ['autocapitalize:none', 'autocorrect:off', 'autocomplete:off'].forEach(function (a) { a = a.split(':'); t.setAttribute(a[0], a[1]); }); t.setAttribute('aria-label', T('editor')); t.setAttribute('data-i18n-skip', '');
    if (S.code === M.starter(S.i, M.ctx(P))) { var at = s.start(M.ctx(P)).indexOf('|'); t.setSelectionRange(at, at); }
    t.addEventListener('input', edited); t.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } });
    keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', T('keys')); keys.setAttribute('data-i18n-skip', '');
    s.keys.forEach(function (k) { var b = el('button', 'chip', k.label || k.replace('|', '').replace(/;$|:\s*$/, '').trim().replace(/\(("", |\{  \})\)/, '()')); b.type = 'button'; b.addEventListener('pointerdown', function (e) { e.preventDefault(); }); b.addEventListener('click', function () { insert(k); }); keys.append(b); });
    hints.id = 'mk-hints'; tip.id = 'mk-tip'; tip.append(icon('lightbulb'), hints);
    var x = ibtn('rotate-ccw', T('reset'), function () { S.code = M.starter(S.i, M.ctx(P)); S.msg = S.ok = null; S.peek = false; draft(S.i, null); layout(); ta().focus(); }), h = btn('', '', hint), g = btn('primary', '', go); x.classList.add('ghost'); x.id = 'mk-reset'; h.id = 'mk-hint'; g.id = 'mk-go';
    bar.append(x, h, g); box.append(seg, talk, t, keys, tip, bar); return box;
  }
  function paint() {
    var $ = function (i) { return document.getElementById(i); }, say = $('mk-say'), talk = $('mk-talk'), n = S.i + 1, date = { date: M.iso(Date.now() + 60 * DAY) };
    talk.className = 'g-talk' + (S.msg ? ' bad' : S.ok ? ' good' : ''); talk.firstChild.src = 'assets/games/bolt-' + (S.msg ? 'sad' : 'happy') + '.webp';
    say.replaceChildren(); if (S.msg && S.at) say.append(el('b', 'g-line', T('line', { n: S.at }))); rich(say, S.msg || S.ok || T('b' + n));
    page.querySelector('.mk-sheet').classList.toggle('idle', !S.ok && !S.busy && S.code === M.starter(S.i, M.ctx(P)));
    $('mk-hint').hidden = !!S.ok || !S.fails || S.hints > 2; $('mk-hint').textContent = T(S.hints < 2 ? 'hint' : 'reveal'); $('mk-reset').hidden = !!S.ok;
    $('mk-tip').hidden = !!S.ok || !S.hints; $('mk-hints').replaceChildren.apply($('mk-hints'), [1, 2].slice(0, S.hints).map(function (k) { return rich(el('li'), T('h' + n + k, date)); }));
    $('mk-go').textContent = T(S.busy ? 'checking' : S.ok ? P.step >= N ? 'use' : 'next' : 'check'); $('mk-go').disabled = !!S.busy; page.querySelector('.mk-keys').hidden = !!S.ok;
  }
  function edited() { S.code = ta().value; S.msg = S.ok = null; fit(); paint(); if (!S.peek) draft(S.i, S.code); later(); }
  function insert(k) {
    var t = ta(), a = t.selectionStart, b = t.selectionEnd, s = k; if (k.tail) { s = k.tail; a = b = t.value.replace(/\s+$/, '').length; }
    var at = s.indexOf('|'); t.setRangeText(s.replace('|', ''), a, b, 'end'); if (at >= 0) t.setSelectionRange(a + at, a + at); t.focus(); edited();
  }
  async function hint() {
    if (S.hints < 2) { S.hints++; paint(); return; }
    S.hints = 3; S.peek = true; S.msg = null; S.code = ta().value = M.solution(S.i, M.ctx(P)); draft(S.i, null); fit(); paint(); run(); document.getElementById('mk-go').focus();
  }
  function reason(b) { // → [ข้อความ, บรรทัด]
    var k, m = b.msg || ''; if (b.why !== 'error') return T('e' + b.why, { date: M.iso(Date.now() + 60 * DAY) });
    if ((k = /([^\s:']+) is not defined|find variable: (\S+)/.exec(m))) return T('ename', { v: k[1] || k[2] });
    if ((k = /(\S+) is not a function/.exec(m))) return T('efn', { v: k[1] }); if (/constant|read.?only/i.test(m)) return T('econst'); return /SyntaxError|Unexpected|token/i.test(m) ? T('esyntax') : m;
  }
  async function go() {
    if (!S || S.busy) return; if (S.ok) { history.pushState(null, '', '#' + M.ID + (P.step >= N ? '' : '/' + (P.step + 1))); route(); return; } // ไม่รอ hashchange: เปลี่ยนขั้นทันที และไปต่อได้แม้ที่อยู่ซ้ำเดิม
    var me = S, i = S.i, first = P.step === i, c = M.ctx(P); S.busy = true; S.msg = null; S.time = 0; paint(); if (root.matchMedia('(pointer: coarse)').matches) ta().blur();
    var bad = await M.check(codes(), i, c, Date.now()), n = 0; if (S !== me) return;
    if (!bad && !first && P.step > i + 1) { bad = await M.check(codes(), P.step - 1, c, Date.now()); if (S !== me) return; if (bad) { n = P.step; bad = { why: 'later', line: 0 }; } }
    S.busy = false;
    if (bad) { S.fails++; S.at = bad.line; S.msg = n ? T('elater', { n: n }) : reason(bad); paint(); run(); return; }
    var r = M.view ? null : await M.once(M.program(list()), { store: {} }); if (S !== me) return;
    if (r && i === 0 && !r.error) P.name = r.state.title.trim(); if (r && i === 1 && !r.error && r.vars.exam) P.date = M.iso(r.vars.exam);
    P.code[i] = S.code; P.step = Math.max(P.step, i + 1); draft(i, null); mine = Date.now(); if (!M.save(P)) { S.msg = T('full'); S.at = 0; paint(); return; }
    if (first && !S.peek && root.LearnCore) root.LearnCore.award('coding', i === N - 1 ? 30 : 10);
    S.ok = T(first ? 'd' + (i + 1) : 'saved'); [].forEach.call(page.querySelectorAll('.mk-seg i'), function (d, k) { if (k < P.step && k !== i) d.className = 'on'; }); paint(); run(); document.getElementById('mk-go').focus({ preventScroll: true });
  }
  function route() {
    clearTimeout(timer); liveNo++; [].forEach.call(document.querySelectorAll('dialog[open]'), function (d) { d.close(); });
    M = WORK[(/^#(\w+)/.exec(location.hash) || [])[1]] || WORK.examdays; N = M.STEPS.length; P = M.load(); var m = /^#\w+\/(\d+)$/.exec(location.hash), i = m ? Number(m[1]) - 1 : P.step;
    if (i < 0 || i > P.step) i = P.step; if (M.gone && M.gone(i, P.step)) i = P.step;
    if (i >= N) S = null; else { var d = (drafts()[M.ID] || {})[i]; S = { i: i, code: typeof d === 'string' ? d : P.code[i] && i < P.step ? P.code[i] : M.starter(i, M.ctx(P)), fails: 0, hints: 0, msg: null, ok: null, at: 0, time: 0 }; }
    layout();
  }

  /* แป้นพิมพ์ iPhone บังครึ่งล่าง: ย่อหน้าให้พอดีส่วนที่เห็น ของที่สร้างจึงยังอยู่บนจอตอนพิมพ์ */
  var vv = root.visualViewport;
  function view() { var on = !!S && vv.scale < 1.05 && root.innerHeight - vv.height > 120 && document.activeElement === ta(); document.body.classList.toggle('kb', on); page.style.height = on ? vv.height + 'px' : ''; page.style.flex = on ? 'none' : ''; if (on) root.scrollTo(0, 0); }
  if (vv) { vv.addEventListener('resize', view); document.addEventListener('focusout', function () { setTimeout(view, 50); }); }

  root.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && P && !M.view) run(); }); // ข้ามวันแล้วเปิดกลับมา = นับใหม่
  root.OME_LANG.onChange(function () { if (S) S.msg = S.ok = null; layout(); });
  root.TanotData.onChange(function (keys) { if (keys.indexOf(M.WORKS) < 0 || Date.now() - mine < 1500) return; var n = M.load(); if (S && (n.step === P.step || S.busy)) { P.store = n.store; run(); return; } route(); });
  root.OME_PAGE_LIVE_LANG = true; route();
})(window);
