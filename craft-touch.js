/* craft-touch.js — จอสัมผัสของโปรแกรมเต็มที่วาดบน canvas (ใช้ใน craft-frame.html เมื่อหน้าแม่ส่ง touch:true; ตอนนี้ = โปรแกรมเอกสาร)
   ตัวรันเว็บของแอป (eframe) ถือว่าลากนิ้ว = ลากเมาส์ จึงเลื่อนหน้าไม่ได้ ได้แต่เลือกข้อความ → แปลงท่านิ้วก่อนถึงแอป:
     แตะ            = คลิก (ส่งต่อตอนยกนิ้ว ในตัวรับ touchend จริง — iOS เปิดแป้นพิมพ์ได้เฉพาะตอนนั้น)
     ปัดหนึ่งนิ้ว     = ล้อเมาส์ (มีแรงเฉื่อย) · ล็อกแนวตั้ง/แนวนอนตามทิศแรก
     ถ่าง/หุบสองนิ้ว = ซูม (ctrl + ล้อ) + เลื่อนตามจุดกึ่งกลาง
     ลากหนึ่งนิ้วในจุดที่แอปบอกผ่าน window.craftFingerDrags = ลากเมาส์ (วาด เซ็น ย้ายของที่เลือก)
     กดค้าง        = เลือกคำใต้นิ้ว (ดับเบิลคลิก) · ลากต่อ = shift+ลาก ขยายการเลือก
   ปากกา (Apple Pencil) = ลากเมาส์ทันทีไม่ต้องกดค้าง · เมาส์จริงผ่านตรงเหมือนเดิม
   view (craft-touch-cad.js, โปรแกรมเขียนแบบ) = ปัดบนแบบเลื่อนแบบทุกทิศ · กดค้างแล้วปล่อย = คลิกขวา (จบคำสั่ง/เมนู) · กดค้างแล้วลาก = ลากเมาส์ (กรอบเลือก)
   แอปฟังทั้ง touch และ pointer ของนิ้วเดียวกัน (ได้คลิกซ้อน → เมนูเปิดแล้วปิดเอง) จึงไม่ปล่อยของนิ้วจริงถึงแอปเลย ส่งแบบเมาส์ชุดเดียว */
(function () {
  'use strict';
  var SLOP = 8, HOLD_MS = 380;

  /* ปุ่มลบของแป้นพิมพ์ iOS: ช่องรับข้อความของแอปเป็น <input> ซ่อนที่ว่างเกือบตลอด (แอปล้างทุกครั้งที่กดปุ่มพิเศษ) และแอปทิ้ง keydown ที่ keyCode 0
     → iOS ไม่มีอะไรให้ลบ ไม่เกิด event ลบ เอกสารจึงไม่ถูกลบเลย
     ใส่ตัวอักษรกว้างศูนย์ค้างไว้ในช่อง (แอปอ่าน value แล้วไม่เห็น) แล้วเปลี่ยนทุกคำสั่งลบเป็นปุ่ม Backspace/Delete ธรรมดา 1 ครั้งส่งให้แอป */
  function iosKeys(canvas) {
    var PAD = '\u200B\u200B', proto = HTMLInputElement.prototype, seen = 0;
    var val = Object.getOwnPropertyDescriptor(proto, 'value');
    function agent(el) { return !!el && el.tagName === 'INPUT' && el.parentNode === canvas.parentNode; }
    function pad(el) {
      if (!agent(el) || el.__pad) return;
      el.__pad = true;
      Object.defineProperty(el, 'value', {
        configurable: true,
        get: function () { return val.get.call(el).replace(/\u200B/g, ''); },
        set: function (v) {
          val.set.call(el, PAD + v);
          if (document.activeElement === el) el.setSelectionRange(PAD.length + v.length, PAD.length + v.length);
        }
      });
      ['selectionStart', 'selectionEnd'].forEach(function (k) {
        var d = Object.getOwnPropertyDescriptor(proto, k);
        Object.defineProperty(el, k, { configurable: true, get: function () { var n = d.get.call(el); return n == null ? n : Math.max(0, n - PAD.length); }, set: function (n) { d.set.call(el, n + PAD.length); } });
      });
      el.value = el.value;
    }
    function tapKey(el, name) {
      ['keydown', 'keyup'].forEach(function (type) {
        var ev = new KeyboardEvent(type, { key: name, code: name, bubbles: true, cancelable: true });
        Object.defineProperty(ev, 'keyCode', { value: name === 'Delete' ? 46 : 8 });
        el.dispatchEvent(ev);
      });
    }
    window.addEventListener('focusin', function (e) { pad(e.target); }, true);
    pad(document.activeElement);
    function key(e) {
      var name = e.key === 'Delete' || e.key === 'Backspace' ? e.key : e.code === 'Backspace' || e.keyCode === 8 ? 'Backspace' : '';
      if (!e.isTrusted || !agent(e.target) || !name || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.stopImmediatePropagation(); // ไม่ preventDefault — iOS ต้องลบในช่องเองได้ ปุ่มที่กดค้างจึงลบต่อเนื่อง
      if (e.type === 'keydown') { seen = performance.now(); tapKey(e.target, name); }
    }
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('beforeinput', function (e) {
      if (!agent(e.target) || e.isComposing || !/^delete/.test(e.inputType) || e.inputType === 'deleteByCut') return;
      e.preventDefault();
      var done = performance.now() - seen < 100; // keydown ของการลบครั้งเดียวกันส่งไปแล้ว
      seen = 0;
      if (!done) tapKey(e.target, /Forward$/.test(e.inputType) ? 'Delete' : 'Backspace');
    }, true);
  }
  window.TanotCraftTouch = function (canvas, view) {
    if (!('ontouchstart' in window)) return;
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) iosKeys(canvas);
    var mode = 'idle', first = null, last = null, timer = 0, glide = 0, own = false, axis = '', vel = [0, 0], at = 0, pinch = null;

    function send(type, ev) { own = true; try { (type === 'mousemove' ? document : canvas).dispatchEvent(ev); } finally { own = false; } }
    function pointer(type, p, shift, btn) {
      send(type, new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 1, isPrimary: true, button: btn || 0, buttons: type === 'pointerup' ? 0 : btn ? 2 : 1, shiftKey: !!shift, clientX: p.x, clientY: p.y }));
    }
    function hover(p) { send('mousemove', new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y })); }
    function leave() { send('mouseleave', new MouseEvent('mouseleave', { cancelable: true })); }
    function wheel(p, dx, dy, zoom) {
      send('wheel', new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaMode: 0, deltaX: dx, deltaY: dy, ctrlKey: !!zoom, clientX: p.x, clientY: p.y }));
    }
    /* เลื่อน: ไม่มี view = ล้อเมาส์ · มี view = รอแอปบอกก่อนว่านิ้วอยู่บนแบบ (~3 เฟรม ระหว่างนั้นเก็บระยะไว้) */
    var over = false, asked = 0, late = [0, 0];
    function ask(p) {
      if (!view) return;
      var n = ++asked;
      over = null; late = [0, 0];
      hover(p);
      view.over().then(function (v) {
        if (n !== asked) return;
        over = v;
        if (late[0] || late[1]) scroll(p, late[0], late[1]);
      });
    }
    function scroll(p, dx, dy) {
      if (over === null) { late[0] += dx; late[1] += dy; } else if (over) view.pan(-dx, -dy); else wheel(p, dx, dy);
    }
    // แตะปุ่มในแอปตอนพิมพ์อยู่: แอปย้าย focus ออกจากช่องรับข้อความแล้วคืนให้เองใน ~60 ms — บน iOS แป้นพิมพ์จะหุบและไม่กลับมา
    // → กันการย้ายไว้ช่วงสั้นๆ แล้วให้แอปวาดใหม่ 1 ครั้ง (ถ้าเลิกรับข้อความจริง เช่นเปิดเมนู แอปจะย้าย focus ตอนนั้น)
    var held = null, holdTimer = 0;
    function hold() {
      var a = document.activeElement;
      clearTimeout(holdTimer);
      if (!held && a && a !== canvas && a.tagName === 'INPUT') { held = a; a.blur = canvas.focus = function () {}; }
      if (held) holdTimer = setTimeout(function () { unhold(); leave(); }, 300);
    }
    function unhold() { if (held) { delete held.blur; delete canvas.focus; held = null; } }
    function press(p, shift) { hold(); hover(p); pointer('pointerdown', p, shift); }
    function release(p, up) {
      if (up !== false) pointer('pointerup', p);
      // iOS เปิดแป้นพิมพ์เฉพาะเมื่อ focus ในตัวรับ touchend จริง — ช่องรับข้อความของแอปได้ focus ไปแล้วตอน pointerdown
      var a = document.activeElement;
      if (!held && a && a !== canvas && a.tagName === 'INPUT') { a.blur(); a.focus({ preventScroll: true }); }
      requestAnimationFrame(function () { if (mode === 'idle') leave(); }); // เอาสถานะชี้ค้างออก
    }
    function pt(t) { return { x: t.clientX, y: t.clientY, id: t.identifier }; }
    function stopGlide() { if (glide) { cancelAnimationFrame(glide); glide = 0; leave(); } }
    function two(ts) {
      var a = ts[0], b = ts[1];
      return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.max(10, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) };
    }
    function startGlide(p) {
      var t0 = performance.now();
      glide = requestAnimationFrame(function step(t) {
        var dt = Math.min(40, Math.max(0, t - t0)); t0 = t;
        var k = Math.exp(-dt / 325);
        vel[0] *= k; vel[1] *= k;
        if (Math.hypot(vel[0], vel[1]) < 0.03) { glide = 0; leave(); return; }
        wheel(p, -vel[0] * dt, -vel[1] * dt);
        glide = requestAnimationFrame(step);
      });
    }

    /* แอปบอกจุดที่นิ้วต้อง "ลาก" ไม่ใช่เลื่อน (เครื่องมือวาด กล่องลายเซ็น ของที่เลือกไว้) — ตอนนี้มีแค่ Pagino ที่บอก แอปอื่นไม่มีฟังก์ชันนี้ */
    function draws(p) {
      var ask = window.craftFingerDrags, r;
      if (typeof ask !== 'function') return false;
      r = canvas.getBoundingClientRect();
      return !!ask(p.x - r.left, p.y - r.top);
    }

    function onStart(e) {
      var t = e.changedTouches[0];
      if (mode === 'drag' || mode === 'word') return;
      if (mode === 'idle' && t.touchType === 'stylus') { stopGlide(); mode = 'drag'; last = pt(t); press(last); return; }
      stopGlide();
      if (e.touches.length === 1) {
        mode = 'wait'; first = last = pt(t); axis = ''; vel = [0, 0]; at = e.timeStamp;
        ask(first);
        clearTimeout(timer);
        timer = setTimeout(function () { if (mode !== 'wait') return; if (view) mode = 'held'; else holdWord(); }, HOLD_MS);
      } else if (e.touches.length === 2) {
        clearTimeout(timer);
        mode = 'pinch'; pinch = two(e.touches);
        if (view) ask(pinch); else hover(pinch);
      }
    }
    /* กดค้างด้วยนิ้ว = เลือกคำใต้นิ้วทันที (ดับเบิลคลิก) แบบมือถือทั่วไป — เดิมได้แค่เคอร์เซอร์ ไม่มีแถบสี ผู้ใช้จึงคิดว่ายังไม่ติดแล้วยกนิ้ว
       ลากต่อ = กด shift ที่จุดนิ้วแล้วลาก (ขยายจากคำที่เลือก) · ไม่ลาก = ยกนิ้วแล้วคำยังเลือกอยู่ กดลบได้เลย */
    var ext = false;
    function holdWord() {
      mode = 'word'; ext = false;
      // แอปนับดับเบิลคลิกจากเวลาที่วาดแต่ละเฟรม (egui: < 0.3 วิ) — เครื่องที่วาดช้ากว่านั้นจึงไม่เคยเลือกคำ
      // → หยุดนาฬิกาของเฟรมนี้ไว้ระหว่างสองคลิก แล้วคืนหลังแอปวาดคลิกที่สองแล้ว
      var t0 = performance.now(), thaw = function () { delete performance.now; };
      performance.now = function () { return t0; };
      press(first); pointer('pointerup', first);
      setTimeout(function () {
        try { if (mode === 'word' && !ext) { press(first); pointer('pointerup', first); } }
        finally { requestAnimationFrame(function () { requestAnimationFrame(thaw); }); }
      }, 40);
    }
    /* เฟรมวาดช้า (แบบใหญ่/เครื่องช้า): ตัวจับเวลากดค้างครบก่อนหรือหลังการขยับ/ยกนิ้วที่เกิดไปแล้ว → ตัดสินจากเวลาของนิ้วจริง */
    function judge(e) { if (view && (mode === 'wait' || mode === 'held')) mode = e.timeStamp - at < HOLD_MS ? 'wait' : 'held'; }
    function onMove(e) {
      if (mode === 'drag') { last = pt(e.changedTouches[0]); hover(last); return; }
      if (mode === 'word') {
        last = pt(e.changedTouches[0]);
        if (ext) hover(last);
        else if (Math.hypot(last.x - first.x, last.y - first.y) >= SLOP) { ext = true; press(last, true); }
        return;
      }
      if (mode === 'pinch' && e.touches.length >= 2) {
        var n = two(e.touches);
        if (view) hover(n);
        if (Math.abs(n.d - pinch.d) > 0.5) wheel(n, 0, -100 * Math.log(n.d / pinch.d), true);
        if (over) view.zoomed(n.d / pinch.d);
        if (n.x !== pinch.x || n.y !== pinch.y) scroll(n, pinch.x - n.x, pinch.y - n.y);
        pinch = n;
        return;
      }
      var p = pt(e.changedTouches[0]);
      if (first && Math.hypot(p.x - first.x, p.y - first.y) >= SLOP) judge(e);
      if (mode === 'held') {
        if (Math.hypot(p.x - first.x, p.y - first.y) >= SLOP) { mode = 'drag'; press(first); last = p; hover(p); }
        return;
      }
      if (mode === 'wait') {
        var dx = p.x - first.x, dy = p.y - first.y;
        if (Math.hypot(dx, dy) < SLOP) return;
        clearTimeout(timer);
        if (draws(first)) { mode = 'drag'; press(first); last = p; hover(p); return; }
        mode = 'pan';
        axis = view ? '' : Math.abs(dx) > 1.5 * Math.abs(dy) ? 'x' : Math.abs(dy) > 1.5 * Math.abs(dx) ? 'y' : '';
        hover(first);
        last = first;
      }
      if (mode !== 'pan') return;
      var mx = axis === 'y' ? 0 : p.x - last.x, my = axis === 'x' ? 0 : p.y - last.y;
      var dt = Math.max(1, e.timeStamp - at);
      vel = [0.6 * vel[0] + 0.4 * mx / dt, 0.6 * vel[1] + 0.4 * my / dt];
      at = e.timeStamp; last = p;
      scroll(first, -mx, -my);
    }
    function onEnd(e) {
      clearTimeout(timer);
      judge(e);
      if (mode === 'drag') { if (!e.touches.length) { mode = 'idle'; release(last); } return; }
      if (mode === 'word') { if (!e.touches.length) { mode = 'idle'; release(last, ext); } return; }
      if (mode === 'wait' && e.type === 'touchend') { mode = 'idle'; press(first); release(first); if (view) view.tapped(); }
      else if (mode === 'held') { mode = 'idle'; if (e.type === 'touchend') { hover(first); pointer('pointerdown', first, false, 2); pointer('pointerup', first, false, 2); } requestAnimationFrame(leave); }
      else if (mode === 'pan' && !e.touches.length) {
        if (over === false && e.type === 'touchend' && e.timeStamp - at < 60 && Math.hypot(vel[0], vel[1]) > 0.1) startGlide(first); else leave();
      } else if (mode === 'pinch' && e.touches.length) { return; }
      else if (mode === 'pinch') leave();
      if (!e.touches.length) mode = 'idle';
    }
    function on(type, fn) {
      window.addEventListener(type, function (e) {
        if (own || e.target !== canvas) return;
        if (fn(e) === true) return;
        e.stopImmediatePropagation();
        if (e.cancelable) e.preventDefault();
      }, { capture: true, passive: false });
    }
    on('touchstart', onStart); on('touchmove', onMove); on('touchend', onEnd); on('touchcancel', onEnd);
    // pointer ของนิ้ว/ปากกาจริงไม่ถึงแอป (เมาส์จริงผ่าน) · ซูมทั้งหน้าของ Safari ปิด
    function fingers(e) { return e.pointerType === 'mouse' || e.pointerType === ''; }
    on('pointerdown', fingers); on('pointerup', fingers);
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { on(t, function () {}); });
  };
})();
