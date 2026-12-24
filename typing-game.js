/* typing-game.js — หน้าเล่นของ typing.html: เมือง/รถไฟ/ตลาด, แป้นบนจอ, คะแนน, เสียง · กฎ: docs/rules/typing.md
   บทเรียน+ความคืบหน้า = typing.js · กติกาเมือง = typing-town.js · ฉาก 3D = typing-3d.js (เปิดไม่ได้ก็เล่นได้ครบ) */
(function (root) {
  'use strict';
  var C = root.TypingCore, W = root.TypingTown, KEYS = 'tanot:typing:keys', TOWN = 'tanot:typing:town', VIEW = 'tanot:typing:view';
  var T = root.OME_I18N.scope('typing', {
    th: { title: 'สอนพิมพ์', games: 'เกม', back: 'กลับเมือง', settings: 'ตั้งค่า', practice: 'ภาษาที่ฝึก', lit: 'ไฟติด {n}/47', coins: '{n} เหรียญ', secs: '{n} วิ', combo: 'ต่อเนื่อง {n}', line: '{name} {i}/{n}',
      toTrain: 'ไปรถไฟ', toMarket: 'ไปตลาด', stations: 'เลือกสถานี', sprint: 'รอบ 60 วินาที', shop: 'แต่งเมือง', stop: 'เลิกจับเวลา', noTh: 'แป้นพิมพ์ยังไม่ใช่ภาษาไทย (เกษมณี)', noEn: 'แป้นพิมพ์ยังไม่ใช่ภาษาอังกฤษ', type: 'เริ่มพิมพ์', no3d: 'เครื่องนี้เปิดภาพ 3D ไม่ได้',
      arrived: 'ถึงสถานีแล้ว', notYet: 'ยังไม่ผ่าน ต้องแม่น {n}%', timeUp: 'หมดเวลา', speed: 'คำ/นาที', acc: 'แม่น', best: 'ดีที่สุด', newDish: 'เมนูใหม่ในตลาด', next: 'สถานีถัดไป', retry: 'ฝึกซ้ำ', again: 'เล่นอีกรอบ', open: 'กลับไปเปิดร้าน',
      buy: 'ซื้อ {n} เหรียญ', have: 'มีแล้ว', close: 'ปิด', colors: 'สีโซนนิ้ว', sound: 'เสียง', kb: 'แป้นบนจอ', cast: 'ตัวละคร', ui: 'ภาษาของเว็บ', finger: 'นิ้ว: {f}',
      trees: 'แนวต้นไม้', lamps: 'ไฟถนน', flags: 'ธงราว', fountain: 'น้ำพุ', balloon: 'บอลลูน', wheel: 'ชิงช้าสวรรค์', passed: 'ผ่านแล้ว', locked: 'ยังไม่ปลดล็อก',
      driver: 'คนขับรถไฟ', chef: 'แม่ครัว', cat: 'แมวประจำเมือง', student: 'นักเรียน', uncle: 'ลุงขาประจำ', aunt: 'ป้าข้างบ้าน', girl: 'เด็กหญิง', master: 'นายสถานี' },
    en: { title: 'Typing', games: 'Games', back: 'Back to town', settings: 'Settings', practice: 'Practice language', lit: 'Lit {n}/47', coins: '{n} coins', secs: '{n}s', combo: 'Streak {n}', line: '{name} {i}/{n}',
      toTrain: 'Take the train', toMarket: 'Go to market', stations: 'Choose station', sprint: '60-second round', shop: 'Decorate town', stop: 'Stop timer', noTh: 'Keyboard is not set to Thai (Kedmanee)', noEn: 'Keyboard is not set to English', type: 'Start typing', no3d: 'This device cannot show 3D',
      arrived: 'Station reached', notYet: 'Not passed yet, {n}% accuracy needed', timeUp: "Time's up", speed: 'WPM', acc: 'Accuracy', best: 'Best', newDish: 'New market dish', next: 'Next station', retry: 'Retry', again: 'Play again', open: 'Back to the stall',
      buy: 'Buy for {n} coins', have: 'Owned', close: 'Close', colors: 'Finger colours', sound: 'Sound', kb: 'On-screen keys', cast: 'Characters', ui: 'Site language', finger: 'Finger: {f}',
      trees: 'Tree line', lamps: 'Street lamps', flags: 'Bunting', fountain: 'Fountain', balloon: 'Balloon', wheel: 'Ferris wheel', passed: 'Passed', locked: 'Locked',
      driver: 'Train driver', chef: 'Cook', cat: 'Town cat', student: 'Student', uncle: 'Regular', aunt: 'Neighbour', girl: 'Little girl', master: 'Station master' }
  });
  /* คอม = แป้นวาดบนจอนำนิ้ว · มือถือ/iPad = คีย์บอร์ดของเครื่องเอง (ต่อคีย์บอร์ดจริงกับ iPad แล้วกด แป้นนำนิ้วโผล่เอง) */
  var touch = root.matchMedia('(hover: none) and (pointer: coarse)').matches, hard = false;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var btn = function (cls, text, fn) { var b = el('button', 'btn ' + cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  var load = function (k) { try { var v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
  var store = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ที่เต็ม/โหมดส่วนตัว: เล่นต่อได้ */ } };
  var num = root.OME_I18N.number;
  var ui = function () { return root.OME_LANG.get(); };
  var SCENES = ['town', 'train', 'market', 'cast'];

  var view = load(VIEW); if (view.lang !== 'en' && view.lang !== 'th') view.lang = ui();
  var progress = C.loadProgress(), keys, town = load(TOWN), dirty = {}, saver = 0;
  var scene = '', stage = null, line = {}, run = null, combo = 0, guests = 0, prev = {}, ticker = 0;
  function readKeys() { keys = Object.assign(W.seed(progress), load(KEYS)); }
  readKeys();
  /* เขียนเฉพาะตัวอักษรที่พิมพ์ในหน้านี้ลงบนค่าล่าสุดในเครื่อง — ไม่ทับตัวที่แท็บ/เครื่องอื่นเพิ่งอัปเดต */
  function flush() {
    clearTimeout(saver); saver = 0; var list = Object.keys(dirty); if (!list.length) return;
    var now = load(KEYS); list.forEach(function (c) { now[c] = keys[c]; }); dirty = {}; store(KEYS, now);
  }
  function setView(k, v) { view[k] = v; store(VIEW, view); }

  /* ── เสียง ── */
  var ac;
  function beep(f, d, type, v) {
    if (view.mute) return;
    try { ac = ac || new (root.AudioContext || root.webkitAudioContext)(); ac.resume(); var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); } catch (e) { /* ไม่มีเสียงก็เล่นได้ */ }
  }
  function chime() { [523, 659, 784].forEach(function (f, i) { setTimeout(function () { beep(f, .16); }, i * 90); }); }

  /* ── แป้นบนจอ ── ใช้แตะแทนแป้นจริงได้ ป้ายสลับเป็นชั้น Shift เองเมื่อตัวถัดไปอยู่ชั้นนั้น */
  var kb = $('virtualKeyboard');
  var show = function (c) { return /[ัิ-ฺ็-๎]/.test(c) ? '◌' + c : c; };
  var charMap = function () { return view.lang === 'th' ? C.TH_CHAR_MAP : C.EN_CHAR_MAP; };
  function key(cls, text) { return el('div', 'tt-key ' + cls, text); }
  function shiftKey(side) { var k = key('tt-shift f-' + (side === 'l' ? 'lp' : 'rp'), '⇧'); k.dataset.shift = side; return k; }
  function drawKeys() {
    kb.textContent = ''; kb.dataset.lang = view.lang; kb.classList.remove('shifted'); kb.classList.toggle('plain', !C.getFingerColorsOn()); kbShow();
    C.KB_ROWS.forEach(function (row, r) {
      var line = el('div', 'tt-kbrow'); if (r === 3) line.appendChild(shiftKey('l'));
      row.forEach(function (k, c) { var b = key('f-' + C.fingerFor(r, c) + (r === 2 && (c === 3 || c === 6) ? ' home' : '')); b.dataset.r = r; b.dataset.c = c; line.appendChild(b); });
      if (r === 3) line.appendChild(shiftKey('r')); kb.appendChild(line);
    });
    var sp = el('div', 'tt-kbrow'), s = key('tt-space'); s.dataset.space = '1'; sp.appendChild(s); kb.appendChild(sp); layer(false);
  }
  function kbOn() { return view.kb == null ? !touch || hard : view.kb; }
  function kbShow() { kb.hidden = !kbOn(); $('colorRow').hidden = !kbOn(); }
  function layer(on) {
    var i = (view.lang === 'th' ? 1 : 0) + (on ? 2 : 0); kb.classList.toggle('shifted', on);
    kb.querySelectorAll('[data-r]').forEach(function (b) { var ch = C.KB_ROWS[b.dataset.r][b.dataset.c][i]; b.dataset.ch = ch; b.textContent = show(ch); });
  }
  function keysFor(ch) { // ปุ่มที่ต้องกดสำหรับตัวนี้: ปุ่มอักษร (+ Shift ฝั่งตรงข้ามมือ)
    var p = charMap()[ch]; if (!p) return [];
    if (p.space) return [kb.querySelector('.tt-space')];
    var out = [kb.querySelector('[data-r="' + p.r + '"][data-c="' + p.c + '"]')]; if (p.shift) out.push(kb.querySelector('[data-shift="' + C.shiftSideFor(p.r, p.c) + '"]')); return out;
  }
  function flash(list, cls, ms) { list.forEach(function (b) { b.classList.add(cls); setTimeout(function () { b.classList.remove(cls); }, ms); }); }
  function aim() { // ชี้ปุ่มถัดไป ทั้งแป้นบนจอและแปลงในเมือง · ตัวที่แม่นแล้วไม่ชี้จนกว่าจะพิมพ์พลาด
    var ch = run && !run.done ? run.text[run.pos] : null, p = ch && charMap()[ch];
    kb.querySelectorAll('.next').forEach(function (b) { b.classList.remove('next'); });
    if (kb.classList.contains('shifted') !== !!(p && p.shift)) layer(!!(p && p.shift));
    if (p && !run.missed && W.known(keys, ch)) p = null;
    if (p) keysFor(ch).forEach(function (b) { b.classList.add('next'); });
    var hint = ''; if (p) { var N = C.FINGER_NAMES; hint = p.space ? N.thumb[ui()] : N[C.fingerFor(p.r, p.c)][ui()] + (p.shift ? ' + Shift ' + N[C.shiftSideFor(p.r, p.c) === 'l' ? 'lp' : 'rp'][ui()] : ''); }
    $('fingerHint').textContent = hint && kbOn() ? T('finger', { f: hint }) : '';
    if (stage && scene === 'town') { if (p && !p.space) stage.aim(p.r, p.c); else stage.aim(null); }
  }
  function plots(only, bounce) {
    if (!stage) return; var i = view.lang === 'th' ? 1 : 0;
    C.KB_ROWS.forEach(function (row, r) { row.forEach(function (k, c) { if (!only || (only.r === r && only.c === c)) stage.plot(r, c, show(k[i]), W.plotLevel(keys, view.lang, r, c), bounce); }); });
  }

  /* ── คำที่กำลังพิมพ์ ── ข้อความยาวแบ่งเป็นบรรทัด เห็นบรรทัดนี้กับบรรทัดถัดไป */
  var seg = root.Intl && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'grapheme' }) : null;
  var clusters = function (s) { return seg ? Array.from(seg.segment(s), function (x) { return x.segment; }) : s.match(/[^ัิ-ฺ็-๎][ัิ-ฺ็-๎]*|./g) || []; };
  function cutLines(text) {
    var max = root.innerWidth < 640 ? 24 : 46, out = [], a = 0, b = 0;
    text.split(' ').forEach(function (w, i, all) { var end = b + w.length + (i < all.length - 1 ? 1 : 0); if (b > a && end - a > max) { out.push([a, b]); a = b; } b = end; });
    out.push([a, b]); return out;
  }
  function spans(box, a, b) {
    clusters(run.text.slice(a, b)).forEach(function (g) { var end = a + g.length; box.appendChild(el('span', end <= run.pos ? 'd' : a <= run.pos ? 'n' + (run.missed ? ' x' : '') : 'r', g === ' ' ? '\u00a0' : g)); if (g === ' ') box.appendChild(document.createElement('wbr')); a = end; });
  }
  function drawWord() {
    var box = $('practiceText'); box.textContent = ''; box.hidden = !run; if (!run) return;
    box.classList.toggle('long', !!run.lines);
    if (!run.lines) { spans(box, 0, run.text.length); return; }
    var i = run.lines.findIndex(function (l) { return run.pos < l[1]; }); if (i < 0) i = run.lines.length - 1;
    [i, i + 1].forEach(function (j) { var p = el('div'); if (run.lines[j]) spans(p, run.lines[j][0], run.lines[j][1]); box.appendChild(p); });
  }

  /* ── รอบเล่น ── */
  function start(kind, text) {
    clearInterval(ticker); run = { kind: kind, text: text, pos: 0, missed: false, tried: 0, wrong: 0, t0: 0, done: false }; if (kind !== 'word') run.lines = cutLines(text);
    $('resultPanel').hidden = true; $('kbWarn').hidden = true; drawWord(); aim(); acts(); hud();
  }
  function newWord() {
    if (scene === 'town') { prev.town = W.townWord(keys, view.lang, prev.town, Math.random); start('word', prev.town); }
    if (scene === 'market') { prev.dish = W.order(keys, progress, view.lang, prev.dish, Math.random); start('word', prev.dish); if (stage) stage.guest(guests++); }
  }
  function lesson(id, i, fresh) {
    line = { id: id, i: i }; setView('track', id); combo = 0; var text = C.trackById(id).lessons[i].text;
    start('lesson', text); if (stage) stage.station(lessonName(), text.length * 1.5, fresh);
  }
  function sprint() { combo = 0; guests = 0; start('sprint', C.buildSprintText(view.lang)); if (stage) { stage.guest(guests++); stage.cook(0, 0); } }
  function lessonName(id, i) { var l = C.trackById(id || line.id).lessons[i == null ? line.i : i]; return ui() === 'en' && C.LESSON_EN[l.title] ? C.LESSON_EN[l.title].replace(/\[\[|\]\]/g, '') : l.title; }
  function trackName(t) { return ui() === 'en' ? t.labelEn : t.label; }

  function press(ch) {
    if (!run || run.done || document.querySelector('dialog[open]')) return;
    var want = run.text[run.pos], p = charMap()[want], now = Date.now();
    if (stage) stage.wake();
    // แป้นเครื่องอยู่คนละภาษากับที่ฝึก = เตือน ไม่นับเป็นพิมพ์ผิด
    var th = view.lang === 'th', alien = th ? /[A-Za-z]/ : /[\u0E00-\u0E7F]/;
    if (alien.test(ch) && !alien.test(want)) { $('kbWarn').textContent = T(th ? 'noTh' : 'noEn'); $('kbWarn').hidden = false; return; }
    if ((th ? /[\u0E00-\u0E7F]/ : /[A-Za-z]/).test(ch)) $('kbWarn').hidden = true;
    if (!run.t0) { run.t0 = now; startBtn(); if (run.kind === 'sprint') ticker = setInterval(clock, 250); }
    var ok = ch === want;
    if (!run.missed) { // นับเฉพาะการกดครั้งแรกของแต่ละตัว: กดผิดซ้ำนับผิดครั้งเดียว แก้ถูกทีหลังไม่นับเป็นแม่น · เว้นวรรคไม่มีแปลงในเมือง
      if (want !== ' ') { keys[want] = W.record(keys[want], ok, now); dirty[want] = 1; if (!saver) saver = setTimeout(flush, 1500); if (scene === 'town') plots(p, true); }
      run.tried++; if (!ok) run.wrong++;
    }
    if (!ok) { run.missed = true; combo = 0; beep(110, .14, 'square', .05); flash(keysFor(ch), 'bad', 220); if (stage && scene === 'market') stage.cook(0, 0); drawWord(); aim(); hud(); return; }
    combo++; run.pos++; run.missed = false; flash(keysFor(ch), 'pressed', 90); beep(380 + Math.min(combo, 16) * 22, .07);
    if (stage && scene === 'train') stage.ride(1.5);
    if (stage && scene === 'market' && ch !== ' ') stage.cook(run.pos, combo);
    if (run.kind === 'sprint' && ch === ' ') { pay(2); if (stage) { stage.serve(guests); stage.guest(guests++); } }
    if (run.pos >= run.text.length) finish(); else { drawWord(); aim(); }
    hud();
  }
  function pay(n) { town = W.earn(load(TOWN), root.LearnCore.deviceId(), n); store(TOWN, town); }
  function finish() {
    run.done = true; clearInterval(ticker); chime(); drawWord(); aim(); flush();
    if (run.kind === 'word') {
      var mine = run, wait = calm.matches || !stage ? 0 : scene === 'town' ? 150 : 650;
      if (scene === 'market') { pay(W.tip(combo)); if (stage) stage.serve(guests); } else if (stage) stage.cheer();
      setTimeout(function () { if (run === mine) newWord(); }, wait); return;
    }
    var min = (Date.now() - run.t0) / 60000, wpm = min > 0 ? run.tried / 5 / min : 0, acc = run.tried ? (run.tried - run.wrong) / run.tried * 100 : 100, res = { wpm: wpm, acc: acc };
    if (run.kind === 'sprint') { // สูตรและรูปแบบที่เก็บเหมือนหน้าเดิม สถิติเก่าจึงเทียบกันได้
      if (run.tried) { root.LearnCore.award('typing', C.TYPING_XP_SPRINT); var best = C.loadSprintBest(), b = best[view.lang]; if (!b || wpm > b.wpm) best[view.lang] = { wpm: wpm, acc: acc, at: Date.now() }; C.saveSprintBest(best); res.best = best[view.lang].wpm; }
    } else {
      progress = C.loadProgress(); var k = C.progressKey(line.id, line.i), old = progress[k], had = W.passed(progress, line.id, line.i), dishes = W.dishes(progress, view.lang).length;
      if (!old || wpm > old.wpm || acc > (old.acc || 0)) { progress[k] = { wpm: Math.max(wpm, old ? old.wpm : 0), acc: Math.max(acc, old ? old.acc || 0 : 0), at: Date.now() }; C.saveProgress(progress); }
      res.best = progress[k].wpm; res.pass = acc >= C.UNLOCK_MIN_ACC; if (res.pass) { root.LearnCore.award('typing', C.TYPING_XP_LESSON); if (stage) stage.cheer(); }
      if (!had && W.passed(progress, line.id, line.i)) res.dish = W.dishes(progress, view.lang)[dishes];
    }
    run.res = res; result(); acts();
  }
  function clock() { if (left() <= 0) finish(); hud(); }
  function left() { return run.t0 ? Math.max(0, C.SPRINT_SECONDS - (Date.now() - run.t0) / 1000) : C.SPRINT_SECONDS; }

  function result() {
    var r = run && run.res; $('resultPanel').hidden = !r; if (!r) return; var sp = run.kind === 'sprint', n = Math.round;
    $('practiceText').hidden = true; $('resultTitle').textContent = sp ? T('timeUp') : r.pass ? T('arrived') : T('notYet', { n: C.UNLOCK_MIN_ACC });
    $('resultWpm').textContent = n(r.wpm); $('resultAcc').textContent = n(r.acc) + '%'; $('resultBest').textContent = n(r.best || 0);
    $('resultDish').hidden = !r.dish; $('dishName').textContent = r.dish || '';
    $('nextBtn').hidden = !sp && !W.passed(progress, line.id, line.i); $('nextBtn').textContent = sp ? T('again') : T('next'); $('retryBtn').textContent = sp ? T('open') : T('retry');
    $('nextBtn').classList.add('primary'); $('retryBtn').classList.toggle('primary', $('nextBtn').hidden);
  }
  function next() {
    if (run.kind === 'sprint') return sprint();
    var t = C.trackById(line.id); if (line.i < t.lessons.length - 1) lesson(line.id, line.i + 1); else { var s = W.nextStation(progress, view.lang, line.id); lesson(s.track, s.i); }
  }
  function retry() { if (run.kind === 'sprint') { combo = 0; newWord(); } else lesson(line.id, line.i); }

  /* ── จอ ── */
  function hud() {
    var s = $('score'); s.hidden = scene === 'cast';
    s.textContent = scene === 'train' ? T('line', { name: trackName(C.trackById(line.id)), i: line.i + 1, n: C.trackById(line.id).lessons.length }) : scene === 'market' ? (run && run.kind === 'sprint' ? T('secs', { n: Math.ceil(run.done ? 0 : left()) }) : T('coins', { n: num(W.balance(town)) })) : T('lit', { n: W.lit(keys, view.lang) });
    $('combo').hidden = combo < 10 || scene === 'cast'; $('combo').textContent = T('combo', { n: combo });
  }
  function acts() { // ปุ่มประจำฉาก: ทีละหนึ่ง
    var a = $('act'), busy = run && run.done && run.kind !== 'word', k = { town: 'shop', train: 'stations', market: run && run.kind === 'sprint' ? 'stop' : 'sprint' }[scene]; a.hidden = !k || (busy && scene === 'market'); if (k) { a.textContent = T(k); a.dataset.do = k; } startBtn();
  }
  function tag(who, text, go) { var t = go ? btn('ty-tag', text, go) : el('div', 'ty-tag', text); $('tags').appendChild(t); return { who: who, el: t }; }
  function tags() {
    $('tags').textContent = '';
    if (scene === 'town') return [tag('driver', T('toTrain'), function () { go('train'); }), tag('chef', T('toMarket'), function () { go('market'); })];
    if (scene === 'cast') return ['driver', 'chef', 'cat', 'student', 'uncle', 'aunt', 'girl', 'master'].map(function (w) { return tag(w, T(w)); });
    return [];
  }
  function go(k) { if (location.hash.slice(1) !== k && !(k === 'town' && !location.hash)) location.hash = k; else open(k); }
  function open(k) {
    flush(); clearInterval(ticker); scene = k; run = null; combo = 0; SCENES.forEach(function (s) { document.body.classList.toggle(s, s === k); });
    $('play').hidden = k === 'cast'; $('back').hidden = k === 'town'; $('home').hidden = k !== 'town'; $('resultPanel').hidden = true;
    var list = tags();
    if (stage) { if (k === 'town') { plots(); stage.decor(W.owned(town)); } if (k === 'market') stage.guest(guests++); stage.go(k, list); }
    if (k === 'train') { var s = W.nextStation(progress, view.lang, view.track); lesson(s.track, s.i, true); } else newWord();
    hud(); acts(); focusPlay();
  }
  function focusPlay() { if (!touch) input.focus({ preventScroll: true }); } // จอสัมผัส: คีย์บอร์ดเด้งเฉพาะตอนแตะคำหรือปุ่มที่เริ่มพิมพ์
  function openKb() { input.focus({ preventScroll: true }); startBtn(); }
  function startBtn() { $('startBtn').hidden = !touch || hard || kbOn() || document.activeElement === input || !run || run.done; }
  function relabel() {
    document.title = T('title') + ' | Tanot'; document.documentElement.lang = ui();
    if (!scene) return; var list = tags(); if (stage) { stage.go(scene, list); if (scene === 'train') stage.rename(lessonName()); }
    hud(); acts(); aim(); result(); if (run && !(run.res)) drawWord(); marks();
  }

  /* ── กล่อง ── */
  function dialog(id) { return function () { ({ shopDlg: shop, mapDlg: map, setDlg: marks })[id](); $(id).showModal(); }; }
  function shop() {
    $('shopCoins').textContent = T('coins', { n: num(W.balance(town)) }); var box = $('shopList'), own = W.owned(town); box.textContent = '';
    W.DECOR.forEach(function (d) {
      var row = el('div', 'ty-row'), have = own.indexOf(d.id) >= 0; row.appendChild(el('span', 'grow', T(d.id)));
      if (have) row.appendChild(el('span', 'ty-have', T('have')));
      else { var b = btn('', T('buy', { n: d.price }), function () { var t = W.buy(load(TOWN), d.id, Date.now()); if (!t) return; town = t; store(TOWN, town); chime(); if (stage) { stage.decor(W.owned(town)); stage.wake(); } shop(); hud(); $('shopClose').focus(); }); b.disabled = W.balance(town) < d.price; b.dataset.id = d.id; row.appendChild(b); }
      box.appendChild(row);
    });
  }
  function map() {
    var box = $('mapList'); box.textContent = '';
    C.TRACKS.filter(function (t) { return t.lang === view.lang; }).forEach(function (t) {
      var row = el('section', 'ty-line'), stops = el('div', 'ty-stops'); stops.setAttribute('data-i18n-skip', ''); row.dataset.track = t.id; row.appendChild(el('h3', null, trackName(t)));
      t.lessons.forEach(function (l, i) {
        var ok = W.passed(progress, t.id, i), can = C.isUnlocked(t, i, progress), here = scene === 'train' && line.id === t.id && line.i === i;
        var b = btn('ty-stop' + (ok ? ' on' : ''), String(i + 1), function () { $('mapDlg').close(); lesson(t.id, i, true); }); b.disabled = !can; if (here) b.setAttribute('aria-current', 'true');
        var name = lessonName(t.id, i) + (ok ? ' · ' + T('passed') : can ? '' : ' · ' + T('locked')); b.setAttribute('aria-label', name); b.title = name; stops.appendChild(b);
      });
      row.appendChild(stops); box.appendChild(row);
    });
  }
  function marks() {
    $('fingerColorToggle').checked = C.getFingerColorsOn(); $('soundToggle').checked = !view.mute; $('kbToggle').checked = kbOn();
    [['practice', view.lang], ['uiLang', ui()]].forEach(function (x) { $(x[0]).querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === x[1])); }); });
  }

  /* ── ต่อสาย ── */
  var input = $('hiddenInput'), seen = '', vv = root.visualViewport;
  if (touch) input.inputMode = 'text';
  var calm = root.matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.querySelector('dialog[open]')) return;
    var on = e.target.closest && e.target.closest('button,a'); if (on && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === 'Enter' && run && run.res) { e.preventDefault(); if ($('nextBtn').hidden) retry(); else next(); return; }
    if (e.key && e.key.length === 1) {
      if (touch && !hard && document.activeElement !== input) { hard = true; kbShow(); aim(); startBtn(); } // ไม่ได้เปิดคีย์บอร์ดจอแต่มีคนกดแป้น = คีย์บอร์ดจริง
      e.preventDefault(); if (!e.repeat) press(e.key);
    }
  });
  /* คีย์บอร์ดจอของ Android ไม่บอก event.key และส่งคำที่กำลังประกอบซ้ำทั้งก้อน: นับเฉพาะตัวที่เพิ่มจากครั้งก่อน */
  var PLAIN = { '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-' }; // iOS เปลี่ยนเครื่องหมายให้เอง
  input.addEventListener('input', function (e) {
    var v = input.value, i = 0; while (i < seen.length && seen[i] === v[i]) i++;
    if (e.isComposing) seen = v; else input.value = seen = '';
    v.slice(i).split('').forEach(function (c) { press(run && run.text[run.pos] !== c && PLAIN[c] || c); });
  });
  input.addEventListener('compositionend', function () { input.value = seen = ''; });
  ['focus', 'blur'].forEach(function (k) { input.addEventListener(k, startBtn); });
  $('startBtn').addEventListener('click', openKb); $('practiceText').addEventListener('click', openKb);
  $('play').addEventListener('mousedown', function (e) { if (touch && e.target.closest('.btn')) e.preventDefault(); }); // แตะปุ่มแล้วคีย์บอร์ดไม่หุบ
  /* คีย์บอร์ดจอ iOS ทับหน้าโดยไม่ย่อหน้า: ย่อให้พอดีส่วนที่เห็น */
  function fit() { var on = touch && vv.scale < 1.05 && document.activeElement === input && root.innerHeight - vv.height > 120, p = $('typingRoot'); document.body.classList.toggle('kb', on); p.style.height = on ? vv.height + 'px' : ''; p.style.flex = on ? 'none' : ''; if (on) root.scrollTo(0, 0); }
  if (vv) { vv.addEventListener('resize', fit); input.addEventListener('blur', function () { setTimeout(fit, 50); }); }
  kb.addEventListener('pointerdown', function (e) { var b = e.target.closest('.tt-key'); if (!b || b.dataset.shift) return; e.preventDefault(); press(b.dataset.space ? ' ' : b.dataset.ch); });
  document.addEventListener('click', function (e) { if (e.detail && !document.querySelector('dialog[open]') && e.target.closest('.btn')) focusPlay(); }); // กดด้วยเมาส์/นิ้วแล้วพิมพ์ต่อได้เลย
  document.querySelectorAll('dialog').forEach(function (d) { d.addEventListener('close', focusPlay); });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
  $('back').addEventListener('click', function () { go('town'); });
  $('act').addEventListener('click', function () { ({ shop: dialog('shopDlg'), stations: dialog('mapDlg'), sprint: function () { sprint(); openKb(); }, stop: function () { combo = 0; newWord(); } })[this.dataset.do](); });
  $('settings').addEventListener('click', dialog('setDlg'));
  $('castBtn').addEventListener('click', function () { $('setDlg').close(); go('cast'); });
  $('nextBtn').addEventListener('click', function () { next(); openKb(); }); $('retryBtn').addEventListener('click', function () { retry(); openKb(); });
  $('practice').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || b.dataset.v === view.lang) return; setView('lang', b.dataset.v); view.track = null; prev = {}; marks(); drawKeys(); open(scene); });
  $('uiLang').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) root.OME_LANG.set(b.dataset.v); });
  $('fingerColorToggle').addEventListener('change', function () { C.setFingerColorsOn(this.checked); drawKeys(); aim(); });
  $('soundToggle').addEventListener('change', function () { setView('mute', !this.checked); });
  $('kbToggle').addEventListener('change', function () { setView('kb', this.checked); kbShow(); aim(); startBtn(); });
  root.addEventListener('hashchange', function () { var k = location.hash.slice(1) || 'town'; if (SCENES.indexOf(k) >= 0 && k !== scene) open(k); });
  root.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  root.TanotData.onChange(function (list) { // ข้อมูลจากเครื่องอื่นเข้ามา
    if (![KEYS, TOWN, 'tanot:typing:progress'].some(function (k) { return list.indexOf(k) >= 0; })) return;
    var mine = {}; Object.keys(dirty).forEach(function (c) { mine[c] = keys[c]; }); progress = C.loadProgress(); readKeys(); Object.assign(keys, mine); town = load(TOWN);
    if (scene === 'town') { plots(); if (stage) stage.decor(W.owned(town)); aim(); } hud();
  });
  root.OME_PAGE_LIVE_LANG = true; root.OME_LANG.onChange(relabel);

  relabel(); marks(); drawKeys();
  var first = location.hash.slice(1); first = SCENES.indexOf(first) >= 0 ? first : 'town';
  open(first);
  Promise.all([import('./typing-3d.js'), document.fonts ? Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 2500); })]) : 0]).then(function (m) {
    stage = root.TypingStage = m[0].create($('view')); stage.onTap = function () { beep(660, .12); }; $('view').classList.add('on');
    var busy = run && run.t0; if (!busy) open(scene); else { stage.decor(W.owned(town)); plots(); if (scene === 'train') stage.station(lessonName(), (run.text.length - run.pos) * 1.5, true); if (scene === 'market') stage.guest(guests++); stage.go(scene, tags()); aim(); }
  }).catch(function (e) { if (!/webgl2|software gl/.test(e && e.message)) console.error(e); $('no3d').hidden = false; $('view').classList.add('flat'); });
})(window);
