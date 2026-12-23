/* บทเรียนแบบแอนิเมชัน: ฉากสั้นเล่นต่อกันเอง คำบรรยายฉากละบรรทัด (ภาพสร้างด้วย tools/cooking-art/anim_*.py)
   REEL['<แทร็ก>::<ลำดับบท>'] = [{ v: ไฟล์ assets/cooking/v-<v>.mp4|webp, s: วินาทีที่อยู่ในฉาก, th/en: [หัวข้อ, คำอธิบาย], tag: ป้ายบนภาพ [ซ้าย%, บน%, ข้อความ] }] */
(function (w) {
  'use strict';
  var D = 'assets/cooking/v-', REEL = {   // เติมบทเมื่อไฟล์ v-*.mp4 ครบ
  };
  var mem = {}, cur = null;
  /* ดึงเป็น blob ก่อนเล่น: Safari ขอวิดีโอทีละช่วง (Range) ซึ่ง service worker ตอบจากแคชไม่ได้ */
  function src(v) { return mem[v] || (mem[v] = fetch(D + v + '.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); }).catch(function (e) { delete mem[v]; throw e; })); }
  function ic(n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; }
  function stop() { if (cur) { clearInterval(cur.iv); cur = null; } }
  function mount(el, key, lang, t) {
    stop(); var L = REEL[key], C = cur = { i: 0, at: 0, on: !w.matchMedia('(prefers-reduced-motion:reduce)').matches };
    el.innerHTML = '<div class="reel"><div class="rv"><video muted loop playsinline disablepictureinpicture tabindex="-1"></video><div class="tags" aria-hidden="true"></div><div class="prog" aria-hidden="true">' + L.map(function () { return '<i><b></b></i>'; }).join('') + '</div></div>' +
      '<div class="rc" data-i18n-skip><h3></h3><p></p></div><div class="rb"><button class="btn icon" type="button" data-r="-1" aria-label="' + t('stepPrev') + '">' + ic('chevron-left') + '</button><button class="btn icon" type="button" data-r="0"></button><button class="btn icon" type="button" data-r="1" aria-label="' + t('stepNext') + '">' + ic('chevron-right') + '</button></div></div>';
    var V = el.querySelector('video'), bars = el.querySelectorAll('.prog i'), pb = el.querySelector('[data-r="0"]');
    V.muted = true;
    function btn() { pb.innerHTML = ic(C.on ? 'pause' : 'play'); pb.setAttribute('aria-label', t(C.on ? 'timerPause' : 'reelPlay')); }
    function play() { if (!C.on) { V.pause(); return; } var p = V.play(); if (p) p.catch(function (e) { if (e.name === 'NotAllowedError' && C === cur) { C.on = false; btn(); } }); } // โหมดประหยัดแบตไม่ให้เล่นเอง
    function show(i) {
      var s = L[i], x = s[lang] || s.th; C.i = i; C.at = 0; V.poster = D + s.v + '.webp'; V.removeAttribute('src'); V.load();
      el.querySelector('.rc h3').textContent = x[0]; el.querySelector('.rc p').textContent = x[1];
      el.querySelector('.tags').innerHTML = (s.tag || []).map(function (g) { return '<span style="left:' + g[0] + '%;top:' + g[1] + '%">' + g[2] + ' ' + (lang === 'en' ? 'mm' : 'มม.') + '</span>'; }).join('');
      el.querySelector('[data-r="-1"]').disabled = !i; el.querySelector('[data-r="1"]').disabled = i === L.length - 1; bar(); btn();
      src(s.v).then(function (u) { if (C === cur && C.i === i) { V.src = u; play(); } }, function () {});
      if (L[i + 1]) { src(L[i + 1].v).catch(function () {}); new Image().src = D + L[i + 1].v + '.webp'; }
    }
    function bar() { bars.forEach(function (b, j) { b.firstChild.style.transform = 'scaleX(' + (j < C.i ? 1 : j > C.i ? 0 : Math.min(1, C.at / L[C.i].s)) + ')'; }); }
    el.querySelector('.rb').addEventListener('click', function (e) {
      var b = e.target.closest('[data-r]'), d = b && +b.getAttribute('data-r'); if (!b) return;
      if (d) show(Math.max(0, Math.min(L.length - 1, C.i + d))); else { C.on = !C.on; btn(); play(); }
    });
    C.iv = setInterval(function () {
      if (!el.isConnected) { clearInterval(C.iv); return; }
      if (!C.on || (V.paused && !V.error) || document.hidden || !el.offsetParent) return;
      C.at += .1; if (C.at >= L[C.i].s && C.i < L.length - 1) show(C.i + 1); else bar();
    }, 100);
    show(0);
  }
  w.CkReel = { has: function (k) { return !!REEL[k]; }, mount: mount, stop: stop, REEL: REEL };
})(window);
