/* theme-boot.js — ตั้งธีมก่อนวาดจอ (โหลดใน <head> แบบไม่ defer ก่อน theme.css) กันจอกะพริบ
   และเป็นที่เดียวที่เก็บค่าตั้งธีม: shell.js (แผงตั้งค่า) อ่าน/เขียนผ่าน window.OmeTheme
   ชุดคัดสรร: สีเน้น 7 · สไตล์พื้นผิว 3 · ฟอนต์ 4 — ค่าเดิมที่เคยเลือกไว้ถูกแปลงให้อัตโนมัติครั้งเดียว
   + ภาพพื้นหลังรายหน้า (data-bg + data-bg-level บน <html>; 'ome:bg' = 'off' (ค่าเริ่มต้น — พื้นเรียบ) | 'soft' | 'mid' | 'strong'; ยังไม่เคยเลือกแต่ตั้งภาพของกลุ่มไว้เอง = 'mid') + <html lang> จาก 'ome:lang' */
(function () {
  var doc = document.documentElement;
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var ACCENTS = ['teal', 'blue', 'violet', 'orange', 'graphite', 'olive', 'plum'];
  var STYLES = ['flat', 'soft', 'outline'];
  var FONTS = {
    prompt: { family: "'Prompt',system-ui,-apple-system,sans-serif", google: 'Prompt:wght@300;400;500;600;700' },
    ibmplex: { family: "'IBM Plex Sans Thai',system-ui,-apple-system,sans-serif", google: 'IBM+Plex+Sans+Thai:wght@300;400;500;600;700' },
    /* คู่ละติน↔ไทย (ละตินก่อนใน stack — เบราว์เซอร์ใช้ฟอนต์ไทยกับอักษรไทยเอง) · ตัวเลขของละตินกว้างเท่ากันทุกตัว (tabular) */
    anuphan: { family: "'Hanken Grotesk','Anuphan',system-ui,-apple-system,sans-serif", google: 'Hanken+Grotesk:wght@400;500;600;700&family=Anuphan:wght@400;500;600;700' },
    looped: { family: "'IBM Plex Sans','IBM Plex Sans Thai Looped',system-ui,-apple-system,sans-serif", google: 'IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600;700' }
  };
  /* สีแถบเบราว์เซอร์ (theme-color) = สีพื้น nav (--ome-bg) ของแต่ละสีเน้น [สว่าง, มืด, มืดแบบนุ่ม (html[data-night])] */
  var BAR = {
    teal: ['#F0F1F3', '#0C0F15', '#14171E'], blue: ['#E9EEF8', '#0D1320', '#111724'], violet: ['#F0EFF8', '#100E1C', '#171624'],
    orange: ['#F4EEE4', '#15100A', '#1C1610'], graphite: ['#EEEFF2', '#0C0C0E', '#161719'], olive: ['#EEF0E8', '#0E100A', '#151811'], plum: ['#F3EEF1', '#120C10', '#1C1519'],
    invest: ['#0B1220', '#0B1220', '#0B1220'], // หน้าลงทุน: แถบบนเป็นสีปก (--iv-cover) ไม่ตามสีเน้น
    tax: ['#0B4A40', '#07302A', '#07302A'] // tax.html: แถบบนต่อเนื่องกับแผงเขียว (--tx-p1 ใน tax-theme.css)
  };
  var BG_LEVELS = ['off', 'soft', 'mid', 'strong'];
  var SIZES = ['small', 'normal', 'large'];
  var DEFAULTS = { accent: 'teal', style: 'flat', font: 'ibmplex', bg: 'off', size: 'normal' };
  /* โหมด 'auto' (ตามเครื่อง) = ไม่มีคีย์ 'ome:theme' — ไม่เก็บคำว่า auto เพราะ theme-boot รุ่นเก่าที่ค้างแคชจะอ่านเป็นชื่อสีเดิม */
  var DARK_MQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  /* ── ภาพพื้นหลังรายหน้า: แผนที่ชื่อหน้า → กลุ่มภาพ (ที่เดียวของทั้งเว็บ) ──
     ภาพ = assets/backgrounds/<กลุ่ม>-light.webp / <กลุ่ม>-dark.webp — เปลี่ยนภาพได้ด้วยการแทนไฟล์อย่างเดียว
     หน้าที่ไม่อยู่ในแผนที่ = ไม่มีภาพ · invest*.html ทุกหน้าใช้กลุ่ม invest (ดู bgGroup) */
  var BG_GROUPS = {
    today: ['index'],
    documents: ['word', 'excel', 'slides', 'extract-text', 'doc-check', 'doc-check-file', 'compare'],
    engineering: ['cad', 'electrical', 'maintenance', 'run'],
    report: ['report-dashboard'],
    law: ['classroom-law'],
    money: ['budget', 'tax', 'insurance', 'receipts'],
    health: ['health'],
    car: ['car'],
    education: ['review', 'classroom-business', 'classroom-engineering', 'books', 'lecture', 'languages'],
    music: ['music'],
    sports: ['sports'],
    cooking: ['cooking'],
    coding: ['coding', 'typing'],
    settings: ['notifications', 'data', 'credits', 'area', 'soon', 'image-gen']
  };
  var BG_OF = {};
  for (var g in BG_GROUPS) for (var gi = 0; gi < BG_GROUPS[g].length; gi++) BG_OF[BG_GROUPS[g][gi]] = g;
  /* ชื่อหน้า (ไม่มี .html) จาก path — Pages ตัด .html ออกจาก URL ได้ และ "/" = index */
  function pageName(pathname) {
    var f = String(pathname || '').split('/').pop() || 'index';
    return f.replace(/\.html?$/, '') || 'index';
  }
  function bgGroup(pathname) {
    var n = pageName(pathname == null ? location.pathname : pathname);
    if (/^invest(-|$)/.test(n)) return 'invest';
    return BG_OF.hasOwnProperty(n) ? BG_OF[n] : null;
  }

  /* ── แปลงค่าเดิม ── */
  var OLD = {
    accent: { mint: 'teal', coach: 'teal', skypastel: 'blue', crypto: 'blue', glass: 'blue',
      finset: 'violet', bubblegum: 'violet', construct: 'orange', flooks: 'orange', gymes: 'orange' },
    style: { glass: 'soft', neumorph: 'soft', clay: 'soft', mica: 'soft', aurora: 'soft', neubrutal: 'outline' },
    font: { sarabun: 'ibmplex', notosans: 'ibmplex', kanit: 'prompt', mitr: 'prompt' },
    /* รอบ 1 เก็บสวิตช์ on/off — รอบ 2 เป็น 4 ระดับ: on → กลาง, off → ปิด */
    bg: { on: 'mid' }
  };
  /* เฟส 4 เคยเก็บสีไว้ใน 'ome:theme' (เช่น 'flooks') — ย้ายไป 'ome:accent' แล้วรีเซ็ตเป็นสว่าง */
  var legacy = read('ome:theme');
  if (legacy && legacy !== 'light' && legacy !== 'dark') {
    if (!read('ome:accent')) write('ome:accent', legacy);
    write('ome:theme', 'light');
  }
  function valid(kind, v) {
    if (kind === 'bg') return BG_LEVELS.indexOf(v) >= 0;
    if (kind === 'size') return SIZES.indexOf(v) >= 0;
    return kind === 'accent' ? ACCENTS.indexOf(v) >= 0 : kind === 'style' ? STYLES.indexOf(v) >= 0 : !!FONTS[v];
  }
  function get(kind) {
    if (kind === 'theme' || kind === 'mode') { // theme = ที่แสดงจริง · mode = ที่ผู้ใช้เลือก
      var t = read('ome:theme');
      if (t === 'light' || t === 'dark') return t;
      return kind === 'mode' ? 'auto' : DARK_MQ && DARK_MQ.matches ? 'dark' : 'light';
    }
    var v = read('ome:' + kind);
    if (OLD[kind] && OLD[kind][v]) { v = OLD[kind][v]; write('ome:' + kind, v); }
    return valid(kind, v) ? v : DEFAULTS[kind];
  }

  var loaded = {};
  /* โหลดฟอนต์จาก Google Fonts ครั้งเดียว — ถ้าหน้ามี <link> ของฟอนต์นั้นอยู่แล้วก็ไม่โหลดซ้ำ */
  function loadFont(google) {
    if (loaded[google]) return;
    loaded[google] = true;
    var name = google.split(':')[0];
    var links = document.querySelectorAll('link[href*="fonts.googleapis.com"]');
    /* เทียบชื่อเต็ม ('IBM+Plex+Sans:' ต้องไม่นับว่าเจอใน 'IBM+Plex+Sans+Thai:') */
    for (var i = 0; i < links.length; i++) { var h = links[i].href; if (h.indexOf('family=' + name + ':') >= 0 || h.indexOf('family=' + name + '&') >= 0) return; }
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + google + '&display=swap';
    document.head.appendChild(l);
  }

  function setBarColor(accent, theme) {
    var color = BAR[bgGroup() === 'invest' ? 'invest' : pageName(location.pathname) === 'tax' ? 'tax' : accent][theme !== 'dark' ? 0 : document.documentElement.hasAttribute('data-night') ? 2 : 1];
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) {
      var m = document.createElement('meta');
      m.name = 'theme-color';
      document.head.appendChild(m);
      metas = [m];
    }
    for (var i = 0; i < metas.length; i++) metas[i].setAttribute('content', color);
  }

  /* ── ภาพพื้นหลังที่ผู้ใช้ตั้งเอง (จาก image-gen) — คีย์ 'tanot:bg:custom' (sync map: กลุ่ม → {id, l, ts}) ──
     id = ไฟล์ใน R2 (/api/files) · l = ความสว่างเฉลี่ยด้านซ้ายของภาพ 0–1 (วัดตอนตั้ง — theme.css ปรับ scrim/ฟิลเตอร์ตามระดับ dark|mid|bright) · ไม่มีรายการ = ภาพเดิมของกลุ่ม
     อ่านแบบซิงก์ตอนบูตเพื่อไม่ให้ภาพกระพริบ — ตัวภาพโหลดเหมือนภาพทั่วไป (sw.js แคชไว้ให้ใช้ออฟไลน์) */
  var BG_CUSTOM_KEY = 'tanot:bg:custom';
  var BG_ID = /^[A-Za-z0-9_-]{8,64}$/;
  function bgMap() {
    /* อ่านผ่าน TanotData.raw เมื่อมี (ไม่นับว่าหน้านี้ "ถือ" คีย์ → ไม่เด้งแถบโหลดใหม่เมื่ออีกเครื่องเปลี่ยนภาพ) — ตอนบูต tanot-data ยังไม่โหลด getItem ตรงๆ ไม่ถูกนับ */
    try {
      var T = window.TanotData, raw = T && T.raw ? T.raw(BG_CUSTOM_KEY) : localStorage.getItem(BG_CUSTOM_KEY);
      var m = JSON.parse(raw || 'null'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    } catch (e) { return {}; }
  }
  function bgCustom(grp) {
    var m = bgMap(), e = grp && Object.prototype.hasOwnProperty.call(m, grp) ? m[grp] : null;
    if (!(e && typeof e === 'object' && typeof e.id === 'string' && BG_ID.test(e.id))) return null;
    return { id: e.id, l: typeof e.l === 'number' && e.l >= 0 && e.l <= 1 ? e.l : 0.5 };
  }
  function bgAllGroups() { var a = Object.keys(BG_GROUPS); a.splice(a.indexOf('money') + 1, 0, 'invest'); return a; }

  var listeners = [];
  function apply() {
    var s = { theme: get('theme'), accent: get('accent'), style: get('style'), font: get('font'), bg: get('bg'), size: get('size') };
    doc.setAttribute('data-theme', s.theme);
    doc.setAttribute('data-accent', s.accent);
    doc.setAttribute('data-style', s.style);
    if (s.size === 'normal') doc.removeAttribute('data-size'); else doc.setAttribute('data-size', s.size);
    /* ภาพพื้นหลัง: CSS ใน theme.css เลือกไฟล์ -light/-dark ตาม data-theme เอง โหลดเฉพาะภาพของหน้านี้
       (?embed=1 = หน้าที่ฝังในป๊อปอัพ ไม่ใส่ภาพซ้อนกับหน้าแม่) */
    /* ผู้ใช้ตั้งภาพของกลุ่มนี้ไว้เองแต่ไม่เคยเลือกความเข้ม → แสดงภาพนั้น (ค่าเริ่มต้น "ปิด" ปิดเฉพาะภาพตกแต่งที่มากับเว็บ) */
    if (s.bg === 'off' && !valid('bg', read('ome:bg')) && bgCustom(bgGroup())) s.bg = 'mid';
    var grp = s.bg !== 'off' && !/[?&]embed=1(&|$)/.test(location.search) ? bgGroup() : null;
    if (grp) { doc.setAttribute('data-bg', grp); doc.setAttribute('data-bg-level', s.bg); }
    else { doc.removeAttribute('data-bg'); doc.removeAttribute('data-bg-level'); }
    var cu = grp ? bgCustom(grp) : null;
    if (cu) {
      doc.setAttribute('data-bg-custom', '1');
      doc.setAttribute('data-bg-lum', cu.l < 0.4 ? 'dark' : cu.l > 0.6 ? 'bright' : 'mid');
      doc.style.setProperty('--ome-bg-url', 'url("/api/files?id=' + cu.id + '&bg=1")');
    } else {
      doc.removeAttribute('data-bg-custom'); doc.removeAttribute('data-bg-lum'); doc.style.removeProperty('--ome-bg-url');
    }
    doc.style.setProperty('--ome-f', FONTS[s.font].family);
    doc.toggleAttribute('data-font-set', valid('font', read('ome:font'))); /* ผู้ใช้เลือกฟอนต์เอง (ไม่ใช่ค่าเริ่มต้น) — หน้าอ่านกฎหมายใช้ฟอนต์นั้นกับเนื้อความ */
    loadFont(FONTS[s.font].google);
    setBarColor(s.accent, s.theme);
    return s;
  }
  function set(kind, v) {
    if (kind === 'mode') {
      if (v === 'auto') { try { localStorage.removeItem('ome:theme'); } catch (e) {} return changed('theme'); }
      kind = 'theme';
    }
    if (kind === 'theme' ? (v !== 'light' && v !== 'dark') : !valid(kind, v)) return;
    write('ome:' + kind, v);
    changed(kind);
  }
  function changed(kind) {
    var s = apply();
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](s, kind); } catch (e) {} }
  }
  /* เครื่องสลับสว่าง/มืดขณะเปิดหน้าค้าง */
  function onSystem() { if (get('mode') === 'auto') changed('theme'); }
  if (DARK_MQ) { if (DARK_MQ.addEventListener) DARK_MQ.addEventListener('change', onSystem); else if (DARK_MQ.addListener) DARK_MQ.addListener(onSystem); }

  /* ตั้ง/ล้างภาพของกลุ่ม: อ่านสด → แก้ → เขียน (tanot-data ซิงก์ทีละกลุ่ม) · group ต้องเป็นกลุ่มที่มีจริง */
  function writeBgMap(m) {
    /* TanotData.update = อ่านสด → เขียน โดยไม่ทำให้หน้านี้ถือคีย์ (setItem ตรงๆ จะทำให้แถบโหลดใหม่เด้งตอนเครื่องอื่นเปลี่ยน) */
    try {
      var T = window.TanotData;
      if (T && T.update) T.update(BG_CUSTOM_KEY, function () { return m; });
      else localStorage.setItem(BG_CUSTOM_KEY, JSON.stringify(m));
    } catch (e) { return false; }
    var st = apply();
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](st, 'bgcustom'); } catch (e2) {} }
    return true;
  }
  function setBgCustom(group, entry) {
    if (bgAllGroups().indexOf(group) < 0) return false;
    var m = bgMap();
    if (entry === null) delete m[group];
    else if (entry && BG_ID.test(entry.id || '')) m[group] = { id: entry.id, l: Math.round(Math.min(1, Math.max(0, +entry.l || 0)) * 100) / 100, ts: Date.now() };
    else return false;
    return writeBgMap(m);
  }
  function clearBgCustomById(id) {
    var m = bgMap(), hit = [];
    Object.keys(m).forEach(function (g) { if (m[g] && m[g].id === id) { delete m[g]; hit.push(g); } });
    if (hit.length) writeBgMap(m);
    return hit;
  }
  window.addEventListener('storage', function (e) { if (!e.key || e.key === BG_CUSTOM_KEY) apply(); });
  window.addEventListener('tanot:data', apply);

  window.OmeTheme = {
    bgAllGroups: bgAllGroups, bgCustom: bgCustom, bgMap: bgMap, setBgCustom: setBgCustom, clearBgCustomById: clearBgCustomById,
    accents: ACCENTS, styles: STYLES, fonts: FONTS, bgGroups: BG_GROUPS, bgLevels: BG_LEVELS, sizes: SIZES,
    get: get, set: set, apply: apply, loadFont: loadFont, bgGroup: bgGroup,
    onChange: function (fn) { listeners.push(fn); }
  };
  apply();

  /* เปลี่ยนหน้าแบบจาง: กฎต้องอยู่ก่อนสไตล์อื่นทั้งหมด — อยู่ใน theme.css แล้วเฟรมแรกของหน้าใหม่บางครั้งมาก่อนเบราว์เซอร์นำกฎไปใช้ หน้าจึงสลับทันทีไม่จาง (ความเร็วอยู่ที่ theme.css) */
  var vt = document.createElement('style');
  vt.textContent = '@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}';
  document.head.appendChild(vt);

  /* ภาษา: ตั้ง <html lang> ก่อนวาดจอ (i18n.js ดูแลการสลับ/คำแปลต่อ) — อ่าน 'ome:lang' ตรงนี้ได้เพราะเป็นค่าเดียวกับ OME_LANG */
  var lang = read('ome:lang');
  doc.setAttribute('lang', lang === 'en' ? 'en' : 'th');
})();
