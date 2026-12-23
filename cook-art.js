/* ภาพจานอาหารของ cooking.html — SVG วาดด้วยโค้ด มองจากด้านบน (กะเพรา/ขั้นตอน/เชฟ/ฉาก = assets/cooking/*.webp) */
(function (w) {
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function f(n) { return n.toFixed(1); }
  var INK = '#43211a'; function ol(k) { return ' stroke="' + INK + '" stroke-width="' + (k < 5 ? .7 : k < 9 ? 1.3 : 2) + '" stroke-linejoin="round"'; }
  function at(x, y, r, deg, inner) { return '<g transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(r() * deg) + ')">' + inner + '</g>'; }
  /* เส้นลอยตัว: เส้นหมึกหนาอยู่ใต้เส้นสี */
  function inked(d, c, w, hi) { return '<g fill="none" stroke-linecap="round"><path d="' + d + '" stroke="' + INK + '" stroke-width="' + f(w + 2.4) + '"/><path d="' + d + '" stroke="' + c + '" stroke-width="' + f(w) + '"/>' + (hi ? '<path d="' + d + '" stroke="#fff" stroke-opacity=".6" stroke-width="' + f(w * .28) + '" stroke-dasharray="' + hi + '"/>' : '') + '</g>'; }
  var S = {
    bit: function (x, y, c, r, k) { var w = k * (.85 + r() * .5); return at(x, y, r, 60, '<ellipse rx="' + f(w) + '" ry="' + f(k * .8) + '" fill="' + c + '"' + ol(k) + '/>' + (k > 5 ? '<path d="M' + f(-w * .55) + ' ' + f(-k * .2) + 'Q' + f(-w * .3) + ' ' + f(-k * .6) + ' ' + f(w * .2) + ' ' + f(-k * .5) + '" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="' + f(k * .22) + '" stroke-linecap="round"/>' : '')); },
    leaf: function (x, y, c, r, k) { return at(x, y, r, 360, '<path d="M' + -k + ' 0Q' + -k * .2 + ' ' + -k * .95 + ' ' + k + ' 0Q' + -k * .2 + ' ' + k * .95 + ' ' + -k + ' 0Z" fill="' + c + '"' + ol(k) + '/><path d="M' + -k * .9 + ' 0Q' + -k * .1 + ' ' + -k * .75 + ' ' + k * .9 + ' 0Z" fill="#c9f27b" fill-opacity=".4"/><path d="M' + -k * .8 + ' 0H' + k * .75 + '" stroke="' + INK + '" stroke-opacity=".5" stroke-width="1.1"/>'); },
    slab: function (x, y, c, r, k) { return at(x, y, r, 180, '<rect x="' + -k + '" y="' + -k * .6 + '" width="' + k * 2 + '" height="' + k * 1.25 + '" rx="' + k * .35 + '" fill="' + c + '"' + ol(k) + '/><path d="M' + -k * .9 + ' ' + k * .25 + 'H' + k * .9 + '" stroke="' + INK + '" stroke-opacity=".28" stroke-width="' + k * .4 + '"/><path d="M' + -k * .65 + ' ' + -k * .3 + 'H' + k * .2 + 'M' + k * .45 + ' ' + -k * .3 + 'h.1" stroke="#fff" stroke-opacity=".85" stroke-width="' + k * .17 + '" stroke-linecap="round"/>'); },
    ring: function (x, y, c, r, k) { return at(x, y, r, 0, '<circle r="' + k + '" fill="' + c + '"' + ol(k) + '/><circle r="' + k * .66 + '" fill="#fffbe0" fill-opacity=".75"/><path d="M' + -k * .5 + ' ' + -k * .3 + 'A' + k * .6 + ' ' + k * .6 + ' 0 0 1 0 ' + -k * .55 + '" fill="none" stroke="#fff" stroke-width="' + k * .16 + '" stroke-linecap="round"/>'); },
    ball: function (x, y, c, r, k) { return at(x, y, r, 0, '<circle r="' + k + '" fill="' + c + '"' + ol(k) + '/><path d="M' + -k * .85 + ' ' + k * .3 + 'A' + k * .9 + ' ' + k * .9 + ' 0 0 0 ' + k * .88 + ' ' + -k * .1 + 'Q' + k * .3 + ' ' + k * .75 + ' ' + -k * .85 + ' ' + k * .3 + 'Z" fill="' + INK + '" fill-opacity=".3"/><ellipse cx="' + -k * .32 + '" cy="' + -k * .4 + '" rx="' + k * .28 + '" ry="' + k * .18 + '" fill="#fff" fill-opacity=".9" transform="rotate(-30)"/>'); },
    shrimp: function (x, y, c, r, k) { var d = 'M' + -k + ' ' + k * .3 + 'A' + k + ' ' + k + ' 0 1 1 ' + k * .7 + ' ' + k * .7; return at(x, y, r, 360, '<path d="M' + k * .6 + ' ' + k * .7 + 'l' + k * .9 + ' ' + k * .1 + 'l' + -k * .5 + ' ' + k * .75 + 'Z" fill="#e2452b"' + ol(k) + '/>' + inked(d, c, k * .72, '2 ' + f(k * .5)) + '<path d="' + d + '" fill="none" stroke="#e2452b" stroke-opacity=".75" stroke-width="' + k * .7 + '" stroke-dasharray="2.4 ' + k * .5 + '" />'); },
    strand: function (x, y, c, r, k) { return at(x, y, r, 180, inked('M' + -k + ' 0q' + f(k * .6) + ' ' + f((r() - .5) * k * 1.6) + ' ' + f(k) + ' 0t' + f(k) + ' ' + f((r() - .5) * k), c, k * .19, f(k * .5) + ' ' + f(k * 3))); },
    chili: function (x, y, c, r, k) { return at(x, y, r, 360, inked('M' + -k + ' 0q' + k + ' ' + k * .7 + ' ' + k * 2 + ' 0', c, k * .55, f(k * .5) + ' ' + k * 9)); }
  };
  function scatter(list, R, seed, cx, cy) {
    var r = rng(seed), o = '';
    list.forEach(function (b) { // [ชนิด, สี, จำนวน, ขนาด]
      for (var i = 0; i < b[2]; i++) {
        var a = r() * 6.283, d = Math.sqrt(r()) * Math.max(0, R - b[3]), c = Array.isArray(b[1]) ? b[1][i % b[1].length] : b[1];
        o += S[b[0]](cx + Math.cos(a) * d, cy + Math.sin(a) * d, c, r, b[3]);
      }
    });
    return o;
  }
  function egg(x, y, k, edge, yolk) {
    var d = 'M-30-6C-34-26-12-34 4-30 20-36 36-20 32-2 38 16 20 32 4 28-14 36-34 20-30-6Z';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="' + d + '" fill="' + (edge || '#e09a34') + '" stroke="' + INK + '" stroke-width="6.5" stroke-linejoin="round"/><path d="' + d + '" fill="#fffef8" stroke="' + (edge || '#e09a34') + '" stroke-width="3.6"/><path d="M-24 8C-20 24-6 26 4 22 18 26 30 14 28 2 22 14 8 16-2 15-12 17-20 14-24 8Z" fill="#dfe3f4"/>' +
      '<circle r="13" cy="-2" fill="' + (yolk || '#ffab12') + '" stroke="' + INK + '" stroke-width="1.6"/><path d="M-12 1A12 12 0 0 0 12 1Q0 9-12 1Z" fill="#ef7a08"/><ellipse cx="-4.5" cy="-7" rx="4.6" ry="3" fill="#fff" transform="rotate(-28 -4.5 -7)"/><circle cx="4.5" cy="-8" r="1.5" fill="#fff"/></g>';
  }
  function plate(inner) { return '<circle cx="100" cy="106" r="93" fill="' + INK + '" fill-opacity=".22"/><circle cx="100" cy="100" r="93" fill="#fffdf8" stroke="' + INK + '" stroke-width="3"/><path d="M9.9 116A91.5 91.5 0 0 0 190.1 116 102 102 0 0 1 9.9 116Z" fill="#cfd3ea"/><circle cx="100" cy="100" r="70" fill="#eeeaf2" stroke="#b9b4cb" stroke-width="1.5"/><path d="M22 74A82 82 0 0 1 56 31" fill="none" stroke="#7fc4e8" stroke-width="4" stroke-linecap="round"/><path d="M178 126A82 82 0 0 1 144 169" fill="none" stroke="#7fc4e8" stroke-width="4" stroke-linecap="round"/>' + inner; }
  function bowl(c, inner) { return '<circle cx="100" cy="107" r="91" fill="' + INK + '" fill-opacity=".22"/><circle cx="100" cy="100" r="92" fill="#3a6fc4" stroke="' + INK + '" stroke-width="3"/><path d="M10.9 116A90.5 90.5 0 0 0 189.1 116 101 101 0 0 1 10.9 116Z" fill="#254a94"/><circle cx="100" cy="100" r="82" fill="#fffdf8" stroke="' + INK + '" stroke-width="2"/><circle cx="100" cy="100" r="75" fill="' + c + '" stroke="' + INK + '" stroke-width="1.6"/>' + inner + '<path d="M40 74A66 66 0 0 1 74 41M82 37h.1" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round"/>'; }
  var P = ['#b0653a', '#c97f4c', '#944d2a'], G = ['#35a04a', '#4fbb55', '#278040'];
  var D = {
    'seed-omelet': function () { return plate('<path d="M40 96C36 62 66 40 98 42 134 36 164 62 161 98 166 136 134 160 100 157 64 162 36 134 40 96Z" fill="#c97a17"/><path d="M46 96C44 66 70 48 98 49 130 44 156 68 153 98 157 130 130 152 100 149 68 153 44 130 46 96Z" fill="#f2b233"/>' + scatter([['bit', ['#d98a1f', '#fbd06a'], 34, 6], ['bit', P, 12, 4]], 48, 11, 100, 99)); },
    'seed-tomjued': function () { return bowl('#ecdcae', scatter([['leaf', ['#cfe0a0', '#e6edc4'], 9, 20], ['ring', '#f3cf62', 5, 15], ['ball', ['#b98a68', '#a87955'], 6, 12], ['bit', '#4c9a45', 16, 3]], 68, 5, 100, 100)); },
    'seed-morningglory': function () { return plate(scatter([['strand', ['#4f9a42', '#2f7a3a', '#74b45c'], 46, 26], ['leaf', G, 18, 15], ['bit', '#f1dfae', 9, 4], ['chili', '#d6322b', 7, 6]], 66, 9, 100, 100)); },
    'seed-friedrice': function () { return plate(scatter([['bit', ['#f0d9a0', '#e6c987', '#f7e7bd'], 230, 4], ['bit', ['#f4b52f', '#f7c957'], 20, 7], ['bit', '#3f9148', 22, 3]], 58, 21, 100, 100) + [0, 1, 2].map(function (i) { return '<circle cx="' + (150 + i * 5) + '" cy="' + (74 + i * 22) + '" r="15" fill="#5fa04e"/><circle cx="' + (150 + i * 5) + '" cy="' + (74 + i * 22) + '" r="12" fill="#dcedc0"/>'; }).join('')); },
    'seed-kaprao': function () { return plate('<circle cx="76" cy="82" r="46" fill="#fbfaf6"/>' + scatter([['bit', ['#fff', '#eeeadf'], 120, 3.4]], 46, 3, 76, 82) + '<g>' + scatter([['bit', P, 90, 6], ['leaf', G, 13, 13], ['chili', '#d6322b', 9, 5]], 42, 17, 116, 122) + '</g>' + egg(76, 70, 1.05)); },
    'seed-garlicpork': function () { return plate(scatter([['slab', ['#9c5c2c', '#b57038', '#874a22'], 15, 19], ['bit', ['#f0c36a', '#dda040'], 48, 4], ['leaf', G, 4, 9]], 62, 8, 100, 100)); },
    'seed-yumwoonsen': function () { return plate(scatter([['strand', ['#e9e4d2', '#d8d2bb', '#f6f2e4'], 60, 26], ['bit', P, 20, 5], ['shrimp', '#f0805a', 5, 13], ['strand', '#a5487f', 11, 11], ['leaf', G, 9, 9], ['chili', '#d6322b', 7, 5]], 64, 13, 100, 100)); },
    'seed-palo': function () { return bowl('#6b3a1a', scatter([['slab', ['#a35f38', '#8c4b28'], 7, 16], ['slab', '#d59a45', 4, 14]], 66, 6, 100, 100) + [[78, 78], [124, 92], [92, 128]].map(function (p) { return '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="19" ry="15" fill="#c98f5a"/><ellipse cx="' + (p[0] - 5) + '" cy="' + (p[1] - 5) + '" rx="6" ry="3.5" fill="#fff" fill-opacity=".4"/>'; }).join('')); },
    'seed-greencurry': function () { return bowl('#a9bf72', scatter([['slab', ['#f0dcc0', '#e6cba6'], 9, 14], ['ring', '#4d8f3f', 7, 13], ['leaf', G, 9, 14], ['chili', '#d6322b', 6, 8]], 68, 15, 100, 100)); },
    'seed-tomyum': function () { return bowl('#e0702c', scatter([['bit', ['#f4a24c', '#c9501a'], 26, 4], ['ball', ['#d8c4a4', '#c9b08a'], 7, 12], ['shrimp', '#f58f6a', 5, 16], ['leaf', G, 6, 13], ['chili', '#c41f1f', 6, 6]], 68, 4, 100, 100)); },
    'seed-padthai': function () { return plate(scatter([['strand', ['#d28a45', '#c0743a', '#e2a55f'], 66, 27], ['strand', '#f5f1df', 14, 13], ['strand', '#3f9148', 10, 12], ['shrimp', '#f0805a', 4, 14], ['bit', '#e8c98c', 26, 3]], 64, 19, 100, 100) + '<path d="M140 52a24 24 0 0 1 32 32z" fill="#6fae3f"/><path d="M144 56a19 19 0 0 1 24 24z" fill="#d8ec9c"/>'); },
    'seed-namprik': function () { return plate(scatter([['leaf', ['#7db65c', '#a9cf7e'], 9, 18], ['strand', '#3f9148', 12, 22]], 68, 23, 100, 100) + '<circle cx="86" cy="92" r="36" fill="#2f5d8a"/><circle cx="86" cy="92" r="31" fill="#7d4a30"/>' + scatter([['bit', ['#9c6242', '#623622'], 22, 5], ['chili', '#d6322b', 5, 5]], 29, 5, 86, 92) + '<ellipse cx="142" cy="122" rx="19" ry="15" fill="#fff"/><circle cx="142" cy="122" r="9" fill="#f7b02c"/>'); }
  };
  function svg(inner, vb, label) { return '<svg viewBox="' + vb + '"' + (label ? ' data-i18n-skip role="img" aria-label="' + label + '"' : ' aria-hidden="true"') + '>' + inner + '</svg>'; }
  /* กระทะ + เปลวไฟรอบขอบตามระดับไฟ 0-3 */

  /* ── เชฟ: mood = smile | joy | shock | think | fire (ตัวละครของเว็บ ออกแบบเอง) ── */
  function kitchen(id) {
    if (id === 'seed-kaprao') return '<img src="assets/cooking/hero.webp" alt="">' + w.CkArt.chef('smile', 1);
    return '<img class="hbg" src="assets/cooking/board.webp" alt=""><span class="hdish">' + w.CkArt.dish(id, '') + '</span>' + w.CkArt.chef('smile', 1);
  }
  function im(k, x, y, w, h) { return '<image href="assets/cooking/' + k + '.webp" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none"/>'; }
  D['seed-kaprao'] = function () { return im('kaprao', 0, 11, 200, 178); };
  w.CkArt = { chef: function (m, full) { return '<img class="chef" src="assets/cooking/chef-' + (full ? 'full-' : '') + m + '.webp" alt="" draggable="false">'; }, kitchen: kitchen, dish: function (id, label) { return D[id] ? svg(D[id](), '0 0 200 200', label) : ''; },
    step: function (i, bad, label) { return '<img class="pic" src="assets/cooking/s' + (i + 1) + (bad ? '-bad' : '-ok') + '.webp" alt="' + (label || '') + '">'; } };
})(window);
