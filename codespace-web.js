/* codespace-web.js — ภารกิจ HTML + CSS ของเกม Homeward (codespace.html): ตารางด่าน, ตัวอ่านโค้ด, ฉากแบบแปลน · กฎ: docs/rules/codespace.md
   โค้ดผู้เรียนแสดงใน <iframe sandbox="allow-same-origin"> — ไม่มี allow-scripts จึงไม่มีสคริปต์รันได้เลย + CSP ปิดเน็ตทั้งหมด
   (ต้อง same-origin เพราะหน้านี้วัดตำแหน่งชิ้นส่วนเทียบกับแบบแปลน) ห้ามเพิ่ม allow-scripts เด็ดขาด
   ตัวอ่านโค้ด (readHtml/readCss) ไม่แตะ DOM ใช้ในเทสต์ได้ (require) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(null);
  else root.CodeSpaceWeb = factory(root);
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';
  /* kind html: need = [ตัวเลือก, จำนวนพอดี, true = เป็นกล่องใส่ของ ไม่ต้องมีข้อความ] · kind css: html = ของในฉาก (data-p = ชื่อที่ใช้บอกผู้เรียนและใช้เทียบแบบ)
     par = จำนวนแท็กเปิด (html) หรือจำนวนคำสั่ง (css) ของ solution · keys = ปุ่มใส่โค้ด, | คือที่วางเคอร์เซอร์ */
  var LEVELS = [
    { id: 'h1-1', web: true, kind: 'html', par: 1, starter: 'Homeward\n', solution: '<h1>Homeward</h1>', need: [['h1', 1]], keys: ['<h1>|</h1>'] },
    { id: 'h1-2', web: true, kind: 'html', par: 3, starter: '<h1>Homeward</h1>\n', solution: '<h1>Homeward</h1>\n<p>Welcome home</p>\n<button>Open</button>',
      need: [['h1', 1], ['p', 1], ['button', 1]], keys: ['<p>|</p>', '<button>|</button>'] },
    { id: 'h1-3', web: true, kind: 'html', par: 5, starter: '<h1>Storage</h1>\n', solution: '<h1>Storage</h1>\n<ul>\n  <li>Water</li>\n  <li>Food</li>\n  <li>Tools</li>\n</ul>',
      need: [['h1', 1], ['ul', 1, true], ['ul > li', 3]], keys: ['<ul>|</ul>', '<li>|</li>'] },
    { id: 'h1-4', web: true, kind: 'css', par: 2, starter: '.dome {\n  \n}\n', solution: '.dome {\n  background: orange;\n  width: 200px;\n}',
      html: '<div class="yard"><div class="dome" data-p=".dome"></div></div>', keys: ['background: |;', 'width: |;'] },
    { id: 'h1-5', web: true, kind: 'css', par: 2, starter: '.field {\n  \n}\n', solution: '.field {\n  display: flex;\n  gap: 24px;\n}',
      html: '<div class="field low"><i class="panel" data-p=".panel"></i><i class="panel" data-p=".panel"></i><i class="panel" data-p=".panel"></i></div>', keys: ['display: |;', 'gap: |;'] },
    { id: 'h1-6', web: true, kind: 'css', par: 3, starter: '.field {\n  display: flex;\n}\n', solution: '.field {\n  display: flex;\n  justify-content: space-between;\n  align-items: flex-end;\n}',
      html: '<div class="field tall"><i class="tower" data-p=".tower"></i><i class="hut" data-p=".hut"></i><i class="tank" data-p=".tank"></i></div>', keys: ['justify-content: |;', 'align-items: |;'] },
    { id: 'h1-7', web: true, kind: 'css', boss: true, par: 4, starter: '.base {\n  display: grid;\n}\n\n.hall {\n  \n}\n',
      solution: '.base {\n  display: grid;\n  grid-template-columns: 1fr 1fr 1fr;\n  gap: 10px;\n}\n\n.hall {\n  grid-column: span 2;\n}',
      html: '<div class="base"><i class="room hall" data-p=".hall"></i><i class="room radar" data-p=".radar"></i><i class="room lab" data-p=".lab"></i><i class="room garden" data-p=".garden"></i><i class="room bed" data-p=".bed"></i></div>',
      keys: ['grid-template-columns: |;', 'grid-column: |;'] }
  ];
  var VOID = ' area base br col embed hr img input link meta source track wbr ';
  function lineAt(s, i) { return s.slice(0, i).split('\n').length; }
  function blank(s) { return s.replace(/[^\n]/g, ' '); } // ลบคอมเมนต์โดยไม่ให้เลขบรรทัดเลื่อน

  /* → {count: แท็กเปิด, issues: [{why: bracket|open|extra, v: แท็ก, line}]} · เบราว์เซอร์ให้อภัยแท็กค้าง เราจึงต้องบอกเอง */
  function readHtml(code) {
    var s = String(code).replace(/<!--[\s\S]*?-->/g, blank), re = /<\s*(\/?)\s*([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^<>"'])*)(>?)/gi, m, open = [], out = [], n = 0;
    while ((m = re.exec(s))) {
      var tag = m[2].toLowerCase(), line = lineAt(s, m.index);
      if (!m[4] || /^<\s/.test(m[0])) { out.push({ why: 'bracket', v: '<' + m[1] + tag + '>', line: line }); if (!m[4]) continue; }
      if (!m[1]) { n++; if (VOID.indexOf(' ' + tag + ' ') < 0) open.push({ tag: tag, line: line }); continue; }
      var at = open.map(function (o) { return o.tag; }).lastIndexOf(tag);
      if (at < 0) { out.push({ why: 'extra', v: '</' + tag + '>', line: line }); continue; }
      open.splice(at).slice(1).forEach(left);
    }
    function left(o) { out.push({ why: 'open', v: '</' + o.tag + '>', line: o.line }); }
    open.forEach(left);
    return { count: n, issues: out };
  }

  /* → {count: คำสั่ง, rules: [{prop, value, line}], issues: [{why: brace|colon|semi, v, line}]} */
  function readCss(code) {
    var s = String(code).replace(/\/\*[\s\S]*?\*\//g, blank), depth = 0, from = 0, rules = [], out = [], i;
    function decl(end) {
      var raw = s.slice(from, end), t = raw.trim(), line = lineAt(s, from + raw.search(/\S/)); if (!t) return;
      var m = /^([\w-]+)\s*:\s*([\s\S]*)$/.exec(t);
      if (!m) { out.push({ why: 'colon', v: t.split('\n')[0], line: line }); return; }
      if (/[:\n]/.test(m[2])) out.push({ why: 'semi', v: t.split('\n')[0].trim(), line: line });
      rules.push({ prop: m[1], value: m[2].trim(), line: line });
    }
    for (i = 0; i < s.length; i++) {
      if (s[i] === '{') { if (depth) out.push({ why: 'brace', v: '}', line: lineAt(s, i) }); depth++; from = i + 1; }
      else if (s[i] === ';') { if (depth) decl(i); else out.push({ why: 'brace', v: '{ }', line: lineAt(s, i) }); from = i + 1; }
      else if (s[i] === '}') { if (depth) { decl(i); depth--; } else out.push({ why: 'brace', v: '{', line: lineAt(s, i) }); from = i + 1; }
    }
    if (depth) { decl(s.length); out.push({ why: 'brace', v: '}', line: s.trimEnd().split('\n').length }); }
    else if (s.slice(from).trim()) out.push({ why: 'brace', v: '{ }', line: lineAt(s, from + s.slice(from).search(/\S/)) });
    return { count: rules.length, rules: rules, issues: out };
  }

  /* ── ฉาก: กรอบล่าง = พื้น + แบบแปลน (เส้นประ), กรอบบน = โค้ดผู้เรียน, Bolt ยืนหน้าฉาก ── */
  var W = 400, H = 292, NARROW = 320, NEAR = 2.5; // ขนาดฉาก, จอเล็กที่ใช้ตรวจดาวที่ 2, ความคลาดเคลื่อนที่ยอมรับ (px)
  var TOKENS = ['--game-night', '--game-gold', '--game-gold-hi', '--game-gold-lo', '--game-jade', '--game-on-gold', '--game-white', '--sp-hull', '--sp-hull-lo', '--sp-dark', '--sp-off', '--sp-tile', '--sp-tile-lo', '--sp-rock-hi', '--sp-rock-lo', '--sp-planet', '--sp-p4', '--sp-p2'];
  /* กฎของฉากอยู่ใน :where() ทั้งหมด (น้ำหนัก 0) CSS ที่ผู้เรียนเขียนจึงชนะเสมอ */
  var CSS = ':where(*){box-sizing:border-box}:where(html,body){margin:0;height:100%;background:transparent;overflow:hidden}' +
    ':where(body){position:relative;font:500 15px/1.4 system-ui,sans-serif;color:var(--sp-dark);text-align:center}:where(body.hall-in){padding:50px 70px 0}:where(i){font-style:normal;display:block}' +
    ':where(h1,p,button,ul){position:absolute;left:50%;transform:translateX(-50%);margin:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    ':where(h1){top:38px;width:206px;height:46px;line-height:40px;padding:0 10px;font-size:21px;font-weight:700;border:3px solid var(--game-gold);border-radius:10px;background:var(--sp-dark);color:var(--game-gold-hi)}' +
    ':where(p){top:98px;width:206px;height:48px;line-height:42px;padding:0 10px;border:3px solid var(--sp-hull-lo);border-radius:8px;background:var(--sp-dark);color:var(--game-gold-hi)}' +
    ':where(button){top:158px;width:120px;height:42px;padding:0 8px;border:0;border-bottom:5px solid var(--game-gold-lo);border-radius:14px;background:var(--game-gold);color:var(--game-on-gold);font:700 16px system-ui,sans-serif}' +
    ':where(ul){top:112px;width:236px;height:88px;padding:0 10px 10px;display:flex;justify-content:space-between;align-items:flex-end;list-style:none;border-bottom:8px solid var(--sp-tile-lo);border-radius:4px}' +
    ':where(ul) :where(li){position:relative;width:66px;height:62px;line-height:54px;overflow:hidden;font-size:14px;font-weight:600;border:4px solid var(--sp-rock-lo);border-radius:6px;background:var(--sp-rock-hi);color:var(--game-white)}' +
    ':where(.yard){position:absolute;inset:auto 30px 82px;display:flex;justify-content:center}' +
    ':where(.dome,.hut){position:relative;width:80px;height:100px;overflow:hidden;border-radius:100px 100px 0 0;background:var(--sp-hull-lo)}:where(.hut){width:110px;height:64px;background:var(--sp-hull)}' +
    '.dome::before,.hut::before{content:"";position:absolute;left:14px;right:14px;bottom:18px;height:22px;background:repeating-linear-gradient(90deg,var(--win) 0 22px,transparent 22px 32px)}' +
    ':where(.field){position:absolute;left:30px;right:30px;bottom:82px}:where(.tall){height:176px}' +
    ':where(.panel){position:relative;width:78px;height:50px;border:3px solid var(--sp-hull-lo);border-radius:5px;background:repeating-linear-gradient(90deg,transparent 0 21px,var(--sp-hull-lo) 21px 24px),linear-gradient(transparent 48%,var(--sp-hull-lo) 48% 54%,transparent 54%),var(--cell)}' +
    ':where(.tower){position:relative;width:46px;height:132px;clip-path:polygon(38% 0,62% 0,100% 100%,0 100%);background:repeating-linear-gradient(var(--sp-hull-lo) 0 6px,var(--sp-hull) 6px 24px)}' +
    ':where(.tank){position:relative;width:62px;height:90px;border-radius:18px 18px 6px 6px;background:linear-gradient(transparent 40%,var(--win) 40% 60%,transparent 60%),var(--sp-planet)}' +
    ':where(.base){position:absolute;left:30px;right:30px;bottom:82px}:where(.room){position:relative;height:82px;border:4px solid var(--sp-hull-lo);border-radius:10px;background:var(--sp-hull)}' +
    '.room::before{content:"";position:absolute;inset:14px 16px 16px;border-radius:6px;background:var(--win)}.radar::before{border-radius:50%;inset:12px auto 12px 50%;width:50px;transform:translateX(-50%)}.garden::before{background:var(--sp-p4);inset:34px 14px 8px}.lab::before{background:var(--sp-p2)}.hall::before{background:repeating-linear-gradient(90deg,var(--win) 0 34px,transparent 34px 46px)}' +
    ':where(html){--win:var(--sp-off);--cell:var(--sp-dark)}:where(html.lit){--win:var(--game-gold);--cell:var(--sp-p2)}html.lit :is(h1,button,.dome,.hut,.panel,.tank,.room){box-shadow:0 0 18px var(--game-gold)}';
  /* แบบแปลน: พื้นยาน + ผนังอาคาร (เฉพาะด่าน HTML) + เส้นประ */
  var PLAN = 'body::before{content:"";position:absolute;inset:210px 4px 54px;border-radius:8px;background:linear-gradient(var(--sp-hull) 0 9px,var(--sp-hull-lo) 9px)}body.hall-in::after{content:"";position:absolute;inset:8px 58px 82px;z-index:-1;border-radius:142px 142px 0 0;background:var(--sp-hull)}' +
    ':is(h1,p,button,ul,li,[data-p]){background:none;border-color:transparent;color:transparent;outline:2px dashed var(--ghost);outline-offset:-2px;box-shadow:none}[data-p]::before{visibility:hidden}.dome{background:orange;opacity:.45}' +
    ':is(h1,p,button,li)::after,[data-p]::after{content:attr(data-n);position:absolute;inset:0;display:grid;place-content:center;font:600 13px ui-monospace,monospace;color:var(--ghost)}.tower{clip-path:none}ul{border-radius:4px}html.lit :is(h1,p,button,ul,li,[data-p]){visibility:hidden}';

  function stage(host, lv) {
    var doc = root.document, box = doc.createElement('div'), bolt = doc.createElement('img'), code = '', dead = false, api, plan, mine;
    var sky = doc.createElement('template');
    sky.innerHTML = '<svg class="cw-sky" viewBox="0 0 800 600" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g class="f-white tw">' + [[60, 70], [150, 190], [250, 60], [330, 150], [430, 40], [560, 130], [680, 210], [740, 60], [90, 300], [710, 330]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (1.6 + i % 3) + '"/>'; }).join('') +
      '</g><g transform="translate(668 172) rotate(-16)"><circle r="42" class="f-planet"/><path d="M0 -42a42 42 0 0 1 0 84a60 60 0 0 0 0 -84Z" class="f-planet-lo"/><ellipse rx="72" ry="14" class="s-ring" stroke-width="5"/></g>' +
      '<path d="M0 430Q130 330 270 400T520 370T800 410V600H0Z" class="f-ground-lo"/><path d="M0 500Q240 450 460 480T800 470V600H0Z" class="f-ground"/><ellipse cx="130" cy="555" rx="60" ry="12" class="f-ground-lo"/><ellipse cx="640" cy="530" rx="44" ry="9" class="f-ground-hi"/></svg>';
    box.className = 'cw-box'; box.style.width = W + 'px'; box.style.height = H + 'px';
    function face(m) { bolt.src = 'assets/games/bolt-' + (m === 'sad' || m === 'angry' ? m : 'happy') + '.webp'; bolt.className = 'cw-bolt ' + m; }
    bolt.alt = ''; bolt.width = bolt.height = 88; bolt.draggable = false; face('calm');
    bolt.addEventListener('click', function () { if (api.onTap) api.onTap(); });
    function frame(cls) {
      var f = doc.createElement('iframe'); f.className = cls; f.title = ''; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.setAttribute('sandbox', 'allow-same-origin');
      f.srcdoc = '<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style></style><style></style></head><body' + (lv.kind === 'html' ? ' class="hall-in"' : '') + '></body></html>';
      return f;
    }
    plan = frame('cw-plan'); mine = frame('cw-mine');
    var ready = Promise.all([plan, mine].map(function (f) { return new Promise(function (ok) { f.addEventListener('load', ok, { once: true }); }); })).then(function () {
      if (dead) return;
      [plan, mine].forEach(function (f, i) { f.contentDocument.querySelector('style').textContent = CSS + (i ? '' : PLAN); });
      paint(); put(plan, lv.solution); put(mine, code);
      [].forEach.call(plan.contentDocument.querySelectorAll('h1,p,button,li,[data-p]'), function (n) { n.setAttribute('data-n', lv.id === 'h1-1' ? '' : n.getAttribute('data-p') || n.localName); });
    });
    function paint() { // สีมาจากธีมของหน้า (ในกรอบมองไม่เห็นตัวแปรของหน้าหลัก)
      var cs = root.getComputedStyle(doc.body), light = doc.documentElement.dataset.theme === 'light';
      [plan, mine].forEach(function (f) { var st = f.contentDocument.documentElement.style; TOKENS.forEach(function (k) { st.setProperty(k, cs.getPropertyValue(k)); }); st.setProperty('--ghost', cs.getPropertyValue(lv.kind === 'html' ? '--sp-tile-lo' : '--game-jade')); st.colorScheme = f.style.colorScheme = light ? 'light' : 'dark'; });
    }
    function put(f, text) {
      var d = f.contentDocument;
      if (lv.kind === 'html') d.body.innerHTML = text;
      else { if (!d.body.firstChild) d.body.innerHTML = lv.html; d.querySelectorAll('style')[1].textContent = text; }
    }
    function fit() { var k = Math.min(host.clientWidth / W, host.clientHeight / H); box.style.transform = 'translateX(-50%) scale(' + k + ')'; }
    var ro = new root.ResizeObserver(fit), mo = new root.MutationObserver(function () { ready.then(function () { if (!dead) paint(); }); });
    ro.observe(host); mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    box.append(plan, mine, bolt); host.replaceChildren(sky.content.firstChild, box); fit();

    function lit(on) { [plan, mine].forEach(function (f) { f.contentDocument.documentElement.classList.toggle('lit', on); }); } // ชนะ: ไฟติด เส้นประหาย
    function narrow(w) { [plan, mine].forEach(function (f) { f.contentDocument.documentElement.style.setProperty('width', w, 'important'); }); } // ย่อที่ <html> ข้างใน ไม่ใช่ที่ iframe เพราะขนาด iframe ใหม่ยังไม่มีผลจนกว่าจะวาดเฟรมถัดไป
    function diff() { // ชิ้นแรกที่ไม่ตรงแบบ → {why: color|size|place, v}
      var a = mine.contentDocument.querySelectorAll('[data-p]'), b = plan.contentDocument.querySelectorAll('[data-p]'), bad = null;
      function far(x, y) { return Math.abs(x - y) > NEAR; }
      ['color', 'size', 'place'].forEach(function (why) {
        for (var i = 0; !bad && i < b.length; i++) {
          var p = a[i].getBoundingClientRect(), q = b[i].getBoundingClientRect();
          if (why === 'color' ? lv.id === 'h1-4' && mine.contentWindow.getComputedStyle(a[i]).backgroundColor !== plan.contentWindow.getComputedStyle(b[i]).backgroundColor
            : why === 'size' ? far(p.width, q.width) || far(p.height, q.height) : far(p.left, q.left) || far(p.top, q.top)) bad = { why: why, v: b[i].getAttribute('data-p') };
        }
      });
      return bad;
    }
    function lacks() { // ชิ้นส่วน HTML ที่ยังขาด/เกิน/ว่าง
      var body = mine.contentDocument.body, bad = null;
      lv.need.forEach(function (n) {
        if (bad) return;
        var all = body.querySelectorAll(n[0]), full = [].filter.call(all, function (e) { return e.textContent.trim(); }).length, tag = n[0].split(' ').pop(), v = '<' + tag + '>';
        if (all.length > n[1]) bad = { why: 'many', v: v, n: n[1], got: all.length };
        else if (all.length < n[1]) bad = body.querySelectorAll(tag).length > all.length ? { why: 'inside', v: v, by: '<' + n[0].split(' ')[0] + '>' } : { why: 'need', v: v, n: n[1], got: all.length };
        else if (full < n[1] && !n[2]) bad = { why: 'text', v: v };
      });
      return bad;
    }
    function unknown(r) { // แท็ก/คำสั่งที่เบราว์เซอร์ไม่รู้จัก
      if (lv.kind === 'html') { var u = [].filter.call(mine.contentDocument.body.querySelectorAll('*'), function (e) { return e instanceof mine.contentWindow.HTMLUnknownElement || e.localName.indexOf('-') > 0; })[0]; return u ? { why: 'tag', v: '<' + u.localName + '>', line: lineAt(code, Math.max(0, code.toLowerCase().indexOf('<' + u.localName))) } : null; }
      for (var i = 0; i < r.rules.length; i++) { var d = r.rules[i]; if (!root.CSS.supports(d.prop, d.value)) return { why: root.CSS.supports(d.prop, 'inherit') ? 'value' : 'prop', v: root.CSS.supports(d.prop, 'inherit') ? d.value : d.prop, line: d.line }; }
      return null;
    }
    api = {
      onTap: null, ready: ready, mood: face,
      show: function (text) { code = text; ready.then(function () { if (dead || code !== text) return; lit(false); put(mine, text); }); },
      /* → {pass, stars: บิต 1 ตรงแบบ / 2 ปิดแท็กครบ หรือพอดีจอเล็ก / 4 ไม่เกิน par, commands, bad: {why, v, line…}} */
      check: function () {
        var r = lv.kind === 'html' ? readHtml(code) : readCss(code), bad = lv.kind === 'html' ? lacks() : diff(), neat = !r.issues.length;
        if (!bad && lv.kind === 'css') { narrow(NARROW + 'px'); neat = !diff(); narrow(''); }
        return { pass: !bad, commands: r.count, bad: bad && (r.issues[0] || unknown(r) || bad), stars: bad ? 0 : 1 | (neat ? 2 : 0) | (r.count <= lv.par ? 4 : 0) };
      },
      win: function () { lit(true); face('happy'); bolt.classList.add('hop'); },
      close: function () { dead = true; ro.disconnect(); mo.disconnect(); }
    };
    return api;
  }

  var TEXT = {
    th: {
      setjs: 'JavaScript', setweb: 'HTML + CSS', missions: 'ภารกิจ', check: 'ตรวจ', wGoal: 'ตรงแบบ', wClosed: 'ปิดแท็กครบ', wSmall: 'พอดีจอเล็ก', wTags: 'ไม่เกิน {n} แท็ก', wTagsUsed: 'ใช้ {n} แท็ก (เป้า {par})', winWeb: 'ฐานพร้อมอยู่แล้ว',
      'h1-1': 'ป้ายชื่อฐาน', 'h1-2': 'ห้องควบคุม', 'h1-3': 'ชั้นเก็บของ', 'h1-4': 'ทาสีโดม', 'h1-5': 'เรียงแผงโซลาร์', 'h1-6': 'วางลงพื้น', 'h1-7': 'สร้างทั้งฐาน',
      'h1-1b': 'ฐานยังไม่มีป้ายชื่อ ข้อความเปล่าๆ ยังไม่ใช่ป้าย ครอบด้วยแท็กเปิด `<h1>` และแท็กปิด `</h1>` แล้วป้ายจะติดขึ้นเอง',
      'h1-2b': 'ห้องควบคุมขาดจอกับปุ่ม จอข้อความใช้ `<p>` ปุ่มใช้ `<button>` อย่าลืมเขียนข้อความข้างในและปิดแท็ก',
      'h1-3b': 'ของใช้ยังไม่มีที่เก็บ ทำชั้นวางด้วย `<ul>` แล้วใส่กล่อง `<li>` ไว้ข้างใน 3 กล่อง แท็กซ้อนอยู่ในแท็กได้',
      'h1-4b': 'HTML คือชิ้นส่วน CSS คือหน้าตา ทำโดมให้สี `orange` และกว้าง `200px` เขียนเป็น `ชื่อ: ค่า;` ในปีกกา',
      'h1-5b': 'แผงโซลาร์ซ้อนกันเป็นตั้ง แดดส่องไม่ถึง เรียงเป็นแถวด้วย `display: flex;` แล้วเว้นช่อง 24px ด้วย `gap`',
      'h1-6b': 'ของลอยค้างอยู่ชิดซ้าย กระจายตามแนวนอนด้วยค่า `space-between` แล้วดึงลงพื้นด้วยค่า `flex-end`',
      'h1-7b': 'แบ่งฐานเป็นตาราง 3 ช่องเท่ากัน `1fr 1fr 1fr` เว้นช่อง 10px แล้วให้ห้องโถง `.hall` กว้างสองช่องด้วย `span 2`',
      'h1-1h1': 'แท็กเปิดอยู่หน้าข้อความ แท็กปิดอยู่หลังข้อความ', 'h1-1h2': 'แท็กปิดมีเครื่องหมาย / หน้าชื่อ: <h1>ชื่อฐาน</h1>',
      'h1-2h1': 'ต่อจากบรรทัดแรก เพิ่มอีกสองบรรทัด บรรทัดละแท็ก', 'h1-2h2': 'บรรทัดที่สอง <p>ข้อความ</p> บรรทัดที่สาม <button>ข้อความ</button>',
      'h1-3h1': 'กล่องทุกใบต้องอยู่ระหว่าง <ul> กับ </ul>', 'h1-3h2': 'เขียน <li>ชื่อของ</li> สามบรรทัด แล้วค่อยปิด </ul>',
      'h1-4h1': 'สีพื้นใช้ background ความกว้างใช้ width', 'h1-4h2': 'เขียนสองบรรทัดในปีกกา: background: orange; และ width: 200px;',
      'h1-5h1': 'flex วางของข้างในเรียงกันจากซ้ายไปขวา', 'h1-5h2': 'เพิ่ม display: flex; กับ gap: 24px; ในปีกกา',
      'h1-6h1': 'justify-content จัดแนวนอน align-items จัดแนวตั้ง', 'h1-6h2': 'เพิ่ม justify-content: space-between; กับ align-items: flex-end;',
      'h1-7h1': 'จำนวนช่องกำหนดที่ .base ด้วย grid-template-columns', 'h1-7h2': 'ใน .base เพิ่ม grid-template-columns กับ gap ส่วนใน .hall ใส่ grid-column: span 2;',
      wbracket: 'แท็ก {v} เขียนไม่ครบ ต้องเปิดด้วย < ปิดด้วย > และไม่เว้นวรรคหลัง <', wopen: 'เปิดแท็กไว้แต่ยังไม่มี {v}', wextra: 'มี {v} แต่ไม่มีแท็กเปิดคู่กัน', wbrace: 'ปีกกาไม่ครบคู่ ลองดู {v}', wcolon: 'ตรง {v} ต้องมี : คั่นระหว่างชื่อกับค่า', wsemi: 'ท้าย {v} ยังไม่มี ;',
      wtag: 'ไม่รู้จักแท็ก {v} ลองดูตัวสะกด', wprop: 'ไม่รู้จักคำสั่ง {v} ลองดูตัวสะกด', wvalue: 'ใช้ค่า {v} ตรงนี้ไม่ได้ ลองดูตัวสะกดหรือหน่วย เช่น px',
      wneed: 'ต้องมี {v} {n} ชิ้น ตอนนี้มี {got}', wmany: 'มี {v} {got} ชิ้น แต่แบบต้องการ {n}', winside: '{v} ต้องอยู่ข้างใน {by}', wtext: 'ใน {v} ยังไม่มีข้อความ', wcolor: 'สีของ {v} ยังไม่ตรงแบบ', wsize: 'ขนาดของ {v} ยังไม่ตรงเส้นประ', wplace: '{v} ยังไม่อยู่ในเส้นประ'
    },
    en: {
      setjs: 'JavaScript', setweb: 'HTML + CSS', missions: 'Missions', check: 'Check', wGoal: 'Match the blueprint', wClosed: 'Close every tag', wSmall: 'Fits a small screen', wTags: '{n} tags or fewer', wTagsUsed: '{n} tags (target {par})', winWeb: 'The base is ready',
      'h1-1': 'Name the base', 'h1-2': 'Control room', 'h1-3': 'Storage shelf', 'h1-4': 'Paint the dome', 'h1-5': 'Line up the panels', 'h1-6': 'Down to land', 'h1-7': 'Build the base',
      'h1-1b': 'The base has no sign, and plain text is not a sign yet. Put an opening tag `<h1>` before it and a closing tag `</h1>` after it.',
      'h1-2b': 'The control room needs a screen and a button. Use `<p>` for the screen and `<button>` for the button. Write some text inside each and close the tag.',
      'h1-3b': 'Supplies have nowhere to go. Make a shelf with `<ul>`, then put 3 boxes inside it with `<li>`. Tags can go inside other tags.',
      'h1-4b': 'HTML makes the parts and CSS sets how they look. Make the dome `orange` and `200px` wide. Write each one as `name: value;` inside the braces.',
      'h1-5b': 'The solar panels are stacked, so the sun cannot reach them. Put them in a row with `display: flex;` and leave 24px between them with `gap`.',
      'h1-6b': 'Everything is floating on the left. Spread it across with the value `space-between`, then bring it down with the value `flex-end`.',
      'h1-7b': 'Split the base into 3 equal columns, `1fr 1fr 1fr`, with 10px gaps. Then make `.hall` two columns wide with `span 2`.',
      'h1-1h1': 'The opening tag goes before the text and the closing tag goes after it.', 'h1-1h2': 'A closing tag has a / before its name: <h1>Base name</h1>',
      'h1-2h1': 'Add two more lines under the first, one tag on each.', 'h1-2h2': 'Line two: <p>text</p>. Line three: <button>text</button>.',
      'h1-3h1': 'Every box must sit between <ul> and </ul>.', 'h1-3h2': 'Write three lines of <li>name</li>, then close with </ul>.',
      'h1-4h1': 'Use background for the colour and width for the width.', 'h1-4h2': 'Two lines inside the braces: background: orange; and width: 200px;',
      'h1-5h1': 'Flex places the items inside it from left to right.', 'h1-5h2': 'Add display: flex; and gap: 24px; inside the braces.',
      'h1-6h1': 'justify-content works across and align-items works up and down.', 'h1-6h2': 'Add justify-content: space-between; and align-items: flex-end;',
      'h1-7h1': 'The number of columns is set on .base with grid-template-columns.', 'h1-7h2': 'Add grid-template-columns and gap to .base, and grid-column: span 2; to .hall.',
      wbracket: 'The tag {v} is incomplete. It starts with < and ends with >, with no space after <.', wopen: 'A tag was opened but {v} is missing.', wextra: '{v} has no matching opening tag.', wbrace: 'The braces do not match. Check {v}.', wcolon: '{v} needs a : between the name and the value.', wsemi: '{v} needs a ; at the end.',
      wtag: '{v} is not a known tag. Check the spelling.', wprop: '{v} is not a known property. Check the spelling.', wvalue: '{v} does not work here. Check the spelling or the unit, such as px.',
      wneed: 'The blueprint needs {n} of {v}. You have {got}.', wmany: 'You have {got} of {v}, but the blueprint needs {n}.', winside: '{v} must go inside {by}.', wtext: '{v} has no text inside.', wcolor: 'The colour of {v} does not match yet.', wsize: 'The size of {v} does not match the dashed lines yet.', wplace: '{v} is not inside the dashed lines yet.'
    }
  };
  function level(id) { return LEVELS.filter(function (l) { return l.id === id; })[0] || null; }
  return { LEVELS: LEVELS, TEXT: TEXT, level: level, readHtml: readHtml, readCss: readCss, stage: stage };
});
