/* audio-edit-worker.js — แต่งเสียง (audio-edit.js) แล้วเข้ารหัส .mp3 นอกเธรดหลัก (Worker แบบ classic) · ใช้โดย rec-page.js
   เข้า: {samples: Float32Array (transfer), rate, opts:{from,to,silence,noise}, kbps} · ออก: {type:'progress', p} | {type:'done', mp3: Blob, peaks, dur, keep, denoised} | {type:'error', name, message} */
'use strict';
importScripts('vendor/lamejs/lamejs.iife.js', 'audio-edit.js', 'rec-calc.js');
self.onmessage = function (e) {
  var m = e.data;
  try {
    var share = m.opts.noise ? 0.5 : 0;
    var r = self.TanotAudioEdit.process(m.samples, m.rate, m.opts, function (p) { self.postMessage({ type: 'progress', p: p * share }); });
    m.samples = null;
    var x = r.samples, enc = new self.lamejs.Mp3Encoder(1, m.rate, m.kbps), out = [], pcm = new Int16Array(1152), next = 0;
    for (var i = 0; i < x.length; i += 1152) {
      var n = Math.min(1152, x.length - i);
      for (var j = 0; j < n; j++) { var s = Math.max(-1, Math.min(1, x[i + j])); pcm[j] = s < 0 ? s * 0x8000 : s * 0x7FFF; }
      var b = enc.encodeBuffer(n < 1152 ? pcm.subarray(0, n) : pcm);
      if (b.length) out.push(new Uint8Array(b));
      if (i > next) { next = i + m.rate * 20; self.postMessage({ type: 'progress', p: share + (1 - share) * i / x.length }); }
    }
    var end = enc.flush();
    if (end.length) out.push(new Uint8Array(end));
    var peaks = self.RecCalc.peaksOf({ length: x.length, segment: function (a, c) { return x.subarray(a, c); } });
    self.postMessage({ type: 'done', mp3: new Blob(out, { type: 'audio/mpeg' }), peaks: peaks, dur: x.length / m.rate, keep: r.keep, denoised: r.denoised });
  } catch (err) { self.postMessage({ type: 'error', name: err && err.name || 'Error', message: err && err.message || String(err) }); }
};
