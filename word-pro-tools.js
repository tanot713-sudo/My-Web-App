/* word-pro-tools.js — เครื่องมือเสียง/AI ของโปรแกรมเอกสาร (word-pro.html) ที่ตัวแอปไม่มีบนเว็บ — window.TanotWordTools
   ปุ่มอยู่ในริบบอนของแอปเอง (ตรวจทาน › เสียงพูด — patch 0005: `ui.host.<tool>` → postMessage `wordcraft:tool {id}`)
   หน้านี้ทำงานแล้วอ่าน/แทรกข้อความในเอกสารผ่าน bridge ของ craft-app.js (app.command):
     document.text / document.selection → ข้อความ · edit.paste {text} → แทรกที่เคอร์เซอร์ (patch 0004 ของ tools/wasm/wordcraft-app)
   ไม่มีตัวสังเคราะห์/ถอดเสียง/prompt ของตัวเอง — ใช้ของเดิมของเว็บทั้งหมด:
     อ่านออกเสียง  = window.TanotSpeak (ai-chat-widget.js: เสียง Jori/Riko + tts-normalize.js + คำอ่านของฉัน; iOS ใช้เสียงระบบ)
     พูดเป็นข้อความ / ถอดเสียงประชุม = TanotMedia.decode16k → คลาวด์ TanotAsrCloud.transcribe (pages.dev) หรือ TanotMedia.transcribeLocalDetailed
       (ไม่ใช่ iOS) → AsrCalc.paragraphs/render (ย่อหน้าตามช่วงเงียบ แบบหน้า text-to-speech)
     สรุปประชุม    = TanotMeeting.cloud (meeting-summary.js — prompt/แคช D1 เดียวกับหน้า text-to-speech) · คลาวด์เท่านั้น
   ไม่เก็บเสียง/ข้อความถอด/ผลสรุป (ผลไปอยู่ในเอกสารที่ผู้ใช้เปิด) · problem log ไม่มีเนื้อหา/ชื่อไฟล์ */
(function () {
  'use strict';
  var G = window;
  var T = G.OME_I18N.scope('wpt', {
    th: {
      speak: 'อ่านออกเสียง', stopSpeak: 'หยุดอ่าน', dictate: 'พูดเป็นข้อความ', stopDictate: 'หยุดฟัง',
      meeting: 'ถอดเสียงประชุม', summary: 'สรุปประชุม', cancel: 'ยกเลิก',
      noText: 'ยังไม่มีข้อความในเอกสาร', voiceLoading: 'กำลังโหลดเสียงพูด…', speaking: 'กำลังอ่านออกเสียง…',
      speakFail: 'อ่านออกเสียงไม่สำเร็จ', listening: 'กำลังฟัง…', noMic: 'ใช้ไมโครโฟนไม่ได้ — อนุญาตไมค์ในเบราว์เซอร์แล้วลองใหม่',
      decoding: 'กำลังอ่านไฟล์เสียง…', transcribing: 'กำลังถอดเสียง…', transcribingN: 'กำลังถอดเสียงท่อนที่ {i}/{n}…',
      modelLoading: 'กำลังโหลดโมเดลถอดเสียง…', inserted: 'แทรกข้อความลงเอกสารแล้ว', empty: 'ถอดเสียงแล้วไม่พบคำพูด',
      badAudio: 'อ่านไฟล์เสียงนี้ไม่ได้ — ลองไฟล์ .mp3 .m4a .wav หรือวิดีโอ .mp4', noLocal: 'ถอดเสียงบนอุปกรณ์นี้ไม่ได้ — เปิดหน้านี้ที่เว็บหลักเพื่อใช้คลาวด์',
      asrFail: 'ถอดเสียงไม่สำเร็จ: {msg}', summarizing: 'กำลังสรุปประชุม…', summaryPart: 'กำลังสรุปช่วงที่ {i}/{n}…', summaryMerge: 'กำลังรวมสรุป…',
      summaryHead: 'สรุปการประชุม', summaryFail: 'สรุปไม่สำเร็จ: {msg}', insertFail: 'แทรกข้อความลงเอกสารไม่ได้ — คลิกในเอกสารแล้วลองใหม่',
      retryInsert: 'แทรกอีกครั้ง', readFail: 'อ่านข้อความจากเอกสารไม่ได้ — ลองใหม่อีกครั้ง',
      canceled: 'ยกเลิกแล้ว', noTool: 'ใช้ได้เฉพาะที่เว็บหลัก (ต้องใช้คลาวด์)'
    },
    en: {
      speak: 'Read aloud', stopSpeak: 'Stop reading', dictate: 'Dictate', stopDictate: 'Stop listening',
      meeting: 'Transcribe meeting', summary: 'Summarize meeting', cancel: 'Cancel',
      noText: 'The document has no text yet', voiceLoading: 'Loading the voice…', speaking: 'Reading aloud…',
      speakFail: 'Couldn\'t read aloud', listening: 'Listening…', noMic: 'Can\'t use the microphone — allow it in the browser and try again',
      decoding: 'Reading the audio file…', transcribing: 'Transcribing…', transcribingN: 'Transcribing part {i} of {n}…',
      modelLoading: 'Loading the speech model…', inserted: 'Text added to the document', empty: 'No speech found',
      badAudio: 'Can\'t read this audio file — try .mp3, .m4a, .wav or an .mp4 video', noLocal: 'Transcription doesn\'t run on this device — open this page on the main site to use the cloud',
      asrFail: 'Transcription failed: {msg}', summarizing: 'Summarizing the meeting…', summaryPart: 'Summarizing part {i} of {n}…', summaryMerge: 'Combining the summary…',
      summaryHead: 'Meeting summary', summaryFail: 'Summary failed: {msg}', insertFail: 'Couldn\'t add the text — click in the document and try again',
      retryInsert: 'Add again', readFail: 'Couldn\'t read the document — try again',
      canceled: 'Canceled', noTool: 'Only on the main site (needs the cloud)'
    }
  });
  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $('wpStatus'), cancelBtn = $('wpCancel'), fileIn = $('wpAudio'), frame = $('craFrame');
  var app = null, busy = '', abort = null, rec = null, pending = '';
  var TM = function () { return G.TanotMedia || null; };
  var cloud = function () { return !!(G.AiClient && G.AiClient.available()); };

  function say(fn, cls) {
    G.OME_I18N.live(statusEl, fn);
    if (!fn) statusEl.textContent = '';
    statusEl.className = 'status' + (cls ? ' ' + cls : '');
  }
  /* ปุ่มเดียวท้ายแถบหัวระหว่างทำงาน: หยุดอ่าน / หยุดฟัง (แล้วถอด) / ยกเลิก · ว่าง + มีข้อความที่แทรกไม่สำเร็จ (pending) = แทรกอีกครั้ง */
  function setBusy(kind) {
    busy = kind;
    var key = kind === 'speak' ? 'stopSpeak' : kind === 'dictate' ? 'stopDictate' : !kind && pending ? 'retryInsert' : 'cancel';
    cancelBtn.textContent = T(key);
    cancelBtn.dataset.k = key;
    cancelBtn.hidden = !kind && !pending;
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
  /* แอปรับข้อความต่อครั้ง ≤ 200,000 ไบต์ (patch 0004 MAX_HOST_TEXT; เกิน = ไม่ตอบ) — ไทย 1 ตัว = 3 ไบต์ → ตัดท่อน ≤ 60,000 ตัวที่ขึ้นบรรทัด */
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
      say(function () { return T('inserted'); }, 'ok');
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
  function transcribe(buf, kind) {
    var M = TM();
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
      if (!text) { say(function () { return T('empty'); }, 'err'); return; }
      return insert(text);
    }, function (e) {
      setBusy('');
      if (isAbort(e)) { say(function () { return T('canceled'); }); return; }
      if (e.code === 'badAudio' || e.code === 'noLocal') { say(function () { return T(e.code); }, 'err'); return; }
      say(function () { return T('asrFail', { msg: errMsg(e) }); }, 'err');
    });
  }

  /* ── พูดเป็นข้อความ: อัดจนกดหยุด แล้วถอดแทรกที่เคอร์เซอร์ ── */
  function dictate() {
    if (busy === 'dictate' && rec) {
      var r = rec; rec = null;
      r.recorder.addEventListener('stop', function () {
        r.stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(r.chunks, { type: r.recorder.mimeType || 'audio/webm' });
        startAsr();
        blob.arrayBuffer().then(function (buf) { finishAsr(transcribe(buf, 'dictate')); });
      }, { once: true });
      r.recorder.stop();
      return;
    }
    if (busy) return;
    if (!asrOk()) { say(function () { return T('noTool'); }, 'err'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { say(function () { return T('noMic'); }, 'err'); return; }
    setBusy('dictate'); // กันกดซ้ำระหว่างรออนุญาตไมค์
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var recorder = new MediaRecorder(stream), chunks = [];
      recorder.addEventListener('dataavailable', function (e) { if (e.data && e.data.size) chunks.push(e.data); });
      recorder.start();
      rec = { stream: stream, recorder: recorder, chunks: chunks };
      say(function () { return T('listening'); });
    }).catch(function () { setBusy(''); say(function () { return T('noMic'); }, 'err'); });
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
  function summary() {
    if (busy) return;
    if (!cloud()) { say(function () { return T('noTool'); }, 'err'); return; }
    docText().then(function (text) {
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

  cancelBtn.addEventListener('click', function () {
    if (busy === 'speak' || busy === 'dictate') { (busy === 'speak' ? speak : dictate)(); return; }
    if (!busy) { if (pending) insert(pending); return; }
    if (abort) abort.abort();
  });
  G.OME_LANG.onChange(function () { setBusy(busy); });

  function asrOk() { return cloud() || !(TM() && TM().isIOS()); }

  /* ปุ่มในริบบอนของแอป → { type:'wordcraft:tool', id } จาก iframe ของหน้านี้เท่านั้น (origin + window เดียวกัน) */
  var TOOLS = { speak: speak, dictate: dictate, transcribe: meeting, summary: summary };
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
