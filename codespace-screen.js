/* codespace-screen.js — จอในยานของด่านที่ตอบด้วยข้อมูล (SQL, Node.js, Git): แท็บหน้าต่างๆ + ผลล่าสุด · กฎ: docs/rules/codespace.md
   CodeSpaceScreen(ฉาก, {pages: [ชื่อแท็บ], label?(ชื่อ) → ข้อความบนแท็บ, page(ชื่อ) → {cols, rows, marks?, grid?: ชีต Excel + hot/off = ช่องที่ต้องเติม/ผิด} | {text} | {node}, check(โค้ด) → ผลแบบ W.stage + show, out/outKey/noneKey: ข้อความ, gift: SVG ตอนจบชุด, ready?}) */
(function (root) {
  'use strict';
  var ROOM = '<svg class="cw-sky" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 0H800V600H0Z" class="f-tile-lo"/><path d="M0 0H800V470H0Z" class="f-ground-lo"/><g class="f-ground"><path d="M0 0H86V470H0ZM714 0H800V470H714Z"/><path d="M0 442H800V470H0Z"/></g>' +
    '<rect x="112" y="24" width="576" height="150" rx="75" class="f-hull-lo"/><rect x="124" y="36" width="552" height="126" rx="63" class="f-dark"/><g class="f-white tw">' + [[180, 80], [236, 128], [300, 60], [372, 110], [452, 66], [640, 90]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (1.6 + i % 3) + '"/>'; }).join('') + '</g><circle cx="556" cy="104" r="34" class="f-planet"/><path d="M556 70a34 34 0 0 1 0 68a48 48 0 0 0 0 -68Z" class="f-planet-lo"/>' +
    '<g class="f-gold"><circle cx="42" cy="210" r="6"/><circle cx="42" cy="236" r="6"/></g><g class="f-jade"><circle cx="42" cy="262" r="6"/><circle cx="758" cy="210" r="6"/><circle cx="758" cy="236" r="6"/></g></svg>';

  root.CodeSpaceScreen = function (host, kit) {
    var doc = root.document, code = '', dead = false, api, now = kit.pages[0], res = null;
    var T = function (k) { return kit.out[root.OME_LANG && root.OME_LANG.get() === 'en' ? 'en' : 'th'][k]; };
    function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    var sky = doc.createElement('template'), box = el('div', 'sq-box'), tabs = el('div', 'sq-tabs'), view = el('div', 'sq-view');
    sky.innerHTML = ROOM; box.setAttribute('data-i18n-skip', ''); tabs.setAttribute('role', 'group'); view.tabIndex = 0; view.setAttribute('role', 'region');
    function name(n) { return kit.label ? kit.label(n) : n; }
    function draw(fresh) { // แท็บ = แต่ละหน้า + ผลล่าสุด
      tabs.hidden = !res && !!kit.label && kit.pages.length < 2; // หน้าเดียวและไม่ใช่ชื่อตารางที่ต้องพิมพ์ = ไม่ต้องมีแท็บ
      tabs.replaceChildren.apply(tabs, kit.pages.concat(res ? ['='] : []).map(function (n) { var b = el('button', n === '=' ? 'out' : '', n === '=' ? T(kit.outKey) : name(n)); b.type = 'button'; b.setAttribute('aria-pressed', String(n === now)); b.addEventListener('click', function () { now = n; draw(); }); return b; }));
      var d = now === '=' ? res : kit.page(now); view.setAttribute('aria-label', now === '=' ? T(kit.outKey) : name(now)); view.scrollTop = 0;
      if (d.node) { view.replaceChildren(d.node); return; }
      if (d.text != null) { view.replaceChildren(el('pre', '', d.text)); return; }
      var t = el('table'), h = el('tr'), th = el('thead'), tb = el('tbody');
      d.cols.forEach(function (c) { var x = el('th', null, c); x.scope = 'col'; h.append(x); }); th.append(h);
      d.rows.forEach(function (r, i) { var tr = el('tr', (fresh ? 'in ' : '') + (d.marks && d.marks[i] || '')); tr.style.setProperty('--i', Math.min(i, 12)); r.forEach(function (v) { tr.append(el('td', '', v == null ? 'NULL' : String(v))); }); if (d.grid) r.forEach(function (v, c) { var k = String.fromCharCode(64 + c) + (i + 1), x = tr.childNodes[c]; if (c && v !== '' && !isNaN(v)) x.classList.add('num'); if (d.hot.indexOf(k) >= 0) { x.classList.add('hot'); x.dataset.cell = k; if (k === d.off) x.classList.add('off'); } }); tb.append(tr); });
      if (d.grid) t.className = 'xl'; t.append(th, tb); view.replaceChildren(t); if (!d.rows.length) view.append(el('p', null, T(kit.noneKey)));
    }
    draw(); box.append(tabs, view); host.replaceChildren(sky.content.firstChild, box);
    var ready = Promise.resolve(kit.ready).then(function () { if (!dead && kit.ready) draw(); });
    api = {
      onTap: null, onMood: null, ready: ready, mood: function (m) { if (api.onMood) api.onMood(m); }, // หน้า Bolt อยู่ข้างกล่องพูดตัวเดียว ไม่ซ้ำในจอ
      show: function (text) { code = text; host.classList.remove('solved'); if (res) { res = null; if (now === '=') now = kit.pages[0]; draw(); } },
      check: async function () { var r = await kit.check(code); if (dead) return null; if (r.show) { res = r.show; now = '='; draw(true); } return r; },
      win: function () { api.mood('hop'); host.classList.add('solved'); if (kit.gift && !box.querySelector('.sq-gift')) { var c = doc.createElement('template'); c.innerHTML = kit.gift; box.append(c.content.firstChild); } },
      close: function () { dead = true; host.classList.remove('solved'); }
    };
    return api;
  };
})(window);
