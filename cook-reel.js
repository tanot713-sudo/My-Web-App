/* บทเรียนแบบแอนิเมชัน: ฉากสั้นเล่นต่อกันเอง คำบรรยายฉากละบรรทัด (ภาพสร้างด้วย tools/cooking-art/anim_*.py)
   REEL['<แทร็ก>::<ลำดับบท>'] = [{ v: ไฟล์ assets/cooking/v-<v>.mp4|webp, s: วินาทีที่อยู่ในฉาก, th/en: [หัวข้อ, คำอธิบาย], tag: ป้ายบนภาพ [ซ้าย%, บน%, [ไทย, อังกฤษ]] }] */
(function (w) {
  'use strict';
  var D = 'assets/cooking/v-', REEL = {
    'kitchen-basics::0': [
      { v: 'pinch', s: 8, th: ['หนีบโคนใบมีด', 'นิ้วโป้งกับนิ้วชี้หนีบใบ อีกสามนิ้วกำด้าม'], en: ['Pinch the blade', 'Thumb and index on the blade, three fingers on the handle'] },
      { v: 'claw', s: 6.6, th: ['งอนิ้วเป็นกรงเล็บ', 'ข้อนิ้วกันใบมีดไว้ ปลายนิ้วหลบเข้าใน'], en: ['Curl into a claw', 'Knuckles guide the blade, fingertips tucked in'] },
      { v: 'rock', s: 7, th: ['โยกมีด', 'ปลายมีดแตะเขียงไว้ ยกแค่ด้ามขึ้นลง'], en: ['Rock the knife', 'Keep the tip on the board, lift only the handle'] },
      { v: 'julienne', s: 6.6, th: ['ซอยเส้น', 'หนา 3 มม. ยาว 4–5 ซม. ผัดแล้วสุกพร้อมกัน'], en: ['Julienne', '3 mm sticks, 4–5 cm long, cook evenly'] },
      { v: 'brunoise', s: 6.6, th: ['เต๋าจิ๋ว', 'เอาเส้นซอยมาตัดขวาง ได้ลูกเต๋า 3 มม.'], en: ['Brunoise', 'Cut the sticks across into 3 mm cubes'] },
      { v: 'dice', s: 6, th: ['เต๋า 3 ขนาด', 'ชิ้นเล็กสุกเร็วกว่าชิ้นใหญ่'], en: ['Three dice sizes', 'Small pieces cook faster'], tag: [[17, 66, ['5 มม.', '5 mm']], [47, 72, ['13 มม.', '13 mm']], [80, 78, ['20 มม.', '20 mm']]] },
      { v: 'chiffonade', s: 10, th: ['ม้วนใบแล้วซอย', 'ซ้อนใบ ม้วนให้แน่น ซอยขวาง ใบไม่ช้ำ'], en: ['Roll and slice', 'Stack, roll tight, slice across, no bruising'] }],
    'kitchen-basics::1': [
      { v: 'hone', s: 6.4, th: ['ปรับคมก่อนใช้', 'รูดกับเหล็กแกว่ง ดัดคมที่งอให้กลับมาตรง'], en: ['Hone before use', 'A honing rod straightens a bent edge'] },
      { v: 'stone', s: 5.4, th: ['ทื่อจริงค่อยลับ', 'เอียงใบมีดให้มุมคงที่ตลอดหิน'], en: ['Sharpen when dull', 'Hold the same angle along the stone'], tag: [[50, 14, ['ตะวันตก 18–22° · ญี่ปุ่น 12–17°', 'Western 18–22° · Japanese 12–17°']]] },
      { v: 'tomato', s: 5.6, th: ['ลองคมกับมะเขือเทศ', 'มีดคมผ่านผิวได้โดยไม่ต้องกดแรง'], en: ['Test on a tomato', 'A sharp knife slips through the skin'] },
      { v: 'knifecare', s: 5.4, th: ['ล้าง เช็ด เก็บบล็อก', 'ล้างมีดด้วยมือ เช็ดแห้งทันที ไม่ปนกับช้อนส้อม'], en: ['Wash, dry, store', 'Hand-wash, dry at once, keep in a block'] }],
    'kitchen-basics::2': [
      { v: 'mise', s: 5.8, th: ['เตรียมให้ครบก่อนเปิดไฟ', 'ล้าง หั่น ตวง แยกถ้วยไว้ พอลงกระทะจะได้ไม่ต้องหยุด'], en: ['Prep before heat', 'Wash, cut, measure, then cook without stopping'] },
      { v: 'wash', s: 5.4, th: ['ล้างด้วยน้ำไหล', 'แยกใบให้น้ำผ่านถึงซอก ไม่แช่ทิ้งไว้'], en: ['Rinse under running water', 'Separate the leaves, do not soak'] },
      { v: 'marinate', s: 5.6, th: ['หมักให้พอดี', 'ชิ้นเล็ก 30 นาที–2 ชั่วโมง นานไปเนื้อเละ'], en: ['Marinate just enough', 'Small pieces 30 min–2 h, longer turns mushy'] },
      { v: 'blanch', s: 6.4, th: ['ลวกแล้วลงน้ำแข็ง', 'เดือดจัด 30 วินาที–2 นาที ผักเขียวและยังกรอบ'], en: ['Blanch, then ice', 'Hard boil 30 s–2 min, stays green and crisp'] },
      { v: 'roomtemp', s: 5.4, th: ['ขนมอบ พักของให้หายเย็น', 'เนย ไข่ นม ตั้งไว้ที่อุณหภูมิห้องก่อนใช้'], en: ['Baking: lose the chill', 'Bring butter, eggs and milk to room temperature'] }],
    'kitchen-basics::3': [
      { v: 'saute', s: 5.4, th: ['ผัด', 'ไฟแรง น้ำมันน้อย ขยับกระทะตลอด'], en: ['Sauté', 'High heat, little oil, keep it moving'] },
      { v: 'deepfry', s: 5.4, th: ['ทอดจมน้ำมัน', 'น้ำมันท่วมชิ้น สุกเหลืองรอบด้าน'], en: ['Deep-fry', 'Fully covered in oil, golden all round'] },
      { v: 'heat3', s: 5.4, th: ['น้ำร้อน 3 ระดับ', 'เดือดจัด เคี่ยว และลวกไข่ ใช้ไฟไม่เท่ากัน'], en: ['Three water heats', 'Boil, simmer and poach'], tag: [[27, 20, ['ต้ม 100°C', 'Boil 100°C']], [73, 20, ['เคี่ยว 85–96°C', 'Simmer 85–96°C']], [50, 88, ['โพช 60–82°C', 'Poach 60–82°C']]] },
      { v: 'steaming', s: 5.4, th: ['นึ่ง', 'ไอน้ำทำให้สุก อาหารไม่โดนน้ำ'], en: ['Steam', 'Cooked by steam, never touching the water'] },
      { v: 'braise', s: 6.8, th: ['จี่แล้วตุ๋น', 'ทำผิวให้เกรียมก่อน แล้วเคี่ยวไฟอ่อนจนเปื่อย'], en: ['Sear, then braise', 'Brown first, then cook low until tender'] }],
    'kitchen-basics::4': [
      { v: 'danger', s: 5.8, th: ['โซนอันตราย 4–60°C', 'เชื้อโตเร็วสุด วางไว้ไม่เกิน 2 ชั่วโมง'], en: ['Danger zone 4–60°C', 'Bacteria grow fastest, 2 hours at most'] },
      { v: 'cores', s: 5.4, th: ['วัดกลางชิ้น', 'เนื้อชิ้นพักต่ออย่างน้อย 3 นาทีก่อนตัด'], en: ['Check the centre', 'Rest whole cuts at least 3 minutes'], tag: [[20, 73, ['สัตว์ปีก 74°C', 'Poultry 74°C']], [50, 83, ['เนื้อบด 71°C', 'Ground 71°C']], [77, 73, ['เนื้อชิ้น 63°C', 'Whole cuts 63°C']]] },
      { v: 'cross', s: 5.4, th: ['แยกเขียง', 'เนื้อดิบเขียงหนึ่ง ผักกินสดอีกเขียง ล้างมือทุกครั้ง'], en: ['Separate boards', 'Raw meat on one, fresh food on another, wash hands'] },
      { v: 'oilfire', s: 6.2, th: ['น้ำมันลุก ปิดฝา', 'ปิดฝาตัดอากาศ ห้ามสาดน้ำเด็ดขาด'], en: ['Oil fire: lid on', 'Cut off the air, never use water'] }],
    'kitchen-basics::5': [
      { v: 'knives3', s: 5.4, th: ['มีด 3 เล่ม', 'มีครบสามเล่มก็ทำได้เกือบทุกงาน'], en: ['Three knives', 'These three cover almost every job'], tag: [[50, 20, ['มีดเชฟ', 'Chef\'s']], [50, 57, ['มีดปอก', 'Paring']], [50, 79, ['มีดหยัก', 'Bread']]] },
      { v: 'pots4', s: 5.6, th: ['หม้อกับกระทะ', 'เลือกตามปริมาณและความติดกระทะ'], en: ['Pots and pans', 'Pick by volume and how much food sticks'], tag: [[33, 16, ['หม้อด้าม: ซอส', 'Saucepan']], [74, 12, ['หม้อใหญ่: ซุป', 'Stockpot']], [30, 90, ['กระทะก้นแบน', 'Sauté pan']], [76, 90, ['กันติด: ไข่', 'Non-stick']]] },
      { v: 'tools4', s: 5.6, th: ['ของที่ควรมี', 'วัดได้ ตวงได้ คีบได้ ไม่ต้องกะด้วยตา'], en: ['Handy tools', 'Measure and grip instead of guessing'], tag: [[30, 21, ['เขียงแยกสี', 'Colour boards']], [63, 30, ['เทอร์โมมิเตอร์', 'Thermometer']], [33, 85, ['ถ้วยตวง', 'Measuring cups']], [75, 89, ['คีม', 'Tongs']]] }],
    'kitchen-basics::6': [
      { v: 'spoons3', s: 5.6, th: ['3 ช้อนชา = 1 ช้อนโต๊ะ', 'หนึ่งช้อนโต๊ะเท่ากับ 15 มล.'], en: ['3 tsp = 1 tbsp', 'One tablespoon is 15 ml'] },
      { v: 'cup240', s: 5.6, th: ['1 ถ้วย = 240 มล.', 'เท่ากับ 16 ช้อนโต๊ะ'], en: ['1 cup = 240 ml', 'That is 16 tablespoons'], tag: [[14, 37, ['240 มล.', '240 ml']]] },
      { v: 'weigh', s: 5.6, th: ['ถ้วยเท่ากัน หนักไม่เท่ากัน', 'สูตรบอกเป็นกรัม ใช้ตาชั่ง'], en: ['Same cup, different weight', 'If the recipe says grams, use a scale'], tag: [[20, 22, ['แป้ง 120 ก.', 'Flour 120 g']], [80, 72, ['น้ำตาล 200 ก.', 'Sugar 200 g']]] }],
    'thai-recipes::0': [
      { v: 'ty1', s: 5.6, th: ['ต้มหัวกับเปลือกกุ้ง', 'จนน้ำเป็นสีส้ม แล้วช้อนเปลือกทิ้ง'], en: ['Boil the shells', 'Until the water turns orange, then strain'] },
      { v: 'ty2', s: 5.8, th: ['ใส่สมุนไพร', 'ตะไคร้ ข่า ใบมะกรูด หอมแดง พริก ต้มให้กลิ่นออก'], en: ['Add the herbs', 'Lemongrass, galangal, lime leaf, shallot, chili'] },
      { v: 'ty3', s: 5.6, th: ['น้ำพริกเผา น้ำปลา', 'คนให้ละลาย แล้วชิม'], en: ['Chili paste, fish sauce', 'Stir until dissolved, then taste'] },
      { v: 'ty4', s: 6.2, th: ['เห็ดก่อน กุ้งทีหลัง', 'กุ้งแค่ 30 วินาที–1 นาที นานไปเหนียว'], en: ['Mushrooms, then shrimp', 'Shrimp 30 s–1 min, longer turns rubbery'] },
      { v: 'ty5', s: 5.6, th: ['ปิดไฟแล้วบีบมะนาว', 'บีบตอนเดือดจะขมและหายหอม โรยผักชี'], en: ['Heat off, then lime', 'Boiling makes it bitter, finish with cilantro'] }],
    'thai-recipes::1': [
      { v: 'pt1', s: 5.8, th: ['เคี่ยวซอส', 'น้ำตาลปีบ มะขามเปียก น้ำปลา'], en: ['Simmer the sauce', 'Palm sugar, tamarind, fish sauce'] },
      { v: 'pt2', s: 6.4, th: ['กุ้ง เต้าหู้ แล้วไข่', 'ผัดสุกแล้วดันไปข้าง ตอกไข่ คนให้กระจาย'], en: ['Shrimp, tofu, egg', 'Push aside, crack the egg, scramble'] },
      { v: 'pt3', s: 5.8, th: ['ใส่เส้น ราดซอส', 'ไฟแรง ผัดเร็ว ให้เส้นซึมซอสแต่ไม่แฉะ'], en: ['Noodles and sauce', 'High heat, quick toss, not soggy'] },
      { v: 'pt4', s: 5.4, th: ['ถั่วงอก กุยช่าย', 'ผัดเร็วๆ ให้ผักยังกรอบ'], en: ['Sprouts and chives', 'Toss fast so they stay crisp'] },
      { v: 'pt5', s: 5.6, th: ['ปิดไฟ จัดจาน', 'โรยถั่วลิสง เสิร์ฟกับมะนาวและถั่วงอกสด'], en: ['Heat off, plate', 'Peanuts on top, lime and fresh sprouts aside'] }],
    'thai-recipes::2': [
      { v: 'gc1', s: 5.8, th: ['หัวกะทิแตกมัน', 'คน 3–5 นาที จนน้ำมันลอยขึ้นมา'], en: ['Split the coconut cream', 'Stir 3–5 min until the oil rises'] },
      { v: 'gc2', s: 5.8, th: ['ผัดพริกแกง', '1–2 นาที จนหอม'], en: ['Fry the curry paste', '1–2 minutes until fragrant'] },
      { v: 'gc3', s: 5.8, th: ['ใส่ไก่', 'ผัดจนด้านนอกเปลี่ยนเป็นสีขาว'], en: ['Add the chicken', 'Stir until the outside turns white'] },
      { v: 'gc4', s: 6, th: ['หางกะทิ แล้วมะเขือ', 'พอเดือดค่อยใส่มะเขือ ปรุงรส'], en: ['Coconut milk, eggplant', 'Add eggplant once it boils, then season'] },
      { v: 'gc5', s: 5.4, th: ['ปิดไฟ ใส่ใบหอม', 'ใบมะกรูดกับโหระพา คนให้ทั่ว'], en: ['Heat off, add leaves', 'Lime leaf and Thai basil, stir through'] }],
    'thai-recipes::3': [
      { v: 'st1', s: 5.6, th: ['ตำกระเทียม พริก', 'พอแตกหยาบๆ ไม่ต้องละเอียด'], en: ['Pound garlic and chili', 'Roughly broken, not fine'] },
      { v: 'st2', s: 5.4, th: ['ถั่วฝักยาว ถั่วลิสง', 'ตำเบาๆ ให้บุบแต่ยังกรอบ'], en: ['Long beans, peanuts', 'Pound gently, keep them crisp'] },
      { v: 'st3', s: 5.8, th: ['มะเขือเทศ กุ้งแห้ง น้ำปรุง', 'น้ำปลา มะนาว น้ำตาลปีบ ตำให้เข้ากัน'], en: ['Tomato, shrimp, dressing', 'Fish sauce, lime, palm sugar'] },
      { v: 'st4', s: 6.2, th: ['ตำสลับพลิก', 'ตำ 3–4 ครั้ง แล้วใช้ช้อนพลิกก้นครกขึ้นมา'], en: ['Pound and flip', 'Pound 3–4 times, then turn it over with a spoon'] }],
    'thai-recipes::4': [
      { v: 'st1', s: 5.6, th: ['โขลกกระเทียม พริก', 'แตกหยาบๆ พอ'], en: ['Pound garlic and chili', 'Rough is enough'] },
      { v: 'kp2', s: 5.4, th: ['ลงน้ำมันร้อนจัด', 'ผัด 30 วินาที–1 นาที จนหอม'], en: ['Into very hot oil', '30 s–1 min until fragrant'] },
      { v: 'kp3', s: 6.4, th: ['หมูสับ อย่าเพิ่งคน', 'ทิ้งไว้ 20 วินาทีให้เกรียม แล้วค่อยคน'], en: ['Pork: wait first', 'Sear 20 seconds, then break it up'] },
      { v: 'kp4', s: 5.4, th: ['ราดซอส', 'หมูเกือบสุกค่อยราด ผัดให้เข้ากัน'], en: ['Pour in the sauce', 'When the pork is nearly cooked, then toss'] },
      { v: 'kp5', s: 5.8, th: ['ปิดไฟ ใส่กะเพรา', 'ความร้อนที่เหลือทำให้ใบสลดพอดี'], en: ['Heat off, add basil', 'Leftover heat wilts the leaves'] },
      { v: 'kp6', s: 5.8, th: ['ไข่ดาวขอบกรอบ', 'น้ำมันร้อนจัด ตักราดหน้าไข่'], en: ['Crispy fried egg', 'Very hot oil, spooned over the top'] }]
  };
  var mem = {}, cur = null;
  /* ดึงเป็น blob ก่อนเล่น: Safari ขอวิดีโอทีละช่วง (Range) ซึ่ง service worker ตอบจากแคชไม่ได้ */
  function src(v) { return mem[v] || (mem[v] = fetch(D + v + '.mp4').then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); }).catch(function (e) { delete mem[v]; throw e; })); }
  /* วิดีโอฉากเดียววนไป (โหมดทำจริง) — โหลดไม่ได้/ลดการเคลื่อนไหว/ประหยัดแบต = ค้างภาพนิ่ง */
  function loop(V, v) { V.muted = true; if (w.matchMedia('(prefers-reduced-motion:reduce)').matches) return; src(v).then(function (u) { if (!V.isConnected) return; V.src = u; var p = V.play(); if (p) p.catch(function () {}); }, function () {}); }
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
      el.querySelector('.tags').innerHTML = (s.tag || []).map(function (g) { return '<span style="left:' + g[0] + '%;top:' + g[1] + '%">' + g[2][lang === 'en' ? 1 : 0] + '</span>'; }).join('');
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
  w.CkReel = { has: function (k) { return !!REEL[k]; }, mount: mount, stop: stop, src: src, loop: loop, REEL: REEL };
})(window);
