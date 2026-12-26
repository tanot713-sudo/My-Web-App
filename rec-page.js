/* ══════════════════════════════════════════════════════════════════
   rec-page.js — อัดเสียง + คลังไฟล์เสียง + เครื่องเล่น ของหน้า text-to-speech.html (window.TanotRec)
   ตรรกะล้วนอยู่ใน rec-calc.js · การถอดเสียง/สรุปอยู่ใน text-to-speech.js ซึ่งต่อเข้ามาทาง TanotRec.bind()

   ที่เก็บ: IndexedDB 'tanot-audio' ของเครื่องนี้เท่านั้น — ไม่ซิงก์ ไม่อยู่ในไฟล์สำรอง (ไฟล์ใหญ่ + อาจมีเสียงคนอื่น)
   จึงตั้งใจไม่ลงใน IDB ของ data-registry.js
     recs   {id, name, at, dur, type, ext, size, marks[], peaks[], segs[]|null, text, summary, edited (ผู้ใช้แก้ข้อความแล้ว), state:'rec'|'done'}
     blobs  {id, blob}
     parts  {id:'<rid>|00001', blob}  ท่อนละ ~5 วิ เขียนระหว่างอัด → แท็บปิด/แครชกลางทางกู้คืนได้ตอนเปิดหน้าครั้งถัดไป
   กำลังอัดอยู่ในแท็บอื่นหรือไม่ ดูจาก navigator.locks ('tanot-rec:<id>') — ไม่กู้ไฟล์ที่อีกแท็บกำลังเขียน
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  if (!$('recPanel')) return;
  var C = window.RecCalc;
  var SHOW = 160;                       // แท่งที่วาดบนจอ
  var CHUNK_MS = 5000;
  var LIVE = 120;
  var PEAK_DECODE_MAX = 25 * 1048576;   // ไฟล์นำเข้าใหญ่กว่านี้ไม่ถอดรหัสเพื่อวาดคลื่น (ได้คลื่นตอนถอดเสียงแทน)
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75];

  var T = OME_I18N.scope('rec', {
    th: {
      tabRec: 'อัดและถอดเสียง', tabRead: 'อ่านข้อความ', tabs: 'งาน', import: 'นำเข้าไฟล์', record: 'อัดเสียง', files: 'ไฟล์เสียง', empty: 'ยังไม่มีไฟล์เสียง',
      on: 'กำลังอัด', paused: 'พักอยู่', level: 'ระดับเสียง', mark: 'ปักจุดสำคัญ', stop: 'หยุดและบันทึก', pause: 'พัก', resume: 'อัดต่อ', liveWave: 'คลื่นเสียงจากไมค์', recording: 'กำลังอัดเสียง',
      player: 'เครื่องเล่น', play: 'เล่น', seek: 'ตำแหน่งในไฟล์', back: 'ถอย 15 วินาที', fwd: 'ไป 15 วินาที', speed: 'ความเร็ว {x} เท่า', pin: 'ปักจุด', unpin: 'เอาจุดออก', goMark: 'ไปที่จุด {t}',
      download: 'ดาวน์โหลดเสียง', rename: 'เปลี่ยนชื่อ', del: 'ลบ', name: 'ชื่อไฟล์', newName: 'เสียง {d}',
      noMic: 'เบราว์เซอร์นี้อัดเสียงไม่ได้', denied: 'ยังไม่ได้อนุญาตให้ใช้ไมค์ — เปิดสิทธิ์ไมค์ของเว็บนี้ในการตั้งค่าเบราว์เซอร์แล้วกดอัดอีกครั้ง', noDevice: 'ไม่พบไมค์', micFail: 'เปิดไมค์ไม่สำเร็จ: {msg}',
      micLost: 'ไมค์หยุดทำงาน — บันทึกส่วนที่อัดไว้แล้ว', nothing: 'ไม่มีเสียงที่อัดไว้', saved: 'บันทึกแล้ว', recovered: 'กู้ไฟล์ที่อัดค้างไว้ {n} ไฟล์',
      diskFull: 'บันทึกลงเครื่องไม่ได้ (พื้นที่อาจเต็ม) — ดาวน์โหลดไฟล์นี้ไว้ก่อนปิดหน้า', diskRec: 'บันทึกลงเครื่องไม่ได้ (พื้นที่อาจเต็ม) — อัดต่อได้ แต่อย่าปิดหน้านี้ก่อนกดหยุด',
      noStore: 'เบราว์เซอร์นี้เก็บไฟล์ไม่ได้ — ไฟล์จะหายเมื่อปิดหน้า', edit: 'แต่งเสียง', edFrom: 'เริ่มตรงนี้', edTo: 'จบตรงนี้', edSilence: 'ตัดช่วงเงียบ', edNoise: 'ลดเสียงรบกวน', edSave: 'บันทึกเป็นไฟล์ใหม่', edCancel: 'ยกเลิก', edName: '{n} (แต่งแล้ว)', edOpen: 'กำลังเปิดไฟล์…', edRun: 'กำลังแต่งเสียง {p}%',
      edDone: 'ได้ไฟล์ใหม่ ยาว {t}', edNoNoise: 'แยกเสียงรบกวนออกจากเสียงพูดในไฟล์นี้ไม่ได้ — ส่วนนี้คงเสียงเดิม', edSame: 'ไม่พบช่วงเงียบหรือเสียงรบกวนที่ตัดได้ — ไม่ได้สร้างไฟล์ใหม่', edFail: 'แต่งเสียงไม่สำเร็จ: {msg}', edLong: 'ไฟล์ยาวเกินกว่าที่เครื่องนี้แต่งได้ (ไม่เกิน {t})',
      find: 'ค้นในข้อความ', prev: 'ก่อนหน้า', next: 'ถัดไป', none: 'ไม่พบ', editText: 'แก้ข้อความ', editDone: 'เสร็จ', editLine: 'ข้อความที่ {t}', playAt: 'เล่นจาก {t}', srt: 'ซับไตเติล SRT', reAsr: 'ถอดเสียงใหม่จะแทนที่ข้อความที่แก้ไว้', noDocx: 'โหลดตัวสร้างไฟล์ Word ไม่ได้ — ตรวจอินเทอร์เน็ตแล้วเปิดหน้านี้ใหม่',
      missing: 'ไม่พบไฟล์เสียงในเครื่องนี้', cantPlay: 'เบราว์เซอร์นี้เล่นไฟล์ชนิดนี้ไม่ได้', delFail: 'ลบไม่สำเร็จ'
    },
    en: {
      tabRec: 'Record & transcribe', tabRead: 'Read text aloud', tabs: 'Task', import: 'Import file', record: 'Record', files: 'Recordings', empty: 'No recordings yet',
      on: 'Recording', paused: 'Paused', level: 'Level', mark: 'Mark this moment', stop: 'Stop and save', pause: 'Pause', resume: 'Resume', liveWave: 'Microphone waveform', recording: 'Recording in progress',
      player: 'Player', play: 'Play', seek: 'Position in file', back: 'Back 15 seconds', fwd: 'Forward 15 seconds', speed: 'Speed {x}×', pin: 'Mark', unpin: 'Remove mark', goMark: 'Go to mark {t}',
      download: 'Download audio', rename: 'Rename', del: 'Delete', name: 'File name', newName: 'Recording {d}',
      noMic: 'This browser cannot record audio', denied: 'Microphone access is blocked — allow it for this site in your browser settings, then press Record again', noDevice: 'No microphone found', micFail: 'Could not open the microphone: {msg}',
      micLost: 'The microphone stopped — saved what was recorded', nothing: 'Nothing was recorded', saved: 'Saved', recovered: 'Recovered {n} unfinished recording(s)',
      diskFull: 'Could not save to this device (storage may be full) — download this file before closing the page', diskRec: 'Could not save to this device (storage may be full) — you can keep recording, but do not close this page before pressing stop',
      noStore: 'This browser cannot store files — they are lost when the page closes', edit: 'Edit audio', edFrom: 'Start here', edTo: 'End here', edSilence: 'Cut silences', edNoise: 'Reduce noise', edSave: 'Save as new file', edCancel: 'Cancel', edName: '{n} (edited)', edOpen: 'Opening file…', edRun: 'Editing audio {p}%',
      edDone: 'New file saved, {t} long', edNoNoise: 'Could not tell noise from speech in this file — that part keeps the original sound', edSame: 'No silence or noise to remove — no new file was made', edFail: 'Could not edit the audio: {msg}', edLong: 'This file is too long to edit on this device (up to {t})',
      find: 'Search the text', prev: 'Previous', next: 'Next', none: 'No match', editText: 'Edit text', editDone: 'Done', editLine: 'Text at {t}', playAt: 'Play from {t}', srt: 'SRT subtitles', reAsr: 'Transcribing again replaces the text you edited', noDocx: 'Could not load the Word file builder — check your connection and reopen this page',
      missing: 'The audio file is not on this device', cantPlay: 'This browser cannot play this file type', delFail: 'Could not delete'
    }
  });

  /* ══════════ ที่เก็บ ══════════ */
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (resolve, reject) {
      var rq = indexedDB.open('tanot-audio', 1);
      rq.onupgradeneeded = function () { ['recs', 'blobs', 'parts'].forEach(function (s) { rq.result.createObjectStore(s, { keyPath: 'id' }); }); };
      rq.onsuccess = function () { rq.result.onversionchange = function () { rq.result.close(); dbP = null; }; resolve(rq.result); };
      rq.onerror = function () { reject(rq.error); };
    });
    dbP.catch(function () { dbP = null; });
    return dbP;
  }
  /* run(tx) คืน IDBRequest หรือไม่คืนก็ได้ → ผลของ request หลัง transaction สำเร็จ (ไม่ใช่แค่ request สำเร็จ) */
  function tx(stores, mode, run) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(stores, mode), rq = run(t);
        t.oncomplete = function () { resolve(rq ? rq.result : undefined); };
        t.onabort = t.onerror = function () { reject(t.error || new Error('idb')); };
      });
    });
  }
  function partRange(rid) { return IDBKeyRange.bound(rid + '|', rid + '|\uffff'); }

  /* ══════════ สถานะ ══════════ */
  var items = [], curId = null, hooks = {};
  var mem = {};                          // id → Blob ของไฟล์ที่เพิ่งอัด/นำเข้า หรือที่บันทึกลงเครื่องไม่ได้
  function find(id) { for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i]; return null; }
  function cur() { return curId ? find(curId) : null; }
  function newId() { return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function when(at, long) {
    return OME_I18N.date(new Date(at), long ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
  }
  function msg(fn, cls) { var el = $('recMsg'); OME_I18N.live(el, fn || null); if (!fn) el.textContent = ''; el.className = 'status' + (cls ? ' ' + cls : ''); }
  function persist() { if (window.TanotMedia && TanotMedia.persistOnce) TanotMedia.persistOnce(); }

  /* แก้เฉพาะฟิลด์ที่ส่งมา โดยอ่านแถวล่าสุดก่อนเขียน (แท็บอื่นอาจแก้ฟิลด์อื่นของแถวเดียวกัน) */
  function patch(id, o) {
    var it = find(id);
    if (!it) return Promise.resolve();
    Object.keys(o).forEach(function (k) { it[k] = o[k]; });
    return tx(['recs'], 'readwrite', function (t) {
      var os = t.objectStore('recs'), g = os.get(id);
      g.onsuccess = function () { if (g.result) { Object.keys(o).forEach(function (k) { g.result[k] = o[k]; }); os.put(g.result); } };
    }).catch(function () { msg(function () { return T('diskFull'); }, 'err'); });
  }
  function getBlob(id) {
    if (mem[id]) return Promise.resolve(mem[id]);
    return tx(['blobs'], 'readonly', function (t) { return t.objectStore('blobs').get(id); }).then(function (r) { return r ? r.blob : null; }, function () { return null; });
  }
  /* เก็บไฟล์ที่เสร็จแล้ว: แถว + ไฟล์เต็ม + ลบท่อน ใน transaction เดียว */
  function store(it, blob) {
    mem[it.id] = blob;
    persist();
    return tx(['recs', 'blobs', 'parts'], 'readwrite', function (t) {
      t.objectStore('recs').put(it); t.objectStore('blobs').put({ id: it.id, blob: blob }); t.objectStore('parts').delete(partRange(it.id));
    }).then(function () { delete mem[it.id]; return true; }, function () { return false; });
  }

  /* ══════════ เครื่องเล่น ══════════ */
  var au = $('recAudio'), url = null, loadSeq = 0, fixing = false, wantPlay = false, wantPos = 0, speed = 1;
  function dur() { var it = cur(); return it && it.dur || (isFinite(au.duration) ? au.duration : 0) || 0; }
  function pos() { return fixing || !au.src ? wantPos : au.currentTime; }
  function load(it) {
    var seq = ++loadSeq;
    au.pause(); au.removeAttribute('src');
    if (url) { URL.revokeObjectURL(url); url = null; }
    fixing = false; wantPlay = false; wantPos = 0;
    $('recDl').hidden = true; msg(null);
    if (!it) return;
    getBlob(it.id).then(function (blob) {
      if (seq !== loadSeq) return;
      $('recPlay').disabled = !blob;
      if (!blob) { msg(function () { return T('missing'); }, 'err'); return; }
      if (mem[it.id] && it.unsaved) msg(function () { return T('diskFull'); }, 'err');
      url = URL.createObjectURL(blob);
      au.src = url; au.defaultPlaybackRate = au.playbackRate = speed;
      var a = $('recDl'); a.href = url; a.download = C.safeName(it.name) + '.' + it.ext; a.hidden = false;
      drawPos();
    });
  }
  /* ไฟล์ที่ MediaRecorder อัดไม่มีความยาวในหัวไฟล์ (duration = Infinity) → เลื่อนไปท้ายสุดครั้งหนึ่งให้เบราว์เซอร์รู้ความยาว ไม่งั้นกรอไม่ได้ */
  function fixDone() {
    if (!fixing || !isFinite(au.duration)) return;
    fixing = false; au.currentTime = wantPos;
    if (wantPlay) { wantPlay = false; au.play().catch(function () {}); }
    drawPos();
  }
  au.addEventListener('loadedmetadata', function () {
    var it = cur();
    if (!isFinite(au.duration)) { fixing = true; au.currentTime = 1e7; return; }
    if (wantPos) au.currentTime = wantPos;
    if (it && !it.dur) { patch(it.id, { dur: au.duration }); renderList(); renderPlayer(); }
  });
  au.addEventListener('durationchange', fixDone);
  ['timeupdate', 'seeked'].forEach(function (e) { au.addEventListener(e, function () { fixDone(); drawPos(); }); });
  ['play', 'pause', 'ended'].forEach(function (e) { au.addEventListener(e, renderPlayBtn); });
  au.addEventListener('error', function () { if (au.getAttribute('src')) msg(function () { return T('cantPlay'); }, 'err'); });
  function seek(p, play) {
    wantPos = Math.max(0, Math.min(dur() || p, p));
    if (!fixing && au.src) { try { au.currentTime = wantPos; } catch (e) {} }
    if (play && au.paused) toggle();
    drawPos();
  }
  function toggle() {
    if (!au.src) return;
    if (fixing) { wantPlay = !wantPlay; return; }
    if (au.paused) au.play().catch(function (e) { if (e && e.name === 'NotSupportedError') msg(function () { return T('cantPlay'); }, 'err'); });
    else au.pause();
  }
  function renderPlayBtn() {
    var on = !au.paused && !au.ended;
    $('recPlay').querySelector('use').setAttribute('href', 'icons.svg#i-' + (on ? 'pause' : 'play'));
    $('recPlay').setAttribute('aria-label', T(on ? 'pause' : 'play'));
  }

  var shown = [], drawn = -1, lineList = [], lineOn = -1, touchedAt = 0;
  function drawPos() {
    var it = cur();
    if (!it) return;
    var p = pos(), d = dur(), f = d ? Math.min(1, p / d) : 0, k = Math.round(f * shown.length);
    $('recPos').textContent = C.fmt(p);
    $('recHead').style.left = (f * 100) + '%';
    var s = $('recSeek'); s.value = String(Math.round(p)); s.setAttribute('aria-valuetext', C.fmt(p) + ' / ' + C.fmt(d));
    if (k !== drawn) { drawn = k; $('recDone').setAttribute('d', C.wavePath(shown, 0, k)); $('recRest').setAttribute('d', C.wavePath(shown, k)); }
    var near = C.markNear(it.marks, p) >= 0, pin = $('recPin');
    if (pin.getAttribute('data-near') !== String(near)) { pin.setAttribute('data-near', String(near)); pin.querySelector('span').textContent = T(near ? 'unpin' : 'pin'); }
    var a = p > 0 || !au.paused ? C.activeLine(lineList, p) : -1;
    if (a !== lineOn) {
      var rows = $('asrLines').children;
      if (rows[lineOn]) rows[lineOn].removeAttribute('aria-current');
      lineOn = a;
      if (rows[a]) { rows[a].setAttribute('aria-current', 'true'); if (!editing && !hits.length) follow(rows[a]); }
    }
  }
  /* เลื่อนเฉพาะในกล่องข้อความ (ไม่เลื่อนทั้งหน้า) และหยุดตามเมื่อผู้ใช้กำลังเลื่อนอ่านเอง */
  function follow(row) {
    var box = $('asrLines');
    if (Date.now() - touchedAt < 4000) return;
    var top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
  }
  ['wheel', 'touchmove'].forEach(function (e) { $('asrLines').addEventListener(e, function () { touchedAt = Date.now(); }, { passive: true }); });

  function renderPlayer() {
    var it = cur();
    $('recEmpty').hidden = !!it; $('recPlayer').hidden = !it; $('recLib').hidden = !items.length;
    $('recBody').classList.toggle('solo', !items.length);
    if (!it) return;
    $('recName').textContent = it.name; $('recName').title = it.name;
    $('recDur').textContent = C.fmt(dur());
    $('recSeek').max = String(Math.ceil(dur()));
    shown = C.reducePeaks(it.peaks && it.peaks.length ? it.peaks : Array(SHOW).fill(0), SHOW);
    $('recWave').setAttribute('viewBox', '0 0 ' + (shown.length || 1) + ' 100');
    $('recSpeed').textContent = speed + '×'; $('recSpeed').setAttribute('aria-label', T('speed', { x: speed }));
    var box = $('recMarks'), flags = $('recFlags');
    box.textContent = ''; flags.textContent = '';
    (it.marks || []).forEach(function (m) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.setAttribute('aria-label', T('goMark', { t: C.fmt(m) }));
      b.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-flag"/></svg>'; b.appendChild(document.createTextNode(C.fmt(m)));
      b.addEventListener('click', function () { seek(m); });
      box.appendChild(b);
      var i = document.createElement('i'); i.style.left = (dur() ? Math.min(100, m / dur() * 100) : 0) + '%'; flags.appendChild(i);
    });
    box.hidden = !box.children.length;
    $('recPin').removeAttribute('data-near'); drawn = -1; renderEdit();
    renderPlayBtn(); drawPos();
  }
  function renderList() {
    var box = $('recList'); box.textContent = '';
    items.forEach(function (it) {
      var b = document.createElement('button'), n = document.createElement('span'), m = document.createElement('span');
      b.type = 'button'; b.className = 'rec-row'; b.setAttribute('aria-pressed', String(it.id === curId)); b.setAttribute('data-id', it.id);
      n.className = 'nm'; n.textContent = it.name; n.title = it.name; n.setAttribute('data-i18n-skip', '');
      m.className = 'mt'; m.textContent = (it.dur ? C.fmt(it.dur) + ' · ' : '') + when(it.at);
      b.appendChild(n); b.appendChild(m);
      b.addEventListener('click', function () { if (it.id !== curId) select(it.id); });
      box.appendChild(b);
    });
  }
  function select(id) {
    endRename(false); endEdit(); closeFind(); if (id !== curId) resetEdit();
    curId = id;
    var it = cur();
    renderList(); load(it); renderPlayer(); showText();
  }
  function segsOf(it) { return it.segs && it.segs.length ? it.segs : (it.text ? [{ start: 0, end: 0, text: it.text }] : []); }
  function tell() { var it = cur(); if (hooks.show) hooks.show(it ? { id: it.id, segs: it.segs || null, text: it.text || '', summary: it.summary || '' } : null); }
  function showText() {
    var it = cur();
    editing = null; $('txtFindBtn').hidden = false; renderEditBtn();
    lineList = it ? C.lines(segsOf(it)) : [];
    $('txtSrt').hidden = !(it && it.segs && it.segs.length);
    lineOn = -1;
    var box = $('asrLines'); box.textContent = ''; box.scrollTop = 0; box.hidden = !lineList.length;
    lineList.forEach(function (l) {
      var b = document.createElement('button'), t = document.createElement('span'), s = document.createElement('span');
      b.type = 'button'; b.className = 'rec-line'; t.className = 'tm'; t.textContent = C.fmt(l.start); s.textContent = l.text;
      b.appendChild(t); b.appendChild(s);
      b.addEventListener('click', function () { seek(l.start); });
      box.appendChild(b);
    });
    search(false);
    tell(); drawPos();
  }

  /* ══════════ ค้นในข้อความ ══════════ */
  var hits = [], hitOn = -1, hitRows = [];
  function paint(i, row) {
    var s = row.lastChild, t = lineList[i].text, at = 0;
    s.textContent = '';
    hits.forEach(function (h, n) {
      if (h.line !== i) return;
      s.appendChild(document.createTextNode(t.slice(at, h.a)));
      var m = document.createElement('mark'); m.textContent = t.slice(h.a, h.b); if (n === hitOn) m.className = 'on'; s.appendChild(m);
      at = h.b;
    });
    s.appendChild(document.createTextNode(t.slice(at)));
  }
  function search(jump) {
    var rows = $('asrLines').children, q = $('txtFind').hidden ? '' : $('txtQ').value;
    hits = C.find(lineList, q); hitOn = hits.length ? 0 : -1;
    hitRows.forEach(function (i) { if (rows[i] && lineList[i]) paint(i, rows[i]); });
    hitRows = []; hits.forEach(function (h) { if (hitRows[hitRows.length - 1] !== h.line) hitRows.push(h.line); });
    hitRows.forEach(function (i) { paint(i, rows[i]); });
    showHit(jump);
  }
  function showHit(jump) {
    var q = $('txtQ').value.trim();
    OME_I18N.live($('txtN'), q ? function () { return hits.length ? (hitOn + 1) + '/' + hits.length : T('none'); } : null);
    if (!q) $('txtN').textContent = '';
    $('txtPrev').disabled = $('txtNext').disabled = hits.length < 2;
    if (!jump || hitOn < 0) return;
    var box = $('asrLines'), row = box.children[hits[hitOn].line], top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
  }
  function step(d) {
    if (!hits.length) return;
    var old = hits[hitOn].line; hitOn = (hitOn + d + hits.length) % hits.length;
    paint(old, $('asrLines').children[old]); paint(hits[hitOn].line, $('asrLines').children[hits[hitOn].line]); showHit(true);
  }
  function openFind() { $('txtFind').hidden = false; $('txtFindBtn').setAttribute('aria-expanded', 'true'); $('txtQ').focus(); $('txtQ').select(); search(true); }
  function closeFind() { if ($('txtFind').hidden) return; $('txtFind').hidden = true; $('txtQ').value = ''; $('txtFindBtn').setAttribute('aria-expanded', 'false'); search(false); }

  /* ══════════ แก้ข้อความ ══════════
     editing = {id, segs (ชุดก่อนแก้), plain, texts[]} — คำนวณจากชุดก่อนแก้ทุกครั้ง เลขบรรทัดจึงไม่เลื่อนเมื่อลบทั้งบรรทัด · บันทึกเองระหว่างพิมพ์ */
  var editing = null, saveT = 0, locked = false;
  function renderEditBtn() {
    var b = $('txtEditBtn'), on = !!editing;
    b.disabled = locked; b.setAttribute('aria-pressed', String(on));
    b.querySelector('use').setAttribute('href', 'icons.svg#i-' + (on ? 'check' : 'pencil')); b.querySelector('span').textContent = T(on ? 'editDone' : 'editText');
  }
  function fit(list) {
    list.forEach(function (t) { t.style.height = 'auto'; });
    list.map(function (t) { return t.scrollHeight + t.offsetHeight - t.clientHeight; }).forEach(function (h, i) { list[i].style.height = h + 'px'; });
  }
  function startEdit() {
    var it = cur(), box = $('asrLines'), hit = hits[hitOn] || null, top = box.scrollTop;
    if (!it || !lineList.length || locked) return;
    closeFind();
    editing = { id: it.id, segs: segsOf(it), plain: !(it.segs && it.segs.length), texts: lineList.map(function (l) { return l.text; }) };
    $('txtFindBtn').hidden = true; renderEditBtn();
    box.textContent = '';
    var list = lineList.map(function (l, i) {
      var r = document.createElement('div'), b = document.createElement('button'), t = document.createElement('textarea');
      r.className = 'rec-line edit'; b.type = 'button'; b.className = 'tm'; b.textContent = C.fmt(l.start); b.setAttribute('aria-label', T('playAt', { t: C.fmt(l.start) }));
      b.addEventListener('click', function () { seek(l.start, true); });
      t.className = 'textarea'; t.rows = 1; t.value = l.text; t.setAttribute('aria-label', T('editLine', { t: C.fmt(l.start) }));
      t.addEventListener('input', function () { editing.texts[i] = t.value; fit([t]); clearTimeout(saveT); saveT = setTimeout(commit, 600); });
      t.addEventListener('change', commit);
      r.appendChild(b); r.appendChild(t); box.appendChild(r);
      return t;
    });
    fit(list); lineOn = -1; box.scrollTop = top; drawPos();
    if (hit) { list[hit.line].focus(); list[hit.line].setSelectionRange(hit.a, hit.b); }
  }
  function commit() {
    clearTimeout(saveT);
    var e = editing, it = e && find(e.id);
    if (!it) return;
    var segs = C.applyEdits(e.segs, e.texts), text = segs.map(function (s) { return String(s.text).trim(); }).join(' ');
    if (!segs.length || text === segsOf(it).map(function (s) { return String(s.text).trim(); }).join(' ')) return; // ลบหมดทุกบรรทัด = คงชุดล่าสุดไว้
    patch(it.id, { segs: e.plain ? null : segs, text: text, edited: true });
    tell();
  }
  function endEdit() { if (!editing) return; commit(); var top = $('asrLines').scrollTop; showText(); $('asrLines').scrollTop = top; }

  /* ══════════ ส่งออก ══════════ */
  function saveAs(blob, ext) {
    var it = cur(), a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = C.safeName(it.name) + '.' + ext; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function exportSrt() { commit(); var it = cur(); if (it && it.segs) saveAs(new Blob([C.srt(it.segs)], { type: 'application/x-subrip' }), 'srt'); }
  function exportWord() {
    commit();
    var it = cur();
    if (!it) return;
    if (typeof window.docx === 'undefined' || !hooks.word) { tanotAlert(T('noDocx')); return; }
    hooks.word({ name: it.name, at: it.at, dur: it.dur }).then(function (b) { if (cur() === it) saveAs(b, 'docx'); }, function (e) { tanotAlert(String(e && e.message || e)); });
  }

  /* ══════════ แต่งเสียง ══════════
     ได้ไฟล์ใหม่ในคลังเสมอ ไฟล์เดิมไม่ถูกแก้ · คำนวณใน audio-edit-worker.js */
  var ed = { from: 0, to: 0 }, job = null;
  var HI_RATE = 32000, LO_RATE = 16000;
  function mobile() { return !!(window.TanotMedia && TanotMedia.isMobile()); }
  function edMax() { return mobile() ? 5400 : 14400; }
  function resetEdit() { ed = { from: 0, to: 0 }; $('recEdit').hidden = true; $('edSilence').checked = $('edNoise').checked = false; if (!job) edMsg(null); }
  function edMsg(fn, cls) { var el = $('edStatus'); OME_I18N.live(el, fn || null); if (!fn) el.textContent = ''; el.className = 'status' + (cls ? ' ' + cls : ''); }
  function edEnd() { return ed.to || dur(); }
  function renderEdit() {
    var open = !$('recEdit').hidden, d = dur(), a = ed.from, b = edEnd();
    $('recEditBtn').setAttribute('aria-expanded', String(open));
    $('cutA').hidden = !(open && a > 0); $('cutB').hidden = !(open && b < d);
    if (!open) return;
    $('cutA').style.width = (d ? a / d * 100 : 0) + '%'; $('cutB').style.width = (d ? (1 - b / d) * 100 : 0) + '%';
    $('edRange').textContent = C.fmt(a) + '–' + C.fmt(b);
    $('edSave').disabled = !!job || !d || !(a > 0 || b < d || $('edSilence').checked || $('edNoise').checked);
    ['edFrom', 'edTo', 'edSilence', 'edNoise'].forEach(function (i) { $(i).disabled = !!job; });
    $('edCancel').hidden = !job;
  }
  function setTrim(k) {
    var p = pos(), d = dur();
    if (k === 'from') { ed.from = p < 0.3 ? 0 : p; if (ed.to && ed.to <= ed.from + 0.5) ed.to = 0; if (d - ed.from < 0.5) ed.from = 0; }
    else { ed.to = p > d - 0.3 || p < 0.5 ? 0 : p; if (ed.to && ed.from >= ed.to - 0.5) ed.from = 0; }
    renderEdit();
  }
  /* → {samples: Float32Array โมโน, rate} · ไฟล์สั้นใช้ 32 kHz (เสียงพูดครบย่าน) ไฟล์ยาวใช้ 16 kHz ประหยัดหน่วยความจำ */
  function decode(buf, sec) {
    var Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, rate = sec <= (mobile() ? 480 : 1800) ? HI_RATE : LO_RATE, ctx;
    try { ctx = new Off(1, 1, rate); } catch (e) { ctx = null; }
    if (!ctx) return TanotMedia.decode16k(buf).then(function (d) { return { samples: Float32Array.from(d.segment(0, d.length)), rate: LO_RATE }; });
    return new Promise(function (res, rej) { var p = ctx.decodeAudioData(buf, res, rej); if (p && p.catch) p.catch(rej); }).then(function (ab) {
      var x = new Float32Array(ab.length), n = ab.numberOfChannels;
      for (var c = 0; c < n; c++) { var ch = ab.getChannelData(c); for (var i = 0; i < x.length; i++) x[i] += ch[i] / n; }
      return { samples: x, rate: ab.sampleRate };
    }, function (e) { throw TanotMedia.error('decode', null, e); });
  }
  function runEdit() {
    var src = cur();
    if (!src || job) return;
    if (dur() > edMax()) { edMsg(function () { return T('edLong', { t: C.fmt(edMax()) }); }, 'err'); return; }
    commit();
    var trimmed = ed.from > 0 || edEnd() < dur(), opts = { from: ed.from, to: edEnd() < dur() ? edEnd() : null, silence: $('edSilence').checked, noise: $('edNoise').checked };
    var j = job = { w: null, off: false };
    edMsg(function () { return T('edOpen'); }); renderEdit();
    function alive() { return job === j; }
    getBlob(src.id).then(function (b) { if (!b) throw new Error(T('missing')); return b.arrayBuffer(); }).then(function (buf) { return alive() ? decode(buf, src.dur) : null; }).then(function (d) {
      if (!alive()) return null;
      return new Promise(function (res, rej) {
        var w = j.w = new Worker('./audio-edit-worker.js');
        w.onmessage = function (e) {
          var m = e.data;
          if (m.type === 'progress') { if (alive()) edMsg(function () { return T('edRun', { p: Math.round(m.p * 100) }); }); return; }
          w.terminate(); if (m.type === 'done') res(m); else rej(new Error(m.message));
        };
        w.onerror = function (e) { e.preventDefault(); w.terminate(); rej(new Error(e.message || 'worker')); };
        w.postMessage({ samples: d.samples, rate: d.rate, opts: opts, kbps: d.rate > 24000 ? 96 : 64 }, [d.samples.buffer]);
      });
    }).then(function (m) {
      if (!alive() || !m) return;
      job = null;
      var silenceCut = m.keep.length > 1 || m.keep[0][0] > opts.from + 0.01 || m.keep[0][1] < (opts.to || dur()) - 0.5;
      if (!trimmed && !m.denoised && !silenceCut) { edMsg(function () { return T('edSame'); }); renderEdit(); return; }
      var map = TanotAudioEdit.remap(m.keep, src.segs, src.marks), segs = map.segs.length ? map.segs : null;
      var it = { id: newId(), name: T('edName', { n: src.name }), at: Date.now(), dur: m.dur, type: 'audio/mpeg', ext: 'mp3', size: m.mp3.size, marks: map.marks, peaks: m.peaks, segs: segs,
        text: segs ? segs.map(function (s) { return String(s.text).trim(); }).join(' ') : !trimmed && !src.segs ? src.text : '', summary: trimmed ? '' : src.summary, edited: !!src.edited, state: 'done' };
      var saving = store(it, m.mp3), here = curId === src.id && !rec;
      items.unshift(it);
      if (here) select(it.id); else { edMsg(null); renderList(); renderPlayer(); }
      saving.then(function (ok) {
        if (!ok) { it.unsaved = true; if (curId === it.id) msg(function () { return T('diskFull'); }, 'err'); else tanotToast(T('diskFull'), 'err'); return; }
        tanotToast(T('edDone', { t: C.fmt(it.dur) }), 'ok');
        if (opts.noise && !m.denoised && curId === it.id) msg(function () { return T('edNoNoise'); });
      });
    }).catch(function (e) {
      if (!alive()) return;
      job = null; if (j.w) j.w.terminate();
      if (window.TanotMedia && TanotMedia.logError) TanotMedia.logError('edit', e, { stage: j.w ? 'edit' : 'decode' });
      edMsg(function () { return T('edFail', { msg: e && e.message || String(e) }); }, 'err'); renderEdit();
    });
  }
  function cancelEdit() { if (!job) return; if (job.w) job.w.terminate(); job = null; edMsg(null); renderEdit(); }

  /* ══════════ นำเข้า ══════════ */
  function importFile(file) {
    var it = { id: newId(), name: file.name.replace(/\.[a-z0-9]{2,5}$/i, '') || file.name, at: Date.now(), dur: 0, type: file.type, ext: C.extOf(file.type, file.name), size: file.size, marks: [], peaks: [], segs: null, text: '', summary: '', state: 'done' };
    var saving = store(it, file);        // mem มีไฟล์ทันที → กดถอดเสียงได้เลยไม่ต้องรอเขียนลงเครื่อง
    items.unshift(it); select(it.id);
    saving.then(function (ok) { if (!ok) { it.unsaved = true; if (curId === it.id) msg(function () { return T('diskFull'); }, 'err'); } });
    if (file.size > PEAK_DECODE_MAX || !window.TanotMedia || TanotMedia.isMobile() && file.size > PEAK_DECODE_MAX / 3) return;
    setTimeout(function () {
      if (!find(it.id) || it.peaks.length || hooks.busy && hooks.busy()) return; // กำลังถอดเสียงอยู่ → ได้คลื่นจาก decoded() ไม่ถอดรหัสซ้ำสองรอบ
      file.arrayBuffer().then(TanotMedia.decode16k).then(function (dec) { decoded(it.id, dec); }, function () {});
    }, 1500);
  }
  function decoded(id, dec) {
    var it = find(id);
    if (!it || it.peaks && it.peaks.length || !dec || !dec.length) return;
    patch(id, { peaks: C.peaksOf(dec), dur: dec.duration });
    renderList(); if (id === curId) renderPlayer();
  }

  /* ══════════ อัด ══════════ */
  var rec = null, wake = null;
  function wakeOn() {
    if (!navigator.wakeLock || wake) return;
    navigator.wakeLock.request('screen').then(function (s) {
      if (!rec) { s.release(); return; }
      wake = s; s.addEventListener('release', function () { if (wake === s) wake = null; });
    }).catch(function () {});
  }
  function wakeOff() { if (wake) { wake.release().catch(function () {}); wake = null; } }
  function holdLock(id) {
    if (!navigator.locks) return function () {};
    var release = function () {};
    var p = new Promise(function (r) { release = r; });
    navigator.locks.request('tanot-rec:' + id, function () { return p; }).catch(function () {});
    return release;
  }
  var starting = false;
  function start() {
    if (rec || starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { note(function () { return T('noMic'); }); return; }
    starting = true; $('recStart').disabled = true; note(null); au.pause();
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).then(begin).catch(function (e) {
      var n = e && e.name;
      note(function () { return n === 'NotAllowedError' ? T('denied') : n === 'NotFoundError' ? T('noDevice') : T('micFail', { msg: e && e.message || n || '' }); });
    }).then(function () { starting = false; $('recStart').disabled = false; });
  }
  function note(fn) { var el = $('recNote'); OME_I18N.live(el, fn || null); if (!fn) el.textContent = ''; el.hidden = !fn; }
  function begin(stream) {
    var mime = C.pickMime(function (m) { return MediaRecorder.isTypeSupported(m); }), mr;
    try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : { audioBitsPerSecond: 64000 }); }
    catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); throw e; }
    var type = (mr.mimeType || mime || 'audio/webm').split(';')[0], at = Date.now();
    var r = rec = {
      mr: mr, stream: stream, chunks: [], n: 0, levels: [], live: Array(LIVE).fill(0), clock: C.createClock(function () { return performance.now(); }), lost: false, disk: true, queue: Promise.resolve(),
      it: { id: newId(), name: T('newName', { d: when(at, true) }), at: at, dur: 0, type: type, ext: C.extOf(type), size: 0, marks: [], peaks: [], segs: null, text: '', summary: '', state: 'rec' }
    };
    r.unlock = holdLock(r.it.id);
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      r.ac = new AC(); r.an = r.ac.createAnalyser();
      // หน้าต่างต้องยาวกว่ารอบของ tick (100 ms) ไม่งั้นเสียงสั้นที่ตกระหว่างรอบหายไปจากมาตรวัดและคลื่น (2048 = แค่ ~43 ms)
      r.an.fftSize = Math.pow(2, Math.ceil(Math.log2(r.ac.sampleRate * 0.15))); r.buf = new Float32Array(r.an.fftSize);
      r.ac.createMediaStreamSource(stream).connect(r.an);
      if (r.ac.state === 'suspended') r.ac.resume();
    } catch (e) { r.an = null; }
    persist();
    var first = Object.assign({}, r.it);
    save(r, function (t) { t.objectStore('recs').put(first); });
    mr.ondataavailable = function (e) {
      if (!e.data || !e.data.size) return;
      r.chunks.push(e.data); r.it.size += e.data.size;
      var id = r.it.id + '|' + String(++r.n).padStart(5, '0');
      r.it.dur = r.clock.sec(); r.it.peaks = C.reducePeaks(r.levels);
      var snap = Object.assign({}, r.it); // เขียนตามคิวทีหลัง — ต้องไม่ติด state 'done' ของตอนจบไปด้วย ไม่งั้นถ้าเก็บไฟล์เต็มไม่สำเร็จจะกู้จากท่อนไม่ได้
      if (mr.state !== 'inactive') save(r, function (t) { t.objectStore('parts').put({ id: id, blob: e.data }); t.objectStore('recs').put(snap); });
    };
    mr.onstop = function () { finish(r); };
    mr.onerror = function () { r.lost = true; if (mr.state !== 'inactive') mr.stop(); else finish(r); };
    stream.getAudioTracks().forEach(function (t) { t.addEventListener('ended', function () { if (rec === r && mr.state !== 'inactive') { r.lost = true; mr.stop(); } }); });
    mr.start(CHUNK_MS); r.clock.start();
    r.timer = setInterval(function () { tick(r); }, 100);
    wakeOn(); renderRec(); $('recStop').focus();
  }
  /* เขียนเรียงคิว · ล้มครั้งแรก = เตือน แล้วเก็บในหน่วยความจำต่อ (chunks ครบเสมอ) */
  function save(r, run) {
    r.queue = r.queue.then(function () { return tx(['recs', 'parts'], 'readwrite', function (t) { run(t); }); }).catch(function () {
      if (r.disk) { r.disk = false; if (rec === r) { OME_I18N.live($('recWarn'), function () { return T('diskRec'); }); $('recWarn').hidden = false; } }
    });
  }
  function tick(r) {
    if (!r.clock.running()) return;
    var sec = r.clock.sec(), v = 0;
    if (r.an) { r.an.getFloatTimeDomainData(r.buf); for (var i = 0; i < r.buf.length; i++) { var x = Math.abs(r.buf[i]); if (x > v) v = x; } }
    v = Math.min(1, v);
    for (var need = Math.floor(sec * 10) - r.levels.length; need > 0; need--) { r.levels.push(Math.round(v * 1000) / 1000); r.live.push(v); } // แท็บเบื้องหลัง timer ช้าลง → เติมให้ตรงเวลา
    if (r.live.length > LIVE) r.live = r.live.slice(-LIVE);
    if (document.hidden) return;
    $('recTime').textContent = C.fmt(sec);
    $('recLive').setAttribute('d', C.wavePath(r.live.map(function (p) { return Math.sqrt(p); }).concat([1]), 0, LIVE)); // [1] = ความสูงอ้างอิงคงที่ ไม่ขยายเสียงเบาเต็มจอ
    var db = v > 0 ? Math.max(-60, Math.round(20 * Math.log10(v))) : -60;
    $('recLevel').style.transform = 'scaleX(' + (db + 60) / 60 + ')'; $('recDb').textContent = db + ' dB';
  }
  function renderRec() {
    var on = !!rec, paused = on && !rec.clock.running();
    $('recStage').hidden = !on; $('recBody').hidden = on; $('recActs').hidden = on || $('recPanel').hidden;
    $('tabRec').classList.toggle('is-rec', on);
    if (!on) return;
    $('recState').textContent = T(paused ? 'paused' : 'on'); $('recStage').classList.toggle('paused', paused);
    $('recPause').setAttribute('aria-label', T(paused ? 'resume' : 'pause')); $('recPause').querySelector('use').setAttribute('href', 'icons.svg#i-' + (paused ? 'mic' : 'pause'));
    $('recTime').textContent = C.fmt(rec.clock.sec());
    var box = $('recLiveMarks'); box.textContent = '';
    rec.it.marks.forEach(function (m) { var s = document.createElement('span'); s.className = 'badge'; s.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-flag"/></svg>'; s.appendChild(document.createTextNode(C.fmt(m))); box.appendChild(s); });
  }
  function pause() {
    if (!rec || rec.mr.state === 'inactive') return;
    if (rec.clock.running()) { rec.mr.pause(); rec.clock.pause(); } else { rec.mr.resume(); rec.clock.start(); if (rec.ac && rec.ac.state !== 'running') rec.ac.resume(); }
    renderRec();
  }
  function stop() { if (rec && rec.mr.state !== 'inactive') { rec.clock.pause(); rec.mr.stop(); } }
  function finish(r) {
    if (r.done) return;
    r.done = true; r.clock.pause(); clearInterval(r.timer);
    r.stream.getTracks().forEach(function (t) { t.stop(); });
    if (r.ac) r.ac.close().catch(function () {});
    if (rec === r) rec = null;
    wakeOff(); $('recWarn').hidden = true; renderRec();
    var it = r.it; it.dur = r.clock.sec(); it.peaks = C.reducePeaks(r.levels); it.state = 'done';
    if (!r.chunks.length) {
      r.queue.then(function () { return tx(['recs'], 'readwrite', function (t) { t.objectStore('recs').delete(it.id); }); }).catch(function () {}).then(r.unlock);
      note(function () { return T('nothing'); }); return;
    }
    var blob = new Blob(r.chunks, { type: it.type });
    it.size = blob.size; mem[it.id] = blob;
    items.unshift(it); select(it.id);
    if (r.lost) note(function () { return T('micLost'); });
    r.queue.then(function () { return store(it, blob); }).then(function (ok) {
      r.unlock();
      if (ok) tanotToast(T('saved'), 'ok');
      else { it.unsaved = true; if (curId === it.id) msg(function () { return T('diskFull'); }, 'err'); }
    });
    $('recPlay').focus();
  }
  function mark() { if (rec) { rec.it.marks = C.toggleMark(rec.it.marks, rec.clock.sec()); renderRec(); } }

  /* ไฟล์ที่อัดค้าง (แท็บปิด/แครชกลางทาง) → ต่อท่อนที่เขียนไว้เป็นไฟล์เต็ม */
  function recover(rows) {
    var left = rows.filter(function (r) { return r.state === 'rec'; });
    if (!left.length) return Promise.resolve(0);
    var held = navigator.locks && navigator.locks.query ? navigator.locks.query().then(function (q) { return (q.held || []).map(function (l) { return l.name; }); }, function () { return []; }) : Promise.resolve([]);
    return held.then(function (names) {
      return left.filter(function (r) { return names.indexOf('tanot-rec:' + r.id) < 0; }).reduce(function (p, r) {
        return p.then(function (n) {
          return tx(['parts'], 'readonly', function (t) { return t.objectStore('parts').getAll(partRange(r.id)); }).then(function (parts) {
            if (!parts.length) return tx(['recs'], 'readwrite', function (t) { t.objectStore('recs').delete(r.id); }).then(function () { return n; });
            r.state = 'done';
            return store(r, new Blob(parts.map(function (x) { return x.blob; }), { type: r.type })).then(function (ok) { if (!ok) r.unsaved = true; return n + 1; });
          }).catch(function () { return n; });
        });
      }, Promise.resolve(0));
    });
  }

  /* ══════════ เปลี่ยนชื่อ / ลบ ══════════ */
  function startRename() {
    var it = cur(); if (!it) return;
    $('recName').hidden = true; $('recRename').hidden = true;
    var i = $('recNameIn'); i.hidden = false; i.value = it.name; i.focus(); i.select();
  }
  function endRename(keep) {
    var i = $('recNameIn'), it = cur();
    if (i.hidden) return;
    var v = i.value.trim();
    i.hidden = true; $('recName').hidden = false; $('recRename').hidden = false;
    if (keep && it && v && v !== it.name) { patch(it.id, { name: v }); renderList(); renderPlayer(); $('recDl').download = C.safeName(v) + '.' + it.ext; }
  }
  function remove() {
    var it = cur(); if (!it) return;
    tanotConfirmDelete(it.name).then(function (ok) {
      if (!ok) return;
      tx(['recs', 'blobs', 'parts'], 'readwrite', function (t) { t.objectStore('recs').delete(it.id); t.objectStore('blobs').delete(it.id); t.objectStore('parts').delete(partRange(it.id)); }).catch(function (e) {
        if (!it.unsaved) throw e;        // ไฟล์ที่ไม่เคยเขียนลงเครื่องได้ → เอาออกจากหน้าจออย่างเดียว
      }).then(function () {
        delete mem[it.id];
        var i = items.indexOf(it); items.splice(i, 1);
        if (curId === it.id) select(items.length ? items[Math.min(i, items.length - 1)].id : null); else renderList();
      }, function () { tanotToast(T('delFail'), 'err'); });
    });
  }

  /* ══════════ แท็บของหน้า: #read = อ่านข้อความ ══════════ */
  function applyTab() {
    var read = location.hash === '#read';
    $('recPanel').hidden = read; $('readPanel').hidden = !read;
    $('tabRec').setAttribute('aria-pressed', String(!read)); $('tabRead').setAttribute('aria-pressed', String(read));
    if (read) au.pause();
    renderRec();
  }
  function go(read) { history.replaceState(history.state, '', read ? '#read' : location.pathname + location.search); applyTab(); }

  /* ══════════ ต่อสาย ══════════ */
  $('tabRec').addEventListener('click', function () { go(false); });
  $('tabRead').addEventListener('click', function () { go(true); });
  window.addEventListener('hashchange', applyTab);
  $('recImport').addEventListener('click', function () { $('asrFile').click(); });
  $('asrFile').addEventListener('change', function () { var f = this.files && this.files[0]; if (f) { note(null); importFile(f); } this.value = ''; });
  $('recStart').addEventListener('click', start); $('recStop').addEventListener('click', stop); $('recPause').addEventListener('click', pause); $('recMark').addEventListener('click', mark);
  $('recPlay').addEventListener('click', toggle);
  $('recBack').addEventListener('click', function () { seek(pos() - 15); }); $('recFwd').addEventListener('click', function () { seek(pos() + 15); });
  $('recSeek').addEventListener('input', function () { seek(+this.value); });
  $('recSpeed').addEventListener('click', function () { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; au.defaultPlaybackRate = au.playbackRate = speed; $('recSpeed').textContent = speed + '×'; $('recSpeed').setAttribute('aria-label', T('speed', { x: speed })); });
  $('recPin').addEventListener('click', function () { var it = cur(); if (it) { patch(it.id, { marks: C.toggleMark(it.marks, pos()) }); renderPlayer(); } });
  $('recEditBtn').addEventListener('click', function () { $('recEdit').hidden = !$('recEdit').hidden; renderEdit(); });
  $('edFrom').addEventListener('click', function () { setTrim('from'); }); $('edTo').addEventListener('click', function () { setTrim('to'); });
  $('edSilence').addEventListener('change', renderEdit); $('edNoise').addEventListener('change', renderEdit);
  $('edSave').addEventListener('click', runEdit); $('edCancel').addEventListener('click', cancelEdit);
  $('txtFindBtn').addEventListener('click', function () { if ($('txtFind').hidden) openFind(); else closeFind(); });
  $('txtQ').addEventListener('input', function () { search(true); });
  $('txtQ').addEventListener('keydown', function (e) { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') { closeFind(); $('txtFindBtn').focus(); } });
  $('txtPrev').addEventListener('click', function () { step(-1); }); $('txtNext').addEventListener('click', function () { step(1); });
  $('txtEditBtn').addEventListener('click', function () { if (editing) endEdit(); else startEdit(); });
  $('txtWord').addEventListener('click', exportWord); $('txtSrt').addEventListener('click', exportSrt);
  window.addEventListener('pagehide', commit);
  $('recRename').addEventListener('click', startRename); $('recDel').addEventListener('click', remove);
  $('recNameIn').addEventListener('keydown', function (e) { if (e.isComposing) return; if (e.key === 'Enter') endRename(true); else if (e.key === 'Escape') endRename(false); });
  $('recNameIn').addEventListener('blur', function () { endRename(true); });
  window.addEventListener('beforeunload', function (e) { if (rec || Object.keys(mem).length) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('visibilitychange', function () {
    if (!rec) return;
    if (document.hidden) { if (rec.mr.state !== 'inactive') { try { rec.mr.requestData(); } catch (e) {} } } // เขียนท่อนล่าสุดก่อน iOS พักหน้า
    else { wakeOn(); if (rec.ac && rec.ac.state !== 'running') rec.ac.resume(); }
  });
  OME_LANG.onChange(function () { renderList(); renderPlayer(); renderRec(); renderEditBtn(); });

  window.TanotRec = {
    bind: function (h) { hooks = h; showText(); },
    current: function () { return curId; },
    /* ไฟล์ของรายการที่เลือกอยู่ → {id, file} หรือ null */
    file: function () {
      var it = cur();
      return it ? getBlob(it.id).then(function (b) { return b ? { id: it.id, file: b } : null; }) : Promise.resolve(null);
    },
    decoded: decoded,
    saveText: function (id, segs, text) { patch(id, { segs: segs || null, text: text || '', summary: '', edited: false }); if (id === curId) showText(); return id === curId; },
    /* กำลังถอดเสียง: ห้ามแก้ข้อความ (ผลใหม่จะทับ) */
    lock: function (on) { if (on) endEdit(); locked = on; renderEditBtn(); },
    leaveText: function () { endEdit(); closeFind(); },
    /* ถามก่อนเมื่อข้อความที่ผู้ใช้แก้ไว้จะถูกแทนที่ → Promise<boolean> */
    mayReplace: function () { var it = cur(); commit(); return it && it.edited ? tanotConfirm(T('reAsr')) : Promise.resolve(true); },
    saveSummary: function (id, text) { patch(id, { summary: text }); },
    name: function (id) { var it = find(id); return it ? it.name : ''; }
  };

  applyTab(); renderPlayer();
  tx(['recs'], 'readonly', function (t) { return t.objectStore('recs').getAll(); }).then(function (rows) {
    return recover(rows).then(function (n) {
      if (n) tanotToast(T('recovered', { n: n }), 'ok');
      var have = {}; items.forEach(function (i) { have[i.id] = 1; });
      items = items.concat(rows.filter(function (r) { return r.state === 'done' && !have[r.id]; })).sort(function (a, b) { return b.at - a.at; });
      if (!curId && items.length) select(items[0].id); else { renderList(); renderPlayer(); }
    });
  }).catch(function () { note(function () { return T('noStore'); }); });
})();
