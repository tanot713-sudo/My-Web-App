/* pdf-pro-tools.js — OCR และอ่านออกเสียงของโปรแกรมแก้ไข PDF (pdf-pro.html) — window.TanotPdfTools
   PdfCraft บนเว็บไม่มีตัวอ่านภาพและไม่มีเสียงในตัว หน้านี้ต่อของเดิมของเว็บให้ ผ่านคำสั่งของแอป (app.command ใน craft-app.js
   · ฝั่งแอป: crates/ui-egui/src/workflows/host_tools.rs ใน tools/wasm/pdfcraft-app/patches):
     OCR          ocr.begin → ocr.page (ภาพหน้า RGBA) → TanotFileReader.paddleRun (PP-OCRv5 ไทย+อังกฤษ ในเครื่อง) → ocr.apply (ชั้นข้อความใต้ภาพ, เลิกทำได้ครั้งเดียว)
     อ่านออกเสียง  document.text (ทีละ PAGES_AT_ONCE หน้า เรียงตามลำดับอ่าน) → TanotSpeak (เสียง/คำอ่านของฉันชุดเดียวกับทั้งเว็บ) → document.reading (แถบเหลือง + เลื่อนตาม)
   เรียกได้จากปุ่มบนแถบหัว และจากเมนู/เครื่องมือของแอปเอง (postMessage pdfcraft:tool {id:'ocr'|'speak'})
   แถบ #ppRun อยู่ใน .cra-stage จึงเห็นปุ่มหยุดเสมอ แม้เต็มจอ · ไฟล์ไม่ออกจากเครื่อง · problem log ไม่มีข้อความ/ชื่อไฟล์ */
(function () {
  'use strict';
  var G = window;
  var T = G.OME_I18N.scope('ppt', {
    th: {
      ocr: 'อ่านตัวหนังสือจากภาพ (OCR)', ocrShort: 'OCR', speak: 'อ่านออกเสียง', stop: 'หยุด', stopping: 'กำลังหยุด…', close: 'ปิด', back: 'กลับไปหน้างาน',
      thisPage: 'หน้านี้ (หน้า {n})', scans: 'ทุกหน้าที่เป็นภาพสแกน',
      noDoc: 'เปิดไฟล์ PDF ก่อน', locked: 'ไฟล์นี้ไม่อนุญาตให้แก้ไข', failed: 'ทำไม่สำเร็จ — ลองใหม่อีกครั้ง',
      finding: 'กำลังหาหน้าสแกน… {i}/{n}', noScans: 'ไม่มีหน้าที่เป็นภาพสแกน', preparing: 'กำลังเตรียมภาพหน้า {p}…',
      model: 'กำลังโหลดตัวอ่าน {a}/{b} MB', reading: 'กำลังอ่านหน้า {p} ({i}/{n})', writing: 'กำลังใส่ข้อความลงไฟล์…',
      done: 'อ่านได้ {w} คำ จาก {n} หน้า', nothing: 'ไม่พบตัวหนังสือใหม่', changed: 'เอกสารถูกแก้ระหว่างอ่าน จึงยังไม่ได้ใส่ข้อความ — ลองใหม่',
      getText: 'กำลังดึงข้อความ…', voice: 'กำลังเตรียมเสียง…', speaking: 'กำลังอ่านออกเสียง…', speakFail: 'อ่านออกเสียงไม่สำเร็จ',
      scanPage: 'หน้านี้เป็นภาพสแกน', readScan: 'OCR แล้วอ่าน', noText: 'ไม่มีข้อความให้อ่าน', skipped: 'อ่านจบแล้ว — ข้ามหน้าสแกน {n} หน้า', ended: 'อ่านจบแล้ว'
    },
    en: {
      ocr: 'Recognize text (OCR)', ocrShort: 'OCR', speak: 'Read aloud', stop: 'Stop', stopping: 'Stopping…', close: 'Close', back: 'Back to Work',
      thisPage: 'This page (page {n})', scans: 'Every scanned page',
      noDoc: 'Open a PDF first', locked: 'This file doesn\'t allow changes', failed: 'That didn\'t work — try again',
      finding: 'Looking for scanned pages… {i}/{n}', noScans: 'No scanned pages', preparing: 'Preparing page {p}…',
      model: 'Loading the reader {a}/{b} MB', reading: 'Reading page {p} ({i}/{n})', writing: 'Adding the text to the file…',
      done: 'Read {w} words on {n} pages', nothing: 'No new text found', changed: 'The document changed while it was read, so no text was added — try again',
      getText: 'Getting the text…', voice: 'Preparing the voice…', speaking: 'Reading aloud…', speakFail: 'Couldn\'t read aloud',
      scanPage: 'This page is a scan', readScan: 'OCR, then read', noText: 'There is no text to read', skipped: 'Finished — {n} scanned pages skipped', ended: 'Finished reading'
    }
  });
  var $ = function (id) { return document.getElementById(id); };
  var ocrBtn = $('ppOcr'), speakBtn = $('ppSpeak'), bar = $('ppRun'), barText = $('ppRunText'), barGo = $('ppRunGo'), barStop = $('ppRunStop'), dlg = $('ppOcrDlg');
  var PAGES_AT_ONCE = 5, PICTURE = 2000, PIECE_MAX = 110;
  var app = null, run = null; // run = งานที่ทำอยู่ { kind:'ocr'|'speak', stopped }
  var hideTimer = 0;

  /* แถบสถานะ: fn = ข้อความ (แปลสดเมื่อสลับภาษา) · go = ปุ่มทำต่อ {key, fn} · ไม่มีงานค้าง = ปุ่มเป็น "ปิด" */
  function show(fn, cls, go) {
    clearTimeout(hideTimer);
    G.OME_I18N.live(barText, fn);
    if (!fn) barText.textContent = '';
    barText.className = 'status' + (cls ? ' ' + cls : '');
    bar.hidden = !fn;
    barGo.hidden = !go;
    G.OME_I18N.live(barGo, go ? function () { return T(go.key); } : null);
    barGo.onclick = go ? go.fn : null;
    G.OME_I18N.live(barStop.lastElementChild, function () { return T(run ? 'stop' : 'close'); });
    barStop.firstElementChild.style.display = run ? '' : 'none';
    speakBtn.setAttribute('aria-pressed', run && run.kind === 'speak' ? 'true' : 'false');
    ocrBtn.setAttribute('aria-pressed', run && run.kind === 'ocr' ? 'true' : 'false');
    if (fn && !run && cls === 'ok') hideTimer = setTimeout(function () { show(null); }, 5000);
  }
  function begin(kind) { run = { kind: kind, stopped: false }; return run; }
  function finish(job, fn, cls, go) {
    if (run !== job) return;
    run = null;
    awake(false);
    show(fn, cls, go);
  }
  function problem(job, e) {
    if (e && e.code === 'stopped') return finish(job, null);
    var reason = String((e && e.reason) || '');
    var key = /no document/.test(reason) ? 'noDoc' : /changed|another document|edited|redact/i.test(reason) ? 'changed' : 'failed';
    if (key === 'failed' && !(e && e.mediaLogged) && G.TanotMedia && G.TanotMedia.logError) {
      G.TanotMedia.logError('pdf-pro', { name: 'BridgeError', message: (e && e.code) || (e && e.name) || 'failed', code: (e && e.code) || 'failed' }, { stage: job.kind });
    }
    finish(job, function () { return e && e.frKey && G.TanotFileReader ? G.TanotFileReader.errorText(e) : T(key); }, 'err');
  }
  function check(job) { if (job.stopped || run !== job) { var e = new Error('stopped'); e.code = 'stopped'; throw e; } }
  /* จอดับเอง = มือถือหยุดเสียง → ขอให้จอติดระหว่างอ่าน (ไม่รองรับ = ข้าม) */
  var wake = null;
  function awake(on) {
    if (!on) { if (wake) wake.then(function (w) { if (w) w.release(); }, function () {}); wake = null; return; }
    if (!wake && navigator.wakeLock) wake = navigator.wakeLock.request('screen').catch(function () { return null; });
  }
  function stop() {
    if (!run) { show(null); return; }
    var job = run;
    job.stopped = true;
    if (job.kind === 'speak') {
      if (G.TanotSpeak) G.TanotSpeak.stop();
      finish(job, null);
      mark(null);
    } else if (job.reading) show(function () { return T('stopping'); }); // ocr: รอหน้าที่อ่านค้าง แล้วใส่เฉพาะหน้าที่เสร็จ (readPages)
    else finish(job, null);
  }

  /* ── OCR ── */
  function loadReader() {
    if (G.TanotFileReader) return Promise.resolve(G.TanotFileReader);
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'file-reader.js';
      s.onload = function () { resolve(G.TanotFileReader); };
      s.onerror = function () { reject(new Error('file-reader')); };
      document.head.appendChild(s);
    });
  }
  /* ผลอ่านหนึ่งหน้า → บรรทัด { text, rect } เป็นสัดส่วนของหน้า */
  function linesOf(res, R) {
    var w = res.size && res.size[0], h = res.size && res.size[1];
    if (!w || !h) return [];
    return (res.items || []).map(function (it) {
      var xs = it.poly.map(function (p) { return p[0]; }), ys = it.poly.map(function (p) { return p[1]; });
      return {
        text: R.fixThaiOcr(String(it.text || '')).trim(),
        rect: [Math.min.apply(0, xs) / w, Math.min.apply(0, ys) / h, Math.max.apply(0, xs) / w, Math.max.apply(0, ys) / h]
      };
    }).filter(function (l) { return l.text; });
  }
  function canvasOf(r) {
    var c = document.createElement('canvas');
    c.width = r.width; c.height = r.height;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.bytes), r.width, r.height), 0, 0);
    return c;
  }
  /* อ่านหน้าที่ให้ (เลขเริ่ม 0) แล้วใส่ข้อความทีเดียว · กดหยุด = ใส่เฉพาะหน้าที่อ่านเสร็จ → จำนวนคำ */
  async function readPages(job, pages) {
    var R = await loadReader(), out = [], trouble = null;
    job.reading = true;
    for (var i = 0; i < pages.length && !job.stopped; i++) {
      var p = pages[i], n = i + 1;
      (function (p) { show(function () { return T('preparing', { p: p + 1 }); }); })(p);
      try {
        var pic = canvasOf(await app.command('ocr.page', { page: p, size: PICTURE }, 60000));
        if (job.stopped) break;
        var say = (function (p, n) { return function () { return T('reading', { p: p + 1, i: n, n: pages.length }); }; })(p, n);
        show(say);
        var res = await R.paddleRun(pic, { source: 'pdf', mime: 'application/pdf', page: n, pages: pages.length }, {
          onProgress: function (m) {
            if (job.stopped || run !== job) return;
            if (m.stage === 'model' && m.total) show(function () { return T('model', { a: (m.loaded / 1048576).toFixed(0), b: (m.total / 1048576).toFixed(0) }); });
            else show(say);
          }
        });
        pic.width = pic.height = 0;
        out.push({ page: p, lines: linesOf(res, R) });
      } catch (e) { trouble = e; break; } // หน้าที่อ่านได้แล้วไม่ทิ้ง
    }
    job.reading = false;
    var words = 0;
    if (out.some(function (o) { return o.lines.length; })) {
      show(function () { return T('writing'); });
      words = (await app.command('ocr.apply', { pages: out }, 120000)).words;
    }
    if (trouble) throw trouble;
    return { words: words, pages: out.length };
  }
  async function findScans(job, total) {
    var found = [];
    for (var at = 0; at != null && at < total;) {
      (function (i) { show(function () { return T('finding', { i: i, n: total }); }); })(Math.min(at + 1, total));
      var t = await app.command('document.text', { first: at, count: PAGES_AT_ONCE }, 60000);
      check(job);
      found = found.concat(t.scans || []);
      at = t.next;
    }
    return found;
  }
  function ocrRun(which, info, after) {
    var job = begin('ocr');
    (async function () {
      var pages = [info.page];
      if (which === 'scans') {
        pages = await findScans(job, info.pages);
        if (!pages.length) return finish(job, function () { return T('noScans'); }, 'ok');
      }
      var r = await readPages(job, pages);
      finish(job, job.stopped && !r.words ? null : function () { return r.words ? T('done', { w: r.words, n: r.pages }) : T('nothing'); }, 'ok');
      if (after && r.words && !job.stopped) after();
    })().catch(function (e) { problem(job, e); });
  }
  function ocr(after) {
    if (run && run.kind === 'ocr') return stop();
    if (run) stop();
    var job = begin('ocr');
    app.command('ocr.begin').then(function (info) {
      if (run !== job) return;
      if (!info.canChange) return finish(job, function () { return T('locked'); }, 'err');
      finish(job, null);
      if (after || info.pages === 1) return ocrRun('page', info, after);
      G.OME_I18N.live($('ppOcrPage'), function () { return T('thisPage', { n: info.page + 1 }); });
      $('ppOcrPage').onclick = function () { dlg.close(); ocrRun('page', info); };
      $('ppOcrScans').onclick = function () { dlg.close(); ocrRun('scans', info); };
      if (!dlg.open) dlg.showModal();
    }, function (e) { problem(job, e); });
  }

  /* ── อ่านออกเสียง ── */
  /* ข้อความ → ชิ้นที่พูดทีละครั้ง { text, start, end } (ตำแหน่ง UTF-16 ในข้อความเดิม): จบที่จบประโยค/ขึ้นบรรทัด หรือที่ช่องว่างก่อนยาวเกิน
     คำไทยติดกันยาวเกิน = ตัดที่ขอบคำ */
  function pieces(text, max) {
    var out = [], cur = null;
    max = max || PIECE_MAX;
    function flush(nl) { if (cur) { cur.text = text.slice(cur.start, cur.end) + (nl ? '\n' : ''); out.push(cur); cur = null; } }
    function add(a, b) {
      if (cur && b - cur.start > max) flush();
      if (!cur) cur = { start: a, end: b }; else cur.end = b;
    }
    function ends(w) {
      w = w.replace(/["'”’)\]»]+$/, '');
      if (/[!?;…]$|\.\.$/.test(w)) return true;
      if (!/\.$/.test(w)) return false;
      var last = w.slice(0, -1).split('.').pop();
      return !(!last || /\d$/.test(last) || /^[\u0E00-\u0E7F]{1,3}$/.test(last)); // ตัวย่อ (ดร. น.) และเลขข้อ (1.) ไม่ใช่จบประโยค
    }
    var re = /\n|[^\s]+/g, m;
    while ((m = re.exec(text))) {
      if (m[0] === '\n') { flush(true); continue; }
      var a = m.index, w = m[0];
      if (w.length <= max) add(a, a + w.length);
      else {
        var seg = G.Intl && Intl.Segmenter ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(w), function (s) { return s.segment; }) : w.match(new RegExp('[\\s\\S]{1,' + max + '}', 'g'));
        seg.forEach(function (s) { for (var k = 0; k < s.length; k += max) add(a + k, a + Math.min(k + max, s.length)); a += s.length; });
      }
      if (ends(w)) flush();
    }
    flush();
    return out;
  }
  /* ส่งตำแหน่งที่กำลังพูดทีละคำสั่ง เหลือเฉพาะค่าล่าสุด (แท็บถูกซ่อน = คำสั่งรออยู่) */
  var wantMark = null, marking = false;
  function mark(at) {
    wantMark = at || {};
    if (marking) return;
    marking = true;
    var t = wantMark;
    var next = function () { marking = false; if (wantMark !== t) mark(wantMark); };
    app.command('document.reading', t).then(next, next);
  }
  function textFrom(first) { return app.command('document.text', first == null ? { count: PAGES_AT_ONCE } : { first: first, count: PAGES_AT_ONCE }, 60000); }
  function speakPart(job, t) {
    return new Promise(function (resolve, reject) {
      var list = pieces(t.text);
      if (!list.length) return resolve();
      G.TanotSpeak.speak(list.map(function (p) { return p.text; }), function (msg, cls) {
        if (run !== job) return;
        if (cls === 'err') { G.TanotSpeak.stop(); var e = new Error('speak'); e.code = 'speak'; e.why = String(msg || '').split(': ').slice(1).join(': '); reject(e); }
        else if (msg) show(function () { return msg; }); // โหลดโมเดลเสียงครั้งแรก = บอก %
      }, resolve, function (i) {
        if (run !== job) return;
        show(function () { return T('speaking'); });
        mark({ first: t.first, start: list[i].start, end: list[i].end });
      });
    });
  }
  function speak() {
    if (run && run.kind === 'speak') return stop();
    if (run) return; // OCR กำลังทำงาน
    if (!G.TanotSpeak) { show(function () { return T('speakFail'); }, 'err'); return; }
    G.TanotSpeak.unlock();
    var job = begin('speak');
    show(function () { return T('getText'); });
    awake(true);
    (async function () {
      var t = await textFrom(null), first = t.first, skipped = 0, spoke = false;
      check(job);
      if ((t.scans || []).indexOf(first) !== -1) { // หน้าที่เปิดอยู่เป็นภาพ: ให้ผู้ใช้เลือกอ่านด้วย OCR ก่อน
        return finish(job, function () { return T('scanPage'); }, '', { key: 'readScan', fn: function () { G.TanotSpeak.unlock(); ocr(speak); } });
      }
      while (t) {
        skipped += (t.scans || []).length;
        var ahead = t.next != null ? textFrom(t.next) : Promise.resolve(null);
        ahead.catch(function () {}); // จัดการตอน await ข้างล่าง
        if (/\S/.test(t.text)) { spoke = true; show(function () { return T('voice'); }); await speakPart(job, t); }
        check(job);
        t = await ahead;
        check(job);
      }
      mark(null);
      finish(job, function () { return !spoke ? T('noText') : skipped ? T('skipped', { n: skipped }) : T('ended'); }, spoke && !skipped ? 'ok' : '');
    })().catch(function (e) {
      if (run === job) mark(null);
      if (e && e.code === 'speak') finish(job, function () { return T('speakFail') + (e.why ? ' — ' + e.why : ''); }, 'err'); else problem(job, e);
    });
  }

  ocrBtn.addEventListener('click', function () { ocr(); });
  speakBtn.addEventListener('click', speak);
  barStop.addEventListener('click', stop);
  $('ppOcrClose').addEventListener('click', function () { dlg.close(); });
  G.addEventListener('pagehide', function () { if (run && run.kind === 'speak' && G.TanotSpeak) G.TanotSpeak.stop(); });

  G.TanotPdfTools = {
    pieces: pieces, linesOf: linesOf,
    attach: function (a) {
      app = a;
      var root = document.documentElement, small = G.matchMedia('(max-width:700px),(max-width:960px) and (max-height:500px) and (pointer:coarse)');
      var soft = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
      root.classList.add('pp-app');
      /* จอแคบ: ซ่อนเมนูของเว็บเองเสมอ (มีปุ่มกลับแทน) · iPhone ไม่มีเต็มจอจริง ปุ่มเต็มจอแค่ซ่อนเมนูนั้น จึงไม่ต้องมี */
      var fit = function () {
        root.classList.toggle('cra-max', small.matches);
        if (soft) $('craFull').hidden = small.matches;
      };
      fit();
      small.addEventListener('change', fit);
    },
    open: function (id) { if (!app) return; if (id === 'ocr') ocr(); else if (id === 'speak') speak(); }
  };
})();
