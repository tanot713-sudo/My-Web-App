/* craft-touch.js — จอสัมผัสของโปรแกรมเต็มที่วาดบน canvas (ใช้ใน craft-frame.html เมื่อหน้าแม่ส่ง touch:true; ตอนนี้ = โปรแกรมเอกสาร)
   ตัวรันเว็บของแอป (eframe) ถือว่าลากนิ้ว = ลากเมาส์ จึงเลื่อนหน้าไม่ได้ ได้แต่เลือกข้อความ → แปลงท่านิ้วก่อนถึงแอป:
     แตะ            = คลิก (ส่งต่อตอนยกนิ้ว ในตัวรับ touchend จริง — iOS เปิดแป้นพิมพ์ได้เฉพาะตอนนั้น)
     ปัดหนึ่งนิ้ว     = ล้อเมาส์ (มีแรงเฉื่อย) · ล็อกแนวตั้ง/แนวนอนตามทิศแรก
     ถ่าง/หุบสองนิ้ว = ซูม (ctrl + ล้อ) + เลื่อนตามจุดกึ่งกลาง
     กดค้างแล้วลาก  = ลากเมาส์ (เลือกข้อความ, แถบเลื่อน, จับมุมรูป)
   ปากกา (Apple Pencil) = ลากเมาส์ทันทีไม่ต้องกดค้าง · เมาส์จริงผ่านตรงเหมือนเดิม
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
  /* ตัวบันทึกชั่วคราว (หาสาเหตุลากเลือกไม่ติดบน iPhone จริง): เฉพาะเมื่อ URL ของหน้าแม่มี ?touchlog=1 — ไม่มี = ไม่ทำอะไรเลย
     shortcut: ใช้หาบั๊กครั้งเดียว, เอาออกเมื่อแก้เสร็จ */
  var tlog = null;
  try { if (/[?&]touchlog=1/.test(parent.location.search)) tlog = []; } catch (e) {}
  function note(s) {
    if (!tlog) return;
    var box = document.getElementById('tanotTouchLog');
    if (!box) {
      box = document.createElement('pre');
      box.id = 'tanotTouchLog';
      box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99999;margin:0;padding:4px 6px;max-width:96vw;font:11px/1.3 monospace;background:rgba(0,0,0,.78);color:#9f9;pointer-events:none;white-space:pre-wrap';
      document.body.appendChild(box);
    }
    tlog.push(Math.round(performance.now() % 100000) + ' ' + s);
    if (tlog.length > 40) tlog.shift();
    box.textContent = tlog.join('\n');
  }
  function docLen(w) {
    try { Promise.resolve(window.wordcraft.execute('document.text', {})).then(function (r) { note('> doc ' + w + ' len=' + ((r && r.text) || '').length); }, function () {}); } catch (e) {}
  }
  window.TanotCraftTouch = function (canvas) {
    if (tlog) {
      note('ua ' + (/iP(hone|ad)/.test(navigator.userAgent) ? 'ios' : navigator.maxTouchPoints > 1 ? 'mac-touch' : 'other') + ' touch=' + ('ontouchstart' in window));
      ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'contextmenu', 'selectstart', 'keydown', 'beforeinput', 'focusin', 'focusout'].forEach(function (t) {
        var moves = 0;
        window.addEventListener(t, function (e) {
          if (/^pointer/.test(t)) return; // ซ้ำกับ touch — ไม่ต้องเก็บ
          if (t === 'touchmove') { if (++moves % 10 !== 1) return; }
          else if (t === 'touchend' || t === 'touchcancel') { if (moves) note('  (touchmove x' + moves + ')'); moves = 0; }
          var tg = e.target === canvas ? 'canvas' : e.target && e.target.tagName ? e.target.tagName.toLowerCase() : 'win';
          var tc = e.touches ? ' n=' + e.touches.length + (e.changedTouches[0] ? ' ' + Math.round(e.changedTouches[0].clientX) + ',' + Math.round(e.changedTouches[0].clientY) + ' ' + (e.changedTouches[0].touchType || '') : '') : '';
          var pe = e.pointerType ? ' ' + e.pointerType + (e.isTrusted ? '' : '*') : '';
          var k = t === 'keydown' ? ' ' + e.key + '/' + e.keyCode + (e.isTrusted ? '' : '*') : t === 'beforeinput' ? ' ' + e.inputType : '';
          note(t + ' ' + tg + tc + pe + k + ' mode=' + mode + (e.defaultPrevented ? ' prev' : ''));
          if (t === 'keydown' && e.isTrusted) docLen('before');
          if (t === 'keydown' && e.isTrusted) setTimeout(function () { docLen('after'); }, 400);
        }, { capture: true, passive: true });
      });
    }
    if (!('ontouchstart' in window)) return;
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) iosKeys(canvas);
    var mode = 'idle', first = null, last = null, timer = 0, glide = 0, own = false, axis = '', vel = [0, 0], at = 0, pinch = null;

    function send(type, ev) { own = true; try { (type === 'mousemove' ? document : canvas).dispatchEvent(ev); } finally { own = false; } }
    function pointer(type, p) {
      send(type, new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: p.x, clientY: p.y }));
    }
    function hover(p) { send('mousemove', new MouseEvent('mousemove', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y })); }
    function leave() { send('mouseleave', new MouseEvent('mouseleave', { cancelable: true })); }
    function wheel(p, dx, dy, zoom) {
      send('wheel', new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaMode: 0, deltaX: dx, deltaY: dy, ctrlKey: !!zoom, clientX: p.x, clientY: p.y }));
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
    function press(p) { note('> press ' + Math.round(p.x) + ',' + Math.round(p.y) + ' mode=' + mode); hold(); hover(p); pointer('pointerdown', p); }
    function release(p) {
      note('> release ' + Math.round(p.x) + ',' + Math.round(p.y));
      pointer('pointerup', p);
      if (tlog) setTimeout(function () {
        try { Promise.resolve(window.wordcraft.execute('document.selection', {})).then(function (r) { note('> sel len=' + ((r && r.text) || '').length + ' focus=' + (document.activeElement && document.activeElement.tagName)); }, function () {}); } catch (e) {}
      }, 250);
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

    function onStart(e) {
      var t = e.changedTouches[0];
      if (mode === 'drag') return;
      if (mode === 'idle' && t.touchType === 'stylus') { stopGlide(); mode = 'drag'; last = pt(t); press(last); return; }
      stopGlide();
      if (e.touches.length === 1) {
        mode = 'wait'; first = last = pt(t); axis = ''; vel = [0, 0]; at = e.timeStamp;
        clearTimeout(timer);
        timer = setTimeout(function () { note('> hold fired mode=' + mode); if (mode === 'wait') { mode = 'drag'; press(first); } }, HOLD_MS);
      } else if (e.touches.length === 2) {
        clearTimeout(timer);
        mode = 'pinch'; pinch = two(e.touches); hover(pinch);
      }
    }
    function onMove(e) {
      if (mode === 'drag') { last = pt(e.changedTouches[0]); hover(last); return; }
      if (mode === 'pinch' && e.touches.length >= 2) {
        var n = two(e.touches);
        if (Math.abs(n.d - pinch.d) > 0.5) wheel(n, 0, -100 * Math.log(n.d / pinch.d), true);
        if (n.x !== pinch.x || n.y !== pinch.y) wheel(n, pinch.x - n.x, pinch.y - n.y);
        pinch = n;
        return;
      }
      var p = pt(e.changedTouches[0]);
      if (mode === 'wait') {
        var dx = p.x - first.x, dy = p.y - first.y;
        if (Math.hypot(dx, dy) < SLOP) return;
        clearTimeout(timer);
        note('> pan after ' + Math.round(e.timeStamp - at) + 'ms');
        mode = 'pan';
        axis = Math.abs(dx) > 1.5 * Math.abs(dy) ? 'x' : Math.abs(dy) > 1.5 * Math.abs(dx) ? 'y' : '';
        hover(first);
        last = first;
      }
      if (mode !== 'pan') return;
      var mx = axis === 'y' ? 0 : p.x - last.x, my = axis === 'x' ? 0 : p.y - last.y;
      var dt = Math.max(1, e.timeStamp - at);
      vel = [0.6 * vel[0] + 0.4 * mx / dt, 0.6 * vel[1] + 0.4 * my / dt];
      at = e.timeStamp; last = p;
      wheel(first, -mx, -my);
    }
    function onEnd(e) {
      clearTimeout(timer);
      if (mode === 'drag') { if (!e.touches.length) { mode = 'idle'; release(last); } return; }
      if (mode === 'wait' && e.type === 'touchend') { mode = 'idle'; press(first); release(first); }
      else if (mode === 'pan' && !e.touches.length) {
        if (e.type === 'touchend' && e.timeStamp - at < 60 && Math.hypot(vel[0], vel[1]) > 0.1) startGlide(first); else leave();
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
