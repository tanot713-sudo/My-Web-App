/* game-scene.js — ฉากป่าหิมพานต์ที่ใช้ร่วมกันของ games.html และหน้าเริ่ม rpg.html (สไตล์: game-theme.css) */
(function (root) {
  'use strict';
  var calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  /* area = พื้นที่ที่ฟังเมาส์ · layers = element ที่รับ --mx/--my (-1..1) · scene = กล่อง .g-scene ที่ใส่หิ่งห้อย */
  root.GameScene = function (area, scene, layers) {
    for (var i = 0; i < 14; i++) { // ตำแหน่งกระจายแบบตายตัว (อัตราส่วนทอง) ภาพจึงเหมือนเดิมทุกครั้ง
      var f = document.createElement('i'); f.className = 'g-fly';
      f.style.cssText = '--x:' + (i * 61.8 % 92 + 4).toFixed(1) + '%;--y:' + (38 + i * 37.3 % 48).toFixed(1) + '%;--t:' + (6 + i * 1.7 % 5).toFixed(1) + 's;--w:-' + (i * 2.3 % 9).toFixed(1) + 's';
      scene.appendChild(f);
    }
    var raf = 0, x = 0, y = 0;
    area.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || calm.matches) return;
      var r = area.getBoundingClientRect(); x = (e.clientX - r.left) / r.width * 2 - 1; y = (e.clientY - r.top) / r.height * 2 - 1;
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; layers.forEach(function (n) { n.style.setProperty('--mx', x.toFixed(3)); n.style.setProperty('--my', y.toFixed(3)); }); });
    });
    var bar = document.querySelector('meta[name="theme-color"]'); // แถบบนของเบราว์เซอร์มือถือเป็นสีเดียวกับฉาก
    if (bar) bar.content = getComputedStyle(document.body).getPropertyValue('--game-night').trim();
  };
})(window);
