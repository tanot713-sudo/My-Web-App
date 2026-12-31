/* sports.js — หน้ากีฬา: รายการกีฬา, บทเรียนเป็นคลิป 3 มิติ, เกมตามกติกาจริง
   เนื้อหา: sports-data.js (TRACKS) · จอคลิป/เกม: sport-view.js (โหลดเมื่อเปิดกีฬา) · กติกา: sport-rules.js · กฎ: docs/rules/sports.md
   ที่อยู่: #football = บทที่ค้างอยู่ · #football/3 = บทที่ 3 · #football/play = เกม */
'use strict';

function getUILang() { return OME_LANG.get() === 'en' ? 'en' : 'th'; }
function pick(o) { return o ? (getUILang() === 'en' ? o.en : o.th) : ''; }
var I18N = {
  th: { pageTitle: 'เรียนกีฬา', crumbResp: 'งานที่รับผิดชอบ', markReadBtn: 'เข้าใจแล้ว', playGame: 'เล่นเกม', restart: 'เริ่มใหม่', exit: 'ออกจากเกม', back: 'กลับไปรายการกีฬา',
    play: 'เล่น', pause: 'หยุด', seek: 'ตำแหน่งในคลิป', rate: 'ความเร็ว', soundOn: 'เปิดเสียง', soundOff: 'ปิดเสียง', max: 'ขยายเต็มจอ', min: 'ย่อจอ', replay: 'ดูซ้ำ', next: 'ต่อไป: {x}', fullText: 'อ่านฉบับเต็ม', trackDone: 'ดูครบทุกบทของ{x}แล้ว', wins: 'ชนะ {n}',
    lv: ['ง่าย', 'กลาง', 'ยาก'], level: 'ระดับ', who: 'นักกีฬา', male: 'ชาย', female: 'หญิง', start: 'เริ่ม', resume: 'เล่นต่อ', paused: 'หยุดพัก', say: 'ฟังคำอธิบาย', won: 'ชนะ', lost: 'แพ้', draw: 'เสมอ', again: 'เล่นอีกครั้ง', clips: 'กลับไปดูคลิป', loading: 'กำลังโหลด', noGl: 'เครื่องนี้เปิดภาพ 3 มิติไม่ได้ อ่านฉบับเต็มได้ด้านล่าง' },
  en: { pageTitle: 'Sports', crumbResp: 'Responsibilities', markReadBtn: 'Got it', playGame: 'Play the game', restart: 'Restart', exit: 'Leave game', back: 'Back to all sports',
    play: 'Play', pause: 'Pause', seek: 'Position in clip', rate: 'Speed', soundOn: 'Sound on', soundOff: 'Mute', max: 'Full screen', min: 'Exit full screen', replay: 'Watch again', next: 'Next: {x}', fullText: 'Read the full text', trackDone: 'All {x} lessons watched', wins: '{n} won',
    lv: ['Easy', 'Medium', 'Hard'], level: 'Level', who: 'Athlete', male: 'Men', female: 'Women', start: 'Start', resume: 'Resume', paused: 'Paused', say: 'Listen to the instructions', won: 'You win', lost: 'You lose', draw: 'Draw', again: 'Play again', clips: 'Back to clips', loading: 'Loading', noGl: 'This device cannot show 3D. The full text is below' }
};
function t(k, v) { var s = I18N[getUILang()][k]; if (v) Object.keys(v).forEach(function (n) { s = s.replace('{' + n + '}', v[n]); }); return s; }

/* ── ความคืบหน้า / XP / สตรีค / เหรียญ: คีย์และรูปแบบเดิมทุกตัว (แถบเลเวลถูกเจ้าของสั่งซ่อน จึงเก็บอย่างเดียว ไม่แสดง) ── */
function progressKey(trackId, itemIndex) { return trackId + '::' + itemIndex; }
function loadProgress() { try { return JSON.parse(localStorage.getItem('tanot:sports:progress')) || {}; } catch (e) { return {}; } }
function saveProgress(p) { try { localStorage.setItem('tanot:sports:progress', JSON.stringify(p)); } catch (e) {} }
function trackCompleted(track, progress) {
  return track.items.every(function (it, i) { return !!progress[progressKey(track.id, i)]; });
}
function allTracksCompleted(progress) { return TRACKS.every(function (tr) { return trackCompleted(tr, progress); }); }

var XP_KEY = 'tanot:sports:xp';
var STREAK_KEY = 'tanot:sports:streak';
var BADGES_KEY = 'tanot:sports:badges';
var XP_PER_EXERCISE = 20;
var XP_PER_TRACK_BONUS = 50;

function loadXp() { try { return parseInt(localStorage.getItem(XP_KEY), 10) || 0; } catch (e) { return 0; } }
function saveXp(xp) { try { localStorage.setItem(XP_KEY, String(xp)); } catch (e) {} }

function todayStr() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function dateStrOffset(days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function loadStreak() { try { return JSON.parse(localStorage.getItem(STREAK_KEY)) || { count: 0, lastDate: '' }; } catch (e) { return { count: 0, lastDate: '' }; } }
function saveStreak(s) { try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch (e) {} }
function bumpStreak() {
  var s = loadStreak();
  var today = todayStr();
  if (s.lastDate === today) return s;
  s.count = (s.lastDate === dateStrOffset(-1)) ? s.count + 1 : 1;
  s.lastDate = today;
  saveStreak(s);
  return s;
}

function loadBadges() { try { return JSON.parse(localStorage.getItem(BADGES_KEY)) || []; } catch (e) { return []; } }
function saveBadges(b) { try { localStorage.setItem(BADGES_KEY, JSON.stringify(b)); } catch (e) {} }

function checkAwardBadges(progress, streak) {
  var earned = loadBadges();
  var newly = [];
  function award(id) { if (earned.indexOf(id) === -1) { earned.push(id); newly.push(id); } }
  award('first-pass');
  TRACKS.forEach(function (tr) { if (trackCompleted(tr, progress)) award('track-' + tr.id); });
  if (streak.count >= 3) award('streak-3');
  if (streak.count >= 7) award('streak-7');
  if (allTracksCompleted(progress)) award('all-tracks');
  if (newly.length) saveBadges(earned);
  return newly;
}

/* ให้รางวัลเฉพาะตอนผ่านครั้งแรกของแต่ละบท กันฟาร์ม XP */
function passItem(track, i) {
  var progress = loadProgress(), key = progressKey(track.id, i); if (progress[key]) return false; progress[key] = true; saveProgress(progress);
  var done = trackCompleted(track, progress), xp = XP_PER_EXERCISE + (done ? XP_PER_TRACK_BONUS : 0); if (window.LearnCore) window.LearnCore.award('sports', xp); saveXp(loadXp() + xp); checkAwardBadges(progress, bumpStreak()); if (done) toast(t('trackDone', { x: pick(track.group) })); return true;
}
var BEST_KEY = 'tanot:sports:best', MUTE_KEY = 'tanot:sports:mute', WHO_KEY = 'tanot:sports:who', XP_PER_GAME = 15;
function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; } }
function saveBest(b) { try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) {} }
function whoPick() { try { return localStorage.getItem(WHO_KEY) || ''; } catch (e) { return ''; } }
function muted() { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; } }
/** จบเกม: นับผล + XP วันละครั้งต่อกีฬา */
function saveGame(id, r, lv) { var b = loadBest(), o = b[id] || { n: 0, w: 0 }; o.n++; if (r.win) { o.w++; o.line = r.line; } o.lv = lv; if (o.d !== todayStr()) { o.d = todayStr(); if (window.LearnCore) window.LearnCore.award('sports', XP_PER_GAME); } b[id] = o; saveBest(b); }
function toast(msg) { var w = document.getElementById('toastWrap'), e = document.createElement('div'); e.className = 'sp-toast'; e.textContent = msg; w.appendChild(e); setTimeout(function () { e.remove(); }, 2600); }

(function () {
  var $ = function (id) { return document.getElementById(id); }, sid = function (tr) { return tr.id.replace(/-basics$/, ''); }, trackOf = function (id) { return TRACKS.filter(function (x) { return sid(x) === id; })[0]; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }, icon = function (n) { return '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + n + '"/></svg>'; };
  var cur = null, idx = 0, view = null, loading = null, noGl = false, level = 0, len = 0, inGame = false, seq = 0, opener = null;
  function label(b, name, ic) { b.innerHTML = icon(ic); b.setAttribute('aria-label', t(name)); b.title = t(name); }
  function nextIdx(tr) { var p = loadProgress(); for (var i = 0; i < tr.items.length; i++) if (!p[progressKey(tr.id, i)]) return i; return 0; }
  function mmss(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  /* ── รายการกีฬา ── */
  function renderHub() {
    var p = loadProgress(), best = loadBest(), cnt = function (tr) { return tr.items.filter(function (x, i) { return p[progressKey(tr.id, i)]; }).length; }, list = TRACKS.slice(), k = list.findIndex(function (tr) { var n = cnt(tr); return n > 0 && n < tr.items.length; }); if (k > 0) list.unshift(list.splice(k, 1)[0]);
    $('hub').innerHTML = list.map(function (tr, n) {
      var id = sid(tr), c = cnt(tr), w = (best[id] || {}).w; return '<li><a class="sp-card" href="#' + id + '" data-sport="' + id + '"><img src="assets/sports/' + id + '.webp" alt="" width="800" height="600"' + (n > 5 ? ' loading="lazy"' : '') + '>' + (w ? '<span class="sp-win">' + esc(t('wins', { n: w })) + '</span>' : '') +
        '<span class="sp-card-t"><b>' + esc(pick(tr.group)) + '</b>' + (c ? '<span class="sp-bar" role="img" aria-label="' + c + '/' + tr.items.length + '">' + tr.items.map(function (x, i) { return '<i' + (p[progressKey(tr.id, i)] ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' : '') + '</span></a></li>';
    }).join('');
  }

  /* ── หน้ากีฬา ── */
  function renderSteps() {
    var p = loadProgress(); $('steps').innerHTML = cur.items.map(function (it, i) { var ok = p[progressKey(cur.id, i)]; return '<li><button type="button" class="btn ghost sp-step" data-i="' + i + '"' + (i === idx ? ' aria-current="true"' : '') + '><span class="n">' + (ok ? icon('circle-check') : i + 1) + '</span><span>' + esc(pick(it.heading)) + '</span></button></li>'; }).join('');
  }
  function renderText() { var it = cur.items[idx]; $('fullTitle').textContent = t('fullText'); $('fullBody').innerHTML = '<h2>' + esc(pick(it.heading)) + '</h2>' + pick(it.body).map(function (x) { return '<p>' + x + '</p>'; }).join(''); $('readBtn').hidden = !noGl; }
  function mid(kind) {
    var m = $('mid'), last = idx === cur.items.length - 1; m.hidden = !kind; if (!kind) { m.innerHTML = ''; return; }
    if (kind === 'load') m.innerHTML = '<span class="spinner" role="status" aria-label="' + t('loading') + '"></span>'; else if (kind === 'gl') m.innerHTML = '<p style="padding:0 20px;text-align:center">' + esc(t('noGl')) + '</p>';
    else if (kind === 'play') m.innerHTML = '<button type="button" class="btn primary sp-big" data-do="play" aria-label="' + t('play') + '">' + icon('play') + '</button>';
    else m.innerHTML = '<button type="button" class="btn" data-do="replay">' + icon('rotate-ccw') + '<span>' + esc(t('replay')) + '</span></button>' + (last ? '<button type="button" class="btn primary" data-do="game">' + icon('gamepad-2') + '<span>' + esc(t('playGame')) + '</span></button>' : '<button type="button" class="btn primary" data-do="next"><span>' + esc(t('next', { x: pick(cur.items[idx + 1].heading) })) + '</span></button>');
  }
  function ctl(playing) { label($('cPlay'), playing ? 'pause' : 'play', playing ? 'pause' : 'play'); $('cSeek').setAttribute('aria-label', t('seek')); $('cRate').setAttribute('aria-label', t('rate')); label($('cMute'), muted() ? 'soundOn' : 'soundOff', muted() ? 'volume-x' : 'volume-2'); var mx = $('screenWrap').classList.contains('max'); label($('cMax'), mx ? 'min' : 'max', mx ? 'x' : 'maximize'); }
  function getView() {
    if (view) return Promise.resolve(view); if (!loading) loading = import('./sport-view.js').then(function (m) {
      m.CLIPS && (window.__spUnlock = m.unlock); view = new m.View({ screen: $('screen'), gameBox: $('game'), hud: $('hud'), mute: muted,
        onTime: function (s, l) { $('cSeek').value = Math.round(s / l * 1000); $('cTime').textContent = mmss(s) + ' / ' + mmss(l); }, onCap: function (x) { if ($('cap').textContent !== x) $('cap').textContent = x; },
        onState: function (p) { ctl(p); if (p) mid(null); }, onEnd: function () { passItem(cur, idx); renderSteps(); mid('end'); } });
      return view;
    }); return loading;
  }
  function ready(v) { var tr = cur; return v.ready(sid(tr), whoPick()).then(function (g) { if (cur === tr) $('who').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.w === g)); }); return v; }); }
  function openClip(i, auto, at) {
    idx = i; renderSteps(); renderText(); $('poster').src = 'assets/sports/' + sid(cur) + '.webp'; if (noGl) { mid('gl'); return; } if (!view) mid('load'); var my = ++seq;
    getView().then(function (v) { return my === seq && cur ? ready(v) : v; }).then(function (v) { if (my !== seq || !cur || inGame) return; len = v.load(sid(cur), idx, getUILang()); if (at) v.seek(at); $('screen').classList.add('ready'); ctl(false); if (auto) v.play(true); else mid('play'); }).catch(function (e) { console.warn('sport-view', e && e.message); noGl = true; loading = null; $('ctl').hidden = true; $('who').hidden = true; $('playBtn').hidden = true; if (cur) { mid('gl'); $('fullText').open = true; renderText(); } });
  }
  function goto(i, auto) { history.replaceState(null, '', '#' + sid(cur) + '/' + (i + 1)); openClip(i, auto); }

  /* ── เกม ── */
  function panel(kind, r) {
    var g = $('gPanel'); hush(); g.hidden = !kind; $('gPause').hidden = $('gSay').hidden = !!kind; $('gSay').setAttribute('aria-label', t('say')); $('hud').hidden = kind === 'start'; if (!kind) return; g.dataset.kind = kind; label($('gPause'), 'pause', 'pause');
    $('gTitle').textContent = kind === 'start' ? pick(cur.group) : kind === 'pause' ? t('paused') : r.win === null ? t('draw') : r.win ? t('won') : t('lost'); $('gRes').textContent = r ? r.line : ''; $('gWhy').textContent = r && r.last !== $('gTitle').textContent && r.last !== r.line ? r.last : '';
    $('gLv').hidden = kind === 'pause'; $('gLv').setAttribute('aria-label', t('level')); $('gLv').innerHTML = t('lv').map(function (n, i) { return '<button type="button" class="btn" data-lv="' + i + '" aria-pressed="' + (i === level) + '">' + esc(n) + '</button>'; }).join('');
    $('gGo').textContent = t(kind === 'start' ? 'start' : kind === 'pause' ? 'resume' : 'again'); $('gGo').disabled = false; $('gAgain').hidden = kind !== 'pause'; $('gExit').textContent = t(kind === 'pause' ? 'exit' : 'clips'); $('gMute').innerHTML = icon(muted() ? 'volume-x' : 'volume-2') + '<span>' + esc(t(muted() ? 'soundOn' : 'soundOff')) + '</span>'; $('gGo').focus({ preventScroll: true });
  }
  function openGame() {
    inGame = true; seq++; opener = document.activeElement; var id = sid(cur); level = (loadBest()[id] || {}).lv || 0; $('game').style.backgroundImage = 'url(assets/sports/' + id + '.webp)'; $('game').hidden = false; document.documentElement.style.overflow = 'hidden'; $('sportsRoot').inert = true; panel('start'); if (view) { view.play(false); view.stop(); }
    getView().catch(function () { closeGame(); });
  }
  function startGame() {
    var my = ++seq; $('gGo').disabled = true; if (window.__spUnlock) window.__spUnlock(); getView().then(ready).then(function (v) { if (my !== seq || !inGame) return; return v.start(sid(cur), level, getUILang(), function (r) { if (!inGame) return; saveGame(sid(cur), r, level); panel('end', r); }); }).then(function () { if (my !== seq || !inGame) return; panel(null); if (document.activeElement) document.activeElement.blur(); });
  }
  /* ── ฟังคำอธิบาย: เสียงของเครื่อง พูดช้า เว้นช่วงระหว่างวลี · เครื่องที่ไม่มีเสียงภาษานั้นขึ้นข้อความแทน ── */
  var talk = 0;
  function hush() { talk++; $('gSay').setAttribute('aria-pressed', 'false'); if (window.speechSynthesis) speechSynthesis.cancel(); }
  function say() {
    var on = $('gSay').getAttribute('aria-pressed') === 'true', g = view && view.game; hush(); if (on || !g || !g.hint) return;
    var S = window.speechSynthesis, en = getUILang() === 'en', my = talk, vs = S ? S.getVoices() : [], v = vs.filter(function (x) { return x.lang.slice(0, 2).toLowerCase() === (en ? 'en' : 'th'); })[0], begun = false;
    function text() { if (my !== talk) return; hush(); if (view && view.game === g) g.showTip(); }
    if (!S || !window.SpeechSynthesisUtterance || (vs.length && !v)) { text(); return; }
    var s = g.hint.replace(/ = /g, en ? ' means ' : ' คือ ').replace(/(\d) m\b/g, '$1 meters').replace(/([ก-๙]) (?=[ก-๙])/g, '$1, '), u = new SpeechSynthesisUtterance(s);
    u.lang = en ? 'en-US' : 'th-TH'; if (v) u.voice = v; u.rate = .8; u.onstart = function () { begun = true; }; u.onend = function () { if (my === talk) hush(); }; u.onerror = text;
    $('gSay').setAttribute('aria-pressed', 'true'); S.speak(u); setTimeout(function () { if (!begun) text(); }, 3000);
  }
  function pause() { if (!inGame || !view || !view.game || !$('gPanel').hidden) return; view.pause(true); panel('pause'); }
  function closeGame() { hush(); inGame = false; seq++; if (view) view.quit(); $('game').hidden = true; document.documentElement.style.overflow = ''; $('sportsRoot').inert = false; if (opener && opener.focus) opener.focus({ preventScroll: true }); }
  function leaveGame() { if (history.state && history.state.g) history.back(); else location.replace('#' + sid(cur)); }

  /* ── เส้นทาง ── */
  function route() {
    var h = location.hash.slice(1).split('/'), tr = trackOf(h[0]); if (inGame && !(tr === cur && h[1] === 'play')) closeGame(); setMax(false);
    if (!tr) { cur = null; seq++; if (view) view.stop(); $('sportView').hidden = true; $('hubView').hidden = false; document.title = t('pageTitle') + ' | Tanot'; renderHub(); return; }
    var fresh = cur !== tr; cur = tr; $('hubView').hidden = true; $('sportView').hidden = false; $('sportName').textContent = pick(tr.group); $('backBtn').setAttribute('aria-label', t('back')); $('who').setAttribute('aria-label', t('who')); document.title = pick(tr.group) + ' | Tanot'; if (fresh) window.scrollTo(0, 0);
    if (h[1] === 'play') { idx = nextIdx(tr); renderSteps(); renderText(); $('poster').src = 'assets/sports/' + h[0] + '.webp'; if (!noGl) openGame(); return; }
    var n = parseInt(h[1], 10); openClip(n >= 1 && n <= tr.items.length ? n - 1 : nextIdx(tr), false);
  }
  function setMax(on) { $('screenWrap').classList.toggle('max', on); document.documentElement.style.overflow = on ? 'hidden' : ''; if (view) view.dirty = true; ctl(!!(view && view.playing)); }
  function toggleMute() { try { localStorage.setItem(MUTE_KEY, muted() ? '0' : '1'); } catch (e) {} }

  $('steps').addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) { goto(+b.dataset.i, true); } });
  $('who').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (!b || b.getAttribute('aria-pressed') === 'true') return; try { localStorage.setItem(WHO_KEY, b.dataset.w); } catch (x) {} var on = view && view.clip, p = on && view.playing; if (p) view.play(false); openClip(idx, p, on ? view.t : 0); });
  $('mid').addEventListener('click', function (e) { var b = e.target.closest('[data-do]'), k = b && b.dataset.do; if (!k) return; if (window.__spUnlock && !muted()) window.__spUnlock(); if (k === 'next') goto(idx + 1, true); else if (k === 'game') $('playBtn').click(); else view.play(true); });
  $('screen').addEventListener('click', function (e) { if (e.target.closest('button') || !view || !view.clip) return; if (view.playing) { view.play(false); } else if ($('mid').hidden || $('mid').querySelector('[data-do="play"]')) view.play(true); });
  $('cPlay').addEventListener('click', function () { if (view) view.play(!view.playing); });
  $('cSeek').addEventListener('input', function () { if (view && view.clip) { mid(null); view.seek(this.value / 1000 * len); } });
  $('cRate').addEventListener('click', function () { if (!view) return; view.rate = view.rate === 1 ? .5 : 1; this.textContent = view.rate + '×'; });
  $('cMute').addEventListener('click', function () { toggleMute(); ctl(!!(view && view.playing)); });
  $('cMax').addEventListener('click', function () { setMax(!$('screenWrap').classList.contains('max')); });
  $('readBtn').addEventListener('click', function () { passItem(cur, idx); goto(Math.min(idx + 1, cur.items.length - 1), false); });
  $('playBtn').addEventListener('click', function () { setMax(false); history.pushState({ g: 1 }, '', '#' + sid(cur) + '/play'); route(); });
  $('gLv').addEventListener('click', function (e) { var b = e.target.closest('[data-lv]'); if (!b) return; level = +b.dataset.lv; this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); });
  $('gGo').addEventListener('click', function () { if ($('gPanel').dataset.kind === 'pause') { panel(null); view.pause(false); this.blur(); } else startGame(); });
  $('gAgain').addEventListener('click', startGame); $('gExit').addEventListener('click', leaveGame); $('gPause').addEventListener('click', pause); $('gSay').addEventListener('click', function () { this.blur(); say(); });
  $('gMute').addEventListener('click', function () { toggleMute(); this.innerHTML = icon(muted() ? 'volume-x' : 'volume-2') + '<span>' + esc(t(muted() ? 'soundOn' : 'soundOff')) + '</span>'; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (inGame) { if ($('gPanel').hidden) pause(); else if ($('gPanel').dataset.kind === 'pause') $('gGo').click(); } else setMax(false); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { pause(); if (view && view.playing) { view.play(false); } } });
  window.addEventListener('hashchange', route);

  function applyLang() {
    document.querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i18n')); }); if (!inGame) route(); if (window.SportsLog) window.SportsLog.render();
  }
  window.OME_PAGE_LIVE_LANG = true; OME_LANG.onChange(applyLang); applyLang();
})();
