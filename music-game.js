/* music-game.js — หน้าเล่นของ music.html: เลือกด่าน ฟัง → เล่นตาม → อ่านเอง วอร์มอัป ซ้อมห้องที่พลาด โน้ตด่วน กลองตามจังหวะ ระนาดเอก จังหวะไทย เมโทรนอม เล่นอิสระ · กฎ: docs/rules/music.md
   ตรรกะ/ความคืบหน้า = music-core.js · ตัดสินจังหวะ = music-beat.js · ด่านไทย = music-thai.js · ฉากและการแตะ = music-3d.js (เปิดไม่ได้ก็เล่นด้วยคีย์/แป้นกลอง 2 มิติได้ครบ) · เสียง = music-sound.js */
import * as S from './music-sound.js';
import { glasses } from './music-glass.js';
import { maker } from './music-make.js';

/* กุญแจซอล: เส้นจากฟอนต์ Noto Music (SIL OFL 1.1) ขนาด 64 */
const CLEF = 'M20.1 -51.3Q19.2 -54.7 18.6 -58Q18 -61.3 18 -64.8Q18 -67.8 18.5 -70.4Q18.9 -73.1 19.6 -75.3Q20.5 -77.9 21.8 -80.2Q23.2 -82.4 24.7 -83.9Q26.2 -85.4 27.3 -85.4Q28.9 -85.4 31.6 -79.9Q32.9 -77.2 33.5 -74Q34.2 -70.8 34.2 -67.1Q34.2 -62.6 33 -58.1Q31.7 -53.6 29.4 -49.6Q27.1 -45.6 23.8 -42.6L26 -31.9Q27 -32 27.6 -32.1Q28.3 -32.1 28.6 -32.1Q32.5 -32.1 35.6 -29.9Q38.7 -27.7 40.5 -24.1Q42.3 -20.5 42.3 -16.3Q42.3 -11.3 39.8 -7.4Q37.2 -3.5 32.2 -1.6Q32.5 -0.5 34 7.5Q34.4 9.4 34.6 10.5Q34.8 11.6 34.9 12.5Q34.9 13.3 34.9 14.4Q34.9 17.6 33.4 20.1Q31.8 22.7 29.2 24.1Q26.5 25.5 23.2 25.5Q19.9 25.5 17.3 24.2Q14.8 23 13.3 20.8Q11.8 18.6 11.8 15.7Q11.8 12.6 13.5 10.6Q15.2 8.5 18.4 8.5Q21.1 8.5 22.8 10.5Q24.4 12.4 24.4 15.1Q24.4 17.4 22.8 19.1Q21.2 20.9 18.7 20.9H18Q19.7 23.4 23.3 23.4Q27.7 23.4 30.2 20.5Q32.7 17.6 32.7 13.1Q32.7 12 32.4 10.2Q32.2 8.4 31.6 5.8Q30.9 3.3 30.6 1.6Q30.2 -0.1 30.1 -0.8Q27.9 -0.1 25 -0.1Q19.5 -0.1 14.2 -3.3Q9.1 -6.5 6.1 -11.8Q3.2 -17 3.2 -23.1Q3.2 -28.9 5.8 -33.9Q8.4 -39 12.3 -43.2Q16.2 -47.4 20.1 -51.3ZM21.8 -52.9Q23.3 -53.6 25 -55.7Q26.6 -57.8 28.2 -60.5Q29.7 -63.2 30.7 -65.9Q31.6 -68.6 31.6 -70.8Q31.6 -73.1 30.9 -74.4Q30.2 -75.8 28.5 -75.8Q26.9 -75.8 25.5 -74.4Q24.1 -73 22.9 -70.6Q21.8 -68.3 21.2 -65.4Q20.5 -62.5 20.5 -59.5Q20.5 -57.5 21 -55.8Q21.4 -54.1 21.8 -52.9ZM31.7 -3.5Q38 -6.2 38 -14.5Q38 -17.3 36.5 -19.6Q35.1 -21.8 32.8 -23.2Q30.4 -24.5 27.5 -24.5ZM25.5 -24.3Q23.7 -23.9 22.2 -22.6Q20.7 -21.4 19.7 -19.6Q18.8 -17.9 18.8 -15.9Q18.8 -14.3 19.6 -12.6Q20.5 -10.9 21.7 -9.9Q22.5 -9.1 23.4 -8.7Q24.3 -8.3 24.3 -7.9Q24.3 -7.7 23.7 -7.5Q21.2 -8.1 19.3 -9.7Q17.3 -11.3 16.2 -13.5Q15.1 -15.8 15.1 -18.4Q15.1 -21.1 16.2 -23.7Q17.3 -26.2 19.4 -28.3Q21.4 -30.3 23.9 -31.4L22.1 -41Q14.7 -35 11.2 -29.2Q7.7 -23.4 7.7 -17.7Q7.7 -13.6 9.9 -10Q12 -6.4 15.8 -4.2Q19.6 -2 24.3 -2Q25.6 -2 26.9 -2.2Q28.2 -2.5 29.7 -2.9Z';
const FCLEF = 'M3.2 -7.9Q13.8 -14.8 18.4 -19.3Q21.5 -22.3 23.9 -26.1Q26.2 -30 27.6 -34.3Q29 -38.6 29 -42.8Q29 -46.6 27.8 -49.5Q26.7 -52.4 24.5 -54.1Q22.3 -55.7 19.3 -55.7Q18.2 -55.7 16.9 -55.5Q15.7 -55.2 14.3 -54.7Q11.6 -53.7 10.1 -52.1Q8.6 -50.4 8.6 -49Q8.6 -48.4 9.2 -48.1Q9.7 -47.9 10.1 -47.9Q10.8 -47.9 11.7 -48.1Q12.2 -48.3 12.6 -48.3Q13 -48.4 13.4 -48.4Q15.9 -48.4 17.4 -46.9Q18.9 -45.5 18.9 -43.1Q18.9 -40.8 17 -39.2Q15.1 -37.5 12.5 -37.5Q9.3 -37.5 7.1 -39.5Q4.9 -41.5 4.9 -44.6Q4.9 -48.4 7 -51.3Q9.1 -54.3 12.7 -55.9Q16.3 -57.6 20.7 -57.6Q25.6 -57.6 29.4 -55.5Q33.3 -53.4 35.6 -49.7Q37.8 -46 37.8 -41.3Q37.8 -35.3 34.4 -29.7Q32.7 -26.8 30.5 -24.3Q28.3 -21.7 24.9 -19Q21.5 -16.4 16.4 -13.3Q11.3 -10.2 3.6 -6.5ZM44 -51.8Q45.4 -51.8 46.5 -50.8Q47.5 -49.7 47.5 -48.3Q47.5 -46.8 46.5 -45.8Q45.4 -44.8 44 -44.8Q42.5 -44.8 41.5 -45.8Q40.4 -46.8 40.4 -48.3Q40.4 -49.7 41.5 -50.8Q42.5 -51.8 44 -51.8ZM44 -37.7Q45.4 -37.7 46.5 -36.7Q47.5 -35.6 47.5 -34.2Q47.5 -32.7 46.5 -31.7Q45.4 -30.7 44 -30.7Q42.5 -30.7 41.5 -31.7Q40.4 -32.7 40.4 -34.2Q40.4 -35.6 41.5 -36.7Q42.5 -37.7 44 -37.7Z';
const SHARP = 'M6.2 -2.9V-12.1L3.2 -11.3V-17.7L6.2 -18.6V-31.1H8.2V-19.1L12.5 -20.1V-32.6H14.5V-20.6L17.6 -21.3V-15L14.5 -14.1V-4.9L17.6 -5.7V0.9L14.5 1.7V13.7H12.5V2.2L8.2 3.3V15.8H6.2V3.8L3.2 4.5V-2ZM12.5 -4.5V-13.7L8.2 -12.6V-3.5Z';
const FLAT = 'M3.2 -39.4H5.2V-14.4Q7.6 -16.8 10.6 -16.8Q12.6 -16.8 14.3 -15.4Q15.9 -14 15.9 -11.4Q15.9 -9.3 14.7 -7.6Q13.5 -5.9 11.5 -4.2L7 -0.4Q5.8 0.6 4.9 1.6Q3.9 2.6 3.2 3.5ZM5.2 -0.8Q6.8 -2.6 8 -4.1Q9.2 -5.6 9.8 -6.7Q10.5 -7.9 10.8 -9Q11.2 -10 11.2 -10.9Q11.2 -12.7 10.4 -13.5Q9.5 -14.3 8.6 -14.3Q7.6 -14.3 6.6 -13.5Q5.6 -12.8 5.2 -11.5Z';
const C = window.MusicCore, B = window.MusicBeat, H = window.MusicThai, K = window.MusicChord, TAKES = 'tanot:music:takes', LC = window.LearnCore, PLAY = 'tanot:music:play', NOTES = 'tanot:music:notes', VIEW = 'tanot:music:view';
const T = window.OME_I18N.scope('mu', {
  th: { title: 'เรียนดนตรี', games: 'เกม', back: 'กลับ', settings: 'ตั้งค่า', close: 'ปิด', steps: 'ขั้น', listen: 'ฟัง', follow: 'เล่นตาม', read: 'อ่านเอง', kinds: 'เครื่องดนตรี', piano: 'เปียโน', piano2: 'เปียโนสองมือ', guitar: 'กีตาร์', drums: 'กลองชุด', ranat: 'ระนาดเอก', khong: 'ฆ้องวงใหญ่', khim: 'ขิม', jakhe: 'จะเข้', pong: 'โปงลาง', marimba: 'มาริมบา', bass: 'เบส', violin: 'ไวโอลิน', duang: 'ซอด้วง', khlui: 'ขลุ่ยเพียงออ', khaen: 'แคน', thai: 'ฉิ่ง กลองแขก', band: 'วงคลอ', uke: 'อูคูเลเล่', ear: 'ฝึกหู', replay: 'ฟังอีกครั้ง', rec: 'อัด', recStop: 'หยุดอัด', takes: 'ที่อัดไว้', hear: 'ฟังที่เล่น', halt: 'หยุด', del: 'ลบ', full: 'พื้นที่เก็บเต็ม บันทึกไม่ได้', takeN: '{k} {t}', west: 'สากล', eastern: 'ไทย', scale: 'ระดับเสียงไทย', glass: 'แว่น 3D', off: 'ปิด', on: 'เปิด', depth: 'ความลึก', d1: 'น้อย', d2: 'กลาง', d3: 'มาก', old: 'ไทยเดิม', house: 'งานวัด',
    skip: 'ข้าม', staff: 'โน้ตเพลง', stages: 'ด่าน', stageN: 'ด่าน {n}', stageL: 'ด่าน {n} {name}', start: 'เริ่มเล่น', quick: 'โน้ตด่วน', free: 'เล่นอิสระ', lower: 'เสียงต่ำลง', higher: 'เสียงสูงขึ้น', chords: 'คอร์ด', kick: 'กระเดื่อง',
    spin: 'หมุนดู', play: 'เล่น', look: 'ฉาก', mix: 'สุ่ม', stage: 'คอนเสิร์ตฮอลล์', show: 'คอนเสิร์ตกลางแจ้ง', room: 'ห้องดนตรี', party: 'งานฉลอง', park: 'สวนสาธารณะ', light: 'เรียบ', crowd: 'คนดู', c0: 'ไม่มี', c1: 'น้อย', c2: 'เยอะ', names: 'ชื่อโน้ต', doremi: 'โด เร มี', hide: 'ซ่อน', ui: 'ภาษาของเว็บ', no3d: 'เครื่องนี้เปิดภาพ 3D ไม่ได้',
    warm: 'วอร์มอัป', drillN: 'ซ้อมห้องที่ {i}/{n}', time: '{s} วิ · {n} โน้ต', drill: 'ซ้อมที่พลาด', pick: 'เลือกด่าน', followed: 'เล่นตามครบแล้ว', passed: 'ผ่านด่าน {n}', almost: 'อีกนิดเดียว', drilled: 'ซ้อมครบแล้ว', timeUp: 'หมดเวลา',
    missed: 'พลาด {p}', record: 'สถิติใหม่', best: 'ดีที่สุด {n}', next: 'ด่านต่อไป', again: 'เล่นอีกครั้ง',
    metro: 'เมโทรนอม {n}', slower: 'ช้าลง', faster: 'เร็วขึ้น', sharp: 'ตรง', early: 'เร็วไป', late: 'ช้าไป', leanEarly: 'มักตีเร็วไป', leanLate: 'มักตีช้าไป', lag: 'ชดเชยเสียงช้า', auto: 'อัตโนมัติ', ms: '{n} มิลลิวินาที', measure: 'วัด', midi: 'คีย์บอร์ด MIDI', link: 'ต่อ', noMidi: 'ไม่พบคีย์บอร์ด', mic: 'เล่นเครื่องจริงใส่ไมค์', noMic: 'ใช้ไมค์ไม่ได้', tune: 'ตั้งสาย', open: 'เปิด', flat: 'ต่ำไป', fit: 'ตรงแล้ว', high: 'สูงไป', drag: 'ลากไปมา', tap: 'แตะตามเสียง', shaky: 'จังหวะยังไม่นิ่ง',
    make: 'แต่งเพลง', songs: 'เพลงของฉัน', songName: 'ชื่อเพลง', songN: 'เพลงที่ {n}', songNew: 'เพลงใหม่', songOut: 'บันทึกเป็นไฟล์เสียง', speed: 'ความเร็ว', len: 'ความยาว', note0: 'เขบ็ต', note1: 'ตัวดำ', note2: 'ตัวขาว', cell0: '1 ช่อง', cell1: '2 ช่อง', cell2: '4 ช่อง', rest: 'เว้น', erase: 'ลบโน้ต', playSong: 'เล่นเพลง', delN: 'ลบ {n}', songFull: 'เพลงหนึ่งยาวได้ {n} ตัว', noFile: 'สร้างไฟล์เสียงไม่ได้' },
  en: { title: 'Music', games: 'Games', back: 'Back', settings: 'Settings', close: 'Close', steps: 'Step', listen: 'Listen', follow: 'Follow', read: 'Read', kinds: 'Instrument', piano: 'Piano', piano2: 'Piano, two hands', guitar: 'Guitar', drums: 'Drums', ranat: 'Ranat ek', khong: 'Khong wong yai', khim: 'Khim', jakhe: 'Jakhe', pong: 'Pong lang', marimba: 'Marimba', bass: 'Bass', violin: 'Violin', duang: 'So duang', khlui: 'Khlui phiang o', khaen: 'Khaen', thai: 'Ching & klong khaek', band: 'Band joins in', uke: 'Ukulele', ear: 'Ear training', replay: 'Hear again', rec: 'Record', recStop: 'Stop recording', takes: 'Recordings', hear: 'Hear my playing', halt: 'Stop', del: 'Delete', full: 'Storage is full, not saved', takeN: '{k} {t}', west: 'Western', eastern: 'Thai', scale: 'Thai tuning', glass: '3D glasses', off: 'Off', on: 'On', depth: 'Depth', d1: 'Low', d2: 'Medium', d3: 'High', old: 'Traditional', house: 'Temple fair',
    skip: 'Skip', staff: 'Sheet music', stages: 'Stages', stageN: 'Stage {n}', stageL: 'Stage {n} {name}', start: 'Start', quick: 'Quick notes', free: 'Free play', lower: 'Lower notes', higher: 'Higher notes', chords: 'Chords', kick: 'Kick',
    spin: 'Look around', play: 'Play', look: 'Scene', mix: 'Random', stage: 'Concert hall', show: 'Open-air concert', room: 'Music room', party: 'Garden party', park: 'Park', light: 'Plain', crowd: 'Audience', c0: 'None', c1: 'Few', c2: 'Full', names: 'Note names', doremi: 'Do Re Mi', hide: 'Hide', ui: 'Site language', no3d: '3D is not available on this device',
    warm: 'Warm-up', drillN: 'Bar {i}/{n}', time: '{s}s · {n} notes', drill: 'Practise misses', pick: 'Stages', followed: 'All notes played', passed: 'Stage {n} passed', almost: 'Almost there', drilled: 'Practice done', timeUp: "Time's up",
    missed: 'Missed {p}', record: 'New record', best: 'Best {n}', next: 'Next stage', again: 'Play again',
    metro: 'Metronome {n}', slower: 'Slower', faster: 'Faster', sharp: 'On time', early: 'Early', late: 'Late', leanEarly: 'Often early', leanLate: 'Often late', lag: 'Sound delay', auto: 'Automatic', ms: '{n} ms', measure: 'Measure', midi: 'MIDI keyboard', link: 'Connect', noMidi: 'No keyboard found', mic: 'Play a real instrument to the mic', noMic: 'Microphone is not available', tune: 'Tune strings', open: 'Open', flat: 'Too low', fit: 'In tune', high: 'Too high', drag: 'Slide back and forth', tap: 'Tap to the sound', shaky: 'Taps were not steady',
    make: 'Write a song', songs: 'My songs', songName: 'Song name', songN: 'Song {n}', songNew: 'New song', songOut: 'Save as audio file', speed: 'Speed', len: 'Length', note0: 'Eighth note', note1: 'Quarter note', note2: 'Half note', cell0: '1 cell', cell1: '2 cells', cell2: '4 cells', rest: 'Rest', erase: 'Delete note', playSong: 'Play the song', delN: 'Delete {n}', songFull: 'A song can hold {n} notes', noFile: 'Could not create the audio file' }
});
const NAMES = { th: { c: 'โด', d: 'เร', e: 'มี', f: 'ฟา', g: 'ซอล', a: 'ลา', b: 'ที', C: 'โดสูง', D: 'เรสูง', E: 'มีสูง', F: 'ฟาสูง', G: 'ซอลสูง' }, en: { c: 'Do', d: 'Re', e: 'Mi', f: 'Fa', g: 'Sol', a: 'La', b: 'Ti', C: 'high Do', D: 'high Re', E: 'high Mi', F: 'high Fa', G: 'high Sol' }, abc: { c: 'C', d: 'D', e: 'E', f: 'F', g: 'G', a: 'A', b: 'B', C: 'high C', D: 'high D', E: 'high E', F: 'high F', G: 'high G' } };
const DN = { th: { kick: 'กระเดื่อง', snare: 'สแนร์', hihat: 'ไฮแฮต', tom1: 'ทอมเล็ก', tom2: 'ทอมกลาง', floor: 'ฟลอร์ทอม', crash: 'แครช', ride: 'ไรด์', ching: 'ฉิ่ง', chap: 'ฉับ', ting: 'ติง', thum: 'ทั่ม', jo: 'โจ๊ะ', ja: 'จ๊ะ' }, en: { kick: 'Kick', snare: 'Snare', hihat: 'Hi-hat', tom1: 'High tom', tom2: 'Mid tom', floor: 'Floor tom', crash: 'Crash', ride: 'Ride', ching: 'ching', chap: 'chap', ting: 'ting', thum: 'thum', jo: 'jo', ja: 'ja' } };
const $ = (id) => document.getElementById(id), num = window.OME_I18N.number, ui = () => window.OME_LANG.get();
const load = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ที่เต็ม/โหมดส่วนตัว: เล่นต่อได้ */ } };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
window.OME_PAGE_LIVE_LANG = true;

const view = Object.assign({ names: 'do', track: 'piano', bpm: 90 }, load(VIEW)), saveView = () => store(VIEW, view);
/* ฉาก: view.place = 'mix' (สุ่มใหม่ทุกครั้งที่จบด่านหรือกลับหน้าแรก ไม่ซ้ำที่เดิม) หรือชื่อฉาก · PLACES = ฉาก → ชุดสีปุ่ม */
const PLACES = { stage: '', show: '', room: 'room', party: '', park: 'light', thai: 'thai', light: 'light' }, MIX = ['stage', 'show', 'room', 'party', 'park', 'thai'], other = (p) => { const q = MIX.filter((k) => k !== p); return q[Math.random() * q.length | 0]; };
let here = MIX[Math.random() * MIX.length | 0], soonAt = other(here); const look = () => (PLACES[view.place] !== undefined ? view.place : st ? here : 'stage'), crowd = () => (['none', 'some'].includes(view.crowd) ? view.crowd : 'full');
function travel() { if (PLACES[view.place] !== undefined) return; here = soonAt; soonAt = other(here); }
/* mode: home | free | make (แต่งเพลง music-make.js) | song (ด่าน/วอร์ม/ซ้อม/โน้ตด่วน) | done · task: stage | warm | drill | quick · step: listen | follow | read */
let mode = 'home', task = 'stage', step = 'read', kind = 'piano', spinning = false, stage = 0, r = C.run([]), timers = [], xs = [], drill = null, quick = null, result = null, chord = 'C', low = 23, last = null;
let st = null; // ฉาก 3D (null = คีย์ 2 มิติ)
const LISTS = { piano: C.STAGES, piano2: C.TWO, drums: B.STAGES, ranat: H.RANAT, khong: H.KHONG, khim: H.KHIMS, thai: H.BEATS, guitar: K.STAGES.guitar, uke: K.STAGES.uke, marimba: C.MARIMBA, pong: H.PONG, jakhe: H.JAKHE, bass: B.BASS, violin: C.VIOLIN, duang: H.DUANG, khlui: H.KHLUI, khaen: H.KHAEN };
const AIR = ['violin', 'duang', 'khlui', 'khaen'], airy = () => AIR.includes(kind), bowing = () => kind === 'violin' || kind === 'duang', many = () => kind === 'khaen', west = () => kind === 'marimba' || kind === 'violin'; // เครื่องสี/เป่า: เสียงค้างตามนิ้ว · many = ดังพร้อมกันได้ทุกนิ้ว (แคน) · west = เครื่องสากลที่แตะลูก/สาย (เลขโน้ต)
const kindOf = (t) => (t === 'piano2' ? 'piano' : t), two = () => view.track === 'piano2' && mode === 'song' && (task === 'stage' || task === 'drill'), NEED = () => { const top = Math.max(...C.duet(song()).flatMap((n) => [n.m || 0, n.low || 0])); return Math.max(8, 7 * Math.floor((top - 48) / 12) + [1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7][top % 12]); }; // สองมือ: คีย์ขาวจาก ด ต่ำ ถึงเสียงสูงสุดของเพลง
const strung = () => !!K.KITS[kind], beating = () => ['drums', 'thai', 'guitar', 'uke', 'bass'].includes(view.track), bars = () => !!H.TUNED[view.track], tuned = () => !!H.TUNED[kind], struck = () => tuned() || west(), thai = () => tuned() || kind === 'thai', list = () => LISTS[view.track], song = () => list()[stage], drumName = (d) => DN[ui() === 'th' ? 'th' : 'en'][d];
const nameOf = (p) => String(p).includes('/') ? p.split('/')[0] : typeof p === 'number' ? (tuned() ? nameOf('cdefgab'[(p + 3) % 7]) : nameOf('ccddeffggaab'[p % 12]) + ([1, 3, 6, 8, 10].includes(p % 12) ? '♯' : '')) : B.CELLS.includes(p) ? nameOf(B.cell(p)) : /^.[#b]$/.test(p) ? nameOf(p[0]) + (p[1] === '#' ? '♯' : '♭') : DN.en[p] ? drumName(p) : (view.names === 'abc' ? NAMES.abc : NAMES[ui() === 'th' ? 'th' : 'en'])[p];

/* ── เสียงและคีย์ที่กดค้าง ── */
const held = new Map();
/* ระนาด ฆ้อง ขิม: แตะ = ตีหนึ่งครั้ง · ค้าง = กรอ (รัวสลับมือ) */
const pitch = (m, k = kind) => H.TUNED[k] ? H.midi(m, view.scale === 'west', k) : m;
let plucked = null; // จะเข้: โน้ตใหม่หยุดเสียงโน้ตก่อน
function strike(m, vol, hand) { if (kind === 'jakhe' && plucked) plucked(.06); plucked = S.play(kind, pitch(m), vol, kind === 'marimba' ? (m - 66) / 40 : (m - 11) / 32); if (st) st.strike(m, hand); }
function roll(m, id) { const o = { m, stop() { clearTimeout(o.t); } }, again = () => { strike(m, .5); o.t = setTimeout(again, 85); }; o.t = setTimeout(again, 210); held.set(id, o); strike(m, .95, held.size > 1 ? +([...held.values()][0].m < m) : undefined); keyDown(m, true); }
/* เครื่องสี เครื่องเป่า: เสียงเดียว = นิ้วที่กดล่าสุด ดังตราบที่คันชักขยับหรือนิ้วปิดรูอยู่ · นิ้วเดียวกดแล้วลาก หรืออีกนิ้วลากก็ได้
   o.rang = ดังแล้ว (นับเป็นการเล่นตอนนี้) · o.sung = ดังมากี่ ms · ตัวอย่าง คีย์บอร์ด MIDI = คันชักเดินเอง */
const air = { live: new Set(), lv: 0, v: 0, t: 0, id: 0, at: new Map(), dx: null }, own = (id) => typeof id !== 'number';
function blow(m, id) { const o = { m, sung: 0, rang: false, since: performance.now(), stop() {} }; held.set(id, o); keyDown(m, true); breathe(); if (!air.id) air.id = setInterval(breathe, 40); return o; }
function breathe() {
  const now = performance.now(), all = [...held], [id, o] = all[all.length - 1] || [], on = many() ? all : all.slice(-1); if (now - air.t > 170) air.v = 0; // ช่วงกลับทิศคันชักไม่ให้เสียงขาด
  const lv = !o ? 0 : own(id) || !bowing() ? .85 : air.v > .02 ? Math.min(1, .4 + air.v * .9) : 0;
  air.live.forEach((q) => { if (lv && on.some((h) => h[1] === q)) return; q.snd.stop(o && lv ? .05 : .13); q.snd = null; air.live.delete(q); });
  if (lv) on.forEach(([, q]) => { const v = many() ? .6 : lv; if (!q.snd) { q.snd = S.hold(kind, pitch(q.m), v); air.live.add(q); } else { q.sung += now - air.tick; if (Math.abs(lv - air.lv) > .03) q.snd.level(v); } });
  air.lv = lv; air.tick = now; if (st) st.air(many() ? on.map((h) => h[1].m) : o ? o.m : 0, lv, bowing() && o && !own(id) ? air.dx || [0, 0] : undefined); air.dx = null;
  const wait = bowing() && o && !own(id) && !o.rang && now - o.since > 450; if (wait !== air.wait) { air.wait = wait; say(wait ? T('drag') : ''); }
  if (o && lv && !o.rang) { o.rang = true; rung(o.m, id); }
  if (!o) { clearInterval(air.id); air.id = 0; }
}
/* นิ้วที่ลาก: px ต่อ ms → แรงคันชัก */
function bow(id, x, y) { const p = air.at.get(id), now = performance.now(); air.at.set(id, { x, y, t: now }); if (!p) return; const d = [x - p.x, y - p.y], len = Math.hypot(...d); if (!len) return; air.v = air.v * .6 + .4 * Math.min(1.4, len / Math.max(4, now - p.t)); air.t = now; air.dx = air.dx ? [air.dx[0] + d[0], air.dx[1] + d[1]] : d; if (held.size) breathe(); }
function rung(m, id) { if (String(id).startsWith('auto')) return; if (mine(id)) log(m); judge(m, id); }
function sound(m, id) { up(id); if (airy()) return blow(m, id); if (struck()) return roll(m, id); held.set(id, { m, stop: S.play('piano', m, .95, (m - 64) / 90) }); keyDown(m, true); }
function up(id) { air.at.delete(id); const h = held.get(id); if (!h) return; held.delete(id); if (mine(id)) log(-h.m); if (![...held.values()].some((o) => o.m === h.m)) keyDown(h.m, false); h.stop(.16); if (h.since) breathe(); }
function letGo() { [...held.keys()].forEach(up); if (st) st.release(); }
function keyDown(m, on) { if (st) { if (kind === 'piano') st.key(m, on); } else $('keys2d').querySelector(`[data-m="${m}"]`)?.classList.toggle('down', on); }
const loose = () => mode === 'free' || mode === 'make', MAKES = window.MusicSong.KINDS;
function key(m, id) { sound(m, id); if (airy()) return; if (mode === 'make') return M.write(m); log(m); if (id !== 'auto') judge(m, id); }
/* สาย: เลือกคอร์ด + ปาด · ในด่านสายดังตามคอร์ดที่เลือกเสมอ เล่นอิสระแตะเฟรตบนคอได้ */
const ring = [], shape = () => K.KITS[kind].ch[chord];
function twang(i, f) { if (ring[i]) ring[i](.03); ring[i] = S.play(kind, K.KITS[kind].open[i] + f, .8, (i - 2.5) * .06); if (st) st.pluck(i); }
function pluck(i, fr) { const f = fr === null || fr === undefined || mode !== 'free' ? shape()[i] : fr; if (f < 0) return; twang(i, f); log(i * 100 + f); }
const order = (dir) => { const o = shape().map((f, i) => i); return dir === 'u' ? o.reverse() : o; };
function strum(dir, e) { order(dir).forEach((i, n) => (n ? setTimeout(() => pluck(i), n * 14) : pluck(i))); strummed(dir, e); }
function strummed(dir, e) { if (task === 'ear') judge(EARS.chords.indexOf(chord) + 1); else tapped(chord + '/' + dir, e); }
function setChord(c) { if (!K.KITS[kind].ch[c]) return; chord = c; press($('tGuitar'), c); if (st) st.chord(shape()); }
/* ── อัด: เก็บการกด [ms, เสียง] ไม่ใช่ไฟล์เสียง · tape = รอบล่าสุดของด่าน · rec = ปุ่มอัดในเล่นอิสระ ── */
let rec = null, tape = null, playback = null; const MAX_TAKE = 300, mine = (id) => !/^(auto|re)/.test(id);
const log = (v) => [rec, tape].forEach((q) => { if (q) q.ev.push([Math.round((S.now() - q.t0) * 1000), v]); });
const takes = () => { try { const v = JSON.parse(localStorage.getItem(TAKES)); return Array.isArray(v) ? v.filter((q) => q && Array.isArray(q.ev) && LISTS[q.kind]) : []; } catch (e) { return []; } };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function startRec() { haltTake(); rec = { t0: S.now(), kind, ev: [] }; const run = () => { const s = S.now() - rec.t0; $('recTime').textContent = mmss(s); if (s >= MAX_TAKE) return endRec(); rec.id = setTimeout(run, 250); }; run(); draw(); }
function endRec() {
  if (!rec) return; const q = rec; letGo(); clearTimeout(q.id); rec = null; if (q.ev.length) {
    let old; try { old = JSON.parse(localStorage.getItem(TAKES)); } catch (e) { old = null; }
    const now = Date.now(), one = { id: now.toString(36) + Math.random().toString(36).slice(2, 6), kind: q.kind, at: now, len: Math.max(1, Math.round((q.ev[q.ev.length - 1][0] - q.ev[0][0]) / 1000)), ev: q.ev };
    try { localStorage.setItem(TAKES, JSON.stringify((Array.isArray(old) ? old : []).concat(one))); } catch (e) { window.tanotToast(T('full'), 'err'); }
  }
  draw();
}
function playTake(q) {
  haltTake(); endRec(); letGo(); const from = q.ev[0][0] - 250, p = playback = { ids: [] }; if (kind !== q.kind) { kind = q.kind; draw(); prep(); }
  q.ev.forEach(([ms, v]) => p.ids.push(setTimeout(() => { if (typeof v === 'string') { voice(v); showDrum(v); } else if (strung()) twang(Math.floor(v / 100), v % 100); else if (v < 0) up('re' + -v); else sound(v, 're' + v); }, ms - from)));
  p.ids.push(setTimeout(haltTake, q.ev[q.ev.length - 1][0] - from + 900)); hearing();
}
function haltTake() { if (!playback) return; playback.ids.forEach(clearTimeout); playback = null; [...held.keys()].filter((id) => /^re/.test(id)).forEach(up); hearing(); }
function hearing() { const on = !!playback; $('dHear').textContent = T(on ? 'halt' : 'hear'); $('takes').setAttribute('aria-label', T(on ? 'halt' : 'takes')); $('takes').querySelector('use').setAttribute('href', 'icons.svg#i-' + (on ? 'square' : 'list')); $('takes').hidden = mode !== 'free' || spinning || !!rec || (!on && !takes().length); }
function listTakes() {
  const day = new Intl.DateTimeFormat(ui() === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('takeList').innerHTML = takes().reverse().map((q) => `<div class="list-row" data-id="${String(q.id).replace(/[^\w-]/g, '')}"><button type="button" class="btn icon" data-a="play" aria-label="${T('play')}"><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-play"/></svg></button><div class="grow"><div class="title">${T('takeN', { k: T(q.kind), t: mmss(+q.len || 0) })}</div><div class="meta">${day.format(new Date(+q.at || 0))}</div></div><button type="button" class="btn icon ghost" data-a="del" aria-label="${T('del')}"><svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-trash-2"/></svg></button></div>`).join('');
}
const PAN = { hihat: -.35, crash: -.3, snare: -.1, tom1: -.12, tom2: .15, floor: .3, ride: .35, jo: -.25, ja: -.25, ting: .25, thum: .25 }; let ringing = null;
/* เบส: โน้ตใหม่หยุดเสียงโน้ตก่อน · ฉับหยุดฉิ่ง */
const beatPlay = (d, vol, when, until) => (kind === 'bass' ? S.play('bass', B.cell(d), vol, 0, when, until) : S.play('drum', d, vol, PAN[d] || 0, when));
function voice(d) { if ((d === 'chap' || kind === 'bass') && ringing) ringing(.03); const off = beatPlay(d, 1); if (d === 'ching' || kind === 'bass') ringing = off; }
function drum(d, e) { voice(d); log(d); tapped(d, e); }
function showDrum(d) { if (strung()) { const [c, dir] = d.split('/'); if (c !== chord) setChord(c); if (st) shape().forEach((f, i) => { if (f >= 0) st.pluck(i); }); d = dir; } if (st && strung()) return; if (st) st.drum(d); else { const b = $('keys2d').querySelector(`[data-d=${d}]`); if (b) { b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110); } } }
const KITS = { guitar: ['d', 'u'], uke: ['d', 'u'], drums: ['kick', 'snare', 'hihat', 'tom1', 'tom2', 'floor', 'crash', 'ride'], thai: ['jo', 'ting', 'ja', 'thum', 'ching', 'chap'], bass: B.CELLS };
const midi = (w) => 21 + [0, 2, 3, 5, 7, 8, 10][w % 7] + 12 * Math.floor(w / 7); // คีย์ขาวตัวที่ w (0 = ลาต่ำสุด) → เลขโน้ต
const whites = () => (st ? st.whites() : !loose() || innerWidth < 640 ? (two() ? NEED() : 8) : 15);
/* ช่วงลูกระนาดที่เห็น: ในด่าน = ช่วงของเพลง · เล่นอิสระจอแคบ = 11 ลูก เลื่อนด้วยปุ่มเสียงต่ำ/สูง */
let rlow = 10; const narrow = () => $('musicGame').clientWidth < 640, full = () => [H.TUNED[kind].lo, H.TUNED[kind].hi], slides = () => (kind === 'marimba' ? narrow() : airy() ? false : tuned() && narrow() && (kind === 'ranat' || !st)), reach = () => (west() ? wood() : task === 'ear' && mode !== 'home' ? [EARS.bars[0] - 1, EARS.bars[4] + 1] : loose() ? (slides() ? [rlow, rlow + 10] : full()) : mode === 'home' ? full() : H.span(H.parse(song().tune), kind)); // ฆ้องกับขิม 3D เห็นครบทุกลูกเสมอ
/* มาริมบา: ลูกหลัก 22 ลูก โด 48 – โดสูง 84 · จอแคบเห็น 10 ลูก · ในด่าน = ช่วงของเพลง (อย่างน้อย 8 ลูก) · คืนเลขโน้ต [แรก, สุดท้าย] */
let mlow = 7; const WOODS = 10, wm = (w) => 48 + 12 * Math.floor(w / 7) + [0, 2, 4, 5, 7, 9, 11][w % 7], wi = (m) => 7 * Math.floor((m - 48) / 12) + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12];
function wood() {
  if (kind === 'violin' && (st || mode !== 'song')) return [55, 83]; if (mode === 'home') return [48, 84]; if (mode === 'make' && !narrow()) return [60, 84]; if (loose()) return narrow() ? [wm(mlow), wm(mlow + WOODS - 1)] : [48, 84];
  const all = (task === 'ear' ? EARS.west.map((p) => C.PITCH[p]) : C.parse(song().tune).map((n) => n.m || C.PITCH[n.p])).map(wi), a = Math.min(...all), b = Math.max(...all, a + 7); return [wm(a), wm(b)];
}
/* จอมือถือ 3D: ช่วงเสียงของเพลง [ต่ำสุด, สูงสุด] หรือกลองที่ใช้ กล้องจะเข้าใกล้เฉพาะส่วนนี้ */
function used() {
  if (kind === 'drums' || kind === 'thai') return r.ev ? [...new Set(r.ev.map((e) => e.d))] : null; if (!struck()) return null;
  const all = task === 'ear' ? (west() ? EARS.west.map((p) => C.PITCH[p]) : EARS.bars) : west() ? C.parse(song().tune).map((n) => n.m || C.PITCH[n.p]) : H.parse(song().tune).flatMap((n) => [n.m, n.low].filter(Boolean)); return [Math.min(...all), Math.max(...all)];
}
function prep() {
  if (kind === 'piano') { const a = midi(low), b = midi(Math.min(51, low + whites() - 1)); S.prepare('piano', Array.from({ length: b - a + 1 }, (_, i) => a + i)); }
  else if (kind === 'bass') { S.prepare('bass', B.CELLS.map(B.cell)); if (mode === 'song' && tuneOf()) S.prepare('piano', tuneOf().map((n) => C.PITCH[n.p])); }
  else if (struck()) { const [a, b] = reach(); S.prepare(kind, Array.from({ length: b - a + 1 }, (_, i) => pitch(a + i))); }
  else if (strung()) { S.prepare(kind, chords().flatMap((c) => K.notes(kind, c)).filter((n) => n !== null)); if (mode === 'song' && tuneOf()) S.prepare('piano', tuneOf().map((n) => C.PITCH[n.p])); } else S.prepare('drum', mode === 'song' && kind === 'drums' ? B.used(r.bars) : KITS[kind]);
  if (mode === 'song' && joins()) { S.prepare('drum', bars() ? KITS.thai : ['kick', 'snare', 'hihat']); if (bars() && MATE[kind]) S.prepare(MATE[kind], r.notes.map((n) => pitch(n.m - (n.m > 12 ? 7 : 0), MATE[kind]))); }
}

/* ── บรรทัด 5 เส้น ── */
const five = (w, y0) => [0, 1, 2, 3, 4].map((i) => `<path class="mu-line" d="M0 ${y0 + i * 14}H${w}"/>`).join('');
/* หัวโน้ตที่ขั้น s ของบรรทัดที่เส้นล่างสุดอยู่ที่ y0 (ขั้นละ 7) */
function glyph(s, d, X, y0 = 84) {
  const y = y0 - s * 7, high = s >= 4, sx = high ? X - 7.6 : X + 7.6, ey = high ? y + 42 : y - 42; let o = '';
  for (let k = -2; k >= s; k -= 2) o += `<path class="stem" d="M${X - 13} ${y0 - k * 7}H${X + 13}"/>`;
  return o + `<ellipse${d >= 2 ? ' class="open"' : ''} cx="${X}" cy="${y}" rx="8.6" ry="6.3" transform="rotate(-20 ${X} ${y})"/>`
    + (d < 4 ? `<path class="stem" d="M${sx} ${y}V${ey}"/>` : '') + (d === .5 ? `<path class="stem" d="M${sx} ${ey}q2 ${high ? -11 : 11} 10 ${high ? -17 : 17}"/>` : '') + (d % 1 && d > 1 ? `<circle cx="${X + 15}" cy="${y - (s % 2 ? 0 : 4)}" r="2.6"/>` : '');
}
const pause4 = (X, y0) => `<path class="mu-line" style="stroke-width:7" d="M${X - 9} ${y0 - 38.5}h18"/>`; // หยุดทั้งห้อง
const noteSvg = (n, i, X) => `<g class="mu-n" id="n${i}">${n.R || n.L ? [['R', 84, 0], ['L', 182, 5]].map(([h, y0, up1]) => (!n[h] ? '' : n[h].m ? glyph(C.STEP[n[h].p] + up1, n[h].d, X, y0) : '')).join('') : glyph(C.STEP[n.p], n.d, X) + (n.x ? `<path class="mu-acc" transform="translate(${X - 30} ${84 - C.STEP[n.p] * 7 + 7.2}) scale(.875)" d="${n.x === '#' ? SHARP : FLAT}"/>` : '')}</g>`;
/* โน้ตไทย: ห้องละ 4 ช่อง ตัวอักษร ด ร ม · จุดบน/ล่าง = เสียงสูง/ต่ำ · เสียงคู่มีสองแถว (มือขวาบน มือซ้ายล่าง) · เส้นคลื่น = กรอ */
const CELL = 32, LETTERS = () => (ui() === 'th' ? 'ดรมฟซลท' : 'DRMFSLT');
function letter(m, X, Y) { const v = H.level(m); return `<text class="mu-let" x="${X}" y="${Y}">${LETTERS()[(m + 3) % 7]}</text>` + (v ? `<circle cx="${X}" cy="${v > 0 ? Y - 27 : Y + 8}" r="2.8"/>` : ''); }
const room = (X, w, now) => `<rect class="mu-room${now ? ' alt' : ''}" x="${X}" y="16" width="${w}" height="92"/>`;
function thaiStaff() {
  const from = Math.floor(r.notes[0].at / H.PHRASE) * H.PHRASE, end = r.notes[r.notes.length - 1], rooms = Math.ceil((end.at + 1 - from) / 4), on = new Set(r.notes.map((n) => n.at)); let out = ''; xs = [];
  const at = (k) => 14 + (k - from) * CELL + CELL / 2;
  for (let i = 0; i < rooms; i++) out += room(14 + i * 4 * CELL, 4 * CELL, i % 2);
  for (let k = from; k < from + rooms * 4; k++) if (!on.has(k)) out += `<path class="mu-rest" d="M${at(k) - 5} 62h10"/>`;
  r.notes.forEach((n, i) => { const X = at(n.at); xs.push(X); out += `<g class="mu-n" id="n${i}">${letter(n.m, X, n.low ? 58 : 73)}${n.low ? letter(n.low, X, 94) : ''}${n.roll ? `<path class="stem" d="M${X - 12} 90${airy() ? 'h24' : 'q3 -6 6 0t6 0t6 0t6 0'}"/>` : ''}</g>`; });
  $('staff').innerHTML = `<svg height="124" width="100%" aria-hidden="true"><g id="roll">${out}</g></svg>`;
}
let zoom = 1; const flat = matchMedia('(max-height:480px) and (orientation:landscape)'), wideStaff = () => $('staff').clientWidth / (flat.matches ? .74 : 1); // จอนอนของมือถือย่อแผ่นโน้ต (ค่าเดียวกับ zoom ใน music.html)
/* แผ่นโน้ตสูงไม่เท่าเดิม (เข้าด่านแรก หรือเปลี่ยนแบบโน้ต) = จัดกล้องใหม่ให้เครื่องพ้นแผ่น */
function staff() { const h = $('staff').offsetHeight; paint(); if (st && !$('staff').hidden && $('staff').offsetHeight !== h) draw(); }
function paint() {
  zoom = 1;
  if (task === 'ear') return earStaff();
  if (r.ev) return strung() ? chordStaff() : kind === 'thai' ? thaiBeats() : kind === 'bass' ? tabStaff() : beatStaff();
  if (bars()) return thaiStaff();
  let X = 78, out = ''; xs = []; const duo = two(), low1 = duo ? 182 : 84; zoom = duo ? .72 : 1;
  if (task === 'quick') { X = wideStaff() / 2 + 20; xs = [X]; out = noteSvg(r.notes[0], 0, X); }
  else { const ends = new Set(C.bars(r.notes).map((b) => b.to - 1)); r.notes.forEach((n, i) => { xs.push(X); out += noteSvg(n, i, X); if (duo) ['R', 'L'].forEach((h) => { if (n[h] && !n[h].m) out += pause4(X + 30, h === 'R' ? 84 : 182); }); X += 34 + n.d * 14; if (ends.has(i)) out += `<path class="mu-line" d="M${X - 22} 28V${low1}"/>`; }); }
  const lines = (w) => five(w, 28) + (duo ? five(w, 126) : ''), H1 = low1 + (duo ? 24 : 40);
  $('staff').innerHTML = `<svg height="${H1 * zoom}" width="100%" aria-hidden="true"><g transform="scale(${zoom})">${lines(6000)}<g id="roll">${out}</g><rect class="mu-mask" width="58" height="${H1}"/>${lines(58)}<path class="mu-clef" transform="translate(8 86)" d="${CLEF}"/>${duo ? `<path class="mu-clef" transform="translate(4 181.3)" d="${FCLEF}"/><path class="mu-line" d="M.7 28V182"/>` : ''}</g></svg>`;
}
function mark() {
  if (r.ev) return beatMark();
  tags(task === 'ear' ? [] : r.notes.slice(r.cur, r.cur + 2).flatMap(targets));
  r.notes.forEach((n, i) => { const c = $('n' + i).classList; c.toggle('past', i < r.cur); c.toggle('now', i === r.cur); c.toggle('bad', r.bad.includes(i)); });
  if (task === 'ear') { const n = r.notes[r.cur]; return guide(n && step === 'read' && (!r.cur || ear.miss > 2) ? targets(n) : 0); }
  if (task !== 'quick') { const w = wideStaff() / zoom, at = xs[Math.min(r.cur, xs.length - 1)]; $('roll').style.transform = `translateX(${Math.min(0, Math.max(w * .38 - at, w - xs[xs.length - 1] - 40))}px)`; }
  const n = r.notes[r.cur]; guide(n && mode === 'song' && step !== 'listen' && (step === 'follow' || r.miss > 1) ? targets(n) : 0);
}
const targets = (n) => (n.low ? [n.m, n.low] : [n.m || C.PITCH[n.p]]);
let lit = [];
function guide(m) { lit = m ? [].concat(m) : []; if (strung()) return want(lit.length ? EARS.chords[lit[0] - 1] : ''); if (st) { if (kind === 'piano' || struck()) st.guide(lit); } else $('keys2d').querySelectorAll('.mu-key').forEach((b) => b.classList.toggle('lit', lit.includes(+b.dataset.m))); }

/* ── ความจำรายโน้ต: เก็บในหน่วยความจำก่อน เขียนครั้งเดียวตอนจบรอบ/ออก ── */
let pend = [];
function flush() { if (!pend.length) return; let s = load(NOTES); const now = Date.now(); pend.forEach((q) => { s = C.addNote(s, q[0], q[1], now); }); pend = []; store(NOTES, s); }

/* ── รอบเล่น ── */
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
function stop() { timers.forEach(clearTimeout); timers = []; soon = []; pair.clear(); hush(); clearTimeout(rolling); cancelAnimationFrame(loop); sched.forEach((f) => f(.02)); sched = []; tape = null; haltTake(); if (rec) endRec(); if (metro) toggleMetro(); M.stop(); $('count').hidden = true; letGo(); flush(); }

/* ── กลองตามจังหวะ: เวลาทั้งหมดอิงนาฬิกาเสียง · r.ev = รอบกลอง (music-beat.js) ── */
let loop = 0, sched = [], t0 = 0, note = null, litDrums = '', paused = false;
const PX = 68, lag = () => (typeof view.lag === 'number' ? view.lag : S.delay()), head = () => Math.max(96, Math.min(300, wideStaff() * .3)), clock = (e) => S.now(e) - t0 - lag();
function beat(bars, s) {
  stop(); step = s; mode = 'song'; paused = false; note = null; r = B.run(bars, song().bpm * (s === 'follow' ? B.SLOW : 1), strung() ? K.parse(bars) : kind === 'bass' ? B.line(bars) : undefined); if (strung() && !K.used(bars).includes(chord)) chord = K.used(bars)[0]; r.up = song().up || 0; if ($('steps').contains(document.activeElement)) document.activeElement.blur(); // เว้นวรรค = กระเดื่อง ไม่ใช่กดปุ่มซ้ำ
  draw(); staff(); prep(); litDrums = ''; want(''); t0 = S.now() + .3 + B.LEAD * r.spb;
  for (let b = -B.LEAD; b < bars.length * 4; b++) { // ด่านไทย: ฉิ่งคลอแทนเมโทรนอม จังหวะตกอยู่ช่องคู่
    const c = b >= 0 && song().ching ? H.ching(song(), b + r.up) : '', when = t0 + (b + r.up) * r.spb;
    if (c) sched.push(S.play('drum', c, .5, 0, when)); else if (!song().ching || b < 0) sched.push(S.play('click', b % 4 ? 0 : 1, s === 'listen' && b >= 0 ? .25 : .6, 0, when));
  }
  if (strung()) {
    if (s === 'listen') r.ev.forEach((e, i) => { const at = t0 + e.t * r.spb, end = t0 + (i + 1 < r.ev.length ? r.ev[i + 1].t : e.t + 2) * r.spb, q = K.notes(kind, e.c); if (e.dir === 'u') q.reverse(); q.filter((n) => n !== null).forEach((n, k) => sched.push(S.play(kind, n, .7, 0, at + k * .014, end + k * .014))); });
  } else if (s === 'listen') r.ev.forEach((e, i) => sched.push(beatPlay(e.d, 1, t0 + e.t * r.spb, t0 + (i + 1 < r.ev.length ? r.ev[i + 1].t : e.t + 2) * r.spb)));
  { let b = 0; (tuneOf() || []).forEach((n) => { sched.push(S.play('piano', C.PITCH[n.p], .4, -.2, t0 + b * r.spb, t0 + (b + n.d * .94) * r.spb)); b += n.d; }); }
  if (s !== 'listen' && task === 'stage') tape = { t0: S.now(), kind, ev: [] };
  loop = requestAnimationFrame(beatFrame);
}
function say(text, kind) { const c = $('count'); if (c.textContent !== text) c.textContent = text; c.className = 'mu-count ' + (kind || ''); c.hidden = !text; }
function beatFrame() {
  const t = clock(), b = t / r.spb; loop = requestAnimationFrame(beatFrame); $('roll').style.transform = `translateX(${head() - b * PX}px)`;
  if (step === 'listen') { let n = 0; r.ev.forEach((e, i) => { if (!r.got[i] && e.t <= b) { r.got[i] = 'ok'; showDrum(e.d); n++; } }); if (n) mark(); } else if (B.sweep(r, t)) mark();
  if (b < 0) say(num(Math.min(B.LEAD, Math.max(1, B.LEAD + 1 + Math.floor(b - r.up))))); else if (note && performance.now() < note.end) say(T(note.t), note.t); else say('');
  const next = step === 'follow' ? r.ev.find((e, i) => !r.got[i]) : null; light(next ? r.ev.filter((e, i) => e.t === next.t && !r.got[i]).map((e) => e.d) : []);
  const wait = r.ev.filter((e, i) => !r.got[i]), two = [...new Set(wait.map((e) => e.t))].slice(0, 2), ids = [...new Set(wait.filter((e) => two.includes(e.t)).map((e) => e.d))]; if ((kind === 'thai' || kind === 'bass') && ids.join() !== soon.join()) tags(ids);
  if (b < r.bars.length * 4 - .5 + .25 / r.spb) return;
  if (step === 'listen') return open('follow'); finish();
}
function light(ds) { const k = ds.join(); if (k === litDrums) return; litDrums = k; if (strung()) { want(ds.length ? ds[0].split('/')[0] : ''); if (!st) $('keys2d').querySelectorAll('.mu-pad').forEach((p) => p.classList.toggle('lit', !!ds.length && ds[0].endsWith('/' + p.dataset.d))); return; } if (st) st.beat(ds); else $('keys2d').querySelectorAll('.mu-pad').forEach((p) => p.classList.toggle('lit', ds.includes(p.dataset.d))); $('kick').classList.toggle('lit', ds.includes('kick')); }
function tapped(d, e) { if (mode !== 'song' || !r.ev || step === 'listen' || paused) return; const h = B.hit(r, d, clock(e)); if (h) { note = { t: B.feel(h.off), end: performance.now() + 420 }; mark(); } }
function beatStaff() {
  const y = (d) => 100 - B.STEP[d] * 7, at = {}; let out = ''; r.ev.forEach((e, i) => { (at[e.t] = at[e.t] || []).push([e.d, i]); });
  Object.keys(at).map(Number).sort((a, b) => a - b).forEach((t) => {
    const X = t * PX, low1 = Math.max(...at[t].map((q) => y(q[0])));
    out += `<path class="mu-stem" d="M${X + 7.6} ${low1}V10"/>` + (t % 1 === 0 && at[t + .5] ? `<path class="mu-beam" d="M${X + 6.6} 12H${X + PX / 2 + 8.6}"/>` : '');
    at[t].forEach(([d, i]) => { const Y = y(d); out += `<g class="mu-n" id="n${i}">` + (d === 'crash' ? `<path class="stem" d="M${X - 12} ${Y}H${X + 12}"/>` : '') + (B.STEP[d] >= 8 ? `<path class="cross" d="M${X - 6} ${Y - 6}L${X + 6} ${Y + 6}M${X - 6} ${Y + 6}L${X + 6} ${Y - 6}"/>` : `<ellipse cx="${X}" cy="${Y}" rx="8.6" ry="6.3" transform="rotate(-20 ${X} ${Y})"/>`) + '</g>'; });
  });
  r.bars.forEach((b, i) => { out += `<path class="mu-line" d="M${(i + 1) * 4 * PX - PX / 4} 44V100"/>`; });
  $('staff').innerHTML = `<svg height="124" width="100%" aria-hidden="true">${five(4000, 44)}<path class="mu-head" d="M${head()} 4V120"/><g id="roll" style="transform:translateX(${head() + B.LEAD * PX}px)">${out}</g><rect class="mu-mask" width="46" height="124"/>${five(46, 44)}<path class="mu-clef" d="M18 58h6v28h-6zM29 58h6v28h-6z"/></svg>`; beatMark();
}
/* เบส: TAB 4 เส้น สายต่ำอยู่ล่าง ตัวเลข = เฟรต */
function tabStaff() {
  const y = (d) => 24 + 'GDAE'.indexOf(d[0]) * 24, h = head(), lines = (w) => [0, 1, 2, 3].map((i) => `<path class="mu-line" d="M0 ${24 + i * 24}H${w}"/>`).join(''); let out = '';
  r.ev.forEach((e, i) => { const X = e.t * PX; out += `<g class="mu-n" id="n${i}"><circle class="mu-hole" cx="${X}" cy="${y(e.d)}" r="12"/><text class="mu-tab" x="${X}" y="${y(e.d) + 8}">${e.d[1]}</text></g>`; });
  r.bars.forEach((b, i) => { out += `<path class="mu-line" d="M${(i + 1) * 4 * PX - PX / 4} 24V96"/>`; });
  $('staff').innerHTML = `<svg height="120" width="100%" aria-hidden="true">${lines(4000)}<path class="mu-head" d="M${h} 8V112"/><g id="roll" style="transform:translateX(${h + B.LEAD * PX}px)">${out}</g><rect class="mu-mask" width="34" height="120"/>${[...'GDAE'].map((s, i) => `<text class="mu-open" x="18" y="${29 + i * 24}">${s}</text>`).join('')}</svg>`; beatMark();
}
/* จังหวะไทย: ห้องไทยเลื่อนผ่านเส้น · แถวบน = ฉิ่งที่คลอ */
function thaiBeats() {
  const n = r.bars.length * 4, h = head(), s = song(), S1 = PX / 2, on = new Set(r.ev.map((e) => e.t)), small = ui() === 'th' ? '' : ' en'; let out = '';
  for (let i = 0; i < n / 2; i++) out += room(i * 2 * PX - S1 / 2, 2 * PX, i % 2);
  for (let t = 0; t < n; t += .5) { const c = t % 1 ? H.ching(s, t) : ''; if (c) out += `<text class="mu-ching" x="${t * PX}" y="38">${drumName(c)}</text>`; if (!on.has(t)) out += `<path class="mu-rest" d="M${t * PX - 4} 70h8"/>`; }
  r.ev.forEach((e, i) => { out += `<g class="mu-n" id="n${i}"><text class="mu-word${small}" x="${e.t * PX}" y="78">${drumName(e.d)}</text></g>`; });
  $('staff').innerHTML = `<svg height="124" width="100%" aria-hidden="true"><path class="mu-head" d="M${h} 8V116"/><g id="roll" style="transform:translateX(${h + B.LEAD * PX}px)">${out}</g></svg>`; beatMark();
}
/* คอร์ด: ลูกศร = ทิศที่ปาด ชื่อคอร์ดขึ้นเฉพาะตอนเปลี่ยน */
const arrow = (X, dir) => { const a = dir === 'd' ? 104 : 60, b = dir === 'd' ? 60 : 104, q = dir === 'd' ? -10 : 10; return `<path class="cross" d="M${X} ${b}V${a}M${X - 9} ${a + q}L${X} ${a}L${X + 9} ${a + q}"/>`; };
function chordStaff() {
  const h = head(); let out = '', was = '';
  r.ev.forEach((e, i) => { const X = e.t * PX; if (e.c !== was || e.t % 4 === 0) out += `<text class="mu-chord" x="${X}" y="42">${e.c}</text>`; was = e.c; out += `<g class="mu-n" id="n${i}">${arrow(X, e.dir)}</g>`; });
  r.bars.forEach((b, i) => { out += `<path class="mu-line" d="M${(i + 1) * 4 * PX - PX / 4} 18V108"/>`; });
  $('staff').innerHTML = `<svg height="124" width="100%" aria-hidden="true"><path class="mu-head" d="M${h} 8V116"/><g id="roll" style="transform:translateX(${h + B.LEAD * PX}px)">${out}</g></svg>`; beatMark();
}
const tuneOf = () => (task === 'stage' && view.band !== 'off' && song().tune && (strung() || kind === 'bass') ? C.parse(C.STAGES.find((q) => q.id === song().tune).tune) : null);
/* ── ปุ่มคอร์ด: ชื่อ + รูปนิ้วบนคอ ── */
const chords = () => (task === 'ear' && mode === 'song' ? EARS.chords : mode === 'song' ? K.used(r.bars || []) : Object.keys(K.KITS[kind].ch));
function fingers(f) { const n = f.length, g = 7, w = (n - 1) * g; let o = `<path d="M4 5h${w}" stroke-width="3"/>`; for (let i = 0; i < n; i++) o += `<path d="M${4 + i * g} 5v32"/>`; for (let i = 1; i < 5; i++) o += `<path d="M4 ${5 + i * 8}h${w}"/>`; f.forEach((q, i) => { if (q > 0) o += `<circle cx="${4 + i * g}" cy="${1 + q * 8}" r="3.4"/>`; }); return `<svg class="mu-fret" width="${w + 8}" height="42" aria-hidden="true">${o}</svg>`; }
let drawn = '';
function chordKeys() { const cs = chords(), k = kind + cs; if (k !== drawn) { drawn = k; $('tGuitar').innerHTML = cs.map((c) => `<button type="button" data-v="${c}">${c}${fingers(K.KITS[kind].ch[c])}</button>`).join(''); } if (!cs.includes(chord)) chord = cs[0] || 'C'; press($('tGuitar'), chord); }
function want(c) { $('tGuitar').querySelectorAll('button').forEach((b) => b.classList.toggle('lit', b.dataset.v === c)); }
/* ── ฝึกหู: ฟังอย่างเดียว ไม่มีคีย์ขยับ ไฟบอกเฉพาะตัวแรก · ผิด = เล่นให้ฟังใหม่ · พลาดสามครั้ง = ไฟบอกทุกตัว ── */
const EARS = { piano: ['c', 'd', 'e', 'f', 'g'], get west() { return kind === 'violin' ? ['d', 'e', 'f', 'g', 'a'] : EARS.piano; }, get bars() { return kind === 'pong' ? [11, 12, 13, 15, 16] : [H.DO, H.DO + 1, H.DO + 2, H.DO + 3, H.DO + 4]; }, chords: ['C', 'F', 'G', 'Am'] }; let ear = null;
function startEar() { ear = { i: 0, n: 0, miss: 0 }; task = 'ear'; chord = 'C'; earRound(); }
function earRound() { ear.miss = 0; r = C.run(strung() ? C.phrase([1, 2, 3, 4], ear.i, Math.random, 0).map((m) => ({ m })) : tuned() ? C.phrase(EARS.bars, ear.i, Math.random).map((m) => ({ m })) : C.phrase(EARS.west, ear.i, Math.random).map((p) => ({ p }))); sayPhrase(); }
function sayPhrase() {
  stop(); mode = 'song'; step = 'listen'; r.cur = 0; r.miss = 0; draw(); staff(); prep(); guide(0); const gap = strung() ? .9 : .6, from = S.now() + .5;
  r.notes.forEach((n, i) => { const at = from + i * gap, q = strung() ? K.notes(kind, EARS.chords[n.m - 1]).filter((v) => v !== null) : [tuned() ? pitch(n.m) : C.PITCH[n.p]]; q.forEach((v, k) => sched.push(S.play(kind, v, .85, 0, at + k * .014, at + gap * .95))); later(() => $('n' + i).classList.add('now'), 500 + i * gap * 1000); });
  later(() => { step = 'read'; mark(); }, 500 + r.notes.length * gap * 1000 - 100);
}
function earStaff() { const n = r.notes.length, w = 56, x0 = wideStaff() / 2 - (n - 1) * w / 2; $('staff').innerHTML = `<svg height="72" width="100%" aria-hidden="true"><g id="roll">${r.notes.map((q, i) => `<g class="mu-n" id="n${i}"><circle cx="${x0 + i * w}" cy="36" r="13" class="open"/></g>`).join('')}</g></svg>`; }
function beatMark() { r.got.forEach((g, i) => { const c = $('n' + i).classList; c.toggle('past', g === 'ok'); c.toggle('bad', g === 'miss'); }); }
/* ออกไปหน้าอื่น/เปิดตั้งค่ากลางรอบ = หยุด แล้วเริ่มรอบเดิมใหม่ตอนกลับมา */
function pause() { if (mode === 'song' && r.ev && !paused) { stop(); paused = true; } }
function resume() { if (!paused || document.hidden || document.querySelector('dialog[open]')) return; if (task === 'drill') drillBar(); else open(step); }

/* ── เมโทรนอม (เล่นอิสระ) ── */
let metro = null;
function toggleMetro() {
  if (metro) { clearInterval(metro.id); metro.off.forEach((f) => f(.02)); metro = null; }
  else { metro = { t: S.now() + .08, n: 0, off: [] }; const run = () => { const now = S.now(); if (metro.t < now) metro.t = now + .03; while (metro.t < now + .25) { metro.off.push(S.play('click', metro.n++ % 4 ? 0 : 1, .6, 0, metro.t)); metro.off.splice(0, metro.off.length - 4); metro.t += 60 / view.bpm; } }; metro.id = setInterval(run, 60); run(); }
  $('metroOn').setAttribute('aria-pressed', String(!!metro));
}
/* ── วงคลอ: เล่นถูกติดกัน เครื่องอื่นทยอยเข้ามาร่วม · ไม่จับเวลา วงเดินตามความเร็วของคนเล่น ── */
const MATE = { ranat: 'khong', khong: 'khim', khim: 'khong', jakhe: 'khim', duang: 'khim', khlui: 'khim', khaen: 'pong' }, group = { n: 0, slot: .25, t: 0, off: [] }, joins = () => view.band !== 'off' && !ears.on && step !== 'listen' && task !== 'quick' && task !== 'warm' && task !== 'ear' && !beating();
function hush() { group.off.forEach((f) => f(.05)); Object.assign(group, { n: 0, t: 0, off: [] }); }
function accompany(i, ok) { // เล่นโน้ตที่ i ถูก → คลอตั้งแต่ช่องนั้นถึงโน้ตถัดไป
  if (!joins()) return; if (!ok) return hush(); const n = r.notes[i], old = r.notes[i - 1], now = S.now(), start = (q) => (bars() ? q.at : r.pos[r.notes.indexOf(q)]);
  const k = start(n), len = n.d, unit = bars() ? [.1, .4] : [.3, 1]; if (old && group.t) group.slot = group.slot * .5 + .5 * Math.max(unit[0], Math.min(unit[1], (now - group.t) / Math.max(.25, k - start(old)))); else group.slot = bars() ? song().ms / 1000 : .52;
  group.t = now; group.n++; group.off.forEach((f) => f(.4)); group.off = [];
  const hit = (d, at, vol) => group.off.push(S.play('drum', d, vol, PAN[d] || 0, now + (at - k) * group.slot));
  if (bars()) { for (let q = k; q < k + len; q++) H.band(song(), q, group.n).forEach((d) => hit(d, q, .42)); if (group.n >= H.JOIN[2] && MATE[kind]) S.play(MATE[kind], pitch(n.m - (n.m > 12 ? 7 : 0), MATE[kind]), .4, .3); }
  else { for (let q = Math.ceil(k); q < k + len; q++) { if (group.n >= H.JOIN[0]) hit('hihat', q, .35); if (group.n >= H.JOIN[1]) hit(q % 2 ? 'snare' : 'kick', q, q % 2 ? .3 : .5); } if (group.n >= H.JOIN[2] && n.p) group.off.push(S.play('piano', (n.m || C.PITCH[n.p]) - 12, .4, -.2)); }
}
function begin(notes, s) { let at = 0; stop(); step = s; r = C.run(notes); r.pos = notes.map((n) => { const q = at; at += n.d; return q; }); mode = 'song'; draw(); staff(); mark(); prep(); if (s !== 'listen' && task === 'stage') tape = { t0: S.now(), kind, ev: [] }; }
function open(s) {
  if (beating()) { task = 'stage'; return beat(song().bars, s); }
  task = 'stage'; if (view.track === 'piano2') low = 16; begin(bars() ? H.parse(song().tune) : view.track === 'piano2' ? C.duet(song()) : C.parse(song().tune).map((n) => { if (kind === 'violin') n.roll = n.d >= 2; return n; }), s); if (s !== 'listen') return;
  if (bars()) { // โน้ตไทย: เวลาตามช่อง · กรอ = ค้างไว้ · คู่แปด = สองลูกพร้อมกัน
    const ms = song().ms, at = (k) => 900 + (k - r.notes[0].at) * ms, end = r.notes[r.notes.length - 1];
    r.notes.forEach((n, i) => { later(() => { r.cur = i; mark(); targets(n).forEach((m, k) => sound(m, k ? 'auto2' : 'auto')); }, at(n.at)); later(() => { up('auto'); up('auto2'); }, at(n.at) + (n.roll || airy() ? n.d * ms * .9 : Math.min(190, ms * .8))); });
    return later(() => open('follow'), at(end.at + Math.max(4, end.d)) + 400);
  }
  let t = 900; r.notes.forEach((n, i) => { const len = n.d * 520; const hands = n.R || n.L ? [['auto', n.R], ['auto2', n.L]].filter((q) => q[1] && q[1].m) : [['auto', { m: n.m || C.PITCH[n.p], d: kind === 'marimba' && n.d < 2 ? .3 : n.d }]]; later(() => { r.cur = i; mark(); hands.forEach(([id, q]) => sound(q.m, id)); }, t); hands.forEach(([id, q]) => later(() => up(id), t + q.d * 520 - Math.min(75, q.d * 73))); t += len; });
  later(() => open('follow'), t + 700);
}
let warmed = false;
function enter() { // เข้าด่าน: มีโน้ตที่พลาดบ่อย = วอร์มอัปก่อนหนึ่งครั้งต่อการเปิดหน้า
  const w = warmed || view.track !== 'piano' ? [] : C.warmup(load(PLAY), load(NOTES), Math.random);
  if (view.track === 'piano') warmed = true;
  if (w.length) { task = 'warm'; begin(w, 'read'); } else open('listen');
}
function drillBar() { const b = drill.bars[drill.i]; if (beating()) beat([b, b], 'read'); else begin(b, 'read'); }
function startDrill() { drill = { bars: beating() ? B.missedBars(r) : bars() ? H.missed(r.notes, r.bad) : C.missedBars(r.notes, r.bad), i: 0 }; task = 'drill'; drillBar(); }
function startQuick() { quick = { n: 0, end: 0, last: '' }; task = 'quick'; ask(); }
function ask() {
  quick.last = C.pick(C.learned(load(PLAY)), load(NOTES), quick.last, Math.random); r = C.run([{ p: quick.last, d: 1 }]);
  if (mode !== 'song' || step !== 'read') { step = 'read'; mode = 'song'; draw(); prep(); } staff(); mark();
}
function tick() { if (task !== 'quick' || mode !== 'song' || !quick.end) return; pill(); if (Date.now() >= quick.end) { quick.end = 0; finish(); } else later(tick, 200); }
const pair = new Set(); let rolling = 0; // คู่แปดที่ตีแล้ว · ตัวจับเวลากรอ
const ROLL = 550;
function judge(m, id) {
  if (mode !== 'song' || step === 'listen' || r.ev || !r.notes[r.cur]) return;
  const n = r.notes[r.cur], p = n.p, clean = !r.bad.includes(r.cur); clearTimeout(rolling);
  if (n.low && targets(n).includes(m)) { pair.add(m); if (many()) held.forEach((o) => { if (o.rang && targets(n).includes(o.m)) pair.add(o.m); }); if (pair.size < 2) return; m = n.m; } // ต้องครบสองลูก · แคน: เสียงยืนที่กดค้างไว้นับด้วย
  if (n.roll && m === targets(n)[0] && id !== 'rolled') { const q = held.get(id); const full = () => { if (held.get(id) !== q || r.notes[r.cur] !== n) return; if (q.since && q.sung < ROLL) rolling = setTimeout(full, 50); else judge(m, 'rolled'); }; rolling = setTimeout(full, ROLL); return; } // ค้างให้ครบเวลาจึงนับ
  pair.clear(); const at = r.cur, got = C.press(r, m), learn = step === 'read' && p && task !== 'ear' && kind === 'piano';
  if (task === 'ear') { mark(); if (got === 'wrong') { ear.miss++; step = 'listen'; guide(0); later(sayPhrase, 700); } else if (got === 'done') { if (clean && !r.bad.length) ear.n++; ear.i++; later(ear.i < C.EAR.length ? earRound : finish, 700); } return; }
  if (task === 'quick' && !quick.end) { quick.end = Date.now() + C.QUICK_SEC * 1000; tick(); } // เริ่มนับเมื่อกดครั้งแรก
  if (learn && clean) pend.push([p, got !== 'wrong']);
  accompany(at, got !== 'wrong'); mark(); if (got !== 'done') return;
  if (task === 'quick') { if (clean) quick.n++; pill(); later(ask, 120); return; }
  if (task === 'warm') return later(() => open('listen'), 700);
  if (task === 'drill') return later(() => { if (!r.bad.length) drill.i++; if (drill.i < drill.bars.length) drillBar(); else finish(); }, 700); // ห้องเดิมจนกว่าจะไม่พลาด
  later(finish, 900);
}
function finish() {
  if (task === 'drill' && r.ev && drill.i < drill.bars.length) { if (r.got.every((g) => g === 'ok') && r.extra < 2) drill.i++; if (drill.i < drill.bars.length) return drillBar(); }
  const mineTape = tape; stop(); guide(0); light([]); mode = 'done'; const now = Date.now(); if (st && look() !== 'light' && crowd() !== 'none') S.clap(crowd() === 'full'); if (st && PLACES[view.place] === undefined) st.warm(soonAt, crowd());
  if (task === 'quick') { const q = C.saveQuick(load(PLAY), quick.n, today(), now); if (q.first) LC.award('music', C.XP_QUICK); store(PLAY, q.play); result = { t: 'timeUp', n: num(quick.n), record: q.record, best: q.best, next: 'again' }; }
  else if (task === 'ear') { const q = C.saveEar(load(PLAY), ear.n, today(), now); if (q.first) LC.award('music', C.XP_QUICK); store(PLAY, q.play); result = { t: 'ear', n: ear.n + '/' + C.EAR.length, record: q.record, best: q.best, next: 'again' }; }
  else if (task === 'drill') result = { t: 'drilled', n: '', next: 'read' };
  else {
    const sc = r.ev ? B.score(r) : C.score(r), read = step === 'read'; let more = false;
    if (read) { const s = C.saveStage(load(PLAY), stage, sc, now, list()); if (s.first) LC.award('music', C.XP_STAGE); store(PLAY, s.play); more = sc.pass && stage < list().length - 1; }
    result = { t: read ? (sc.pass ? 'passed' : 'almost') : 'followed', n: sc.good + '/' + sc.total, lean: sc.lean, bad: [...new Set(r.ev ? r.ev.filter((e, i) => r.got[i] !== 'ok').map((e) => e.d) : r.bad.flatMap((i) => (r.notes[i].p && r.notes[i].p + (r.notes[i].x || '')) || (tuned() ? r.notes[i].m : targets(r.notes[i]))))], next: read ? (more ? 'next' : 'again') : 'read' };
  }
  if (mineTape && mineTape.ev.length) result.take = mineTape; draw(); $('dNext').focus({ preventScroll: true });
}
function next() {
  S.unlock(); haltTake();
  if (task === 'quick') startQuick(); else if (task === 'ear') startEar(); else if (result.next === 'next') { stage++; location.hash = song().id; } else open('read');
}

/* ── หน้าจอ ── */
function pill() {
  $('pill').textContent = task === 'ear' && ear ? num(Math.min(ear.i + 1, C.EAR.length)) + '/' + num(C.EAR.length) : task === 'warm' ? T('warm') : task === 'drill' && drill ? T('drillN', { i: num(drill.i + 1), n: num(drill.bars.length) }) : quick ? T('time', { s: num(quick.end ? Math.max(0, Math.ceil((quick.end - Date.now()) / 1000)) : C.QUICK_SEC), n: num(quick.n) }) : '';
}
const press = (box, v) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
function pads() { // ส่วนของจอที่ปุ่มบัง ใช้จัดกล้อง
  const H = $('musicGame').clientHeight || 1; let t = 0, b = 0;
  document.querySelectorAll('[data-t],[data-b]').forEach((e) => { const q = e.getBoundingClientRect(); if (!q.height || (e.id === 'tools' && q.width < innerWidth * .5)) return; if ('t' in e.dataset) t = Math.max(t, q.bottom / H); else b = Math.max(b, 1 - q.top / H); });
  return { t, b };
}
const labels = () => (mode === 'home' || mode === 'done' || (mode === 'song' && step === 'read') || view.names === 'no' ? '' : view.names === 'abc' ? 'en' : ui() === 'th' ? 'th' : 'do');
/* ป้ายชื่อบนเครื่อง: ในด่าน = เฉพาะตัวที่ต้องเล่นตอนนี้กับตัวถัดไป (soon) · เล่นอิสระ = ครบทุกตัว (null) */
let soon = [];
function tags(ids = soon) {
  soon = ids; const only = mode === 'song' ? soon : null, named = kind === 'piano' || struck();
  if (st) { if (named || kind === 'thai' || kind === 'bass') st.names(labels(), only, mode === 'song' && (r.notes || []).some((n) => n.x === 'b')); } else if (named || kind === 'bass') $('keys2d').querySelectorAll('.mu-key,[data-n].mu-pad').forEach((b) => { b.textContent = !only || only.includes(b.dataset.d || +b.dataset.m) ? b.dataset.n || '' : ''; });
}
const DEEP = { d1: .018, d2: .03, d3: .045 }, G = glasses($('musicGame'), () => { deep(); if (mode === 'song') { staff(); mark(); } if (mode === 'make') M.staff(); });
function draw(jump) {
  const home = mode === 'home', free = mode === 'free', play = mode === 'song', make = mode === 'make', cls = document.body.classList, drums = kind === 'drums', pedal = play && drums && !!st && B.used(r.bars).includes('kick');
  ['song', 'free'].forEach((m) => cls.toggle(m, m === 'song' ? play || make : free || make)); ['room', 'light', 'thai'].forEach((l) => cls.toggle(l, PLACES[look()] === l)); cls.toggle('beat', play && !!r.ev); cls.toggle('strung', strung()); if (strung() && (play || free)) chordKeys();
  $('home').hidden = !home; $('back').hidden = home; $('homeBar').hidden = !home; $('goQuick').hidden = view.track !== 'piano'; $('goEar').hidden = ['drums', 'thai', 'piano2', 'bass'].includes(view.track); $('goMake').hidden = !MAKES.includes(view.track); $('again').hidden = !play || task !== 'ear'; $('steps').hidden = !play || task !== 'stage'; $('kindBtn').hidden = !home && !free && !make; $('kindName').textContent = T(home ? view.track : kind); $('tools').hidden = !free && !make && !pedal && !(play && strung()); $('staff').hidden = !play && !make; document.querySelectorAll('#tools > [data-make]').forEach((b) => { b.hidden = !make; }); $('kinds').querySelectorAll('button').forEach((b) => { b.hidden = make && !MAKES.includes(b.dataset.v); });
  $('pill').hidden = !play || task === 'stage'; $('skip').hidden = !play || task !== 'warm'; $('done').hidden = mode !== 'done'; $('top').inert = mode === 'done'; $('no3d').hidden = st || !home || !ready;
  press($('steps'), step); press($('kinds'), home ? view.track : kind); press($('sLook'), PLACES[view.place] !== undefined ? view.place : 'mix'); press($('sCrowd'), crowd()); $('rCrowd').hidden = !st; press($('sGlass'), G.on ? 'on' : 'off'); press($('sDepth'), DEEP[view.depth] ? view.depth : 'd2'); $('rGlass').hidden = !st; $('rDepth').hidden = !st || !G.on; press($('sScale'), view.scale === 'west' ? 'west' : 'old'); press($('sNames'), view.names); press($('sBand'), view.band === 'off' ? 'off' : 'on'); press($('uiLang'), ui()); press($('sMic'), ears.on ? 'on' : 'off'); $('rMic').hidden = beating() || strung() || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); $('rTune').hidden = !STRINGS(); ports();
  $('tPiano').hidden = !(kind === 'piano' ? !make || whites() < 15 : slides()) || spinning; $('tGuitar').hidden = !strung() || spinning; $('rec').hidden = !free || spinning; $('rec').setAttribute('aria-pressed', String(!!rec)); $('rec').setAttribute('aria-label', T(rec ? 'recStop' : 'rec')); $('recTime').hidden = !rec; hearing(); $('kick').hidden = !drums || spinning || !st; $('spin').hidden = !st || play || make; $('metro').hidden = !free || spinning; $('metroOn').textContent = T('metro', { n: num(view.bpm) });
  $('lagNow').textContent = typeof view.lag === 'number' ? T('ms', { n: num(Math.round(view.lag * 1000)) }) : T('auto'); $('spin').setAttribute('aria-label', T(spinning ? 'play' : 'spin')); $('spin').querySelector('span').textContent = spinning ? T('play') : ''; $('spin').querySelector('svg').toggleAttribute('hidden', spinning);
  document.title = T('title') + ' | Tanot'; pill(); if (home) path(); if (mode === 'done') card(); if (make) M.draw();
  if (st) {
    st.dress(look(), crowd()); st.frame({ bow: mode === 'done', bars: struck() ? reach() : undefined, kind, playing: play || make || (free && !spinning) || mode === 'done', song: play || make, low, need: two() ? NEED() : 0, use: play ? used() : null }, pads, jump);
    if (!play) st.beat([]); if (kind === 'piano' || struck()) st.guide(play ? lit : 0); tags(); if (strung()) st.chord((free && !spinning) || (play && task !== 'ear') ? shape() : null);
  } else keys();
}
const remake = () => { draw(); M.staff(); draw(); }; // กระดาษขึ้นก่อนแล้วจึงจัดกล้องให้พ้นกระดาษ
function path() {
  const play = load(PLAY), focus = document.activeElement && document.activeElement.dataset.i, old = $('path').scrollLeft;
  $('path').innerHTML = list().map((q, i) => `<button type="button" class="btn ghost icon mu-st${C.passed(play, i, list()) ? ' ok' : ''}" data-i="${i}" aria-pressed="${i === stage}"${C.unlocked(play, i, list()) ? '' : ' disabled'} aria-label="${T('stageL', { n: i + 1, name: q[ui()] || q.en })}">${i + 1}</button>`).join('');
  $('path').scrollLeft = old; $('stNum').textContent = T('stageN', { n: num(stage + 1) }); $('stName').textContent = song()[ui()] || song().en;
  const b = $('path').querySelector(`[data-i="${stage}"]`), W = $('path').clientWidth, L = b.offsetLeft - $('path').offsetLeft + 22; if (focus) b.focus({ preventScroll: true });
  if (last !== stage || L < old + 40 || L > old + W - 40) $('path').scrollLeft = L - W / 2; last = stage;
}
function card() {
  const q = result, miss = q.bad && q.bad.length; $('dTitle').textContent = T(q.t, { n: num(stage + 1) }); $('dNum').textContent = q.n; $('dNum').hidden = !q.n;
  const lean = q.lean ? T(q.lean === 'early' ? 'leanEarly' : 'leanLate') : '', sub = (lean && miss ? lean + ' · ' : lean) + (miss ? T('missed', { p: [...new Set(q.bad.map(nameOf))].join(ui() === 'th' ? ' ' : ', ') }) : q.record ? T('record') : q.best ? T('best', { n: num(q.best) }) : ''); $('dSub').textContent = sub; $('dSub').hidden = !sub; $('dSub').className = miss || lean ? '' : 'fine';
  $('dNext').textContent = T(q.next); $('dDrill').hidden = !(miss && step === 'read' && task === 'stage'); $('dHear').hidden = !q.take; $('dHome').className = 'btn' + ($('dDrill').hidden === $('dHear').hidden ? ' alone' : '');
}
const named = (m, lab) => (lab === 'en' ? NAMES.abc : NAMES[lab === 'th' ? 'th' : 'en'])['ccddeffggaab'[m % 12]] + ([1, 3, 6, 8, 10].includes(m % 12) ? '♯' : '');
function keys() { // คีย์ 2 มิติ
  const box = $('keys2d'); box.classList.toggle('bars', tuned()); box.hidden = !ready || mode === 'home' || mode === 'done'; if (box.hidden) return; let out = ''; const lab = labels(); box.classList.toggle('pads', !!KITS[kind]); box.classList.toggle('two', kind === 'thai' || strung()); box.classList.toggle('neck', kind === 'bass'); litDrums = '';
  if (tuned()) { const [a, b] = reach(); for (let m = a; m <= b; m++) if (H.has(kind, m)) out += `<div class="mu-key" data-m="${m}" style="--k:${m - a}" data-n="${!lab ? '' : lab === 'th' ? H.letter(m) : NAMES[lab === 'en' ? 'abc' : 'en']['cdefgab'[(m + 3) % 7]]}"></div>`; box.innerHTML = out; tags(); return guide(lit); }
  if (KITS[kind]) { box.innerHTML = (mode === 'song' && kind === 'drums' ? B.used(r.bars) : KITS[kind]).map((d) => kind === 'bass' ? `<div class="mu-pad" data-d="${d}" data-n="${lab ? named(B.cell(d), lab) : ''}"></div>` : `<div class="mu-pad" data-d="${d}">${strung() ? `<svg class="ome-icon"><use href="icons.svg#i-arrow-${d === 'd' ? 'down' : 'up'}"/></svg>` : drumName(d)}</div>`).join(''); return tags(); }
  const wd = west(), from = wd ? wi(reach()[0]) : low, count = wd ? wi(reach()[1]) - from + 1 : whites();
  for (let i = 0; i < count; i++) { const m = (wd ? wm : midi)(from + i), p = 'c.d.ef.g.a.b'[m % 12]; out += `<div class="mu-key" data-m="${m}" data-n="${lab ? named(m, lab) : ''}"></div>`; if (i < count - 1 && p !== 'e' && p !== 'b') out += `<div class="mu-key black" data-m="${m + 1}"></div>`; }
  box.innerHTML = out; tags(); guide(lit);
}
/* หน้าเปลี่ยนด้วย # เพื่อให้ปุ่มย้อนกลับของเครื่องพากลับหน้าเลือกด่าน */
function setTrack(k) { view.track = LISTS[k] ? k : 'piano'; kind = kindOf(view.track); stage = C.nextStage(load(PLAY), list()); last = null; }
function route() {
  if (mode !== 'home') travel(); const h = location.hash.slice(1), track = Object.keys(LISTS).find((k) => LISTS[k].some((q) => q.id === h)) || '', play = load(PLAY); stop(); quick = drill = result = ear = null; task = 'stage'; r = C.run([]); lit = []; spinning = paused = false; light([]); if (track && track !== view.track) setTrack(track);
  const i = list().findIndex((q) => q.id === h); if (h !== 'free') { kind = h === 'quick' ? 'piano' : kindOf(view.track); low = 23; rlow = 10; mlow = 7; }
  if (i >= 0 && C.unlocked(play, i, list())) { stage = i; enter(); } else if (h === 'quick') startQuick(); else if (h === 'ear' && !['drums', 'thai', 'bass'].includes(kind)) startEar(); else if (h === 'free') { mode = 'free'; draw(); prep(); } else if (h === 'make' && MAKES.includes(kind)) { mode = 'make'; M.enter(kind); remake(); prep(); } else { mode = 'home'; guide(0); draw(); }
}
const to = (h) => { S.unlock(); if (location.hash.slice(1) === h) route(); else location.hash = h; };
const home = () => to('');

/* ── ปุ่ม ── */
const deep = () => { if (st) st.glass(G.on ? DEEP[view.depth] || DEEP.d2 : 0); draw(true); };
const pick = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { S.unlock(); fn(b.dataset.v); } });
pick('steps', (v) => open(v)); $('kindBtn').addEventListener('click', () => { letGo(); $('kindDlg').showModal(); });
pick('kinds', (v) => { $('kindDlg').close(); if (v === (mode === 'home' ? view.track : kind)) return; haltTake(); endRec(); letGo(); kind = kindOf(v); if (mode === 'home') { setTrack(v); saveView(); return draw(); } if (mode === 'make') { M.stop(); M.enter(kind); } if (mode === 'make') remake(); else draw(); if (!spinning) prep(); });
pick('sLook', (v) => { view.place = v; saveView(); if (v === 'mix') travel(); draw(); }); pick('sCrowd', (v) => { view.crowd = v; saveView(); draw(); }); pick('sGlass', (v) => { $('setDlg').close(); G.set(v === 'on'); }); pick('sDepth', (v) => { view.depth = v; saveView(); deep(); }); pick('sScale', (v) => { view.scale = v; saveView(); draw(); prep(); }); pick('sBand', (v) => { view.band = v; saveView(); hush(); draw(); prep(); }); pick('sNames', (v) => { view.names = v; saveView(); draw(); }); pick('uiLang', (v) => window.OME_LANG.set(v));
$('path').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { stage = +b.dataset.i; path(); } });
$('start').addEventListener('click', () => to(song().id)); $('goQuick').addEventListener('click', () => to('quick')); $('goFree').addEventListener('click', () => to('free')); $('goEar').addEventListener('click', () => to('ear')); $('goMake').addEventListener('click', () => to('make')); $('again').addEventListener('click', () => { S.unlock(); sayPhrase(); });
const chordTap = (e) => { const b = e.target.closest('button'); if (!b || e.button > 0) return; S.unlock(); setChord(b.dataset.v); }; $('tGuitar').addEventListener('pointerdown', chordTap); $('tGuitar').addEventListener('click', (e) => { if (!e.detail) chordTap(e); });
$('rec').addEventListener('click', () => { S.unlock(); if (rec) endRec(); else startRec(); }); $('takes').addEventListener('click', () => { S.unlock(); if (playback) return haltTake(); letGo(); listTakes(); $('takeDlg').showModal(); }); $('dHear').addEventListener('click', () => { S.unlock(); if (playback) haltTake(); else playTake(result.take); });
$('takeList').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const id = b.closest('[data-id]').dataset.id, q = takes().find((o) => o.id === id); if (!q) return;
  if (b.dataset.a === 'play') { $('takeDlg').close(); return playTake(q); }
  if (!await window.tanotConfirmDelete(T('takeN', { k: T(q.kind), t: mmss(+q.len || 0) }))) return; store(TAKES, takes().filter((o) => o.id !== id)); if (takes().length) listTakes(); else $('takeDlg').close(); draw();
});
$('back').addEventListener('click', home); $('dHome').addEventListener('click', home); $('dNext').addEventListener('click', next); $('dDrill').addEventListener('click', () => { S.unlock(); startDrill(); }); $('skip').addEventListener('click', () => open('listen'));
const octave = (d) => { S.unlock(); letGo(); if (kind === 'marimba') mlow = Math.max(mode === 'make' ? 7 : 0, Math.min(22 - WOODS, mlow + d * 7)); else if (tuned()) rlow = Math.max(full()[0], Math.min(full()[1] - 10, rlow + d * 7)); else low = Math.max(mode === 'make' ? 23 : 0, Math.min((mode === 'make' ? 38 : 52) - whites(), low + d * 7)); draw(); prep(); }; $('lower').addEventListener('click', () => octave(-1)); $('higher').addEventListener('click', () => octave(1));
$('spin').addEventListener('click', () => { S.unlock(); letGo(); spinning = !spinning; draw(); if (!spinning) prep(); });
const kick = (e) => { S.unlock(); drum('kick', e); showDrum('kick'); }; $('kick').addEventListener('pointerdown', (e) => { e.preventDefault(); kick(e); }); $('kick').addEventListener('click', (e) => { if (!e.detail) kick(e); });
$('metroOn').addEventListener('click', () => { S.unlock(); toggleMetro(); }); const tempo = (d) => { view.bpm = Math.max(40, Math.min(200, Math.round(view.bpm / 5) * 5 + d)); saveView(); draw(); }; $('slower').addEventListener('click', () => tempo(-5)); $('faster').addEventListener('click', () => tempo(5));
$('settings').addEventListener('click', () => { letGo(); pause(); $('setDlg').showModal(); }); document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close())); $('setDlg').addEventListener('close', resume);
/* วัดเสียงช้า: เสียง 16 ครั้ง แตะตาม · 4 ครั้งแรกไม่นับ */
let test = null; const GAP = .75;
function endTest() { if (!test) return; clearTimeout(test.id); test.off.forEach((f) => f(.02)); test = null; }
function lagText() { $('lagOut').textContent = typeof view.lag === 'number' ? T('ms', { n: num(Math.round(view.lag * 1000)) }) : T('auto'); $('lagTap').textContent = T(test ? 'tap' : 'measure'); }
$('goLag').addEventListener('click', () => { S.unlock(); lagText(); $('lagDlg').showModal(); }); $('lagDlg').addEventListener('close', () => { endTest(); draw(); });
$('lagTap').addEventListener('pointerdown', (e) => { if (test) { e.preventDefault(); test.taps.push(S.now(e)); } });
$('lagTap').addEventListener('click', (e) => {
  if (test) { if (!e.detail) test.taps.push(S.now(e)); return; } S.unlock(); const from = S.now() + .5; test = { from, taps: [], off: Array.from({ length: 16 }, (_, i) => S.play('click', i % 4 ? 0 : 1, .8, 0, from + i * GAP)) }; lagText(); $('lagOut').textContent = '';
  const poll = () => { if (S.now() < from + 16 * GAP) { test.id = setTimeout(poll, 200); return; } const v = B.lag(test.taps.filter((q) => q > from + 3.5 * GAP), from, GAP); endTest(); if (v !== null) { view.lag = v; saveView(); } lagText(); if (v === null) $('lagOut').textContent = T('shaky'); }; test.id = setTimeout(poll, 200);
});
$('lagAuto').addEventListener('click', () => { endTest(); delete view.lag; saveView(); lagText(); });
const box = $('keys2d'), hitKey = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.mu-key'); return b ? +b.dataset.m : 0; };
box.addEventListener('pointerdown', (e) => { const p = e.target.closest('.mu-pad'); if (p && e.button <= 0) { e.preventDefault(); S.unlock(); if (strung()) { strum(p.dataset.d, e); p.classList.add('down'); setTimeout(() => p.classList.remove('down'), 110); return; } drum(p.dataset.d, e); showDrum(p.dataset.d); return; } const m = hitKey(e); if (!m || e.button > 0) return; e.preventDefault(); S.unlock(); try { box.setPointerCapture(e.pointerId); } catch (_) { /* ปล่อยไปแล้ว */ } key(m, e.pointerId); if (bowing()) bow(e.pointerId, e.clientX, e.clientY); });
box.addEventListener('pointermove', (e) => { const h = held.get(e.pointerId); if (h && bowing()) return bow(e.pointerId, e.clientX, e.clientY); if (!h || mode !== 'free') return; const m = hitKey(e); if (m && m !== h.m) key(m, e.pointerId); });
['pointerup', 'pointercancel'].forEach((n) => box.addEventListener(n, (e) => up(e.pointerId))); box.addEventListener('contextmenu', (e) => e.preventDefault());

/* คีย์บอร์ดคอม: ใช้ตำแหน่งปุ่ม จึงใช้ได้ทั้งแป้นไทยและอังกฤษ */
const ROW = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote', 'BracketRight', 'Backslash'], LEFT = { KeyZ: 0, KeyX: 2, KeyC: 4, KeyV: 5, KeyB: 7, KeyN: 9, KeyM: 11 }, KIT = { Space: 'kick', KeyS: 'snare', KeyA: 'hihat', KeyD: 'tom1', KeyF: 'tom2', KeyG: 'floor', KeyQ: 'crash', KeyE: 'ride' }, KIT2 = { KeyA: 'ching', KeyS: 'chap', KeyD: 'jo', KeyF: 'ja', KeyJ: 'ting', KeyK: 'thum' }, KIT4 = Object.fromEntries('Digit1 Digit2 Digit3 Digit4 Digit5 KeyQ KeyW KeyE KeyR KeyT KeyA KeyS KeyD KeyF KeyG KeyZ KeyX KeyC KeyV KeyB'.split(' ').map((k, i) => [k, B.CELLS[i]])); // เบส: แถวแป้นเรียงตรงกับ TAB
const BARS = 'KeyQ KeyW KeyE KeyZ KeyX KeyC KeyV KeyB KeyN KeyM KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote BracketLeft BracketRight'.split(' '); // เสียงที่ 1–23 (A = ด กลาง)
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && mode !== 'home') return home();
  if (spinning || (!loose() && mode !== 'song') || (e.code === 'Space' && e.target.closest('button,a'))) return; S.unlock();
  if (mode === 'make' && M.press(e.code)) return e.preventDefault();
  if (kind === 'piano' || west()) { const i = ROW.indexOf(e.code), j = LEFT[e.code], c = (two() || west() ? 60 : midi(low + (9 - low % 7) % 7)) + (j === undefined ? i : j - 12); if ((i < 0 && j === undefined) || !sings(c)) return; key(c, e.code); }
  else if (tuned()) { const i = BARS.indexOf(e.code); if (i < 0 || !H.has(kind, i + 1)) return; key(i + 1, e.code); }
  else if (KITS[kind] && !strung()) { const d = ({ thai: KIT2, bass: KIT4 }[kind] || KIT)[e.code]; if (!d) return; drum(d, e); showDrum(d); }
  else if (/^Digit[1-6]$/.test(e.code)) { const i = shape().length - e.code[5]; if (i < 0) return; pluck(i); } else if (e.code === 'Space' || e.code === 'ArrowDown') strum('d', e); else if (e.code === 'ArrowUp') strum('u', e);
  else { const c = chords()[['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'].indexOf(e.code)]; if (!c) return; setChord(c); }
  e.preventDefault();
});
addEventListener('keyup', (e) => up(e.code)); addEventListener('blur', letGo); addEventListener('hashchange', route); addEventListener('pagehide', () => { flush(); endRec(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) return resume(); if (ears.on) hearOn(false); if ($('tuneDlg').open) $('tuneDlg').close(); M.stop(); letGo(); flush(); if (metro) toggleMetro(); haltTake(); endRec(); pause(); if (task === 'ear' && mode === 'song') { stop(); step = 'read'; return mark(); } if (mode === 'song' && step === 'listen' && !r.ev) { stop(); open('follow'); } });
/* ── MIDI: คีย์บอร์ดจริงกดแทนการแตะ · เบราว์เซอร์ที่ไม่มี (iPhone/iPad) ไม่เห็นแถวนี้ ── */
const sings = (c) => (kind === 'marimba' ? c >= 48 && c <= 84 : kind === 'violin' ? c >= 55 && c <= 83 : c >= 21 && c <= 108);
const PAD = { 35: 'kick', 36: 'kick', 38: 'snare', 40: 'snare', 42: 'hihat', 44: 'hihat', 46: 'hihat', 48: 'tom1', 50: 'tom1', 45: 'tom2', 47: 'tom2', 41: 'floor', 43: 'floor', 49: 'crash', 57: 'crash', 51: 'ride', 59: 'ride' }; // ผังกลอง General MIDI
let port = null, linked = false;
function midiIn(data) {
  const cmd = data[0] & 0xf0, m = data[1], id = 'midi' + m; if (cmd === 0x80 || (cmd === 0x90 && !data[2])) return up(id);
  if (cmd !== 0x90 || spinning || (!loose() && mode !== 'song') || document.querySelector('dialog[open]')) return; S.unlock();
  if (kind === 'drums') { const d = PAD[m]; if (d) { drum(d); showDrum(d); } } else if (kind === 'bass') { const d = B.CELLS.find((c) => (B.cell(c) - m) % 12 === 0); if (d) { drum(d); showDrum(d); } }
  else if (tuned()) { const i = [0, 2, 4, 5, 7, 9, 11].indexOf(m % 12), q = H.DO + i + 7 * (Math.floor(m / 12) - 5); if (i >= 0 && H.has(kind, q)) key(q, id); } // คีย์ขาว โดกลาง = ด กลาง
  else if ((kind === 'piano' || west()) && sings(m)) key(m, id);
}
function ports() { const list = port ? [...port.inputs.values()].filter((p) => p.state !== 'disconnected') : []; linked = !!list.length; list.forEach((p) => { p.onmidimessage = (e) => midiIn(e.data); }); $('midiNow').textContent = linked ? list[0].name || T('on') : port ? T('noMidi') : ''; $('goMidi').hidden = linked; }
async function link() { try { port = await navigator.requestMIDIAccess(); port.onstatechange = ports; view.midi = true; saveView(); } catch (e) { port = null; delete view.midi; saveView(); return window.tanotToast(T('noMidi'), 'err'); } ports(); }
$('rMidi').hidden = !navigator.requestMIDIAccess; $('goMidi').addEventListener('click', link); if (view.midi && navigator.requestMIDIAccess) link();

/* ── ไมค์: เล่นเครื่องจริงในด่านทำนอง (โน้ตเดี่ยว ไม่สนช่วงคู่แปด) · ตั้งสาย · ฟังอย่างเดียว ไม่เก็บเสียง ── */
const ears = { on: false, next: null, tune: null, mute: 0 }, NP = window.MusicPitch;
const scaleOf = () => { if (tuned()) { const [a, b] = full(); return Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((m) => H.has(kind, m)); } return Array.from({ length: 12 }, (_, i) => 60 + i); };
function heard(f) {
  ears.vol = f.vol;   if (ears.tune) return needle(f); if (!ears.on || mode !== 'song' || step === 'listen' || r.ev || held.size || strung() || !r.notes[r.cur] || document.querySelector('dialog[open]')) { ears.next = null; return; }
  if (!ears.next) ears.next = NP.ear(); const n = r.notes[r.cur], goal = targets(n)[0], list = [goal, ...scaleOf()], i = ears.next(f, list.map((m) => pitch(m)), 0); if (i < 0) return;
  if (i) return judge(list[i], 'rolled'); if (n.low) judge(n.low, 'rolled'); judge(goal, 'rolled');
}
async function hearOn(v) { if (!v) { ears.on = false; S.deafen(); return draw(); } try { await S.listen(heard); ears.on = true; hush(); } catch (e) { ears.on = false; window.tanotToast(T('noMic'), 'err'); } draw(); }
pick('sMic', (v) => hearOn(v === 'on'));
const STRINGS = () => ({ guitar: K.KITS.guitar.open, uke: K.KITS.uke.open, bass: [28, 33, 38, 43], violin: [55, 62, 69, 76], duang: [8, 12].map((m) => pitch(m)), jakhe: [4, 8, 11].map((m) => pitch(m)) }[kind]);
const stringName = (m, i) => (kind === 'duang' ? nameOf([8, 12][i]) : kind === 'jakhe' ? nameOf([4, 8, 11][i]) : view.names === 'abc' ? named(m, 'en') : named(m, ui() === 'th' ? 'th' : 'do'));
function needle(f) {
  const q = ears.tune; if (performance.now() < ears.mute) return; if (!f.hz) { if (performance.now() - q.t > 1500) { q.c = null; tuneDraw(); } return; }
  const n = q.pick >= 0 ? { i: q.pick, cents: NP.near(f.hz, [q.list[q.pick]], true).cents } : NP.near(f.hz, q.list); q.t = performance.now(); q.c = q.c === null || q.i !== n.i || Math.abs(q.c - n.cents) > 60 ? n.cents : q.c * .7 + n.cents * .3; q.i = n.i; tuneDraw();
}
function tuneDraw() { const q = ears.tune, on = q && q.c !== null, c = on ? Math.max(-50, Math.min(50, q.c)) : 0, ok = on && Math.abs(q.c) <= 5; $('tuneDot').style.left = 50 + c + '%'; $('tuneBar').className = 'mu-tune' + (!on ? '' : ok ? ' ok' : ' go'); $('tuneOut').textContent = !on ? '' : ok ? T('fit') : T(q.c < 0 ? 'flat' : 'high'); $('tuneStr').querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === (on ? q.i : q ? q.pick : -1))); }); }
$('goTune').addEventListener('click', async () => {
  $('setDlg').close(); S.unlock(); letGo(); const list = STRINGS(); ears.tune = { list, pick: -1, i: -1, c: null, t: 0 }; $('tuneStr').innerHTML = list.map((m, i) => `<button type="button" data-v="${i}">${stringName(m, i)}</button>`).join(''); tuneDraw(); S.prepare(kind, list); $('tuneDlg').showModal();
  if (ears.on) return; try { await S.listen(heard); if (!ears.tune) S.deafen(); } catch (e) { if (ears.tune) $('tuneOut').textContent = T('noMic'); }
});
$('tuneStr').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !ears.tune) return; const q = ears.tune, i = +b.dataset.v; S.unlock(); q.pick = i; q.i = i; q.c = null; ears.mute = performance.now() + 1700; if (q.off) q.off(.03); q.off = S.play(kind, q.list[i], .8, 0, 0, S.now() + 1.4); tuneDraw(); }); // ให้ฟังเสียงที่ถูก แล้วตั้งสายนั้น
$('tuneDlg').addEventListener('close', () => { if (ears.tune && ears.tune.off) ears.tune.off(.03); ears.tune = null; if (!ears.on) S.deafen(); });
let size = 0; addEventListener('resize', () => { cancelAnimationFrame(size); size = requestAnimationFrame(() => { draw(true); if (mode === 'song') { staff(); mark(); } if (mode === 'make') remake(); }); });
window.OME_LANG.onChange(() => { draw(); if (mode === 'make') M.staff(); });
window.TanotData.onChange((ks) => { if (mode === 'home' && ks.includes(PLAY)) draw(); if (mode === 'make' && ks.includes(M.SONGS)) M.sync(); });

const M = maker({ $, T, num, glyph, five, letter, room, CELL, CLEF, SHARP, letters: LETTERS, draw, on: () => mode === 'make', band: () => view.band !== 'off', pitch: (m) => (tuned() ? pitch(m) : m), quiet: letGo,
  setKind(k) { kind = k; draw(); prep(); }, sing(m) { sound(m, 'auto'); setTimeout(() => up('auto'), 200); },
  show(m, sec) { if (struck()) { if (st) st.strike(m); } keyDown(m, true); setTimeout(() => keyDown(m, false), Math.max(90, sec * 850)); } });
let ready = false; setTrack(view.track);
if (location.hash) history.replaceState(null, '', location.pathname + location.search); // เปิดหน้าใหม่เริ่มที่หน้าเลือกด่านเสมอ (เสียงต้องรอการแตะครั้งแรก)
draw();
Promise.all([import('./music-3d.js'), document.fonts ? Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 2500))]) : 0]).then(([m]) => {
  st = m.create($('view'), { goal: () => (mode === 'song' && step !== 'listen' && !r.ev && r.notes && r.notes[r.cur] ? targets(r.notes[r.cur]) : []), key, up, bow, string: pluck, strum: strummed, drum, wake: S.unlock }); window.MusicStage = st;
}).catch((e) => { if (!/webgl2|software gl/.test(e && e.message)) console.error(e); }).then(() => { ready = true; draw(true); if (mode === 'song') mark(); if (mode === 'make') M.staff(); prep(); });
window.MusicPlay = { get song() { return M.song; }, get run() { return r; }, clock, get lag() { return lag(); }, get step() { return step; }, feel: midiIn, hear: heard, get air() { return air.lv; }, get quiet() { return ears.vol < NP.QUIET; }, sounds: S.ready }; // สำหรับเทสต์
