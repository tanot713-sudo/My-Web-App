/* ══════════════════════════════════════════════════════════════════
   Tanot — "เข้าครัว" (แท็บแรกของ cooking.html): เส้นทางฝึก 8 ด่าน · โหมดทำจริงทีละขั้น · เกมสั้น
   โหมดเล่น = cook-play.js · เรียนเครื่องครัว = cook-gear.js · ภาพ = cook-art.js/assets/cooking/ · ข้อความ = cook-str.js
   ตรรกะด่าน/บันทึก (STAGES, logRow, goodCount …) อยู่ใน cooking-plan-calc.js
   คีย์: tanot:cooking:log (sync list) — ไม่แตะ tanot:cooking:xp|streak|badges|progress|notes · อ่านสูตรที่ผู้ใช้แก้แล้วเสมอ
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var CP = window.CookPlan, UI = window.CookPlanUI, TD = window.TanotData, T = CkT, K_LOG = 'tanot:cooking:log';
  var K = function (s) { return 'seed-' + s; }, $ = function (id) { return document.getElementById(id); }, esc = UI.esc;
  var ic = function (n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; };
  var SEED = {}; CP.seedRecipes(0).forEach(function (r) { SEED[r.id] = r; });

  /* ── ข้อมูล ── */
  function log() { return UI.rd(K_LOG); }
  /* จานในด่านที่ผู้ใช้ลบสูตรไปแล้ว ยังฝึกได้จากสูตรตั้งต้น */
  function recipe(id) { return UI.recipeById(id) || SEED[id] || null; }
  function gearDone() { var o = {}; log().forEach(function (r) { if (r.kind === 'gear') o[r.id.slice(5)] = 1; }); return o; }
  function gearSave(id) { if (!gearDone()[id]) UI.upsert(K_LOG, { id: 'gear-' + id, kind: 'gear', at: Date.now() }); render(); }

  /* ── เนื้อหาที่สอน ── */
  /* t = เวลา (วินาที) · use = วัตถุดิบที่ใช้ในขั้นนี้ · ok/bad = ได้ที่แล้ว/ถ้าพลาด · ภาพ = assets/cooking/s<ขั้น>-ok|bad.webp
     ภาพของแต่ละจาน = CkArt.stepSrc · โหมดเล่นมีเฉพาะ PLAY · เนื้อหาบทเรียนเป็นไทยอย่างเดียว (data-i18n-skip) */
  var GUIDE = {}; GUIDE[K('kaprao')] = [
    { title: 'โขลกพริกกับกระเทียม', heat: null, use: ['พริกขี้หนู', 'กระเทียม'], ok: 'แหลกหยาบ ยังเห็นเป็นชิ้น', bad: 'ละเอียดเป็นเนื้อครีม จะไหม้เร็ว ตอนผัดให้ลดเป็นไฟอ่อน' },
    { title: 'ทอดไข่ดาว', heat: 2, t: 120, use: ['ไข่ไก่', 'น้ำมันพืช'], ok: 'ขอบกรอบสีทอง ไข่ขาวสุกทั้งแผ่น ตักพักไว้', bad: 'ขอบไหม้แต่ไข่ขาวยังใส ให้ลดไฟ แล้วตักน้ำมันราดหน้าไข่' },
    { title: 'ผัดพริกกระเทียมให้หอม', heat: 2, t: 30, use: [], ok: 'กระเทียมเหลืองอ่อน หอมขึ้นมา ใส่หมูได้เลย', bad: 'กระเทียมน้ำตาลเข้มจะขม ตักทิ้งแล้วเริ่มขั้นนี้ใหม่' },
    { title: 'ใส่หมูสับ ผัดให้ร่วน', heat: 3, t: 180, use: ['หมูสับ'], ok: 'หมูร่วนเป็นเม็ด ไม่เหลือสีชมพู', bad: 'น้ำออกท่วม หมูซีด ให้เร่งไฟแล้วรอจนน้ำงวดก่อนปรุงรส' },
    { title: 'ปรุงรส', heat: 3, t: 60, use: ['น้ำปลา', 'ซีอิ๊วดำ', 'น้ำตาลทราย'], ok: 'ซอสเคลือบหมูเป็นเงา ก้นกระทะไม่มีน้ำ ชิมก่อนใส่ใบ', bad: 'เค็มไป เติมน้ำเปล่าทีละช้อนโต๊ะ แล้วผัดให้งวด' },
    { title: 'ปิดไฟ แล้วใส่ใบกะเพรา', heat: 0, t: 15, use: ['ใบกะเพรา'], ok: 'ใบเพิ่งสลด ยังเขียว ตักเสิร์ฟทันที', bad: 'ใบดำและเหี่ยว แปลว่าไฟยังแรง ยกกระทะออกจากเตาเลย' }];
  GUIDE[K('omelet')] = [
    { title: 'ตีไข่กับหมูสับ', heat: null, use: ['ไข่ไก่', 'หมูสับ', 'น้ำปลา'], ok: 'ขึ้นฟองทั่วหน้า หมูกระจาย ไม่จับเป็นก้อน', bad: 'ไข่ขาวยังเป็นลิ่ม หมูจับก้อน ยีหมูให้แตกแล้วตีต่อ' },
    { title: 'ตั้งน้ำมันให้ร้อน', heat: 2, use: ['น้ำมันพืช'], ok: 'หยดไข่ลงไปแล้วฟูลอยขึ้นทันที เทไข่ได้เลย', bad: 'น้ำมันมีควัน แปลว่าร้อนเกินไป ปิดไฟ รอให้หายควันก่อน' },
    { title: 'เทไข่ลงกระทะ', heat: 2, t: 90, use: [], ok: 'ขอบฟู มีฟองเดือดรอบแผ่น ปล่อยไว้ ไม่ต้องคน', bad: 'ไข่แบน ไม่มีฟอง แปลว่าน้ำมันยังไม่ร้อน ไข่จะอมน้ำมัน เร่งไฟขึ้น' },
    { title: 'กลับด้าน ทอดให้เหลือง', heat: 2, t: 90, use: [], ok: 'เหลืองทองทั้งสองด้าน ขอบกรอบ', bad: 'ข้างนอกไหม้ แต่หมูข้างในอาจยังดิบ ครั้งหน้าลดไฟตั้งแต่ขอบเริ่มเหลือง' },
    { title: 'ตักพัก แล้วผ่าดูข้างใน', heat: 0, use: [], ok: 'หมูไม่เหลือสีชมพู ไข่ไม่เยิ้ม ถ้ามีที่วัด ตรงกลางต้องถึง 71°C', bad: 'หมูยังชมพู ไข่ยังเยิ้ม เอากลับไปทอดไฟอ่อนจนสุก' }];
  /* จานที่มีวิดีโอทีละขั้น: v = ฉากใน assets/cooking/v-<v>.mp4 (ชุดเดียวกับบทเรียน) · ไม่มี bad = ไม่มีปุ่มเทียบ · ตัวเลขมาจากบทเรียน/สูตรเดิมเท่านั้น */
  GUIDE[K('tomjued')] = [
    { v: 'tj1', title: 'โขลกกระเทียมกับพริกไทย', heat: null, use: ['กระเทียม', 'พริกไทย'], ok: 'แหลกเข้ากันดีแล้ว' },
    { v: 'tj2', title: 'คลุกกับหมูสับ ปั้นเป็นก้อน', heat: null, use: ['หมูสับ'], ok: 'ปั้นขนาดเท่าๆ กัน จะได้สุกพร้อมกัน' },
    { v: 'tj3', title: 'น้ำซุปเดือด ใส่หมูก้อน', heat: 2, use: ['น้ำซุป'], ok: 'ผ่าดูไม่เหลือสีชมพู ถ้ามีที่วัด ตรงกลางต้องถึง 71°C' },
    { v: 'tj4', title: 'ใส่ผักกาดขาวกับเต้าหู้', heat: 2, use: ['ผักกาดขาว', 'เต้าหู้ไข่'], ok: 'ผักนิ่ม คนเบาๆ เต้าหู้จะไม่แตก' },
    { v: 'tj5', title: 'ปรุงรส ปิดไฟ โรยต้นหอม', heat: 0, use: ['ซีอิ๊วขาว', 'ต้นหอม'], ok: 'ชิมก่อนปิดไฟ' }];
  GUIDE[K('tomyum')] = [
    { v: 'ty1', title: 'ต้มหัวกับเปลือกกุ้ง', heat: 3, use: ['น้ำซุป'], ok: 'น้ำเป็นสีส้ม แล้วช้อนเปลือกทิ้ง' },
    { v: 'ty2', title: 'ใส่ข่า ตะไคร้ ใบมะกรูด พริก', heat: 2, use: ['ข่า', 'ตะไคร้', 'ใบมะกรูด', 'พริกขี้หนู'], ok: 'ทุบก่อนใส่ ต้มจนหอม' },
    { v: 'ty3', title: 'ใส่น้ำพริกเผากับน้ำปลา', heat: 2, use: ['น้ำพริกเผา', 'น้ำปลา'], ok: 'คนให้ละลาย แล้วชิม' },
    { v: 'ty4', title: 'ใส่เห็ดก่อน กุ้งทีหลัง', heat: 2, t: 60, use: ['เห็ดฟาง', 'กุ้งสด'], ok: 'เห็ดสุกแล้วค่อยใส่กุ้ง 30 วินาที–1 นาที นานไปจะเหนียว' },
    { v: 'ty5', title: 'ปิดไฟ แล้วบีบมะนาว', heat: 0, use: ['มะนาว'], ok: 'บีบตอนยังเดือดจะขม และกลิ่นมะนาวหาย' }];
  GUIDE[K('greencurry')] = [
    { v: 'gc1', title: 'เคี่ยวกะทิส่วนหนึ่งให้แตกมัน', heat: 2, t: 180, use: ['กะทิ'], ok: 'คนเรื่อยๆ 3–5 นาที จนน้ำมันลอยขึ้นมา' },
    { v: 'gc2', title: 'ผัดพริกแกง', heat: 2, t: 60, use: ['พริกแกงเขียวหวาน'], ok: 'ผัด 1–2 นาที จนหอม' },
    { v: 'gc3', title: 'ใส่ไก่', heat: 2, use: ['อกไก่'], ok: 'ด้านนอกเปลี่ยนเป็นสีขาวรอบชิ้น' },
    { v: 'gc4', title: 'เติมกะทิที่เหลือ ใส่มะเขือ', heat: 2, use: ['มะเขือเปราะ', 'พริกชี้ฟ้า', 'น้ำปลา', 'น้ำตาลปี๊บ'], ok: 'พอเดือดค่อยใส่มะเขือ ต้มจนไก่กับมะเขือสุก แล้วชิม' },
    { v: 'gc5', title: 'ปิดไฟ ใส่ใบโหระพา', heat: 0, use: ['ใบโหระพา'], ok: 'คนให้ทั่ว ตักเสิร์ฟ' }];
  GUIDE[K('padthai')] = [
    { title: 'แช่เส้นจันท์ในน้ำ', heat: null, use: ['เส้นจันท์'], ok: 'เส้นนุ่มแล้ว พักให้สะเด็ดน้ำ' },
    { v: 'pt1', title: 'เคี่ยวซอส', heat: 1, use: ['น้ำตาลปี๊บ', 'น้ำมะขามเปียก', 'น้ำปลา'], ok: 'คนเรื่อยๆ จนซอสข้นเข้ากัน' },
    { v: 'pt2', title: 'ผัดกุ้งกับเต้าหู้ แล้วตอกไข่', heat: 3, use: ['น้ำมันพืช', 'กุ้งสด', 'เต้าหู้เหลือง', 'ไข่ไก่'], ok: 'กุ้งสุกแล้วดันไปข้างกระทะ ตอกไข่ คนให้กระจาย' },
    { v: 'pt3', title: 'ใส่เส้น ราดซอส', heat: 3, use: [], ok: 'ผัดเร็วๆ ให้เส้นซึมซอส แต่ไม่แฉะ' },
    { v: 'pt4', title: 'ใส่ถั่วงอกกับกุยช่าย', heat: 3, use: ['ถั่วงอก', 'กุยช่าย'], ok: 'ผัดเร็วๆ ผักยังกรอบ' },
    { v: 'pt5', title: 'ปิดไฟ จัดจาน', heat: 0, use: ['ถั่วลิสงคั่ว'], ok: 'โรยถั่วลิสง เสิร์ฟกับมะนาวและถั่วงอกสด' }];
  GUIDE[K('morningglory')] = [
    { v: 'wash', title: 'ล้างผักบุ้ง ตัดเป็นท่อน', heat: null, use: ['ผักบุ้ง'], ok: 'ผักสะเด็ดน้ำแล้ว น้ำมันจะไม่กระเด็น' },
    { v: 'st1', title: 'โขลกกระเทียมกับพริก', heat: null, use: ['กระเทียม', 'พริกขี้หนู'], ok: 'แหลกหยาบ ยังเห็นเป็นชิ้น' },
    { v: 'kp2', title: 'ผัดกระเทียมพริกไฟแรง', heat: 3, use: ['น้ำมันพืช'], ok: 'หอมขึ้นมาแล้ว ใส่ผักได้เลย' },
    { v: 'mg1', title: 'ใส่ผักบุ้งกับซอส ผัดเร็วๆ', heat: 3, use: ['เต้าเจี้ยว', 'ซอสหอยนางรม'], ok: 'ก้านยังกรอบ ใบเพิ่งสลด' }];
  GUIDE[K('friedrice')] = [
    { v: 'fr1', title: 'ผัดกระเทียม แล้วตอกไข่', heat: 2, use: ['น้ำมันพืช', 'กระเทียม', 'ไข่ไก่'], ok: 'ไข่สุกกระจายเป็นชิ้น' },
    { v: 'fr2', title: 'ใส่ข้าวสวย ผัดให้ร่วน', heat: 3, use: ['ข้าวสวย'], ok: 'ข้าวร่วนเป็นเม็ด ไม่จับก้อน' },
    { v: 'fr3', title: 'ปรุงรส ใส่ต้นหอม', heat: 3, use: ['ซีอิ๊วขาว', 'ต้นหอม'], ok: 'สีข้าวเสมอกันทั้งกระทะ' },
    { v: 'fr4', title: 'ปิดไฟ จัดจาน', heat: 0, use: ['แตงกวา'], ok: 'เสิร์ฟกับแตงกวา' }];
  GUIDE[K('garlicpork')] = [
    { v: 'gp1', title: 'โขลกเครื่อง คลุกกับหมู', heat: null, t: 1800, use: ['กระเทียม', 'รากผักชี', 'พริกไทย', 'หมูสามชั้น', 'ซีอิ๊วขาว'], ok: 'เครื่องเคลือบหมูทั่วทุกชิ้น หมักในตู้เย็น' },
    { v: 'gp2', title: 'ทอดไฟกลาง', heat: 2, use: ['น้ำมันพืช'], ok: 'เหลืองกรอบทั้งสองด้าน ข้างในไม่เหลือสีชมพู' },
    { v: 'gp3', title: 'ปิดไฟ ตักสะเด็ดน้ำมัน', heat: 0, use: [], ok: 'โรยกระเทียมเจียวจากกระทะ' }];
  GUIDE[K('yumwoonsen')] = [
    { v: 'yw1', title: 'แช่วุ้นเส้นให้นุ่ม แล้วลวก', heat: 3, use: ['วุ้นเส้น'], ok: 'เส้นใส สะเด็ดน้ำให้แห้ง' },
    { v: 'yw2', title: 'ลวกหมูสับกับกุ้ง', heat: 3, use: ['หมูสับ', 'กุ้งสด'], ok: 'หมูไม่เหลือสีชมพู กุ้งงอและเนื้อขุ่นทั้งตัว' },
    { v: 'yw3', title: 'ผสมน้ำยำ แล้วคลุก', heat: null, use: ['น้ำปลา', 'มะนาว', 'น้ำตาลทราย', 'พริกขี้หนู', 'หอมแดง', 'ขึ้นฉ่าย'], ok: 'ชิมน้ำยำก่อนคลุก' }];
  GUIDE[K('palo')] = [
    { v: 'pl1', title: 'ต้มไข่ให้สุก แล้วปอก', heat: 2, use: ['ไข่ไก่'], ok: 'ไข่แดงสุกแข็ง ปอกแล้วพักไว้' },
    { v: 'pl2', title: 'ผัดกระเทียม ผงพะโล้ หมูสามชั้น', heat: 2, use: ['กระเทียม', 'ผงพะโล้', 'หมูสามชั้น'], ok: 'หมูเปลี่ยนสีทุกด้าน' },
    { v: 'pl3', title: 'เติมน้ำ ปรุงรส เคี่ยวไฟอ่อน', heat: 1, use: ['น้ำเปล่า', 'ซีอิ๊วดำ', 'น้ำตาลปี๊บ', 'น้ำปลา'], ok: 'จิ้มหมูแล้วนุ่ม' },
    { v: 'pl4', title: 'ใส่ไข่กับเต้าหู้ เคี่ยวต่อ', heat: 1, t: 900, use: ['เต้าหู้ทอด'], ok: 'ไข่เป็นสีน้ำตาลทั้งใบ' }];
  GUIDE[K('namprik')] = [
    { v: 'np1', title: 'โขลกกระเทียม พริก แล้วใส่กะปิ', heat: null, use: ['กระเทียม', 'พริกขี้หนู', 'กะปิ'], ok: 'ละเอียดเข้ากันดี' },
    { v: 'np2', title: 'ใส่น้ำมะนาว น้ำตาลปี๊บ มะเขือพวง', heat: null, use: ['มะนาว', 'น้ำตาลปี๊บ', 'มะเขือพวง'], ok: 'บุบมะเขือพวงพอแตก แล้วชิม' },
    { v: 'pl1', title: 'ต้มไข่', heat: 2, use: ['ไข่ไก่'], ok: 'ไข่แดงสุกแข็ง' },
    { v: 'np3', title: 'ลวกถั่วฝักยาว', heat: 3, use: ['ถั่วฝักยาว'], ok: 'ผักเขียวสด ยังกรอบ' },
    { v: 'np4', title: 'ปิดไฟ จัดจาน', heat: 0, use: ['แตงกวา'], ok: 'เสิร์ฟกับผักและไข่ต้ม' }];
  var PLAY = {}; PLAY[K('kaprao')] = 1;
  /* คำสอนละเอียดใช้เมื่อขั้นตอนของสูตรยังเป็นของตั้งต้น — แก้ขั้นตอนเองแล้ว = ใช้ของผู้ใช้ */
  function guideOf(r) { return GUIDE[r.id] && SEED[r.id] && JSON.stringify(r.steps) === JSON.stringify(SEED[r.id].steps) ? GUIDE[r.id] : null; }
  function stepsOf(r) { return guideOf(r) || r.steps.map(function (s) { return { title: s, use: [] }; }); }
  function qty(i, k) { return (i.qty == null || i.qty === '' ? '' : Math.round(i.qty * k * 100) / 100 + ' ') + (i.unit || ''); }
  function photo(p, alt) { return '<img class="rp" loading="lazy" alt="' + esc(alt || '') + '" src="/api/files?id=' + encodeURIComponent(p.id) + '">'; }
  function pic(r, alt) { return r.photo ? photo(r.photo, alt) : CkArt.dish(r.id, esc(alt || '')) || '<span class="rp none">' + ic('chef-hat') + '</span>'; }
  function dots(rows, id) { var n = Math.min(CP.PASS, CP.goodCount(rows, id)); return '<span class="dots2" role="img" aria-label="' + T('okN', { n: n }) + '"><i class="' + (n > 0 ? 'on' : '') + '"></i><i class="' + (n > 1 ? 'on' : '') + '"></i></span>'; }
  function tile(rows, id) { var r = recipe(id); return '<button class="dish" type="button" data-dish="' + id + '"><span class="pic">' + pic(r) + '</span><span class="nm" data-i18n-skip>' + esc(r.name) + '</span>' + dots(rows, id) + '</button>'; }
  function noteOf(rows, id) { var c = CP.cooksOf(rows, id)[0]; return c && c.note ? '<p class="note">' + ic('notebook-pen') + '<span data-i18n-skip>' + esc(c.note) + '</span></p>' : ''; }

  /* ── หน้าแรก ── */
  function render() {
    [['dish', 'recipe'], ['game', 'drill'], ['cook', 'cook'], ['play', 'play'], ['gear', 'gear'], ['clear', 'passed']].forEach(function (d) { $(d[0]).setAttribute('aria-label', T(d[1])); });
    var rows = log(), id = CP.nextDish(rows), r = recipe(id), S = CP.STAGES, done = S.filter(function (_, i) { return CP.stagePassed(rows, i); }).length, cur = CP.stageOf(id);
    $('kitchenView').innerHTML = '<section class="hero"><div class="hero-pic">' + CkArt.kitchen(id) + '</div><div class="hero-tx"><p class="muted">' + T(CP.goodCount(rows, id) ? 'next1' : 'next') + '</p><h2 data-i18n-skip>' + esc(r.name) + '</h2>' + noteOf(rows, id) +
      '<div class="hero-act"><button class="btn primary lg" type="button" data-cook="' + id + '">' + ic('flame') + T('cook') + '</button>' + (PLAY[id] ? '<button class="btn lg" type="button" data-play="' + id + '">' + ic('gamepad-2') + T('play') + '</button>' : '') + '<button class="btn lg ghost" type="button" data-dish="' + id + '">' + T('recipe') + '</button></div></div></section>' +
      '<div class="cols"><section class="group gear"><div class="gh"><h2>' + T('gear') + '</h2><span class="muted">' + T('gearN', { n: Object.keys(gearDone()).length, m: CkGear.total }) + '</span></div><div class="grs">' + CkGear.tiles() + '</div></section>' +
      '<section class="group"><div class="gh"><h2>' + T('drill') + '</h2></div><div class="games"><button class="card game" type="button" data-game="order"><span class="gp mt"></span><span class="gt"><b>' + T('order') + '</b><small data-i18n-skip>' + esc(SEED[K('kaprao')].name) + '</small></span></button>' +
      '<button class="card game" type="button" data-game="taste"><span class="gp w">' + CkArt.dish(K('yumwoonsen'), '') + '</span><span class="gt"><b>' + T('taste') + '</b><small>' + T('tasteSub') + '</small></span></button></div></section>' +
      '<section class="group"><div class="gh"><h2>' + T('path') + '</h2><span class="muted">' + T('pathN', { n: done, m: S.length }) + '</span></div><ol class="path">' +
      S.map(function (s, i) { var p = CP.stagePassed(rows, i); return '<li class="' + (p ? 'done' : i === cur ? 'cur' : '') + '"><span class="node">' + (p ? ic('check') : i + 1) + '</span><div class="st"><h3>' + T('stages')[i] + '</h3><div class="dishes">' + s.map(function (d) { return tile(rows, d); }).join('') + '</div></div></li>'; }).join('') + '</ol></section></div>';
  }

  /* ── กล่องสูตร ── */
  function dateOf(t) { return new Date(t).toLocaleDateString(CkLang() === 'en' ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short', year: '2-digit' }); }
  function openDish(id) {
    var r = recipe(id), rows = log(), past = CP.cooksOf(rows, id); if (!r) return;
    $('dish').innerHTML = '<div class="dialog-head"><h2 data-i18n-skip>' + esc(r.name) + '</h2><button class="btn ghost icon" type="button" data-x aria-label="' + T('close') + '">' + ic('x') + '</button></div><div class="dialog-body dbody"><div class="dpic">' + pic(r, r.name) + '</div><div>' + noteOf(rows, id) +
      '<h3>' + T('ingFor', { n: r.servings }) + '</h3><ul class="ing" data-i18n-skip>' + r.ingredients.map(function (i) { return '<li><span>' + esc(i.name) + '</span><span>' + esc(qty(i, 1)) + '</span></li>'; }).join('') + '</ul><h3>' + T('steps') + '</h3><ol class="stp" data-i18n-skip>' + stepsOf(r).map(function (s) { return '<li>' + esc(s.title) + '</li>'; }).join('') + '</ol>' +
      (past.length ? '<h3>' + T('hist') + '</h3><ul class="hist">' + past.map(function (c) { return '<li>' + (c.photo ? photo(c.photo, T('photoAlt')) : '') + '<span><b>' + dateOf(c.at) + '</b><span data-i18n-skip>' + esc(c.note) + '</span></span><button class="btn ghost icon" type="button" data-dellog="' + esc(c.id) + '" aria-label="' + T('delCook') + '">' + ic('trash-2') + '</button></li>'; }).join('') + '</ul>' : '') +
      '</div></div><div class="dialog-foot">' + (UI.recipeById(id) ? '<button class="btn ghost lg" type="button" data-editr="' + esc(id) + '">' + T('edit') + '</button>' : '') + (PLAY[id] ? '<button class="btn lg" type="button" data-play="' + id + '">' + ic('gamepad-2') + T('play') + '</button>' : '') + '<button class="btn primary lg" type="button" data-cook="' + esc(id) + '">' + ic('flame') + T('cook') + '</button></div>';
    $('dish').setAttribute('data-id', id);
    if (!$('dish').open) $('dish').showModal();
  }
  function delLog(id) {
    if (!window.confirm(T('delAsk'))) return;
    var row = log().filter(function (r) { return r.id === id; })[0];
    UI.upd(K_LOG, function (rows) { return rows.filter(function (r) { return r && r.id !== id; }); });
    if (row && row.photo) UI.deleteRemote(row.photo.id);
    render(); openDish($('dish').getAttribute('data-id'));
  }

  /* ── โหมดทำจริง ── */
  var C = null, timers = [], tick = null, lock = null;
  function pre(n) { new Image().src = 'assets/cooking/' + n + '.webp'; }
  function wake() { try { navigator.wakeLock.request('screen').then(function (l) { if (C) lock = l; else l.release(); }, function () {}); } catch (e) {} }
  function startCook(id) {
    var r = recipe(id); if (!r) return;
    if (guideOf(r)) { ['chef-joy', 'chef-shock'].forEach(pre); guideOf(r).forEach(function (s, i) { if (s.v) CkReel.src(s.v).catch(function () {}); if (!s.bad) return; new Image().src = CkArt.stepSrc(id, i, false); new Image().src = CkArt.stepSrc(id, i, true); }); }
    if ($('dish').open) $('dish').close();
    C = { id: id, r: r, i: -1, serv: r.servings, got: {}, bad: false, rate: {}, photo: '', blob: null }; timers = [];
    $('cook').showModal(); drawCook();
    wake();
  }
  function endCook() { if (C && C.photo) URL.revokeObjectURL(C.photo); C = null; timers = []; clearInterval(tick); tick = null; try { speechSynthesis.cancel(); } catch (e) {} if (lock) { lock.release(); lock = null; } $('cook').close(); }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function drawCook() {
    var r = C.r, S = stepsOf(r), k = C.serv / r.servings, n = S.length, h, foot;
    var prog = '<div class="prog" role="img" aria-label="' + T('stepN', { n: Math.max(0, Math.min(n, C.i + 1)), m: n }) + '">' + S.map(function (_, j) { return '<i class="' + (j < C.i ? 'on' : j === C.i ? 'now' : '') + '"></i>'; }).join('') + '</div>';
    if (C.i < 0) {
      var left = r.ingredients.filter(function (_, j) { return !C.got[j]; }).length;
      h = '<div class="prep paper"><div class="gh"><h2>' + T('prep') + '</h2><div class="serv"><button class="btn icon" type="button" data-serv="-1" aria-label="' + T('less') + '">' + ic('minus') + '</button><b>' + T('sv', { n: C.serv }) + '</b><button class="btn icon" type="button" data-serv="1" aria-label="' + T('more') + '">' + ic('plus') + '</button></div></div><div class="ticks">' +
        r.ingredients.map(function (i, j) { return '<label class="' + (C.got[j] ? 'got' : '') + '"><input type="checkbox" id="g' + j + '" data-got="' + j + '"' + (C.got[j] ? ' checked' : '') + '><span data-i18n-skip>' + esc(i.name) + '</span><b data-i18n-skip>' + esc(qty(i, k)) + '</b></label>'; }).join('') + '</div></div>';
      foot = left ? '<button class="btn lg wide" type="button" data-go="1">' + T('goMiss', { n: left }) + '</button>' : '<button class="btn primary lg wide" type="button" data-go="1">' + T('goAll') + '</button>';
    } else if (C.i >= n) {
      h = '<div class="fin paper">' + (UI.filesAvailable() ? '<label class="photo">' + (C.photo ? '<img alt="' + T('photoAlt') + '" src="' + C.photo + '">' : '<span class="dim">' + pic(r) + '</span><span class="btn">' + ic('camera') + T('addPhoto') + '</span>') + '<input type="file" id="ph" accept="image/*" aria-label="' + T('addPhoto') + '"></label>' : '<div class="photo"><span class="full">' + pic(r) + '</span></div>') + '<div><h2>' + T('how') + '</h2>' +
        [['taste', T('rTaste')], ['done', T('rDone')], ['look', T('rLook')]].map(function (q) { return '<div class="rate"><span>' + q[1] + '</span><div class="segmented" role="group" aria-label="' + q[1] + '">' + [T('r0'), T('r1'), T('r2')].map(function (t, v) { return '<button type="button" data-rate="' + q[0] + '" data-v="' + v + '" aria-pressed="' + (C.rate[q[0]] === v) + '">' + t + '</button>'; }).join('') + '</div></div>'; }).join('') +
        '<div class="field"><label for="nt">' + T('fix') + '</label><textarea id="nt" class="textarea" rows="2" maxlength="500">' + esc(C.note || '') + '</textarea></div></div></div>';
      foot = '<button class="btn primary lg wide" type="button" data-save' + (Object.keys(C.rate).length < 3 ? ' disabled' : '') + '>' + T('save') + '</button>';
    } else {
      var s = S[C.i], side = C.bad ? s.bad : s.ok, use = s.use.map(function (nm) { return r.ingredients.filter(function (i) { return i.name === nm; })[0]; }).filter(Boolean), run = timers.some(function (t) { return t.i === C.i; });
      var vid = s.v ? '<video class="pic" muted loop playsinline disablepictureinpicture tabindex="-1" poster="assets/cooking/v-' + s.v + '.webp" aria-label="' + esc(s.title) + '"></video>' : '';
      var im = vid || (s.bad ? CkArt.step(C.i, C.bad, side, r.id) : pic(r, r.name));
      h = '<div class="ckstep"><div class="scene' + (vid || s.bad ? '' : ' plain') + '">' + im + (s.heat != null ? '<span class="heat h' + s.heat + '">' + (s.heat ? '<span class="fs">' + [1, 2, 3].map(function (n) { return ic('flame').replace('ome-icon', 'ome-icon' + (n <= s.heat ? ' on' : '')); }).join('') + '</span>' : '') + T('heat')[s.heat] + '</span>' : '') + '</div><div class="tx paper"><h2 tabindex="-1" data-i18n-skip' + (s.title.length > 40 ? ' class="long"' : '') + '>' + esc(s.title) + '</h2>' +
        (use.length ? '<ul class="use" data-i18n-skip>' + use.map(function (i) { return '<li>' + esc(i.name) + ' <b>' + esc(qty(i, k)) + '</b></li>'; }).join('') + '</ul>' : '') +
        (side ? '<div class="see">' + (s.bad ? '<div class="segmented" role="group" aria-label="' + T('cmp') + '"><button type="button" data-bad="0" aria-pressed="' + !C.bad + '">' + T('ready') + '</button><button type="button" data-bad="1" aria-pressed="' + C.bad + '">' + T('bad') + '</button></div>' : '') + '<div class="say">' + CkArt.chef(C.bad ? 'shock' : 'joy') + '<p data-i18n-skip>' + side + '</p></div></div>' : '') + '</div></div>';
      foot = '<button class="btn lg icon" type="button" data-go="-1" aria-label="' + T('prev') + '">' + ic('chevron-left') + '</button>' + (s.t ? '<button class="btn lg" type="button" data-timer' + (run ? ' disabled' : '') + '>' + ic('clock') + T('timer', { t: mmss(s.t) }) + '</button>' : '') + '<button class="btn primary lg wide" type="button" data-go="1">' + (C.i === n - 1 ? T('plate') : T('nextStep')) + '</button>';
    }
    $('cook').innerHTML = '<header><button class="btn ghost icon" type="button" data-quit aria-label="' + T('quitCook') + '">' + ic('x') + '</button>' + prog + '<button class="btn ghost icon" type="button" data-say aria-label="' + T('say') + '">' + ic('volume-2') + '</button></header><div class="tms" id="tms" aria-live="polite"></div><div class="cbody">' + h + '</div><footer>' + foot + '</footer>';
    var V = $('cook').querySelector('.scene video'); if (V) CkReel.loop(V, stepsOf(r)[C.i].v);
    drawTimers();
  }
  function drawTimers() {
    var el = $('tms'); if (!el) return;
    el.innerHTML = timers.map(function (t, j) { var l = (t.end - Date.now()) / 1000; return '<button class="tm' + (l <= 0 ? ' up' : '') + '" type="button" data-i18n-skip data-kill="' + j + '" aria-label="' + T('killT', { n: esc(t.name) }) + '"><span data-i18n-skip>' + esc(t.name) + '</span><b>' + (l <= 0 ? T('up') : mmss(l)) + '</b>' + ic('x') + '</button>'; }).join('');
  }
  function beep() { try { var a = new (window.AudioContext || window.webkitAudioContext)(); [0, .3, .6].forEach(function (d) { var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = .2; o.connect(g); g.connect(a.destination); o.start(a.currentTime + d); o.stop(a.currentTime + d + .18); }); } catch (e) {} if (navigator.vibrate) navigator.vibrate([200, 100, 200]); }
  function addTimer() { var s = stepsOf(C.r)[C.i]; timers.push({ i: C.i, name: s.title, end: Date.now() + s.t * 1000 }); if (!tick) tick = setInterval(function () { timers.forEach(function (t) { if (!t.rang && t.end <= Date.now()) { t.rang = 1; beep(); } }); drawTimers(); }, 500); drawCook(); }
  function say() { var t = C.i < 0 ? T('prep') : C.i >= stepsOf(C.r).length ? T('how') : (function (s) { return s.title + ' ' + (s.heat != null ? T('heat')[s.heat] : '') + ' ' + (s.ok || ''); })(stepsOf(C.r)[C.i]); try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.lang = C.i >= 0 && C.i < stepsOf(C.r).length || CkLang() !== 'en' ? 'th-TH' : 'en-US'; speechSynthesis.speak(u); } catch (e) {} }
  function toast(m, k) { if (window.tanotToast) window.tanotToast(m, k || 'ok'); }
  function newId() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function save() {
    var before = log(), r = C.r, st = CP.stageOf(r.id), was = st >= 0 && CP.stagePassed(before, st), blob = C.blob, now = Date.now();
    var row = CP.logRow(newId(), r, { rate: C.rate, note: C.note, serv: C.serv }, now);
    UI.upsert(K_LOG, row); // เก็บผลก่อน รูปตามทีหลัง — ส่งรูปไม่ขึ้นก็ไม่เสียบันทึก
    var xp = 0;
    if (window.LearnCore && !CP.cooksOf(before, r.id).some(function (c) { return CP.ymdOf(c.at) === CP.ymdOf(now); })) xp = LearnCore.award('cooking', CP.XP_PER_MEAL);
    endCook(); render(); window.scrollTo(0, 0);
    if (st >= 0 && !was && CP.stagePassed(log(), st)) clear(T('stages')[st], r.id);
    else toast((row.good ? T('savedOk', { n: CP.goodCount(log(), r.id) }) : T('savedBad')) + (xp ? ' · +' + xp + ' XP' : ''));
    if (blob) UI.upload(blob, r.name + '.jpg', r.id).then(function (j) {
      UI.upd(K_LOG, function (rows) { var x = rows.filter(function (c) { return c && c.id === row.id; })[0]; if (!x) { UI.deleteRemote(j.id); return undefined; } x.photo = { id: j.id, name: j.name, size: j.size, mime: j.mime }; return rows; });
    }).catch(function () { toast(T('photoFail'), 'err'); });
  }

  /* ── เกมสั้น ── */
  var G = null, TASTE = ['เค็ม', 'เปรี้ยว', 'หวาน', 'เผ็ด'];
  var ACT = [['น้ำมะนาว', [0, 2, 0, 0]], ['น้ำตาล', [0, -1, 2, -1]], ['น้ำปลา', [2, 0, 0, 0]], ['พริก', [0, 0, 0, 2]], ['วุ้นเส้นเพิ่ม', [-1, -1, -1, -1]]];
  function openGame(k) {
    if (k === 'order') { var a = GUIDE[K('kaprao')].map(function (s, i) { return i; }); G = { k: k, order: [3, 0, 5, 2, 4, 1], at: 0, miss: 0, wrong: -1 }; }
    else G = { k: k, v: [8, 5, 4, 6], hist: [] };
    drawGame(); if (!$('game').open) $('game').showModal();
  }
  function face(m) { return '<span class="face">' + CkArt.chef(m) + '</span>'; }
  function clear(name, id) {
    $('clear').innerHTML = '<div class="cbg" aria-hidden="true"></div><div class="cshow" aria-hidden="true">' + CkArt.chef('joy', 1) + '<div class="cdish">' + CkArt.dish(id, '') + '<i class="cst"></i><i class="cst"></i><i class="cst"></i></div></div><div class="cl"><p>' + T('passed') + '</p><h2>' + name + '</h2><button class="gbtn main" type="button" data-x>' + T('toNext') + '</button></div>';
    $('clear').showModal();
  }
  function drawGame() {
    var h, S = GUIDE[K('kaprao')], win;
    if (G.k === 'order') {
      win = G.at === S.length;
      h = '<div class="gpic">' + (G.at ? CkArt.step(G.at - 1, false, '') : CkArt.dish(K('kaprao'), '')) + '</div><div><h3 class="q" data-i18n-skip>' + face(win ? 'joy' : G.wrong >= 0 ? 'shock' : 'think') + (win ? (G.miss ? 'ครบแล้ว พลาด ' + G.miss + ' ครั้ง' : 'ถูกทุกขั้น') : G.at ? 'ทำอะไรต่อ' : 'เริ่มจากอะไร') + '</h3><div class="opts">' + G.order.map(function (i) { var d = i < G.at; return '<button type="button" class="opt' + (d ? ' ok' : G.wrong === i ? ' no' : '') + '" data-pick="' + i + '"' + (d ? ' disabled' : '') + ' data-i18n-skip><span class="node">' + (d ? i + 1 : '') + '</span>' + S[i].title + '</button>'; }).join('') + '</div></div>';
    } else {
      win = G.v.every(function (x) { return x >= 4 && x <= 6; });
      h = '<div class="gpic">' + CkArt.dish(K('yumwoonsen'), '') + '</div><div><h3 class="q" aria-live="polite" data-i18n-skip>' + face(win ? 'joy' : G.v.some(function (x) { return x > 8 || x < 2; }) ? 'shock' : 'think') + '<span>' + (win ? 'กลมกล่อมแล้ว ใช้ ' + G.hist.length + ' ครั้ง' : G.v.map(function (x, i) { return x > 6 ? TASTE[i] + 'ไป' : x < 4 ? TASTE[i] + 'น้อยไป' : ''; }).filter(Boolean).join(' · ')) + '</span></h3><div class="bars">' + G.v.map(function (x, i) { return '<div class="bar"><span data-i18n-skip>' + TASTE[i] + '</span><div class="trk" data-i18n-skip role="img" aria-label="' + T('bar', { n: TASTE[i], v: x }) + '"><i class="zone"></i><i class="dot' + (x < 4 || x > 6 ? ' off' : '') + '" style="left:' + x * 10 + '%"></i></div></div>'; }).join('') + '</div><div class="acts">' + ACT.map(function (a, i) { return '<button class="btn" type="button" data-mix="' + i + '"' + (win ? ' disabled' : '') + ' data-i18n-skip>' + ic('plus') + a[0] + '</button>'; }).join('') + '</div></div>';
    }
    $('game').innerHTML = '<div class="dialog-head"><h2>' + T(G.k === 'order' ? 'order' : 'taste') + '</h2><button class="btn ghost icon" type="button" data-x aria-label="' + T('close') + '">' + ic('x') + '</button></div><div class="dialog-body dbody">' + h + '</div><div class="dialog-foot">' + (G.k === 'taste' && G.hist.length && !win ? '<button class="btn" type="button" data-undo>' + ic('undo-2') + T('undo') + '</button>' : '') + (win ? (G.k === 'order' ? '<button class="btn" type="button" data-game="order">' + T('again') + '</button><button class="btn primary" type="button" data-cook="' + K('kaprao') + '">' + T('real') + '</button>' : '<button class="btn primary" type="button" data-game="taste">' + T('again') + '</button>') : '') + '</div>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled || !b.closest('#kitchenView,#planRoot [data-cook],#dish,#game,#cook,#play,#clear')) return;
    var d = b.dataset;
    if (d.dish) openDish(d.dish);
    else if (d.play) { if ($('dish').open) $('dish').close(); CkPlay.start(GUIDE[d.play]); }
    else if (d.cook) { if ($('game').open) $('game').close(); if ($('play').open) CkPlay.stop(); startCook(d.cook); }
    else if (d.game) openGame(d.game);
    else if (d.editr) { $('dish').close(); UI.openRecipe(d.editr); }
    else if (d.dellog) delLog(d.dellog);
    else if ('x' in d) b.closest('dialog').close();
    else if (d.pick) { if (+d.pick === G.at) { G.at++; G.wrong = -1; } else { G.miss++; G.wrong = +d.pick; } drawGame(); }
    else if (d.mix) { G.hist.push(G.v.slice()); G.v = G.v.map(function (x, i) { return Math.max(0, Math.min(10, x + ACT[+d.mix][1][i])); }); drawGame(); }
    else if ('undo' in d) { G.v = G.hist.pop(); drawGame(); }
    else if (!C) return;
    else if (d.go) { C.i += +d.go; C.bad = false; drawCook(); var h = $('cook').querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
    else if (d.bad) { C.bad = d.bad === '1'; drawCook(); $('cook').querySelector('[data-bad="' + d.bad + '"]').focus(); }
    else if (d.serv) { C.serv = Math.min(50, Math.max(1, C.serv + +d.serv)); drawCook(); }
    else if ('timer' in d) addTimer();
    else if (d.kill) { timers.splice(+d.kill, 1); drawCook(); }
    else if ('say' in d) say();
    else if ('quit' in d) endCook();
    else if (d.rate) { C.rate[d.rate] = +d.v; drawCook(); $('cook').querySelector('[data-rate="' + d.rate + '"][data-v="' + d.v + '"]').focus(); }
    else if ('save' in d) save();
  });
  $('cook').addEventListener('change', function (e) {
    var g = e.target.dataset.got, f = e.target.files && e.target.files[0]; if (!C) return;
    if (g) { C.got[g] = e.target.checked; var y = $('cook').querySelector('.cbody').scrollTop; drawCook(); $('cook').querySelector('.cbody').scrollTop = y; $('g' + g).focus({ preventScroll: true }); }
    else if (f) { var my = C; UI.shrink(f).then(function (b) { if (C !== my) return; if (C.photo) URL.revokeObjectURL(C.photo); C.blob = b; C.photo = URL.createObjectURL(b); drawCook(); }, function () { toast(T('photoFail'), 'err'); }); }
  });
  $('cook').addEventListener('input', function (e) { if (e.target.id === 'nt') C.note = e.target.value; });
  $('cook').addEventListener('cancel', function (e) { e.preventDefault(); endCook(); });
  document.addEventListener('visibilitychange', function () { if (C && document.visibilityState === 'visible') wake(); }); // iOS ปล่อย wake lock ทุกครั้งที่สลับแอป
  OME_LANG.onChange(render);
  if (TD && TD.onChange) TD.onChange(function (keys) { if (!keys.length || keys.indexOf(K_LOG) >= 0 || keys.indexOf('tanot:cooking:recipes') >= 0) render(); });

  window.CkHome = { render: render, openDish: openDish, gearDone: gearDone, gearSave: gearSave };
  render();
})();
