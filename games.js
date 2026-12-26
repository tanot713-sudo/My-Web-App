/* games.js — หน้ารวมเกม (games.html) · กฎ: docs/rules/games.md
   เพิ่มเกม = เพิ่ม 1 แถวใน GAMES + ภาพ assets/games/<id>-bg.webp (ฉากทึบ) และ <id>-fg.webp (ตัวเด่น พื้นโปร่ง) + ชื่อใน STR
   ไม่มี href = "เร็วๆ นี้" (กดไม่ได้) · หมวดสร้างจากเกมที่มีจริง · meta = ข้อมูลจริงของผู้เล่นเท่านั้น ห้ามใส่ตัวเลขสมมติ */
(function (root) {
  'use strict';
  var T = root.OME_I18N.scope('games', {
    th: { title: 'เกม', cats: 'ประเภทเกม', all: 'ทั้งหมด', rpg: 'สวมบทบาท', racing: 'แข่งรถ', skill: 'ฝึกทักษะ',
      play: 'เล่น', cont: 'เล่นต่อ', soon: 'เร็วๆ นี้', level: 'เลเวล {n}', wpm: '{n} คำ/นาที',
      typingName: 'สอนพิมพ์', musicName: 'เรียนดนตรี', stages: 'ผ่าน {n} ด่าน', got: 'ดาว {n} ดวง', racingName: 'แข่งรถ', wordsName: 'เกมคำศัพท์', lawName: 'เกมกฎหมาย' },
    en: { title: 'Games', cats: 'Game type', all: 'All', rpg: 'Role-playing', racing: 'Racing', skill: 'Skills',
      play: 'Play', cont: 'Continue', soon: 'Coming soon', level: 'Level {n}', wpm: '{n} WPM',
      typingName: 'Typing', musicName: 'Music', stages: '{n} stages passed', got: '{n} stars', racingName: 'Racing', wordsName: 'Word game', lawName: 'Law game' }
  });
  var GAMES = [
    { id: 'himavanta', name: 'Himavanta', cat: 'rpg', href: 'rpg.html', big: true, meta: heroMeta },
    { id: 'typing', cat: 'skill', href: 'typing.html', meta: typingMeta },
    { id: 'music', cat: 'skill', href: 'music.html', meta: musicMeta },
    { id: 'codespace', name: 'Homeward', cat: 'skill', href: 'codespace.html', meta: starMeta },
    { id: 'racing', cat: 'racing' },
    { id: 'words', cat: 'skill' },
    { id: 'law', cat: 'skill' }
  ];

  var calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var EASE = 'cubic-bezier(.16,.9,.24,1)';
  var cat = 'all', leaving = false;
  root.OME_PAGE_LIVE_LANG = true;

  function hero() {
    var s = root.TanotData.read('tanot:rpg:save', null);
    return s && s.char && typeof s.char === 'object' ? s.char : null;
  }
  function heroMeta() {
    var c = hero(); if (!c) return '';
    return T('level', { n: root.OME_I18N.number(Math.max(1, Math.floor(+c.level || 1))) }) + (c.name ? ' · ' + String(c.name).slice(0, 12) : '');
  }
  function typingMeta() {
    var s = root.TanotData.read('tanot:typing:sprint', null) || {};
    var best = Math.max.apply(null, ['en', 'th'].map(function (k) { return s[k] && +s[k].wpm || 0; }));
    return best > 0 ? T('wpm', { n: root.OME_I18N.number(Math.round(best)) }) : '';
  }

  function musicMeta() {
    var p = root.TanotData.read('tanot:music:play', null) || {}, n = Object.keys(p).filter(function (k) { return p[k] && p[k].pass === true; }).length;
    return n ? T('stages', { n: root.OME_I18N.number(n) }) : '';
  }
  function starMeta() {
    var s = root.TanotData.read('tanot:codespace:save', null) || {}, n = 0;
    Object.keys(s).forEach(function (k) { var b = s[k] && s[k].stars; n += (b & 1) + (b >> 1 & 1) + (b >> 2 & 1); });
    return n ? T('got', { n: root.OME_I18N.number(n) }) : '';
  }

  function img(cls, src) { var i = el('img', cls); i.src = src; i.alt = ''; i.decoding = 'async'; i.width = i.height = 640; i.draggable = false; return i; }
  function tile(g) {
    var li = el('li', g.big ? 'big' : ''); li.dataset.id = g.id; li.dataset.cat = g.cat;
    var a = el(g.href ? 'a' : 'div', 'gt g-' + g.id + (g.href ? '' : ' soon'));
    if (g.href) { a.href = g.href; a.draggable = false; }
    var tilt = el('div', 'gt-tilt'), frame = el('div', 'g-frame');
    frame.appendChild(img('gt-bg', 'assets/games/' + g.id + '-bg.webp'));
    frame.appendChild(el('span', 'gt-shine'));
    var name = el('div', 'gt-name'), b = el('b', null, g.name || T(g.id + 'Name'));
    name.appendChild(b);
    name.appendChild(el('span', null, !g.href ? T('soon') : (g.meta && g.meta()) || T(g.cat)));
    frame.appendChild(name);
    tilt.appendChild(el('span', 'gt-glow')); tilt.appendChild(frame);
    tilt.appendChild(img('gt-fg', 'assets/games/' + g.id + '-fg.webp'));
    a.appendChild(tilt); li.appendChild(a);
    if (g.href) wire(a, li);
    return li;
  }

  /* เอียง + แสงตามเมาส์ (เฉพาะเมาส์/ปากกา) — เขียนแค่ตัวแปร CSS ครั้งเดียวต่อเฟรม */
  function wire(a, li) {
    var raf = 0, ev = null;
    a.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || calm.matches) return;
      ev = e; a.classList.add('near');
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0; var r = li.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        a.style.setProperty('--ry', ((x - .5) * 16).toFixed(2) + 'deg'); a.style.setProperty('--rx', ((.5 - y) * 12).toFixed(2) + 'deg');
        a.style.setProperty('--sx', (x * 100).toFixed(1) + '%'); a.style.setProperty('--sy', (y * 100).toFixed(1) + '%');
      });
    });
    a.addEventListener('pointerleave', function () { a.classList.remove('near'); a.style.removeProperty('--rx'); a.style.removeProperty('--ry'); });
    a.addEventListener('click', function (e) { launch(e, a, li.querySelector('.g-frame'), [].slice.call(li.querySelectorAll('.gt-bg,.gt-fg'))); });
  }

  /* กดเล่น: ภาพเกมขยายเต็มจอแล้วจึงเปลี่ยนหน้า · Ctrl/กลาง/แท็บใหม่ และ reduced motion = ลิงก์ปกติ */
  function plain(e) { return e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || calm.matches || !Element.prototype.animate; }
  function go(href, ms) {
    var veil = el('div', 'veil g-leave'); document.body.appendChild(veil);
    veil.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration: ms, fill: 'forwards' });
    setTimeout(function () { root.location.href = href; }, ms);
  }
  function launch(e, a, frame, pics) {
    if (plain(e)) return;
    e.preventDefault(); if (leaving) return; leaving = true;
    var r = frame.getBoundingClientRect(), vw = root.innerWidth, vh = root.innerHeight, k = Math.max(vw / r.width, vh / r.height) * 1.04;
    var box = el('div', 'launch g-leave'); box.style.width = r.width + 'px'; box.style.height = r.height + 'px';
    pics.forEach(function (p) { var c = p.cloneNode(); c.className = ''; box.appendChild(c); });
    document.body.appendChild(box);
    box.animate([{ transform: 'translate(' + r.left + 'px,' + r.top + 'px) scale(1)' },
      { transform: 'translate(' + (vw - r.width * k) / 2 + 'px,' + (vh - r.height * k) / 2 + 'px) scale(' + k + ')' }], { duration: 560, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
    if (box.children[1]) box.children[1].animate([{ transform: 'none' }, { transform: 'scale(1.12)' }], { duration: 560, easing: 'ease-in', fill: 'forwards' });
    go(a.href, 560);
  }
  $('stage-play').addEventListener('click', function (e) { // เกมเด่น: กล้องพุ่งเข้าประตูปรางค์
    if (plain(e)) return;
    e.preventDefault(); if (leaving) return; leaving = true;
    $('stage-view').animate([{ transform: 'none' }, { transform: 'scale(2.6)' }], { duration: 640, easing: 'cubic-bezier(.6,0,.6,1)', fill: 'forwards' });
    go(this.href, 640);
  });
  root.addEventListener('pageshow', function (e) { // กลับมาจากเกมด้วยปุ่มย้อนกลับ (bfcache)
    if (!e.persisted) return;
    leaving = false;
    document.querySelectorAll('.g-leave').forEach(function (n) { n.remove(); });
    $('stage-view').getAnimations().forEach(function (x) { x.cancel(); });
    render();
  });

  function render() {
    var list = $('games'); list.textContent = '';
    GAMES.forEach(function (g) { var li = tile(g); li.hidden = !shown(g.cat); list.appendChild(li); });
    var cats = ['all']; GAMES.forEach(function (g) { if (cats.indexOf(g.cat) < 0) cats.push(g.cat); });
    var box = $('cats'); box.textContent = '';
    cats.forEach(function (c) {
      var b = el('button', 'chip', T(c)); b.type = 'button'; b.dataset.cat = c; b.setAttribute('aria-pressed', String(c === cat));
      b.addEventListener('click', function () { filter(c); });
      box.appendChild(b);
    });
    $('stage-play').textContent = T(hero() ? 'cont' : 'play');
    $('stage-meta').textContent = heroMeta();
    document.title = T('title') + ' | Tanot';
  }
  function shown(c) { return cat === 'all' || c === cat; }

  /* เปลี่ยนประเภท: ไทล์ที่อยู่ต่อเลื่อนไปที่ใหม่ (FLIP) ไทล์ใหม่ผุดขึ้นตามจังหวะ */
  function filter(c) {
    if (c === cat) return;
    cat = c;
    var lis = [].slice.call($('games').children);
    var before = lis.map(function (li) { return li.hidden ? null : li.getBoundingClientRect(); });
    lis.forEach(function (li) { li.getAnimations().forEach(function (a) { a.cancel(); }); li.hidden = !shown(li.dataset.cat); });
    $('cats').querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cat === cat)); });
    if (calm.matches || !lis[0].animate) return;
    var after = lis.map(function (li) { return li.hidden ? null : li.getBoundingClientRect(); }), n = 0;
    lis.forEach(function (li, i) {
      var a = before[i], b = after[i]; if (!b) return;
      if (a) li.animate([{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + a.width / b.width + ')' }, { transformOrigin: '0 0', transform: 'none' }], { duration: 460, easing: EASE });
      else pop(li, n++ * 60);
    });
  }
  function pop(li, delay) {
    li.animate([{ opacity: 0, transform: 'translateY(46px) scale(.8) rotate(-2deg)' }, { opacity: 1, transform: 'translateY(-6px) scale(1.02) rotate(.4deg)', offset: .7 }, { opacity: 1, transform: 'none' }],
      { duration: 560, delay: delay, easing: EASE, fill: 'backwards' });
  }

  root.GameScene($('stage'), $('scene'), [$('scene'), $('stage-view')]);
  render();
  if (!calm.matches && Element.prototype.animate) [].forEach.call($('games').children, function (li, i) { pop(li, 120 + i * 75); });
  root.OME_LANG.onChange(render);
  root.TanotData.onChange(function (keys) { if (['tanot:rpg:save', 'tanot:typing:sprint', 'tanot:music:play', 'tanot:codespace:save'].some(function (k) { return keys.indexOf(k) >= 0; })) render(); });
})(window);
