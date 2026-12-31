// @ts-check
// ROADMAP แถว 21 (ภาษา L0) — ตัวแปลงข้อมูล tools/lang-data (ไม่มี DOM/เครือข่าย)
// known-answer จากไฟล์ดิบจำลองขนาดเล็กที่สร้างในเทสต์ — ไม่มีข้อมูลจริงของ Tatoeba/Wiktionary ใน repo
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const L = require(path.join(ROOT, 'tools', 'lang-data', 'lib.js'));
const BUILD = path.join(ROOT, 'tools', 'lang-data', 'build.mjs');

test.describe('ระดับจากอันดับความถี่', () => {
  test('ขอบของแต่ละช่วง', () => {
    const cases = [[1, 1], [500, 1], [501, 2], [1200, 2], [1201, 3], [2500, 3], [2501, 4], [5000, 4], [5001, 5], [8000, 5], [8001, 6], [50000, 6]];
    for (const [r, lv] of cases) expect(L.levelOfRank(r), 'rank ' + r).toBe(lv);
  });
});

test.describe('FrequencyWords', () => {
  test('อ่านบรรทัด "คำ จำนวน" → อันดับตามลำดับบรรทัด, NFC + ตัวพิมพ์เล็ก, ข้ามบรรทัดเสีย/ซ้ำ', () => {
    const f = L.parseFreq(['you 22484400', 'I 19975318', 'the 17594291', '', 'bad', 'x notnum', 'YOU 5', 'café 9']);
    expect(f.list.map((e) => e.id)).toEqual(['you', 'i', 'the', 'café']);
    expect(f.rank.get('i')).toBe(2);
    expect(f.rank.get('café')).toBe(4); // NFC
    expect(f.list[0].count).toBe(22484400);
  });
});

test.describe('ตัดคำ + ประโยค', () => {
  test('ภาษาเว้นวรรค: คำตัวพิมพ์เล็ก คง apostrophe ภายในคำ', () => {
    expect(L.tokenize("Let's try SOMETHING, now!", 'en')).toEqual(["let's", 'try', 'something', 'now']);
  });
  test('ตัวเลขล้วนไม่นับเป็นคำ', () => {
    expect(L.tokenize('I have 3 cats', 'en')).toEqual(['i', 'have', 'cats']);
  });
  test('ภาษาไม่เว้นวรรคใช้ Intl.Segmenter ตัดตามภาษา', () => {
    const t = L.tokenize('私は学生です。', 'ja');
    expect(t.join('')).toBe('私は学生です');
    expect(t.length).toBeGreaterThan(1);
  });
  test('maxLen: ละติน ≤ 12 คำ · CJK ≤ 25 ตัวอักษร', () => {
    expect(L.lengthOk('one two three four five six seven eight nine ten eleven twelve', 'en')).toBe(true);
    expect(L.lengthOk('one two three four five six seven eight nine ten eleven twelve thirteen', 'en')).toBe(false);
    expect(L.lengthOk('あ'.repeat(25), 'ja')).toBe(true);
    expect(L.lengthOk('あ'.repeat(26), 'ja')).toBe(false);
  });
});

test.describe('กรองคำของภาษาที่ไม่ใช่ละติน', () => {
  const mk = (code, lines, kk, cands) => L.buildPack({ lang: 'lang-x', code, freq: L.parseFreq(lines), stop: new Set(), kaikki: kk ? new Map(kk) : null, candidates: cands || [], src: {} });
  test('ja: ตัดคะนะตัวเดียว, คำละติน, gloss บอกว่าเป็นพยางค์ ถ้าไม่มีคำแปลไทย', () => {
    const p = mk('ja', ['い 100', 'の 99', '私 98', 'ok 97', 'こんにちは 96', 'ア 95', 'する 94'], [
      ['い', { id: 'い', th: '', ipa: '', gloss: 'The hiragana syllable い.' }],
      ['私', { id: '私', th: '', ipa: '', gloss: 'I; me.' }],
      ['ok', { id: 'ok', th: '', ipa: '', gloss: 'okay' }],
      ['こんにちは', { id: 'こんにちは', th: '', ipa: '', gloss: 'hello' }],
      ['する', { id: 'する', th: '', ipa: '', gloss: 'to do' }],
    ]);
    expect(p.w.map((x) => x.id)).toEqual(['私', 'こんにちは', 'する']);
  });
  test('zh: เก็บตัวเดียวที่เป็นคำจริงได้ แต่ตัด radical/ตัวอักษร และคำละติน', () => {
    const p = mk('zh', ['我 9', '的 8', 'i 7', '氵 6'], [
      ['我', { id: '我', th: '', ipa: '', gloss: 'I; me' }],
      ['的', { id: '的', th: '', ipa: '', gloss: "possessive particle" }],
      ['氵', { id: '氵', th: '', ipa: '', gloss: 'Kangxi radical 85.' }],
      ['i', { id: 'i', th: '', ipa: '', gloss: 'the letter i' }],
    ]);
    expect(p.w.map((x) => x.id)).toEqual(['我', '的']);
  });
  test('ภาษาละติน (en): ไม่ตัด "letter" gloss และไม่ตัดคำตัวเดียว', () => {
    const p = mk('en', ['a 9', 'cat 8'], [['a', { id: 'a', th: '', ipa: '', gloss: 'The first letter of the English alphabet.' }], ['cat', { id: 'cat', th: '', ipa: '', gloss: 'feline' }]]);
    expect(p.w.map((x) => x.id)).toEqual(['a', 'cat']);
  });
  test('มี th แล้วไม่ตัดแม้ gloss เป็นตัวอักษร', () => {
    const p = mk('ja', ['私 9'], [['私', { id: '私', th: 'ฉัน', ipa: '', gloss: 'The kanji for watashi' }]]);
    expect(p.w.length).toBe(1);
  });
});

test.describe('จีน: กรองตัวอักษรตัวเต็ม (OpenCC TSCharacters)', () => {
  // ตารางจำลอง: ตัวเต็ม\tตัวย่อ (หลายค่าคั่นด้วยช่องว่าง) · 乾 อยู่ในทั้งสองฝั่ง = ใช้ร่วม ไม่นับเป็นตัวเต็มเฉพาะ
  const TS = '# comment\n這\t这\n說\t说\n們\t们\n乾\t干 乾\n';
  test('parseTsChars: เก็บเฉพาะตัวที่ไม่มีรูปตัวเองในค่า, ข้ามคอมเมนต์', () => {
    const t = L.parseTsChars(TS);
    expect([...t].sort()).toEqual(['們', '說', '這']);
    expect(t.has('乾')).toBe(false);
  });
  test('buildPack zh: ตัดคำและประโยคที่มีตัวเต็มเฉพาะ', () => {
    const trad = L.parseTsChars(TS);
    const p = L.buildPack({
      lang: 'lang-cn', code: 'zh', stop: new Set(), kaikki: null, tradChars: trad, src: {},
      freq: L.parseFreq(['我 9', '这 8', '這 7', '說 6', '乾 5']),
      candidates: [{ id: 1, text: '我这', en: 'x', th: '', au: false }, { id: 2, text: '我說', en: 'x', th: '', au: false }, { id: 3, text: '我乾', en: 'x', th: '', au: false }],
    });
    expect(p.w.map((x) => x.id)).toEqual(['我', '这', '乾']);
    expect(p.s.map((x) => x.id).sort()).toEqual([1, 3]);
  });
  test('ภาษาอื่นไม่ถูกกรองด้วยตารางนี้', () => {
    const p = L.buildPack({ lang: 'lang-jp', code: 'ja', stop: new Set(), kaikki: null, tradChars: L.parseTsChars(TS), src: {}, freq: L.parseFreq(['說 9']), candidates: [] });
    expect(p.w.map((x) => x.id)).toEqual(['說']);
  });
});

test.describe('kaikki (Wiktionary JSONL)', () => {
  const entry = {
    word: 'Water', lang_code: 'en', pos: 'noun',
    senses: [{ glosses: ['A transparent liquid.'] }],
    sounds: [{ tags: ['US'] }, { ipa: '/ˈwɔtɚ/' }],
    translations: [{ code: 'fr', word: 'eau' }, { code: 'th', lang: 'Thai', word: 'น้ำ' }, { code: 'th', word: 'วารี' }],
  };
  test('ดึงคำแปลไทยตัวแรก + IPA + gloss อังกฤษ', () => {
    const r = L.parseKaikkiLine(JSON.stringify(entry));
    expect(r).toEqual({ id: 'water', th: 'น้ำ', ipa: '/ˈwɔtɚ/', gloss: 'A transparent liquid.' });
  });
  test('ไม่มีคำแปลไทย → th ว่าง แต่ยังมี gloss', () => {
    const r = L.parseKaikkiLine(JSON.stringify({ word: 'cat', senses: [{ glosses: ['A feline.'] }] }));
    expect(r.th).toBe('');
    expect(r.gloss).toBe('A feline.');
  });
  test('บรรทัดเสีย/ว่าง/ไม่มี word = null (ไม่ throw)', () => {
    expect(L.parseKaikkiLine('')).toBeNull();
    expect(L.parseKaikkiLine('{not json')).toBeNull();
    expect(L.parseKaikkiLine('{"x":1}')).toBeNull();
  });
  test('หลายรายการของคำเดียวกัน: เก็บค่าแรกที่ไม่ว่างของแต่ละช่อง', () => {
    const m = new Map();
    L.mergeKaikki(m, { id: 'bank', th: '', ipa: '', gloss: 'A shore.' });
    L.mergeKaikki(m, { id: 'bank', th: 'ธนาคาร', ipa: '/bæŋk/', gloss: 'Money place.' });
    expect(m.get('bank')).toEqual({ id: 'bank', th: 'ธนาคาร', ipa: '/bæŋk/', gloss: 'A shore.' });
  });
});

test.describe('Tatoeba', () => {
  test('parseSentenceLine: id\\tlang\\ttext', () => {
    expect(L.parseSentenceLine('1276\teng\tLet\'s try something.')).toEqual({ id: 1276, lang: 'eng', text: "Let's try something." });
    expect(L.parseSentenceLine('x\teng\ty')).toBeNull();
    expect(L.parseSentenceLine('5\teng')).toBeNull();
  });
  test('parseLinkLine: id\\tid', () => {
    expect(L.parseLinkLine('10\t20')).toEqual([10, 20]);
    expect(L.parseLinkLine('a\tb')).toBeNull();
  });
  test('parseAudioLine: อนุญาตเฉพาะ license ที่ระบุเป็นรายการ (CC BY…), ปฏิเสธ NC/ND/ว่าง', () => {
    expect(L.parseAudioLine('1276\t55\tbob\tCC BY 4.0\thttp://x')).toBe(1276);
    expect(L.parseAudioLine('1277\t56\tamy\tCC BY-NC 4.0\thttp://x')).toBeNull();
    expect(L.parseAudioLine('1278\t57\tzed\tCC BY-ND 4.0\t')).toBeNull();
    expect(L.parseAudioLine('1279\t58\tnoone\t\t')).toBeNull();
    expect(L.parseAudioLine('1280\t59\tsa\tCC BY-SA 4.0\t')).toBe(1280);
    expect(L.parseAudioLine('1281\t60\tc0\tCC0 1.0\t')).toBe(1281);
  });
});

test.describe('buildPack', () => {
  const freq = L.parseFreq(['the 100', 'cat 90', 'sat 80', 'on 70', 'mat 60', 'tom 55', 'dog 50', 'zzz 1']);
  const kaikki = new Map([
    ['the', { id: 'the', th: '', ipa: '/ðə/', gloss: 'Definite article.' }],
    ['cat', { id: 'cat', th: 'แมว', ipa: '/kæt/', gloss: 'A feline.' }],
    ['sat', { id: 'sat', th: 'นั่ง', ipa: '', gloss: '' }],
    ['on', { id: 'on', th: 'บน', ipa: '', gloss: '' }],
    ['mat', { id: 'mat', th: 'เสื่อ', ipa: '', gloss: '' }],
    ['dog', { id: 'dog', th: 'หมา', ipa: '', gloss: '' }],
  ]);
  const cands = [
    { id: 11, text: 'The cat sat on the mat.', en: 'The cat sat on the mat.', th: 'แมวนั่งบนเสื่อ', au: true },
    { id: 12, text: 'Tom saw the dog.', en: 'Tom saw the dog.', th: '', au: false }, // tom ถูกตัดด้วย stop + saw ไม่มีในรายการ
    { id: 13, text: 'The dog sat.', en: 'The dog sat.', th: '', au: false },
    { id: 14, text: 'The zzz cat.', en: 'The zzz cat.', th: '', au: false },
    { id: 15, text: 'The cat sat on the mat.', en: 'dup', th: '', au: false }, // ข้อความซ้ำ
    { id: 16, text: 'The cat', en: '', th: '', au: false }, // ไม่มีคำแปลเลย
  ];
  const base = { lang: 'lang-en', code: 'en', freq, stop: new Set(['tom']), kaikki, candidates: cands, src: { freq: 'FrequencyWords@abc1234', tatoeba: '2026-11-26', wikt: 'kaikki 2026-11-26' } };

  test('คำ: ตัดคำใน stop, เรียงตามอันดับ, th/ipa/lv, gloss เฉพาะเมื่อไม่มี th', () => {
    const p = L.buildPack(base);
    expect(p.v).toBe(2);
    expect(p.lang).toBe('lang-en');
    expect(p.w.map((x) => x.id)).toEqual(['the', 'cat', 'sat', 'on', 'mat', 'dog']);
    expect(p.w.find((x) => x.id === 'tom')).toBeUndefined();
    const the = p.w.find((x) => x.id === 'the');
    expect(the).toEqual({ id: 'the', r: 1, g: 'Definite article.', ipa: '/ðə/' }); // th ว่าง = ไม่มีช่อง, ไม่มี lv
    const cat = p.w.find((x) => x.id === 'cat');
    expect(cat).toEqual({ id: 'cat', r: 2, th: 'แมว', ipa: '/kæt/' });
    expect(cat.g).toBeUndefined();
  });
  test('คำที่ไม่มีคำแปลและไม่มี gloss ถูกตัด เมื่อมี kaikki', () => {
    const p = L.buildPack(base);
    expect(p.w.find((x) => x.id === 'zzz')).toBeUndefined();
  });
  test('ไม่มี kaikki: เก็บทุกคำที่ไม่ติด stop (th ว่าง)', () => {
    const p = L.buildPack({ ...base, kaikki: null });
    expect(p.w.map((x) => x.id)).toEqual(['the', 'cat', 'sat', 'on', 'mat', 'dog', 'zzz']);
    expect(p.w[0]).toEqual({ id: 'the', r: 1 });
  });
  test('ประโยค: ทุกคำต้องอยู่ในรายการคำที่เก็บ · ไม่ซ้ำข้อความ · ต้องมีคำแปล · แท็ก au/lv/w', () => {
    const p = L.buildPack(base);
    expect(p.s.map((x) => x.id).sort((a, b) => a - b)).toEqual([11, 13]);
    const s = p.s.find((x) => x.id === 11);
    expect(s).toEqual({ id: 11, t: 'The cat sat on the mat.', th: 'แมวนั่งบนเสื่อ', lv: 1, au: 1 }); // en = ข้อความเอง ไม่เขียนซ้ำ, ไม่มี w
    expect(p.s.find((x) => x.id === 13)).toEqual({ id: 13, t: 'The dog sat.', lv: 1 });
    expect(p.s.some((x) => 'w' in x || 'n' in x)).toBe(false);
  });
  test('เพดานคำ/ประโยค', () => {
    const p = L.buildPack({ ...base, caps: { words: 3, sentences: 1 } });
    expect(p.w.length).toBe(3);
    expect(p.s.length).toBeLessThanOrEqual(1);
  });
  test('ระดับของประโยค = ระดับของคำที่ยากที่สุด', () => {
    const lines = [];
    const nm = (i) => 'w' + String.fromCharCode(97 + Math.floor(i / 26) % 26) + String.fromCharCode(97 + (i % 26));
    for (let i = 1; i <= 600; i++) lines.push(nm(i) + ' ' + (1000 - i));
    lines.push('hard 1');
    const f2 = L.parseFreq(lines);
    const p = L.buildPack({ ...base, freq: f2, kaikki: null, stop: new Set(), candidates: [{ id: 1, text: nm(1) + ' ' + nm(600) + ' hard', en: 'x', th: '', au: false }], caps: { words: 3000, sentences: 10 } });
    expect(p.s[0].lv).toBe(2); // hard = อันดับ 601 → lv 2
  });
  test('ผลคงที่: เรียก 2 ครั้ง = JSON เดียวกัน และชื่อไฟล์ตาม hash เนื้อหา', () => {
    const a = L.buildPack(base), b = L.buildPack(base);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const ba = L.packBytes(a), bb = L.packBytes(b);
    expect(ba.gz.equals(bb.gz)).toBe(true); // gzip ซ้ำได้ไบต์เดิม
    expect(ba.gz[9]).toBe(3);
    expect(require('zlib').gunzipSync(ba.gz).toString()).toBe(JSON.stringify(a));
    expect(ba.gz.length).toBeLessThan(ba.raw.length + 40);
    const ha = L.packFileName('lang-en', a);
    expect(ha).toMatch(/^lang-en-[0-9a-f]{8}\.json\.gz$/);
    const c = L.buildPack({ ...base, caps: { words: 2, sentences: 1 } });
    expect(L.packFileName('lang-en', c)).not.toBe(ha);
  });
});

test.describe('build.mjs (CLI) บนไฟล์ดิบจำลอง', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'langdata-'));
  const w = (n, s) => { const p = path.join(tmp, n); fs.writeFileSync(p, s); return p; };

  test('สร้าง pack + index.json จากไฟล์ดิบ แล้วรันซ้ำได้ไฟล์เดิม', () => {
    const freq = w('en_50k.txt', ['the 100', 'cat 90', 'sat 80', 'on 70', 'mat 60', 'dog 50'].join('\n') + '\n');
    const sent = w('sentences.tsv', [
      "1\teng\tThe cat sat on the mat.",
      "2\tthb\tignored",
      "3\ttha\tแมวนั่งบนเสื่อ",
      "4\teng\tThe dog sat.",
      "5\tfra\tLe chat.",
      "6\teng\tTom ran.",
    ].join('\n') + '\n');
    const links = w('links.tsv', ['1\t3', '3\t1', '4\t1'].join('\n') + '\n');
    const audio = w('audio.tsv', ['1\t9\tbob\tCC BY 4.0\t\\N', '4\t10\tamy\tCC BY-NC 4.0\t\\N'].join('\n') + '\n');
    const kaikki = w('kaikki.jsonl', [
      JSON.stringify({ word: 'cat', senses: [{ glosses: ['A feline.'] }], translations: [{ code: 'th', word: 'แมว' }] }),
      JSON.stringify({ word: 'the', senses: [{ glosses: ['Article.'] }] }),
      JSON.stringify({ word: 'sat', senses: [{ glosses: ['Past of sit.'] }] }),
      JSON.stringify({ word: 'on', senses: [{ glosses: ['Atop.'] }] }),
      JSON.stringify({ word: 'mat', senses: [{ glosses: ['A rug.'] }] }),
      JSON.stringify({ word: 'dog', senses: [{ glosses: ['A canine.'] }] }),
    ].join('\n') + '\n');
    const out = path.join(tmp, 'out');
    const args = [BUILD, '--lang', 'lang-en', '--freq', freq, '--sentences', sent, '--links', links, '--audio', audio, '--kaikki', kaikki,
      '--out', out, '--min-sentences', '1', '--freq-commit', 'abc1234', '--tatoeba-date', '2026-11-26', '--wikt-date', '2026-11-26'];
    const run = () => execFileSync('node', args, { encoding: 'utf8', cwd: tmp });
    const log = run();
    expect(log).toMatch(/lang-en/);
    const idx = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
    expect(idx.v).toBe(1);
    const e = idx.packs['lang-en'];
    expect(e.words).toBe(6);
    expect(e.sentences).toBe(2); // ประโยค 1 และ 4 (อังกฤษ: en = ข้อความเอง, th เฉพาะที่มีลิงก์ไทย)
    const gzBuf = fs.readFileSync(path.join(out, e.file));
    expect(e.bytes).toBe(gzBuf.length);
    const pack = JSON.parse(require('zlib').gunzipSync(gzBuf).toString('utf8'));
    expect(e.raw).toBe(Buffer.byteLength(JSON.stringify(pack)));
    expect(pack.src).toEqual({ freq: 'FrequencyWords@abc1234', tatoeba: '2026-11-26', wikt: 'kaikki 2026-11-26' });
    const s1 = pack.s.find((x) => x.id === 1);
    expect(s1.th).toBe('แมวนั่งบนเสื่อ');
    expect(s1.au).toBe(1);
    expect(pack.v).toBe(2);
    expect(pack.s.find((x) => x.id === 6)).toBeUndefined(); // Tom ran. มีคำนอกรายการ
    run();
    const idx2 = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
    expect(idx2.packs['lang-en'].file).toBe(e.file);
    expect(fs.readdirSync(out).filter((f) => f.startsWith('lang-en-')).length).toBe(1);
  });

  test('ประโยคน้อยกว่าเกณฑ์ (ค่าเริ่มต้น 300) = ออก 3 ไม่สร้างไฟล์', () => {
    const o = path.join(tmp, 'out4');
    let code = 0, msg = '';
    try { execFileSync('node', [BUILD, '--lang', 'lang-en', '--freq', w('f4.txt', 'the 5\ncat 4\n'), '--sentences', w('s4.tsv', '1\teng\tThe cat.\n'), '--out', o], { stdio: 'pipe' }); } catch (e) { code = e.status; msg = String(e.stderr); }
    expect(code).toBe(3);
    expect(msg).toMatch(/ประโยค/);
    expect(fs.existsSync(path.join(o, 'index.json'))).toBe(false);
  });

  test('lang-cn ไม่มี --opencc = ออกด้วยรหัสไม่ใช่ 0 พร้อมข้อความ ไม่สร้างไฟล์', () => {
    const o = path.join(tmp, 'out5');
    let code = 0, msg = '';
    try { execFileSync('node', [BUILD, '--lang', 'lang-cn', '--freq', w('f5.txt', '我 5\n'), '--out', o], { stdio: 'pipe' }); } catch (e) { code = e.status; msg = String(e.stderr); }
    expect(code).toBe(1);
    expect(msg).toMatch(/opencc/i);
    expect(fs.existsSync(o)).toBe(false);
  });

  test('ไม่มีไฟล์ความถี่ = ออกด้วยรหัสไม่ใช่ 0 และไม่สร้างไฟล์', () => {
    const out = path.join(tmp, 'out2');
    let code = 0;
    try { execFileSync('node', [BUILD, '--lang', 'lang-en', '--freq', path.join(tmp, 'nope.txt'), '--out', out], { stdio: 'pipe' }); } catch (e) { code = e.status; }
    expect(code).not.toBe(0);
    expect(fs.existsSync(out) ? fs.readdirSync(out).length : 0).toBe(0);
  });

  test('ภาษาที่ไม่มีข้อมูลต้นทาง (lang-yue ไม่มี FrequencyWords) = ออก 2 พร้อมข้อความ ไม่แต่งข้อมูล', () => {
    let code = 0, msg = '';
    try { execFileSync('node', [BUILD, '--lang', 'lang-yue', '--out', path.join(tmp, 'out3')], { stdio: 'pipe' }); } catch (e) { code = e.status; msg = String(e.stderr); }
    expect(code).toBe(2);
    expect(msg).toMatch(/lang-yue/);
  });
});

// ── ชุดรุ่น 3 (แถว 49b): คำหลัก CEFR + คำแปลไทย + รูปผันรวมที่คำหลัก + ประโยคครอบคลุมคำ ──
test.describe('ชุดรุ่น 3 (อังกฤษ)', () => {
  const kk = (rows) => { const m = new Map(); rows.forEach((o) => { const e = L.parseKaikkiFull(JSON.stringify(o)); if (e) L.mergeKaikkiFull(m, e); }); return m; };
  const KK = [
    { word: 'go', pos: 'verb', sounds: [{ ipa: '/ɡəʊ/', tags: ['Received-Pronunciation'] }, { ipa: '/ɡoʊ/', tags: ['General-American'] }], translations: [{ code: 'th', word: 'ไป' }], senses: [{ glosses: ['To move.'] }] },
    { word: 'went', pos: 'verb', senses: [{ glosses: ['past of go'], form_of: [{ word: 'go' }] }] },
    { word: 'June', pos: 'name', sounds: [{ ipa: '/dʒun/' }], senses: [{ glosses: ['The month.'] }] },
    { word: 'june', pos: 'noun', senses: [{ glosses: ['alt form'] }] },
    { word: 'cats', pos: 'noun', senses: [{ glosses: ['plural'], form_of: [{ word: 'cat' }] }] },
    { word: 'cat', pos: 'noun', senses: [{ glosses: ['A feline.'] }] },
    { word: 'goest', pos: 'verb', senses: [{ glosses: ['archaic'], tags: ['archaic'], form_of: [{ word: 'go' }] }] },
  ];
  const CEFR = 'headword,pos,CEFR,x\ngo,verb,A1,\ngo,noun,B2,\ncat,noun,A1,\ncolour/color,noun,A1,\njune,noun,A2,\ndamn,verb,B1,\nabate,verb,C2,\n';
  const TH = '# หมายเหตุ\ngo=ไป\ncat=แมว\ncolour=สี\njune=มิถุนายน\nabate=บรรเทา\ngonna=กำลังจะ\ni=ฉัน\nred=แดง\nlike=ชอบ\n';
  const base = (over = {}) => ({
    lang: 'lang-en', code: 'en', src: {}, stop: new Set(['damn', 'tom']), kaikki: kk(KK), cefr: L.parseCefr([CEFR]), th: L.parseMap(TH), of: L.parseMap('goes=go\n'),
    freq: L.parseFreq(['i 99', 'go 98', 'like 97', 'went 96', 'cat 95', 'cats 94', 'don 93', 'gonna 92', 'color 91', 'red 90', 'goest 89', 'tom 88', 'goes 87']),
    prev: { v: 2, w: [{ id: 'don', r: 7, g: 'a professor' }, { id: 'went', r: 4 }, { id: 'tom', r: 12, g: 'name' }], s: [{ id: 900, t: 'Tom went.', en: 'Tom went.' }] },
    candidates: [{ id: 1, text: "I don't like cats.", th: '', au: false }, { id: 2, text: 'I like red cats.', th: 'ฉันชอบแมวสีแดง', au: false }, { id: 3, text: 'Unknownword cat.', th: 'x', au: false }],
    ...over,
  });
  test('parseCefr: หลายชนิดคำ = ระดับต่ำสุด · colour/color = คำเดียวกัน', () => {
    const c = L.parseCefr([CEFR]);
    expect(c.lv.get('go')).toBe(1);
    expect(c.lv.has('color')).toBe(false);
    expect(c.of.get('color')).toBe('colour');
  });
  test('parseMap: คำซ้ำหรือบรรทัดผิดรูป = error', () => {
    expect(() => L.parseMap('a=1\na=2')).toThrow(/คำซ้ำ/);
    expect(() => L.parseMap('ไม่มีเครื่องหมาย')).toThrow();
  });
  test('ตารางคำ: ระดับ CEFR, คำแปล + แหล่งที่มา, เสียงอเมริกันก่อน, รูปผันอยู่กับคำหลัก, stop ไม่เป็นคำหลัก', () => {
    const p = L.buildPackV3(base());
    const w = Object.fromEntries(p.w.map((x) => [x.id, x]));
    expect(p.v).toBe(3);
    expect(w.go).toMatchObject({ lv: 1, th: 'ไป', ts: 'w', ipa: '/ɡoʊ/' });
    expect(w.cat).toMatchObject({ lv: 1, th: 'แมว' });
    expect(w.cat.ts).toBeUndefined();
    expect(w.june.ipa).toBe('/dʒun/');
    expect(w.gonna.lv).toBe(1);        // นอก CEFR = ระดับจากอันดับ
    expect(w.abate).toMatchObject({ lv: 6 });
    expect(w.damn).toBeUndefined();
    expect(p.f).toContain('go went goes');
    expect(p.f).toContain('cat cats');
    expect(p.f).toContain('colour color');
    expect(p.f.join(' ')).not.toContain('goest');
    // haven't ถูกตัดเป็น haven ในไฟล์ความถี่ = อันดับหลอก
    const q = L.buildPackV3(base({ cefr: L.parseCefr([CEFR + 'haven,noun,B1,\n']), freq: L.parseFreq(['haven 99', 'go 98']) }));
    expect(q.w.filter((x) => !x.h).slice(0, 1).map((x) => x.id)).toEqual(['go']);
  });
  test('เสียงอ่าน: รูปเต็มก่อนรูปลดเสียง/สำเนียงถิ่น · ipa/en.txt ทับได้', () => {
    const one = (sounds, ipa) => L.buildPackV3(base({ kaikki: kk([{ word: 'go', sounds, senses: [{ glosses: ['x'] }] }]), ipa: L.parseMap(ipa || '') })).w.find((x) => x.id === 'go').ipa;
    expect(one([{ ipa: '/ɡə/' }, { ipa: '/ɡoʊ/' }])).toBe('/ɡoʊ/');
    expect(one([{ ipa: '/ɡaː/', tags: ['Southern-US'] }, { ipa: '/ɡoʊ/', tags: ['stressed'] }])).toBe('/ɡoʊ/');
    expect(one([{ ipa: '/ɡoʊ/' }], 'go=/ทับ/')).toBe('/ทับ/');
  });
  test('ไม่มีการ์ดเก่าหาย: ทุกคำและทุกประโยคของชุดเดิมยังอยู่ (คำที่ไม่สอนแล้ว = h)', () => {
    const p = L.buildPackV3(base());
    const w = Object.fromEntries(p.w.map((x) => [x.id, x]));
    expect(w.don).toEqual({ id: 'don', r: 7, h: 1, g: 'a professor' });
    expect(w.tom).toMatchObject({ h: 1 });
    expect(p.f.some((l) => l.split(' ').slice(1).includes('went'))).toBe(true);
    expect(p.s.find((x) => x.id === 900).t).toBe('Tom went.');
    // ประโยคไม่เหมาะ: ของเก่าซ่อน (ยังเปิดการ์ดได้) ของใหม่ไม่เข้าชุด
    const v = L.buildPackV3(base({ th: L.parseMap(TH + 'rape=ข่มขืน\n'), prev: { v: 2, w: [], s: [{ id: 901, t: 'Rape cat.' }] }, candidates: [{ id: 5, text: 'I rape.', th: 'x', au: false }] }));
    expect(v.s).toEqual([{ id: 901, t: 'Rape cat.', h: 1 }]);
    // สร้างซ้ำจากชุดรุ่น 3 เอง: รูปผันและคำซ่อนยังครบ
    const q = L.buildPackV3(base({ prev: p, kaikki: kk(KK.slice(0, 1)) }));
    const ids = new Set(q.w.map((x) => x.id).concat(...q.f.map((l) => l.split(' '))));
    p.w.map((x) => x.id).concat(...p.f.map((l) => l.split(' '))).forEach((id) => expect(ids.has(id), id).toBe(true));
  });
  test("ประโยค: don't นับว่ารู้ได้จาก do · คำนอกชุดตัดทิ้ง · ไม่มีช่อง lv", () => {
    const p = L.buildPackV3(base({ th: L.parseMap(TH + 'do=ทำ\n') }));
    expect(p.s.map((x) => x.id)).toEqual([1, 2, 900]);
    expect(p.s[1]).toEqual({ id: 2, t: 'I like red cats.', th: 'ฉันชอบแมวสีแดง' });
    const q = L.buildPackV3(base());   // ไม่มี do ในชุด → ประโยค don't ใช้ไม่ได้
    expect(q.s.map((x) => x.id)).toEqual([2, 900]);
  });
  test('ชุดอังกฤษที่ขึ้นเว็บ: เกณฑ์ของแถว 49b', () => {
    const dir = path.join(ROOT, 'lang-packs'), m = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).packs['lang-en'];
    const buf = fs.readFileSync(path.join(dir, m.file)), p = JSON.parse(require('zlib').gunzipSync(buf).toString('utf8'));
    expect(p.v).toBe(3);
    expect(buf.length).toBeLessThanOrEqual(500 * 1024);
    const heads = p.w.filter((x) => !x.h), lemma = new Map();
    p.f.forEach((l) => { const a = l.split(' '); a.slice(1).forEach((x) => lemma.set(x, a[0])); });
    expect(heads.length).toBe(m.words);
    expect(heads.filter((x) => x.th).length / heads.length).toBeGreaterThanOrEqual(0.98);
    const used = new Set();
    p.s.forEach((s) => L.tokenize(s.t, 'en').forEach((t) => { [t, L.contractionBase(t)].forEach((x) => used.add(lemma.get(x) || x)); }));
    const easy = heads.filter((x) => x.lv <= 3);
    expect(easy.filter((x) => used.has(x.id)).length / easy.length).toBeGreaterThanOrEqual(0.8);
    const all = new Set(p.w.map((x) => x.id).concat([...lemma.keys()]));
    ['went', 'don', 'cats', 'children', 'jesus', 'uh', 'york', 'better', 'color'].forEach((id) => expect(all.has(id), id).toBe(true));
    expect(all.size).toBe(p.w.length + lemma.size); // ไม่มีคำเดียวอยู่สองที่
  });
});
