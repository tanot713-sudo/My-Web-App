/* craft-touch-cad.js — ท่านิ้วบนพื้นที่เขียนแบบของ Plano (ใช้ใน craft-frame.html เมื่อหน้าแม่ส่ง touch:'cad'; ตัวจับนิ้วอยู่ที่ craft-touch.js)
   ในแอป ล้อเมาส์บนแบบ = ซูม ไม่ใช่เลื่อน และลากปุ่มกลางไม่เลื่อน → ปัดนิ้วบนแบบส่งเป็นคำสั่ง pan (ทำงานได้ระหว่างเขียนเส้นอยู่ ไม่เข้าประวัติเลิกทำ)
   ปัดบนแผง/เมนู/กล่องโต้ตอบ = ล้อเมาส์เหมือนเดิม — แยกด้วย uiInspect().cursor ซึ่งมีค่าเฉพาะตอนชี้อยู่บนแบบจริง */
(function () {
  'use strict';
  var FINGER = { pickbox: 10, aperture: 20, gripsize: 10 }; // ระยะจับสำหรับนิ้ว (ค่าเริ่มต้นของแอป 3/10/5 พิกเซล เหมาะกับเมาส์)
  window.TanotCraftTouchCad = function () {
    var unit = 0, twist = 0, dx = 0, dy = 0, raf = 0, sized = false;
    function api() { return window.cadcraft; }
    function run(cmd, args) { try { return Promise.resolve(api().execute(cmd, args)).catch(function () {}); } catch (e) { return Promise.resolve(); } }
    function inspect() { try { return Promise.resolve(api().uiInspect()).catch(function () {}); } catch (e) { return Promise.resolve(); } }
    function frames() { return new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); }); }
    function bigger(u) {
      var s = u && u.session;
      if (sized || !s || !s.settings || !(s.documents || []).length) return;
      sized = true;
      Object.keys(FINGER).forEach(function (k) { if (s.settings[k] < FINGER[k]) run('setvar', { name: k, value: FINGER[k] }); });
    }
    return {
      /* เรียกหลังชี้ที่จุดนั้นแล้ว → true = อยู่บนแบบ */
      over: function () {
        return frames().then(function () { return Promise.all([inspect(), run('view.get')]); }).then(function (r) {
          var u = r[0], v = r[1];
          bigger(u);
          if (!u || !u.cursor || !v || !v.viewportPx) return false;
          unit = v.height / v.viewportPx[1];
          twist = (v.twist || 0) * Math.PI / 180;
          return true;
        });
      },
      pan: function (x, y) {
        dx += x; dy += y;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          var c = Math.cos(twist), s = Math.sin(twist), X = dx * unit, Y = -dy * unit;
          raf = dx = dy = 0;
          run('pan', { delta: [X * c + Y * s, Y * c - X * s] });
        });
      },
      zoomed: function (k) { unit /= k; },
      /* หลังแตะ: ตั้งระยะจับครั้งแรก · โทรศัพท์: เลือกเครื่องมือแล้วแผงเครื่องมือหลบให้เห็นแบบ */
      tapped: function () {
        setTimeout(function () {
          inspect().then(function (u) {
            bigger(u);
            if (window.innerWidth <= 700 && u && u.session && u.session.running && u.ui.showToolsets) api().request('ui.set', { showToolsets: false }).catch(function () {});
          });
        }, 200);
      }
    };
  };
})();
