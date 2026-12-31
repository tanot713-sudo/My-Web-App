/* music-make.js — หน้าแต่งเพลงของ music.html (#make): แตะเครื่อง 3D = เขียนโน้ต · กฎ: docs/rules/music.md
   ตรรกะ/รูปแบบข้อมูล = music-song.js · เสียง = music-sound.js · maker(g): g = ของที่ยืมจาก music-game.js */
import * as S from './music-sound.js';
const N = window.MusicSong, SONGS = 'tanot:music:songs';
/* เส้นจากฟอนต์ Noto Music (SIL OFL 1.1) ขนาด 64: คืนเสียงเดิม หยุดตัวดำ หยุดเขบ็ต */
const NATURAL = 'M14.5 -20.2V14.1H12.5V0.6L3.2 2.9V-31.1H5.3V-17.9ZM12.6 -5.4V-13.6L5.2 -11.7V-3.6Z';
const REST4 = 'M9.4 -56.2 19.6 -43.7Q16.4 -39.9 14.7 -37.2Q13 -34.4 13 -31.6Q13 -29.2 14.5 -26.7Q16.1 -24.1 19.4 -20.1L18.4 -18.7Q15.6 -20.5 13.1 -20.5Q11.3 -20.5 10.4 -19.3Q9.5 -18.1 9.5 -16.4Q9.5 -14.4 10.4 -12.6Q11.3 -10.8 12.7 -9.1L11.9 -7.9Q7.5 -11.1 5.4 -13.7Q3.3 -16.3 3.3 -19.4Q3.3 -22.1 5 -23.4Q6.7 -24.7 9.2 -24.7Q11.1 -24.7 14.1 -23.2V-23.4L4.3 -36.5Q10.8 -42.2 10.8 -47.1Q10.8 -51 6.7 -56.2Z';
const REST8 = 'M9.9 -17.2 16.1 -39Q14.7 -37.8 13 -37.2Q11.3 -36.7 9.7 -36.7Q6.9 -36.7 5.1 -38.2Q3.2 -39.7 3.2 -42.4Q3.2 -44.2 4.5 -45.5Q5.8 -46.7 7.7 -46.7Q9.6 -46.7 10.8 -45.5Q12 -44.4 12 -42.4Q12 -41 11.3 -39.9Q11.3 -39.5 12.1 -39.5Q15.6 -39.5 18.8 -45H20L12.2 -17.2Z';

export function maker(g) {
  const { $, T, num } = g; let song = N.blank('piano'), sel = -1, len = 1, now = -1, xs = [], pan = 0, wide = 0, playing = false, busy = false, zoom = 1;
  const raw = () => { try { const v = JSON.parse(localStorage.getItem(SONGS)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const all = () => raw().filter(N.good).sort((a, b) => (+b.at || 0) - (+a.at || 0)), thai = () => N.thai(song.kind), d = () => N.lens(song.kind)[len];
  const put = (list) => { try { localStorage.setItem(SONGS, JSON.stringify(list)); return true; } catch (e) { window.tanotToast(T('full'), 'err'); return false; } };
  /* เก็บทุกครั้งที่แก้ · เพลงเปล่าที่ยังไม่เคยเขียนไม่ถูกเก็บ */
  function save() {
    if (!song.id) { if (!song.notes.length) return; const t = Date.now(); song.id = t.toString(36) + Math.random().toString(36).slice(2, 6); if (!song.name) { const used = raw().map((q) => q && q.name); let i = 1; while (used.includes(T('songN', { n: i }))) i++; song.name = T('songN', { n: i }); } }
    song.at = Date.now(); put(N.save(raw(), song));
  }
  function enter(kind, fresh) { const old = fresh ? null : all().find((q) => q.kind === kind); song = old ? N.open(old) : N.blank(kind); sel = now = -1; pan = 0; }

  /* ── กระดาษ ── */
  const rest = (dur, X) => (dur >= 2 ? `<path class="stem wide" d="M${X - 9} 52.5h18"/>` : `<path class="mu-acc" transform="translate(${X - 10} 84) scale(.875)" d="${dur === .5 ? REST8 : REST4}"/>`) + (dur === 1.5 ? `<circle cx="${X + 15}" cy="52" r="2.6"/>` : '');
  function staff() {
    const notes = N.layout(song), short = innerHeight <= 480, cur = (X, a, b) => `<path class="mu-head" id="cur" d="M${X} ${a}V${b}"/>`; let out = '', svg; xs = []; zoom = short ? .8 : 1;
    if (thai()) {
      const C = g.CELL, last = notes[notes.length - 1], end = last ? last.at + 1 : 0, rooms = Math.floor(end / 4) + 1, at = (k) => 14 + k * C + C / 2, on = new Set(notes.filter((n) => n.m).map((n) => n.at));
      for (let i = 0; i < rooms; i++) out += g.room(14 + i * 4 * C, 4 * C, i % 2);
      notes.forEach((n, i) => { const X = at(n.at); xs.push(X); out += `<g class="mu-n" id="n${i}">${n.m ? g.letter(n.m, X, 73) : `<path class="stem" d="M${X - 5} 62h10"/>`}</g>`; on.add(n.at); });
      for (let k = 0; k < rooms * 4; k++) if (!on.has(k)) out += `<path class="mu-rest" d="M${at(k) - 5} 62h10"/>`;
      wide = 28 + rooms * 4 * C; if (sel < 0) out += cur(14 + end * C + 2, 26, 98); xs.push(14 + end * C); svg = `<g id="roll">${out}</g>`;
    } else {
      let X = 84; notes.forEach((n, i) => { if (n.x) X += 10; xs.push(X); out += `<g class="mu-n" id="n${i}">${n.m ? g.glyph(n.s, n.d, X) + (n.x ? `<path class="mu-acc" transform="translate(${X - 30} ${84 - n.s * 7 + 7.2}) scale(.875)" d="${n.x === '#' ? g.SHARP : NATURAL}"/>` : '') : rest(n.d, X)}</g>`; X += 34 + n.d * 14; if ((n.at + n.d) % 4 === 0) { out += `<path class="mu-line" d="M${X - 20} 28V84"/>`; X += 6; } });
      wide = X + 40; if (sel < 0) out += cur(X - 6, 20, 92); xs.push(X);
      svg = `<g transform="translate(0 16)">${g.five(9000 + wide, 28)}<g id="roll">${out}</g><rect class="mu-mask" y="-16" width="58" height="140"/>${g.five(58, 28)}<path class="mu-clef" transform="translate(8 86)" d="${g.CLEF}"/></g>`;
    }
    $('staff').innerHTML = `<svg height="${(thai() ? 124 : 134) * zoom}" width="100%" aria-hidden="true"><g transform="scale(${zoom})">${svg}</g></svg>`; mark(true);
  }
  const room = () => $('staff').clientWidth / (matchMedia('(max-height:480px) and (orientation:landscape)').matches ? .74 : 1); // แผ่นโน้ตย่อบนมือถือนอน (zoom ใน music.html)
  function slide(x) { const w = room() / zoom; pan = Math.min(0, Math.max(Math.min(0, w - wide), x)); $('roll').style.transform = `translateX(${pan}px)`; }
  function mark(jump) {
    const i = now >= 0 ? now : sel; song.notes.forEach((n, k) => $('n' + k).classList.toggle('now', k === i)); if ($('cur')) $('cur').toggleAttribute('hidden', playing);
    const w = room() / zoom, X = xs[i < 0 ? xs.length - 1 : i]; if (jump === true || X + pan > w - 50 || X + pan < 80) slide(w * .6 - X); else slide(pan);
  }
  /* แตะโน้ต = เลือก (แตะซ้ำ/ที่ว่าง = เลิกเลือก) · ลาก = เลื่อนดู */
  let grab = null; const box = $('staff');
  box.addEventListener('pointerdown', (e) => { if (!g.on() || e.button > 0) return; e.preventDefault(); grab = { x: e.clientX, pan, far: false }; try { box.setPointerCapture(e.pointerId); } catch (_) { /* ปล่อยไปแล้ว */ } });
  box.addEventListener('pointermove', (e) => { if (!grab) return; const dx = e.clientX - grab.x; if (Math.abs(dx) > 6) grab.far = true; if (grab.far) slide(grab.pan + dx / zoom); });
  box.addEventListener('pointerup', (e) => { const q = grab; grab = null; if (!q || q.far) return; const x = (e.clientX - box.getBoundingClientRect().left) / zoom - pan; let best = -1; song.notes.forEach((n, i) => { if (Math.abs(xs[i] - x) < 24 && (best < 0 || Math.abs(xs[i] - x) < Math.abs(xs[best] - x))) best = i; }); choose(best === sel ? -1 : best); });
  box.addEventListener('pointercancel', () => { grab = null; });
  function choose(i) { stop(); sel = i; if (i >= 0) { len = Math.max(0, N.lens(song.kind).indexOf(song.notes[i][1])); if (song.notes[i][0]) g.sing(song.notes[i][0]); } const keep = pan; g.draw(); staff(); if (i >= 0) { slide(keep); mark(); } }

  /* ── แก้ ── */
  function write(m) { if (playing) stop(); if (m && !N.fits(song.kind, m)) return; if (!N.put(song, sel, m, d())) return window.tanotToast(T('songFull', { n: num(N.MAX) }), 'err'); changed(); }
  function changed() { save(); const keep = pan; staff(); if (sel >= 0) { slide(keep); mark(); } draw(); }
  function erase() { stop(); if (!song.notes.length) return; sel = N.del(song, sel); changed(); }
  function setLen(i) { len = i; if (sel >= 0) { song.notes[sel][1] = d(); changed(); } else draw(); }
  function step(k) { const n = song.notes.length; if (!n) return; choose(sel < 0 ? (k < 0 ? n - 1 : -1) : sel + k < 0 ? 0 : sel + k >= n ? -1 : sel + k); }

  /* ── เล่น ── */
  let offs = [], ids = [];
  function stop() { ids.forEach(clearTimeout); offs.forEach((f) => f(.05)); offs = []; ids = []; if (!playing) return; playing = false; now = -1; g.quiet(); if (g.on()) { staff(); draw(); } }
  function start() {
    if (playing) return stop(); if (!song.notes.length) return; g.quiet(); const s = N.score(song, g.pitch, g.band()), from = S.now() + .2; playing = true; draw(); s.ev.forEach((e) => { if (e.id) offs.push(S.play(e.kind, e.id, e.vol, e.pan, from + e.t, e.end && from + e.end)); if (e.i >= 0) ids.push(setTimeout(() => { now = e.i; mark(); if (e.m) g.show(e.m, song.notes[e.i][1] * N.unit(song)); }, 200 + e.t * 1000)); });
    ids.push(setTimeout(stop, 200 + s.len * 1000 + 300));
  }

  /* ── เพลงของฉัน ── */
  const dlg = $('songDlg'), icon = (n) => `<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-${n}"/></svg>`, esc = (t) => String(t).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  function sheet() {
    if (document.activeElement !== $('songName')) $('songName').value = song.name; $('songBpm').textContent = num(song.bpm); $('songOut').disabled = busy || !song.notes.length; $('songNew').disabled = !song.notes.length;
    $('songList').innerHTML = all().map((q) => `<div class="list-row${q.id === song.id ? ' on' : ''}" data-id="${esc(q.id)}"><button type="button" class="btn ghost mu-open-song" data-a="open"${q.id === song.id ? ' aria-current="true"' : ''}><span class="title">${esc(q.name || '—')}</span><span class="meta">${T(q.kind)}</span></button><button type="button" class="btn icon ghost" data-a="del" aria-label="${T('delN', { n: esc(q.name) })}">${icon('trash-2')}</button></div>`).join('');
  }
  $('songName').addEventListener('input', () => { song.name = $('songName').value.trim().slice(0, 80); if (song.id) save(); }); $('songName').addEventListener('change', sheet);
  const tempo = (k) => { song.bpm = Math.max(40, Math.min(200, song.bpm + k)); if (song.id) save(); sheet(); }; $('songSlow').addEventListener('click', () => tempo(-5)); $('songFast').addEventListener('click', () => tempo(5));
  const show = (s) => { song = s; sel = now = -1; g.setKind(song.kind); staff(); draw(); };
  $('songNew').addEventListener('click', () => { dlg.close(); show(N.blank(song.kind)); });
  $('songList').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const id = b.closest('[data-id]').dataset.id, q = all().find((o) => o.id === id); if (!q) return sheet();
    if (b.dataset.a === 'open') { dlg.close(); return show(N.open(q)); }
    if (!await window.tanotConfirmDelete(q.name)) return; if (!put(raw().filter((o) => !o || o.id !== id))) return; if (song.id === id) show(N.blank(song.kind)); sheet();
  });
  $('songOut').addEventListener('click', async () => {
    S.unlock(); busy = true; sheet(); const s = N.score(song, g.pitch, g.band()), name = (song.name || T('title')).replace(/[\\/:*?"<>|]/g, ' ') + '.wav';
    try {
      const file = new File([N.wav(await S.render(s.ev, s.len + 1.5), S.RATE)], name, { type: 'audio/wav' }); let sent = false;
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); sent = true; } catch (e) { sent = e.name === 'AbortError'; } } // กดยกเลิกเอง = ไม่ดาวน์โหลดซ้ำ
      if (!sent) { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
    } catch (e) { console.warn(e); window.tanotToast(T('noFile'), 'err'); } busy = false; sheet();
  });

  /* ── ปุ่ม ── */
  function draw() {
    const t = thai(); $('mLen').querySelectorAll('button').forEach((b, i) => { const k = N.lens(song.kind)[i]; b.setAttribute('aria-pressed', String(i === len)); b.setAttribute('aria-label', T((t ? 'cell' : 'note') + i)); b.innerHTML = t ? `<span>${'-'.repeat(k - 1)}${g.letters()[0]}</span>` : `<svg width="26" height="34" viewBox="0 0 40 52" aria-hidden="true"><g class="mu-ink">${g.glyph(2, k, 18, 58)}</g></svg>`; });
    $('mRest').innerHTML = t ? '<span>-</span>' : `<svg width="20" height="30" viewBox="0 -58 24 52" aria-hidden="true"><path class="mu-ink" d="${REST4}"/></svg>`; const n = song.notes.length; $('mDel').disabled = !n; $('mPlay').disabled = !n; $('mPlay').innerHTML = icon(playing ? 'square' : 'play'); $('mPlay').setAttribute('aria-label', T(playing ? 'halt' : 'playSong')); $('staff').setAttribute('aria-label', T('staff'));
  }
  $('mLen').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setLen(+b.dataset.v); }); $('mRest').addEventListener('click', () => write(0)); $('mDel').addEventListener('click', erase); $('mPlay').addEventListener('click', () => { S.unlock(); start(); }); $('mSongs').addEventListener('click', () => { stop(); sheet(); dlg.showModal(); });
  /** แป้นคอม: คืน true ถ้าใช้แล้ว */
  function press(code) { if (code === 'Space') { S.unlock(); start(); } else if (code === 'Backspace' || code === 'Delete') erase(); else if (code === 'ArrowLeft') step(-1); else if (code === 'ArrowRight') step(1); else if (/^Digit[123]$/.test(code)) setLen(+code[5] - 1); else if (code === 'Digit0') write(0); else return false; return true; }
  /** อีกเครื่องแก้เพลงที่เปิดอยู่ (ซิงก์) → ใช้ฉบับใหม่กว่า */
  function sync() { const q = song.id && all().find((o) => o.id === song.id); if (q && +q.at > song.at) { const i = sel; song = N.open(q); sel = i < song.notes.length ? i : -1; if (!playing) staff(); draw(); } if (dlg.open) sheet(); }
  return { enter, write, stop, draw, staff, press, sync, SONGS, get song() { return song; } };
}
