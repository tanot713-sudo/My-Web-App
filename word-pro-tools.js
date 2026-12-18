/* word-pro-tools.js — เครื่องมือเสียง/AI ของโปรแกรมเอกสาร (word-pro.html) ที่ตัวแอปไม่มีบนเว็บ — window.TanotWordTools
   ปุ่มอยู่ในริบบอนของแอปเอง (ตรวจทาน › เสียงพูด: `ui.host.<tool>` → postMessage `wordcraft:tool {id}`)
   หน้านี้ทำงานแล้วอ่าน/แทรกข้อความในเอกสารผ่านคำสั่งของแอปใน craft-app.js (app.command):
     document.text / document.selection → ข้อความ · edit.paste {text} → แทรกที่เคอร์เซอร์
   ไม่มีตัวสังเคราะห์/ถอดเสียง/prompt ของตัวเอง — ใช้ของเดิมของเว็บทั้งหมด:
     อ่านออกเสียง  = window.TanotSpeak (ai-chat-widget.js: เสียง Jori/Riko + tts-normalize.js + คำอ่านของฉัน; iOS ใช้เสียงระบบ)
     พูดเป็นข้อความ = SpeechRecognition ของเบราว์เซอร์ (คำขึ้นสดที่เคอร์เซอร์ · เสียงไปที่บริการของเบราว์เซอร์ ไม่ใช่คลาวด์ของเรา) ไม่มี = อัดแล้วถอดแบบข้างล่าง
     ถอดเสียงประชุม = TanotMedia.decode16k → คลาวด์ TanotAsrCloud.transcribe (pages.dev) หรือ TanotMedia.transcribeLocalDetailed
       (ไม่ใช่ iOS) → AsrCalc.paragraphs/render (ย่อหน้าตามช่วงเงียบ แบบหน้า text-to-speech)
     สรุปประชุม    = TanotMeeting.cloud (meeting-summary.js — prompt/แคช D1 เดียวกับหน้า text-to-speech) · คลาวด์เท่านั้น
     อัดประชุม     = พูดเป็นข้อความแบบเดียวกัน (ไม่ปิดไมค์เองเมื่อเงียบ) + MediaRecorder อีกตัวเก็บเสียงทั้งประชุมในหน่วยความจำ
       กดหยุด = กล่อง #wpRec: ถอดใหม่จากไฟล์ทั้งก้อน (ทางเดียวกับถอดเสียงประชุม) → สรุปข้อความนั้น · ดาวน์โหลดไฟล์เสียง
   ไม่เก็บเสียง/ข้อความถอด/ผลสรุปลง storage หรือคลาวด์ (ผลไปอยู่ในเอกสาร, เสียงประชุมอยู่ในหน่วยความจำจนผู้ใช้ดาวน์โหลด) · problem log ไม่มีเนื้อหา/ชื่อไฟล์ */
(function () {
  'use strict';
  var G = window;
  var T = G.OME_I18N.scope('wpt', {
    th: {
      speak: 'อ่านออกเสียง', stopSpeak: 'หยุดอ่าน', dictate: 'พูดเป็นข้อความ', stopDictate: 'หยุดฟัง',
      meeting: 'ถอดเสียงประชุม', summary: 'สรุปประชุม', cancel: 'ยกเลิก',
      noText: 'ยังไม่มีข้อความในเอกสาร', voiceLoading: 'กำลังโหลดเสียงพูด…', speaking: 'กำลังอ่านออกเสียง…',
      speakFail: 'อ่านออกเสียงไม่สำเร็จ', listening: 'กำลังฟัง…', listeningParts: 'กำลังฟัง… (ข้อความขึ้นทีละช่วง)', micLost: 'หยุดฟังแล้ว — แอปอื่นใช้ไมโครโฟนอยู่', liveLost: 'หยุดฟังแล้ว — ตัวฟังเสียงของเบราว์เซอร์ขัดข้อง', noDoc: 'เปิดหรือสร้างเอกสารก่อน', noMic: 'ใช้ไมโครโฟนไม่ได้ — อนุญาตไมค์ในเบราว์เซอร์แล้วลองใหม่',
      decoding: 'กำลังอ่านไฟล์เสียง…', transcribing: 'กำลังถอดเสียง…', transcribingN: 'กำลังถอดเสียงท่อนที่ {i}/{n}…',
      modelLoading: 'กำลังโหลดโมเดลถอดเสียง…', inserted: 'แทรกข้อความลงเอกสารแล้ว', empty: 'ถอดเสียงแล้วไม่พบคำพูด',
      badAudio: 'อ่านไฟล์เสียงนี้ไม่ได้ — ลองไฟล์ .mp3 .m4a .wav หรือวิดีโอ .mp4', noLocal: 'ถอดเสียงบนอุปกรณ์นี้ไม่ได้ — เปิดหน้านี้ที่เว็บหลักเพื่อใช้คลาวด์',
      asrFail: 'ถอดเสียงไม่สำเร็จ: {msg}', summarizing: 'กำลังสรุปประชุม…', summaryPart: 'กำลังสรุปช่วงที่ {i}/{n}…', summaryMerge: 'กำลังรวมสรุป…',
      summaryHead: 'สรุปการประชุม', summaryFail: 'สรุปไม่สำเร็จ: {msg}', insertFail: 'แทรกข้อความลงเอกสารไม่ได้ — คลิกในเอกสารแล้วลองใหม่',
      retryInsert: 'แทรกอีกครั้ง', readFail: 'อ่านข้อความจากเอกสารไม่ได้ — ลองใหม่อีกครั้ง',
      canceled: 'ยกเลิกแล้ว', noTool: 'ใช้ได้เฉพาะที่เว็บหลัก (ต้องใช้คลาวด์)',
      stopRec: 'หยุดอัด', recording: 'กำลังอัดประชุม {t}', recTitle: 'เสียงประชุม', recInfo: 'อัดไว้ {t} · {mb} MB',
      recAsr: 'ถอดใหม่จากไฟล์เสียง', recSum: 'สรุปการประชุม', recSave: 'ดาวน์โหลดไฟล์เสียง', recOpen: 'เสียงประชุม', close: 'ปิด',
      recReplace: 'เสียงประชุมครั้งก่อนยังไม่ได้ดาวน์โหลด — อัดใหม่แทนเลยไหม', recReplaceOk: 'อัดใหม่', recFile: 'ประชุม',
      recEmpty: 'ไม่ได้เสียงจากไมโครโฟน — ลองใหม่อีกครั้ง'
    },
    en: {
      speak: 'Read aloud', stopSpeak: 'Stop reading', dictate: 'Dictate', stopDictate: 'Stop listening',
      meeting: 'Transcribe meeting', summary: 'Summarize meeting', cancel: 'Cancel',
      noText: 'The document has no text yet', voiceLoading: 'Loading the voice…', speaking: 'Reading aloud…',
      speakFail: 'Couldn\'t read aloud', listening: 'Listening…', listeningParts: 'Listening… (text arrives in parts)', micLost: 'Stopped — another app is using the microphone', liveLost: 'Stopped — the browser\'s speech recognition failed', noDoc: 'Open or create a document first', noMic: 'Can\'t use the microphone — allow it in the browser and try again',
      decoding: 'Reading the audio file…', transcribing: 'Transcribing…', transcribingN: 'Transcribing part {i} of {n}…',
      modelLoading: 'Loading the speech model…', inserted: 'Text added to the document', empty: 'No speech found',
      badAudio: 'Can\'t read this audio file — try .mp3, .m4a, .wav or an .mp4 video', noLocal: 'Transcription doesn\'t run on this device — open this page on the main site to use the cloud',
      asrFail: 'Transcription failed: {msg}', summarizing: 'Summarizing the meeting…', summaryPart: 'Summarizing part {i} of {n}…', summaryMerge: 'Combining the summary…',
      summaryHead: 'Meeting summary', summaryFail: 'Summary failed: {msg}', insertFail: 'Couldn\'t add the text — click in the document and try again',
      retryInsert: 'Add again', readFail: 'Couldn\'t read the document — try again',
      canceled: 'Canceled', noTool: 'Only on the main site (needs the cloud)',
      stopRec: 'Stop recording', recording: 'Recording the meeting {t}', recTitle: 'Meeting recording', recInfo: 'Recorded {t} · {mb} MB',
      recAsr: 'Transcribe the recording', recSum: 'Summarize meeting', recSave: 'Download the audio', recOpen: 'Meeting audio', close: 'Close',
      recReplace: 'The last meeting recording hasn\'t been downloaded — record a new one instead?', recReplaceOk: 'Record new', recFile: 'meeting',
      recEmpty: 'No audio came from the microphone — try again'
    }
  });
  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $('wpStatus'), cancelBtn = $('wpCancel'), fileIn = $('wpAudio'), frame = $('craFrame'), recBtn = $('wpRecBtn'), recDlg = $('wpRec');
  var app = null, busy = '', abort = null, rec = null, pending = '';
  var meet = null, lastRec = null; // อัดประชุมอยู่ / เสียงประชุมล่าสุด { blob, at, ms, saved, text }
  var TM = function () { return G.TanotMedia || null; };
  var cloud = function () { return !!(G.AiClient && G.AiClient.available()); };

  var sayTimer = 0, errAt = 0;
  var tell = say;
  function say(fn, cls) {
    if (cls === 'err') errAt = Date.now();
    G.OME_I18N.live(statusEl, fn);
    if (!fn) statusEl.textContent = '';
    statusEl.className = 'status' + (cls ? ' ' + cls : '');
    clearTimeout(sayTimer);
    if (cls === 'ok') sayTimer = setTimeout(function () { say(null); }, 5000);
  }
  /* ปุ่มเดียวท้ายแถบหัวระหว่างทำงาน: หยุดอ่าน / หยุดฟัง (แล้วถอด) / ยกเลิก · ว่าง + มีข้อความที่แทรกไม่สำเร็จ (pending) = แทรกอีกครั้ง */
  function setBusy(kind) {
    busy = kind;
    var key = kind === 'speak' ? 'stopSpeak' : kind === 'dictate' ? 'stopDictate' : kind === 'record' ? 'stopRec' : !kind && pending ? 'retryInsert' : 'cancel';
    cancelBtn.textContent = T(key);
    cancelBtn.dataset.k = key;
    cancelBtn.hidden = !kind && !pending;
    recBtn.hidden = !!kind || !lastRec;
  }
  function errMsg(e) {
    if (e && e.name === 'AiError' && G.AiClient.friendlyMessage) return G.AiClient.friendlyMessage(e);
    return TM() && TM().errorText ? TM().errorText(e) : String(e && e.message || e);
  }
  function isAbort(e) { return !!(e && (e.code === 'abort' || e.name === 'AbortError')); }

  /* ข้อความของเอกสาร: ส่วนที่เลือกก่อน ไม่มีส่วนที่เลือก = ทั้งเอกสาร */
  function docText() {
    return app.command('document.selection').then(function (s) {
      var t = s && typeof s.text === 'string' ? s.text.trim() : '';
      if (t) return t;
      return app.command('document.text').then(function (d) { return d && typeof d.text === 'string' ? d.text.trim() : ''; });
    });
  }
  /* แอปรับข้อความต่อครั้ง ≤ 200,000 ไบต์ (ก้อนเล็ก = แอปไม่ค้างจนหมดเวลา) — ไทย 1 ตัว = 3 ไบต์ → ตัดท่อน ≤ 60,000 ตัวที่ขึ้นบรรทัด */
  var PASTE_MAX = 60000;
  function pieces(text) {
    var out = [];
    while (text.length > PASTE_MAX) {
      var cut = text.lastIndexOf('\n', PASTE_MAX - 1) + 1 || PASTE_MAX;
      if (/[\uD800-\uDBFF]/.test(text[cut - 1])) cut--; // ไม่ผ่าอีโมจิ
      out.push(text.slice(0, cut)); text = text.slice(cut);
    }
    if (text) out.push(text);
    return out;
  }
  function insert(text) {
    if (pending && pending !== text) text = pending + '\n' + text; // ของเดิมที่ยังแทรกไม่ได้ไปด้วยกัน
    var left = pieces(text);
    var next = function () {
      return app.command('edit.paste', left[0]).then(function () { left.shift(); return left.length ? next() : null; });
    };
    return next().then(function () {
      pending = ''; setBusy(busy);
      if (!meet) say(function () { return T('inserted'); }, 'ok'); // อัดประชุมอยู่ = บรรทัดสถานะเป็นตัวจับเวลา
    }, function (e) {
      if (TM()) TM().logError('word-pro', { name: 'BridgeError', message: (e && e.code) || 'failed', code: (e && e.code) || 'failed' }, { stage: 'insert' });
      pending = left.join(''); setBusy(busy); // ผลถอดเสียง/สรุปห้ามหาย — เก็บในหน่วยความจำให้กดแทรกใหม่
      say(function () { return T('insertFail'); }, 'err');
    });
  }

  function readFail() { say(function () { return T('readFail'); }, 'err'); }

  /* ── อ่านออกเสียง ── */
  function speak() {
    if (busy === 'speak') { G.TanotSpeak.stop(); setBusy(''); say(null); return; }
    if (busy) return;
    if (!G.TanotSpeak) { say(function () { return T('speakFail'); }, 'err'); return; }
    docText().then(function (text) {
      if (!text) { say(function () { return T('noText'); }, 'err'); return; }
      setBusy('speak');
      say(function () { return T('speaking'); });
      G.TanotSpeak.speak(text, function (msg, cls) {
        if (busy !== 'speak') return;
        if (cls === 'err') { G.TanotSpeak.stop(); setBusy(''); say(function () { return T('speakFail'); }, 'err'); }
        else if (msg) say(function () { return T('voiceLoading'); });
        else say(function () { return T('speaking'); });
      }, function () { if (busy === 'speak') { setBusy(''); say(null); } });
    }, readFail);
  }

  /* ── ถอดเสียง (ใช้ร่วม: พูดเป็นข้อความ + ไฟล์ประชุม) → ข้อความเป็นย่อหน้า ── */
  function transcribe(buf, kind, quiet) {
    var M = TM(), say = quiet && quiet() ? function () {} : tell; // อัดต่ออยู่ = คงสถานะ "กำลังฟัง"
    if (!cloud() && M.isIOS()) return Promise.reject(Object.assign(new Error('noLocal'), { code: 'noLocal' }));
    var signal = abort.signal;
    say(function () { return T('decoding'); });
    return M.decode16k(buf).catch(function (e) {
      var err = new Error('badAudio'); err.code = 'badAudio'; err.cause = e; throw err;
    }).then(function (dec) {
      if (signal.aborted) throw Object.assign(new Error('abort'), { code: 'abort' });
      say(function () { return T('transcribing'); });
      var local = function () {
        return M.transcribeLocalDetailed({
          dec: dec, lang: 'thai', timestamps: true, device: 'auto', signal: signal,
          modelId: M.asrDefaultModel(null, 'thai'),
          onProgress: function (p) {
            if (p.stage === 'segment') say(function () { return T('transcribingN', { i: p.i, n: p.n }); });
            else if (p.stage === 'model') say(function () { return T('modelLoading'); });
          }
        });
      };
      if (!cloud()) return local();
      return G.TanotAsrCloud.transcribe({
        dec: dec, language: 'th', signal: signal,
        onProgress: function (p) { say(function () { return T('transcribingN', { i: p.done, n: p.total }); }); }
      }).catch(function (e) {
        if (isAbort(e) || !G.AiClient.canFallback(e) || M.isIOS()) throw e;
        return local();
      });
    }).then(function (r) {
      var segs = r.segments && r.segments.length ? r.segments : [{ start: 0, end: 0, text: r.text || '' }];
      return G.AsrCalc.render(G.AsrCalc.paragraphs(segs)).trim();
    }).catch(function (e) {
      if (!isAbort(e) && e.code !== 'badAudio' && e.code !== 'noLocal' && M) M.logError('asr', e, { stage: 'word-pro-' + kind, engine: cloud() ? 'cloud' : 'local' });
      throw e;
    });
  }
  function startAsr() { abort = new AbortController(); setBusy('asr'); }
  function finishAsr(p) {
    return p.then(function (text) {
      setBusy('');
      if (!text) { say(function () { return T('empty'); }, 'err'); return ''; }
      return insert(text).then(function () { return text; });
    }, function (e) {
      setBusy('');
      if (isAbort(e)) { say(function () { return T('canceled'); }); return; }
      if (e.code === 'badAudio' || e.code === 'noLocal') { say(function () { return T(e.code); }, 'err'); return; }
      say(function () { return T('asrFail', { msg: errMsg(e) }); }, 'err');
    });
  }

  /* ── พูดเป็นข้อความ ──
     สด: ตัวฟังเสียงของเบราว์เซอร์ (SpeechRecognition) — คำที่กำลังฟังขึ้นที่เคอร์เซอร์ในเอกสาร (คำสั่ง ui.dictation ของแอป, ยังไม่ใช่เนื้อเอกสาร)
         จบประโยค = แทรกลงเอกสารจริง · เบราว์เซอร์หยุดฟังเองเมื่อเงียบ → ฟังต่อจนกดหยุด
     ตัวฟังสดใช้ไม่ได้ หลุด หรือค้าง (iPhone/iPad: เงียบไปเฉยๆ ไม่ส่ง event ใดเลย) → อัดแล้วถอดทีละช่วงต่อทันทีจนกดหยุด */
  var live = null;
  var IDLE_MS = 120000; // ไม่ได้ยินอะไรนานขนาดนี้ = ปิดไมค์เอง
  var HUNG_MS = 8000;   // iOS: ไม่มี event เลยนานขนาดนี้ = ตัวฟังค้าง
  var tune = G.TANOT_WORD_VOICE || {}; // เทสต์เท่านั้น: { hungMs, idleMs, partMin, partMax }
  function ios() { return !!(TM() && TM().isIOS()); }
  /* จอดับเอง = iOS หยุดไมค์ → ขอให้จอติดระหว่างฟัง (ไม่รองรับ = ข้าม) */
  var wake = null;
  function keepAwake(on) {
    if (!on) { if (wake) wake.then(function (w) { if (w) w.release(); }).catch(function () {}); wake = null; return; }
    if (!wake && navigator.wakeLock) wake = navigator.wakeLock.request('screen').catch(function () { return null; });
  }

  /* ผลของรอบฟังหนึ่งรอบ → { done: ส่วนที่ยืนยันแล้ว, rest: ส่วนที่ยังแก้อยู่ }
     Android ส่งผล "ยืนยัน" ซ้ำแบบสะสม (อันถัดไปขึ้นต้นด้วยอันก่อน) และยืนยันปลอมด้วย confidence 0 */
  function heard(results) {
    var done = [], rest = '';
    for (var k = 0; k < results.length; k++) {
      var r = results[k], t = String(r[0].transcript || '');
      if (!r.isFinal || (r[0].confidence === 0 && k === results.length - 1 && /Android/i.test(navigator.userAgent))) { rest += t; continue; }
      var last = done.length ? done[done.length - 1].trim() : '';
      if (last && t.trim().indexOf(last) === 0) done[done.length - 1] = t; else done.push(t);
    }
    return { done: done.join(''), rest: rest };
  }
  /* แสดงคำที่กำลังฟังในแอป — ส่งทีละคำสั่ง เหลือเฉพาะค่าล่าสุด */
  var shownText = '', wantText = '', showing = false;
  function preview(text) {
    wantText = text;
    if (showing || wantText === shownText) return;
    showing = true;
    var t = shownText = wantText;
    var next = function () { showing = false; preview(wantText); };
    app.command('ui.dictation', t).then(next, next);
  }
  function listenLive(SR) {
    var L = live = { on: true, sr: null, put: 0, full: '', got: false, heardAt: Date.now(), beat: Date.now(), hung: 0, quick: 0, timer: 0, queue: Promise.resolve() };
    function commit(text) {
      if (!text.trim()) return;
      if (L.any && !/^\s/.test(text)) text = ' ' + text; // เว้นระหว่างประโยค
      L.any = true;
      L.queue = L.queue.then(function () { return insert(text); }).then(function () { if (live === L && L.on && !pending && !meet) say(function () { return T('listening'); }); });
    }
    function finish(msg, cls) {
      if (live !== L) return;
      clearInterval(L.timer);
      commit(L.full.slice(L.put)); L.full = ''; L.put = 0; // iPhone จบรอบโดยไม่ยืนยันคำสุดท้ายได้ — ไม่ทิ้ง
      live = null; L.on = false;
      preview('');
      if (meet) { // อัดประชุม: เสียงยังอัดต่อ — แค่บอกว่าข้อความสดหยุดแล้ว
        if (msg) L.queue.then(function () { say(function () { return T(msg); }, cls); });
        meet.endText(L.queue); return;
      }
      setBusy(''); keepAwake(false);
      L.queue.then(function () { if (msg && !busy) say(function () { return T(msg); }, cls); else if (!busy && statusEl.textContent === T('listening')) say(null); });
    }
    /* ตัวฟังสดไปต่อไม่ได้ → เก็บคำที่ได้แล้วลงเอกสาร แล้วอัด+ถอดทีละช่วงต่อ */
    function handOver(why) {
      if (TM()) TM().logNote('asr', { stage: 'word-pro-live' }, 'live-off ' + why);
      if (!asrOk()) { finish('liveLost', 'err'); return; }
      clearInterval(L.timer);
      commit(L.full.slice(L.put)); L.full = ''; L.put = 0;
      live = null; L.on = false; preview('');
      record(L);
    }
    function round() {
      var sr = L.sr = new SR(), started = Date.now();
      sr.lang = 'th-TH'; sr.interimResults = true;
      sr.continuous = !ios(); // iOS ฟังยาวแบบต่อเนื่องแล้วค้างเงียบๆ — ฟังทีละประโยคแล้วเริ่มรอบใหม่เอง
      L.beat = started;
      ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend'].forEach(function (k) { sr['on' + k] = function () { if (L.sr === sr) L.beat = Date.now(); }; });
      sr.onresult = function (e) {
        if (live !== L || L.sr !== sr) return;
        var h = heard(e.results);
        L.got = true; L.heardAt = L.beat = Date.now(); L.quick = L.hung = 0;
        if (h.done.length > L.put) { commit(h.done.slice(L.put)); L.put = h.done.length; }
        L.full = h.done + h.rest;
        preview(h.rest);
      };
      sr.onerror = function (e) {
        if (live !== L || L.sr !== sr || e.error === 'no-speech' || e.error === 'aborted') return;
        L.error = e.error || 'failed';
      };
      sr.onend = function () {
        if (live !== L || L.sr !== sr) return;
        if (!L.on) { finish(); return; }
        if (L.error) { handOver(L.error); return; }
        commit(L.full.slice(L.put)); L.full = ''; L.put = 0; preview('');
        L.quick = Date.now() - started < 700 ? L.quick + 1 : 0;
        if (L.quick > 4) { handOver('quick'); return; }
        setTimeout(function () { if (live === L && L.on) round(); else if (live === L) finish(); }, 120);
      };
      try { sr.start(); } catch (e) { L.error = e.name || 'start'; sr.onend(); }
    }
    L.stop = function () {
      if (!L.on) return;
      L.on = false;
      try { L.sr.stop(); } catch (e) {} // L.sr ว่างระหว่างเปลี่ยนรอบได้
      setTimeout(function () { finish(); }, 1500); // บางเครื่องไม่ส่ง onend
    };
    L.timer = setInterval(function () {
      if (!L.on) return;
      if (!meet && Date.now() - L.heardAt > (tune.idleMs || IDLE_MS)) { L.stop(); return; } // อัดประชุม = ฟังจนกดหยุด
      if (!ios() || Date.now() - L.beat < (tune.hungMs || HUNG_MS)) return;
      var old = L.sr;
      L.sr = null; // event ที่มาช้าของรอบที่ค้างไม่นับ
      try { old.stop(); } catch (e) {}
      if (++L.hung > 1) { handOver('hung'); return; }
      commit(L.full.slice(L.put)); L.full = ''; L.put = 0; preview('');
      L.beat = Date.now();
      setTimeout(function () { if (live === L && L.on) round(); }, 300);
    }, 500);
    if (meet) { round(); return; } // ตรวจเอกสาร/จอ/ปุ่มหยุดแล้วตอนเริ่มอัดประชุม
    keepAwake(true);
    setBusy('dictate');
    say(function () { return T('listening'); });
    round();
    app.command('document.selection').catch(function (e) { if (e.code === 'failed') { finish('noDoc', 'err'); try { L.sr.abort(); } catch (x) {} } }); // ไม่มีเอกสารให้ใส่
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && live && !meet) live.stop(); // กำลังอัด/อัดประชุม = อัดต่อ (สลับไปดูแท็บประชุมได้) ข้อความลงเอกสารเมื่อกลับมา
    else if (!document.hidden && (busy === 'dictate' || busy === 'record')) { keepAwake(false); keepAwake(true); } // เบราว์เซอร์ปล่อยเองตอนซ่อน
  });

  function dictate() {
    if (busy === 'dictate') { if (live) live.stop(); else if (rec) stopRecord(); return; }
    if (busy) return;
    var SR = G.SpeechRecognition || G.webkitSpeechRecognition;
    if (SR) listenLive(SR); else record();
  }
  /* อัดต่อเนื่อง ตัดเป็นช่วงที่จุดเงียบ (8–20 วิ) ถอดแล้วแทรกตามลำดับไปเรื่อยๆ — ประชุมยาวไม่ต้องรอกดหยุด และล้มกลางทางไม่เสียทั้งหมด
     from = ตัวฟังสดที่เพิ่งหลุด (ใช้คิวแทรกเดียวกัน ข้อความจึงไม่สลับลำดับ) */
  var PART_MIN = 8000, PART_MAX = 20000, QUIET_MS = 400, QUIET = 0.012, SOUND = 0.002; // SOUND ต่ำมาก: คนพูดไกลไมค์ต้องไม่ถูกนับว่าเงียบ
  function stopRecord(msg) {
    var R = rec;
    if (!R) return;
    rec = null; R.on = false; R.msg = msg;
    clearInterval(R.timer); if (!meet) keepAwake(false); // อัดประชุม: ถอดทีละช่วงล้ม แต่ยังอัดต่อ
    if (R.recorder.state !== 'inactive') R.recorder.stop(); else R.done();
  }
  function record(from) {
    var M = meet; // อัดประชุม: ใช้ไมค์ตัวเดียวกับตัวเก็บเสียงทั้งประชุม ไม่ปิดเมื่อจบ
    if (!asrOk()) { if (M) { M.endText(from && from.queue); return; } setBusy(''); say(function () { return T('noTool'); }, 'err'); return; }
    if (!M && (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined')) { setBusy(''); keepAwake(false); say(function () { return T('noMic'); }, 'err'); return; }
    if (M) { begin(M.stream); return; } // ทันที — ไม่มีช่วงที่กดหยุดแล้วไม่มีใครรับ
    setBusy('dictate'); // กันกดซ้ำระหว่างรออนุญาตไมค์
    keepAwake(true);
    navigator.mediaDevices.getUserMedia({ audio: true }).then(begin).catch(function () { setBusy(''); keepAwake(false); say(function () { return T(from ? 'liveLost' : 'noMic'); }, 'err'); });
    function begin(stream) {
      var R = rec = { on: true, recorder: null, timer: 0, any: !!(from && from.any), err: null, at: 0, loud: false, quietAt: 0 };
      var queue = from ? from.queue : Promise.resolve(), ctx = null, meter = null, wave = null;
      abort = new AbortController();
      var signal = abort.signal;
      try {
        ctx = new (G.AudioContext || G.webkitAudioContext)();
        meter = ctx.createAnalyser(); meter.fftSize = 8192; wave = new Float32Array(8192); // ~170 มิลลิวินาที ครอบทุกช่วงระหว่างการวัด (100)
        ctx.createMediaStreamSource(stream).connect(meter);
        if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      } catch (e) { meter = null; }
      var hearing = function () { if (rec === R && !M) say(function () { return T('listeningParts'); }); };
      function take(blob, skip) {
        if (skip || !blob.size) return;
        queue = queue.then(function () {
          if (R.err || signal.aborted) return;
          return blob.arrayBuffer().then(function (buf) { return transcribe(buf, 'dictate', function () { return rec === R; }); }).then(function (text) {
            if (!text) return;
            text = (R.any ? ' ' : '') + text; R.any = true;
            return insert(text).then(function () { if (!pending) hearing(); });
          }).catch(function (e) { R.err = e; if (rec === R) stopRecord(); });
        });
      }
      R.done = function () {
        if (ctx) ctx.close().catch(function () {});
        if (M) { M.endText(queue.then(function () { if (R.err && !isAbort(R.err)) M.textErr = R.err; })); return; }
        stream.getTracks().forEach(function (t) { t.stop(); });
        setBusy('asr'); say(function () { return T('transcribing'); });
        queue.then(function () {
          var e = R.err;
          setBusy('');
          if (signal.aborted || isAbort(e)) say(function () { return T('canceled'); });
          else if (e && (e.code === 'badAudio' || e.code === 'noLocal')) say(function () { return T(e.code); }, 'err');
          else if (e) say(function () { return T('asrFail', { msg: errMsg(e) }); }, 'err');
          else if (pending) return;
          else if (R.msg) say(function () { return T(R.msg); }, 'err');
          else if (!R.any) say(function () { return T('empty'); }, 'err');
          else say(function () { return T('inserted'); }, 'ok');
        });
      };
      function part() {
        var recorder = R.recorder = new MediaRecorder(stream), chunks = [];
        R.at = Date.now(); R.loud = false; R.quietAt = 0;
        recorder.addEventListener('dataavailable', function (e) { if (e.data && e.data.size) chunks.push(e.data); });
        recorder.addEventListener('stop', function () {
          take(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), metered() && !R.loud); // ช่วงที่เงียบทั้งช่วงไม่ส่งถอด
          if (R.on) part(); else R.done();
        }, { once: true });
        recorder.start();
      }
      function metered() { return !!(meter && ctx.state === 'running'); }
      R.timer = setInterval(function () {
        var now = Date.now(), age = now - R.at;
        if (metered()) {
          meter.getFloatTimeDomainData(wave);
          for (var k = 0, sum = 0; k < wave.length; k++) sum += wave[k] * wave[k];
          var level = Math.sqrt(sum / wave.length);
          if (level > SOUND) R.loud = true;
          if (level > QUIET) R.quietAt = 0; else if (!R.quietAt) R.quietAt = now;
        }
        var quiet = R.quietAt && now - R.quietAt >= QUIET_MS;
        if (R.recorder.state === 'recording' && (age >= (tune.partMax || PART_MAX) || (quiet && age >= (tune.partMin || PART_MIN)))) R.recorder.stop();
      }, 100);
      stream.getTracks()[0].addEventListener('ended', function () { if (rec === R) stopRecord('micLost'); });
      part();
      hearing();
    }
  }

  /* ── ถอดเสียงประชุมจากไฟล์ ── */
  function meeting() {
    if (busy) return;
    if (!asrOk()) { say(function () { return T('noTool'); }, 'err'); return; }
    fileIn.value = ''; fileIn.click();
  }
  fileIn.addEventListener('change', function () {
    var f = fileIn.files && fileIn.files[0];
    if (!f) return;
    startAsr();
    finishAsr(f.arrayBuffer().then(function (buf) { return transcribe(buf, 'meeting'); }));
  });

  /* ── สรุปประชุม: ข้อความที่เลือก (หรือทั้งเอกสาร) → สรุปแทรกที่เคอร์เซอร์ ── */
  function summary(given) {
    if (busy) return;
    if (!cloud()) { say(function () { return T('noTool'); }, 'err'); return; }
    (typeof given === 'string' ? Promise.resolve(given) : docText()).then(function (text) {
      if (!text) { say(function () { return T('noText'); }, 'err'); return; }
      setBusy('summary');
      var stopped = false;
      abort = { abort: function () { stopped = true; setBusy(''); say(function () { return T('canceled'); }); } };
      say(function () { return T('summarizing'); });
      return G.TanotMeeting.cloud(text, {
        onPart: function (i, n) { if (!stopped) say(function () { return T('summaryPart', { i: i + 1, n: n }); }); },
        onMerge: function () { if (!stopped) say(function () { return T('summaryMerge'); }); }
      }).then(function (summary) {
        if (stopped) return;
        setBusy('');
        summary = String(summary || '').trim();
        if (!summary) { say(function () { return T('empty'); }, 'err'); return; }
        return insert('\n' + T('summaryHead') + '\n\n' + summary + '\n');
      }, function (e) {
        if (stopped) return;
        setBusy('');
        if (TM()) TM().logError('ai', e, { stage: 'word-pro-summary' });
        say(function () { return T('summaryFail', { msg: errMsg(e) }); }, 'err');
      });
    }, readFail);
  }

  /* ── อัดประชุม: ข้อความขึ้นสดแบบพูดเป็นข้อความ + เก็บเสียงทั้งประชุม (ในหน่วยความจำ) ──
     ต่างจากพูดเป็นข้อความ: ไม่ปิดไมค์เองเมื่อเงียบ ฟังจนกดหยุด · ตัวจับเวลาในบรรทัดสถานะ · Wake Lock
     ตัวฟังสดหลุด = อัดแล้วถอดทีละช่วงต่อ (record ใช้ไมค์ตัวเดียวกัน) · ถอดไม่ได้เลย = ยังเก็บเสียงไว้ให้ถอด/ดาวน์โหลดทีหลัง */
  function clock(ms) {
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60);
  }
  function meetRecord() {
    if (busy === 'record') { meetStop(); return; }
    if (busy) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { say(function () { return T('noMic'); }, 'err'); return; }
    if (lastRec && !lastRec.saved) {
      G.tanotConfirm(T('recReplace'), { okLabel: T('recReplaceOk') }).then(function (ok) { if (ok && !busy) meetBegin(); });
      return;
    }
    meetBegin();
  }
  function meetBegin() {
    setBusy('record'); // กันกดซ้ำระหว่างรออนุญาตไมค์
    app.command('document.selection').then(function () { return true; }, function (e) { return !(e && e.code === 'failed'); }).then(function (doc) {
      if (!doc) { setBusy(''); say(function () { return T('noDoc'); }, 'err'); return; }
      return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var M = meet = { stream: stream, chunks: [], at: Date.now(), timer: 0, textErr: null };
        M.textEnd = new Promise(function (done) { M.endText = done; });
        var mr = M.rec = new MediaRecorder(stream);
        mr.addEventListener('dataavailable', function (e) { if (e.data && e.data.size) M.chunks.push(e.data); });
        mr.start(1000); // เก็บทีละวินาที — ตัวอัดล้มกลางทางก็ยังได้ส่วนที่อัดแล้ว
        var tick = function () { if (meet === M && Date.now() - errAt > 5000) say(function () { return T('recording', { t: clock(Date.now() - M.at) }); }); };
        M.timer = setInterval(tick, 1000); tick();
        keepAwake(true);
        stream.getTracks()[0].addEventListener('ended', function () { if (meet === M) { meetStop(); say(function () { return T('micLost'); }, 'err'); } });
        var SR = G.SpeechRecognition || G.webkitSpeechRecognition;
        if (SR) listenLive(SR); else record();
      });
    }).catch(function () { meet = null; setBusy(''); keepAwake(false); say(function () { return T('noMic'); }, 'err'); });
  }
  function meetStop() {
    var M = meet;
    if (!M || M.stopping) return;
    M.stopping = true;
    clearInterval(M.timer);
    var ms = Date.now() - M.at;
    if (live) live.stop(); else if (rec) stopRecord(); else M.endText();
    var audio = new Promise(function (done) {
      if (M.rec.state === 'inactive') { done(); return; }
      M.rec.addEventListener('stop', function () { done(); }, { once: true });
      M.rec.stop();
    });
    setBusy('asr'); // ข้อความท่อนท้ายกำลังถอด/แทรก — ยกเลิกได้
    say(null);
    Promise.all([audio, M.textEnd]).then(function () {
      M.stream.getTracks().forEach(function (t) { t.stop(); });
      meet = null; keepAwake(false);
      var blob = new Blob(M.chunks, { type: M.rec.mimeType || (M.chunks[0] && M.chunks[0].type) || 'audio/webm' });
      if (blob.size) lastRec = { blob: blob, at: M.at, ms: ms, saved: false, text: '' };
      setBusy('');
      if (!blob.size) { say(function () { return T('recEmpty'); }, 'err'); return; }
      if (M.textErr) say(function () { return T('asrFail', { msg: errMsg(M.textErr) }); }, 'err');
      else if (!pending && Date.now() - errAt > 5000) say(null); // ช่วงสุดท้ายถอดเสร็จแล้ว — ไม่ค้าง "กำลังถอดเสียง…"
      showRec();
    });
  }
  /* กล่องหลังกดหยุด: ถอดใหม่ทั้งก้อน → (เสร็จ) สรุปข้อความนั้น · ดาวน์โหลด · ปิด (เปิดกลับได้ที่ปุ่ม "เสียงประชุม" ท้ายแถบหัว) */
  function showRec() {
    var R = lastRec;
    if (!R || !recDlg) return;
    G.OME_I18N.live($('wpRecInfo'), function () { return T('recInfo', { t: clock(R.ms), mb: G.OME_I18N.number(Math.max(0.1, Math.round(R.blob.size / 104857.6) / 10)) }); });
    $('wpRecAsr').hidden = !!R.text;
    $('wpRecSum').hidden = !R.text;
    if (!recDlg.open) recDlg.showModal();
    ($('wpRecAsr').hidden ? $('wpRecSum') : $('wpRecAsr')).focus();
  }
  function recName(R) {
    var d = new Date(R.at), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var ext = /mp4|m4a|aac/.test(R.blob.type) ? 'm4a' : /ogg/.test(R.blob.type) ? 'ogg' : /wav/.test(R.blob.type) ? 'wav' : 'webm';
    return T('recFile') + '-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.' + ext;
  }
  if (recDlg) {
    $('wpRecAsr').addEventListener('click', function () {
      var R = lastRec;
      recDlg.close();
      if (!R || busy) return;
      if (!asrOk()) { say(function () { return T('noTool'); }, 'err'); return; }
      startAsr();
      finishAsr(R.blob.arrayBuffer().then(function (buf) { return transcribe(buf, 'record'); })).then(function (text) {
        if (text && lastRec === R) { R.text = text; showRec(); }
      });
    });
    $('wpRecSum').addEventListener('click', function () { recDlg.close(); if (lastRec) summary(lastRec.text); });
    $('wpRecSave').addEventListener('click', function () {
      var R = lastRec;
      if (!R) return;
      var url = URL.createObjectURL(R.blob), a = document.createElement('a');
      a.href = url; a.download = recName(R);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      R.saved = true;
    });
    $('wpRecClose').addEventListener('click', function () { recDlg.close(); });
    recBtn.addEventListener('click', function () { if (!busy) showRec(); });
  }
  /* เสียงประชุมอยู่ในหน่วยความจำเท่านั้น — ปิดหน้าระหว่างอัด/ก่อนดาวน์โหลด = เตือน */
  G.addEventListener('beforeunload', function (e) {
    if (meet || (lastRec && !lastRec.saved)) { e.preventDefault(); e.returnValue = ''; }
  });

  cancelBtn.addEventListener('click', function () {
    if (busy === 'record') { meetStop(); return; }
    if (busy === 'speak' || busy === 'dictate') { (busy === 'speak' ? speak : dictate)(); return; }
    if (!busy) { if (pending) insert(pending); return; }
    if (abort) abort.abort();
  });
  G.OME_LANG.onChange(function () { setBusy(busy); });

  function asrOk() { return cloud() || !(TM() && TM().isIOS()); }

  /* ปุ่มในริบบอนของแอป → { type:'wordcraft:tool', id } จาก iframe ของหน้านี้เท่านั้น (origin + window เดียวกัน) */
  var TOOLS = { speak: speak, dictate: dictate, record: meetRecord, transcribe: meeting, summary: summary };
  G.addEventListener('message', function (e) {
    var d = e.data;
    if (!app || e.origin !== location.origin || !frame || e.source !== frame.contentWindow) return;
    if (!d || d.type !== 'wordcraft:tool' || !Object.prototype.hasOwnProperty.call(TOOLS, d.id)) return;
    TOOLS[d.id]();
  });

  /* เรียกจาก word-pro.js ตอนแอปพร้อม */
  G.TanotWordTools = {
    attach: function (a) { app = a; setBusy(''); }
  };
})();
