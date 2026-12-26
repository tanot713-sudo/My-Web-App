// หน้าเสียง (text-to-speech.html): อัดเสียง คลังไฟล์ และเครื่องเล่น — rec-calc.js + rec-page.js
// ไมค์ = สัญญาณปลอมของ Chromium (บี๊บทุกวินาที) · ข้อมูลทั้งหมดแต่งเอง · ไม่ถอดเสียงจริง (โมเดลอยู่ใน asr*.spec.js)
const { test, expect } = require('@playwright/test');
const C = require('../rec-calc.js');
const E = require('../audio-edit.js');

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }, permissions: ['microphone'], locale: 'th-TH' });

/* wav โมโน 8kHz ยาว sec วินาที ดังครึ่งหลัง */
function wav(sec) {
  const n = 8000 * sec, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 4) * (i > n / 2 ? 16000 : 400)), 44 + i * 2);
  return b;
}
const file = (name, sec) => ({ name, mimeType: 'audio/wav', buffer: wav(sec || 60) });
async function open(page, hash) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/text-to-speech.html' + (hash || ''));
  await page.waitForFunction(() => window.TanotRec && window.__tts);
  return errors;
}
const rows = (page, s) => page.evaluate((s) => new Promise((res) => {
  const q = indexedDB.open('tanot-audio', 1);
  q.onsuccess = () => { const g = q.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { q.result.close(); res(g.result.map((r) => ({ ...r, blob: r.blob && r.blob.size }))); }; };
}), s);
const sec = (page, id) => page.evaluate((id) => { const [m, s] = document.getElementById(id).textContent.split(':').map(Number); return m * 60 + s; }, id);

test.describe('rec-calc', () => {
  test('เวลา นามสกุล ชื่อไฟล์ ชนิดไฟล์', () => {
    expect([0, 71.9, 3661, -4, NaN].map(C.fmt)).toEqual(['0:00', '1:11', '1:01:01', '0:00', '0:00']);
    expect([C.extOf('audio/mp4'), C.extOf('audio/webm;codecs=opus'), C.extOf('', 'ประชุม.MP3'), C.extOf('audio/wav')]).toEqual(['m4a', 'webm', 'mp3', 'wav']);
    expect(C.safeName(' ก/ข: "ค" ')).toBe('ก ข ค');
    expect(C.pickMime((m) => m === 'audio/mp4')).toBe('audio/mp4');
    expect(C.pickMime(() => false)).toBe('');
  });
  test('นาฬิกาไม่นับช่วงพัก', () => {
    let t = 0; const k = C.createClock(() => t);
    k.start(); t = 5000; k.pause(); t = 60000; expect(k.sec()).toBe(5); k.start(); t = 62000; expect(k.sec()).toBe(7); expect(k.running()).toBe(true);
  });
  test('คลื่นเสียง: คงค่าสูงสุด ไม่เกินจำนวนแท่ง', () => {
    const l = Array(1000).fill(0.1); l[777] = 0.9;
    const p = C.reducePeaks(l, 100);
    expect(p.length).toBe(100); expect(Math.max(...p)).toBe(0.9);
    const pcm = new Float32Array(16000); pcm.fill(0.5, 8000);
    const q = C.peaksOf({ length: pcm.length, segment: (a, b) => pcm.slice(a, b) }, 10);
    expect(q).toEqual([0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5]);
    expect((C.wavePath([0, 1, 0.5], 1).match(/M/g) || []).length).toBe(2);
  });
  test('รวมช่วงคำพูดเป็นบรรทัด ข้อความครบทุกคำ', () => {
    const l = C.lines([{ start: 0, end: 5, text: 'ก' }, { start: 5, end: 13, text: 'ข' }, { start: 13, end: 15, text: 'ค' }, { start: 20, end: 22, text: 'ง' }, { start: 22, end: 23, text: ' ' }]);
    expect(l).toEqual([{ start: 0, end: 13, text: 'ก ข' }, { start: 13, end: 15, text: 'ค' }, { start: 20, end: 22, text: 'ง' }]);
    expect([-1, 0, 12.9, 13, 19, 99].map((p) => C.activeLine(l, p))).toEqual([-1, 0, 0, 1, 1, 2]);
  });
  test('ปักจุดแล้วกดซ้ำใกล้ๆ = เอาออก', () => {
    let m = C.toggleMark([], 10); m = C.toggleMark(m, 4); expect(m).toEqual([4, 10]);
    expect(C.toggleMark(m, 10.8)).toEqual([4]);
  });
});

test('อัด พัก ปักจุด หยุด แล้วไฟล์อยู่ครบหลังรีโหลดและเล่นได้', async ({ page }) => {
  const errors = await open(page);
  await page.click('#recStart');
  await expect(page.locator('#recStage')).toBeVisible();
  await expect.poll(() => sec(page, 'recTime')).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate(() => document.getElementById('recLive').getAttribute('d').length)).toBeGreaterThan(100);
  await page.click('#recMark');
  await expect(page.locator('#recLiveMarks .badge')).toHaveCount(1);
  await page.click('#recPause');
  await expect(page.locator('#recState')).toHaveText('พักอยู่');
  const at = await page.textContent('#recTime');
  await page.waitForTimeout(1300);
  expect(await page.textContent('#recTime')).toBe(at);
  await page.click('#recPause');
  await expect.poll(() => sec(page, 'recTime')).toBeGreaterThanOrEqual(4);
  await page.click('#recStop');
  await expect(page.locator('#recPlayer')).toBeVisible();
  await expect(page.locator('.toast-region')).toContainText('บันทึกแล้ว');
  expect((await rows(page, 'parts')).length).toBe(0);
  await page.reload();
  await expect(page.locator('.rec-row')).toHaveCount(1);
  await expect(page.locator('#recMarks .chip')).toHaveCount(1);
  const [r] = await rows(page, 'recs'), [b] = await rows(page, 'blobs');
  expect(r.state).toBe('done'); expect(r.dur).toBeGreaterThan(3.5); expect(r.dur).toBeLessThan(8); expect(b.blob).toBe(r.size); 
  expect(Math.max(...r.peaks)).toBeGreaterThan(0.5);         // บี๊บของไมค์ปลอมดัง ~1 แต่สั้น ~45 ms — มาตรวัดต้องไม่ฟังเป็นช่วงๆ จนพลาด
  await page.click('#recMarks .chip');                       // กรอได้แม้ไฟล์ webm ไม่มีความยาวในหัวไฟล์
  await expect.poll(() => page.evaluate(() => document.getElementById('recAudio').currentTime)).toBeGreaterThan(1.5);
  await page.click('#recPlay');
  await expect(page.locator('#recPlay')).toHaveAttribute('aria-label', 'พัก');
  const p0 = await page.evaluate(() => document.getElementById('recAudio').currentTime);
  await expect.poll(() => page.evaluate(() => document.getElementById('recAudio').currentTime)).toBeGreaterThan(p0 + 0.3);
  expect(errors).toEqual([]);
});

test('แท็บปิดกลางทาง: เปิดใหม่แล้วกู้ส่วนที่อัดไว้ และไม่แย่งไฟล์ที่อีกแท็บกำลังอัด', async ({ page, context }) => {
  await open(page);
  await page.click('#recStart');
  await expect.poll(async () => (await rows(page, 'parts')).length, { timeout: 15000 }).toBeGreaterThanOrEqual(1);
  const other = await context.newPage();
  await open(other);
  await expect(other.locator('#recEmpty')).toBeVisible();
  await other.waitForTimeout(400);
  expect((await rows(other, 'recs'))[0].state).toBe('rec');
  await page.close({ runBeforeUnload: false });
  await other.reload();
  await expect(other.locator('.rec-row')).toHaveCount(1);
  const [r] = await rows(other, 'recs');
  expect(r.state).toBe('done'); expect(r.dur).toBeGreaterThan(3);
  expect((await rows(other, 'parts')).length).toBe(0);
  await other.click('#recPlay');
  await expect.poll(() => other.evaluate(() => document.getElementById('recAudio').currentTime)).toBeGreaterThan(0.3);
});

test('เขียนลงเครื่องไม่ได้: เตือนระหว่างอัด ไฟล์ยังฟังและดาวน์โหลดได้', async ({ page }) => {
  await page.addInitScript(() => { const o = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (s, m) { if (this.name === 'tanot-audio' && m === 'readwrite') throw new DOMException('full', 'QuotaExceededError'); return o.apply(this, arguments); }; });
  await open(page);
  await page.click('#recStart');
  await expect(page.locator('#recWarn')).toBeVisible();
  await expect.poll(() => sec(page, 'recTime')).toBeGreaterThanOrEqual(1);
  await page.click('#recStop');
  await expect(page.locator('#recMsg')).toContainText('บันทึกลงเครื่องไม่ได้');
  await expect(page.locator('#recDl')).toHaveAttribute('href', /^blob:/);
  await expect(page.locator('#recDl')).toHaveAttribute('download', /\.(webm|m4a)$/);
});

test('ไมค์ถูกปฏิเสธ: บอกสาเหตุ และกดอัดใหม่ได้', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  const errors = await open(page);
  await page.click('#recStart');
  await expect(page.locator('#recNote')).toContainText('ยังไม่ได้อนุญาตให้ใช้ไมค์');
  await expect(page.locator('#recStart')).toBeEnabled();
  await expect(page.locator('#recStage')).toBeHidden();
  expect(errors).toEqual([]);
});

test('นำเข้า เปลี่ยนชื่อ ข้าม 15 วิ ความเร็ว ปักจุด ลบ', async ({ page }) => {
  await open(page);
  await page.setInputFiles('#asrFile', file('ประชุมทีม.wav', 60));
  await expect(page.locator('#recName')).toHaveText('ประชุมทีม');
  await expect(page.locator('#recDur')).toHaveText('1:00');
  await expect.poll(async () => (await rows(page, 'recs'))[0].peaks.length).toBeGreaterThan(100); // คลื่นวาดเองหลังนำเข้า
  await page.click('#recFwd'); await page.click('#recFwd');
  await expect(page.locator('#recPos')).toHaveText('0:30');
  await page.click('#recPin');
  await expect(page.locator('#recMarks .chip')).toHaveText('0:30');
  await expect(page.locator('#recPin')).toHaveText('เอาจุดออก');
  await page.click('#recBack');
  await expect(page.locator('#recPos')).toHaveText('0:15');
  await expect(page.locator('#recPin')).toHaveText('ปักจุด');
  await page.click('#recSpeed'); await page.click('#recSpeed');
  expect(await page.evaluate(() => document.getElementById('recAudio').playbackRate)).toBe(1.5);
  await page.click('#recRename'); await page.fill('#recNameIn', 'บทที่ 1/2'); await page.press('#recNameIn', 'Enter');
  await expect(page.locator('.rec-row .nm')).toHaveText('บทที่ 1/2');
  await expect(page.locator('#recDl')).toHaveAttribute('download', 'บทที่ 1 2.wav');
  await page.setInputFiles('#asrFile', file('สอง.wav', 3));
  await expect(page.locator('.rec-row')).toHaveCount(2);
  await page.click('.rec-row:nth-child(2)');
  await expect(page.locator('#recName')).toHaveText('บทที่ 1/2');
  await page.click('#recDel');
  await page.getByRole('button', { name: 'ลบ', exact: true }).last().click();
  await expect(page.locator('.rec-row')).toHaveCount(1);
  await expect(page.locator('#recName')).toHaveText('สอง');
  await expect.poll(async () => (await rows(page, 'blobs')).length).toBe(1);
});

test('ข้อความวิ่งตามเสียง กดบรรทัดแล้วเสียงกระโดด และจำข้อความ/สรุปต่อไฟล์', async ({ page }) => {
  await open(page);
  await page.setInputFiles('#asrFile', file('ก.wav', 60));
  await expect(page.locator('#asrGoBtn')).toHaveText('ถอดเสียงเป็นข้อความ');
  await page.evaluate(() => { const id = TanotRec.current(); TanotRec.saveText(id, [{ start: 0, end: 13, text: 'เปิดประชุม' }, { start: 20, end: 33, text: 'งบประมาณ' }, { start: 40, end: 50, text: 'ปิดประชุม' }], ''); TanotRec.saveSummary(id, 'สรุปของไฟล์ ก'); });
  await expect(page.locator('.rec-line')).toHaveCount(3);
  await page.click('.rec-line:nth-child(2)');
  await expect(page.locator('#recPos')).toHaveText('0:20');
  await expect(page.locator('.rec-line[aria-current]')).toContainText('งบประมาณ');
  await page.setInputFiles('#asrFile', file('ข.wav', 3));
  await expect(page.locator('#asrResultWrap')).toBeHidden();
  expect(await page.inputValue('#asrResult')).toBe('');
  await expect.poll(async () => (await rows(page, 'recs')).length).toBe(2);
  await page.reload();
  await page.click('.rec-row:nth-child(2)');
  await expect(page.locator('.rec-line')).toHaveCount(3);
  await expect(page.locator('#asrGoBtn')).toHaveText('ถอดเสียงใหม่');
  await page.click('#txtTabs [data-tab="sum"]');
  await expect(page.locator('#meetingSumResult')).toHaveValue('สรุปของไฟล์ ก');
});

test('แท็บอ่านข้อความ: #read เปิดตรง, เลือกเสียง, ล้าง (เรียกคืนได้), ปุ่มสร้างปิดเมื่อว่าง', async ({ page }) => {
  const errors = await open(page, '#read');
  await expect(page.locator('#readPanel')).toBeVisible();
  await expect(page.locator('#recPanel')).toBeHidden();
  await expect(page.locator('#dlGenerateBtn')).toBeDisabled();
  await page.fill('#ttsText', 'hello there');
  await expect(page.locator('#dlGenerateBtn')).toBeEnabled();
  await expect(page.locator('#dlVoiceNote')).toBeVisible();
  await page.fill('#ttsText', 'สวัสดี');
  await expect(page.locator('#dlVoiceNote')).toBeHidden();
  await page.click('#voiceSeg button:nth-child(2)');
  expect(await page.inputValue('#dlVoice')).toContain('riko');
  await expect(page.locator('#voiceSeg button:nth-child(2)')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#ttsClear');
  expect(await page.inputValue('#ttsText')).toBe('');
  await expect(page.locator('#ttsClear')).toBeHidden();
  await page.keyboard.press('Control+z');
  expect(await page.inputValue('#ttsText')).toBe('สวัสดี');
  await page.click('#tabRec');
  await expect(page.locator('#recPanel')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  expect(errors).toEqual([]);
});

test.describe('แก้ ค้น ส่งออก (rec-calc)', () => {
  const segs = [{ start: 0, end: 5, text: 'ก' }, { start: 5, end: 13, text: 'ข' }, { start: 20, end: 22, text: 'ค', para: true }];
  test('แก้รายบรรทัด: บรรทัดที่ไม่แตะคงเวลาละเอียดเดิม, บรรทัดว่าง = เอาออก, จำนวนบรรทัดไม่เลื่อน', () => {
    expect(C.applyEdits(segs, ['ก ข', 'ค'])).toEqual(segs);
    expect(C.applyEdits(segs, ['ก ข', 'คน\nใหม่ '])).toEqual([segs[0], segs[1], { start: 20, end: 22, text: 'คน ใหม่', para: true }]);
    const r = C.applyEdits(segs, ['งบ', 'ค']);
    expect(r).toEqual([{ start: 0, end: 13, text: 'งบ' }, segs[2]]);
    expect(C.lines(r).length).toBe(2);
    expect(C.applyEdits(segs, ['', 'ค'])).toEqual([segs[2]]);
  });
  test('ค้น: ไม่สนตัวพิมพ์ เครื่องหมายพิเศษไม่ใช่ regex', () => {
    const l = [{ text: 'Budget (งบ) budget' }, { text: 'อื่น' }, { text: 'งบ' }];
    expect(C.find(l, 'BUDGET')).toEqual([{ line: 0, a: 0, b: 6 }, { line: 0, a: 12, b: 18 }]);
    expect(C.find(l, '(งบ)').length).toBe(1); expect(C.find(l, 'งบ').length).toBe(2); expect(C.find(l, ' ')).toEqual([]); expect(C.find(l, '[')).toEqual([]);
  });
  test('SRT: รูปแบบเวลา, แบ่งช่วงยาว, ไม่ซ้อนกัน, ข้อความครบ', () => {
    const long = 'วันนี้เราจะพูดเรื่องงบประมาณของโครงการปรับปรุงระบบไฟฟ้า '.repeat(4).trim();
    const out = C.srt([{ start: 1.5, end: 21.5, text: long }, { start: 20, end: 20, text: 'ครับ' }, { start: 3661.25, end: 3662, text: 'จบ' }]);
    const cues = out.trim().split('\r\n\r\n').map((c) => c.split('\r\n'));
    expect(cues.map((c) => +c[0])).toEqual(cues.map((_, i) => i + 1));
    expect(cues[0][1]).toMatch(/^00:00:01,500 --> 00:00:\d\d,\d{3}$/);
    expect(cues[cues.length - 1].slice(1)).toEqual(['01:01:01,250 --> 01:01:02,000', 'จบ']);
    let last = ''; cues.forEach((c) => { const [a, b] = c[1].split(' --> '); expect(a >= last && b > a).toBe(true); last = b; c.slice(2).forEach((r) => expect(r.length).toBeLessThanOrEqual(42)); });
    expect(cues.slice(0, -2).map((c) => c.slice(2).join('')).join('').replace(/\s/g, '')).toBe(long.replace(/\s/g, ''));
  });
});

test.describe('audio-edit', () => {
  const R = 16000, db = (x, a, b) => { let s = 0; for (let i = a * R; i < b * R; i++) s += x[i] * x[i]; return 10 * Math.log10(s / ((b - a) * R) + 1e-12); };
  /* พูด 0–3, เงียบ 3–6, พูด 6–10 + เสียงซ่าคงที่ */
  function make(noise) {
    let sd = 7; const x = new Float32Array(R * 10);
    for (let i = 0; i < x.length; i++) { const t = i / R; sd = sd * 16807 % 2147483647; x[i] = (t < 3 || t >= 6 ? 0.25 * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(t * 20)) : 0) + (sd / 2147483647 * 2 - 1) * noise; }
    return x;
  }
  test('ลดเสียงรบกวน: ช่วงเงียบเบาลง ≥ 10 dB เสียงพูดเท่าเดิม · แยกไม่ออก = ไม่แตะ', () => {
    const x = make(0.01), before = x.slice();
    expect(E.denoise(x, R)).toBe(true);
    expect(db(before, 3.5, 5.5) - db(x, 3.5, 5.5)).toBeGreaterThan(10);
    expect(Math.abs(db(before, 1, 2.5) - db(x, 1, 2.5))).toBeLessThan(0.5);
    const tone = new Float32Array(R * 5).map((_, i) => 0.3 * Math.sin(i / 9)), t0 = tone.slice();
    expect(E.denoise(tone, R)).toBe(false); expect(tone).toEqual(t0);
  });
  test('ตัดช่วงเงียบเหลือข้างละ 0.2 วิ · ตัดหัวท้าย · เงียบทั้งไฟล์ไม่ตัดจนว่าง', () => {
    const k = E.keepSpeech(make(0.001), R, 0, 10);
    expect(k.length).toBe(2);
    [0, 3.2, 5.8, 10].forEach((v, i) => expect(Math.abs(k[i >> 1][i % 2] - v)).toBeLessThan(0.05));
    const r = E.process(make(0.001), R, { from: 1, to: 9, silence: true });
    expect(r.samples.length / R).toBeGreaterThan(5.2); expect(r.samples.length / R).toBeLessThan(5.6);
    expect(E.process(make(0), R, { from: 2, to: 4 }).samples.length).toBe(2 * R);
    expect(E.keepSpeech(new Float32Array(R * 5), R, 0, 5)).toEqual([[0, 5]]);
  });
  test('ย้ายเวลาของข้อความและจุดปัก', () => {
    const keep = [[2, 5], [8, 12]];
    expect([0, 2, 4, 6, 8, 10, 99].map((t) => E.mapTime(keep, t))).toEqual([0, 0, 2, 3, 3, 5, 7]);
    const r = E.remap(keep, [{ start: 0, end: 2.5, text: 'ตัด' }, { start: 2, end: 5, text: 'ก' }, { start: 8, end: 12, text: 'ข' }, { start: 11.8, end: 14, text: 'ตัด' }], [1, 3, 9]);
    expect(r).toEqual({ segs: [{ start: 0, end: 3, text: 'ก' }, { start: 3, end: 7, text: 'ข' }], marks: [1, 4] });
  });
});

const SEGS = [{ start: 0, end: 13, text: 'เปิดประชุม งบ' }, { start: 20, end: 33, text: 'งบประมาณ' }, { start: 40, end: 50, text: 'ปิดประชุม' }];
async function withText(page, name) {
  await page.setInputFiles('#asrFile', file(name, 60));
  await expect(page.locator('#recDur')).toHaveText('1:00');
  await page.evaluate((s) => TanotRec.saveText(TanotRec.current(), s, ''), SEGS);
  await expect(page.locator('.rec-line')).toHaveCount(3);
}

test('ค้นแล้วแก้คำ: จำหลังรีโหลด ข้อความที่คัดลอกตรงกัน และถอดใหม่ต้องถามก่อน', async ({ page }) => {
  const errors = await open(page);
  await withText(page, 'ก.wav');
  await page.click('#txtFindBtn'); await page.fill('#txtQ', 'งบ');
  await expect(page.locator('#txtN')).toHaveText('1/2');
  await page.press('#txtQ', 'Enter');
  await expect(page.locator('#txtN')).toHaveText('2/2');
  await expect(page.locator('.rec-line:nth-child(2) mark.on')).toHaveText('งบ');
  await page.click('#txtEditBtn');
  await expect(page.locator('.rec-line:nth-child(2) textarea')).toBeFocused();   // ไปที่คำที่ค้นเจอและเลือกไว้ให้
  await page.keyboard.type('แผน');
  await page.fill('.rec-line:nth-child(3) textarea', '');
  await page.click('#txtEditBtn');
  await expect(page.locator('.rec-line')).toHaveCount(2);
  expect(await page.inputValue('#asrResult')).toContain('แผนประมาณ');
  await expect.poll(async () => (await rows(page, 'recs'))[0].segs.length).toBe(2);
  await page.reload();
  await expect(page.locator('.rec-line').nth(1)).toContainText('แผนประมาณ');
  await page.click('#asrGoBtn');
  await expect(page.locator('dialog[open]')).toContainText('แทนที่ข้อความที่แก้ไว้');
  await page.keyboard.press('Escape');
  await expect(page.locator('#asrGoBtn')).toBeEnabled();
  await expect(page.locator('.rec-line').nth(1)).toContainText('แผนประมาณ');
  expect(errors).toEqual([]);
});

test('ปิดหน้าโดยไม่กดเสร็จ: คำที่พิมพ์ไว้ยังอยู่ · ลบหมดทุกบรรทัดไม่ทำให้ข้อความหาย', async ({ page }) => {
  await open(page);
  await withText(page, 'ก.wav');
  await page.click('#txtEditBtn');
  await page.fill('.rec-line:nth-child(1) textarea', 'เริ่มประชุม');
  await expect.poll(async () => (await rows(page, 'recs'))[0].segs[0].text).toBe('เริ่มประชุม');
  await page.reload();
  await expect(page.locator('.rec-line').first()).toContainText('เริ่มประชุม');
  await page.click('#txtEditBtn');
  for (const i of [1, 2, 3]) await page.fill(`.rec-line:nth-child(${i}) textarea`, '');
  await page.click('#txtEditBtn');
  await expect(page.locator('.rec-line').first()).toBeVisible();
});

test('ส่งออก SRT และ Word', async ({ page }) => {
  await page.route('**/docx@*/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `(function(){function K(t){return function(o){this.t=t;this.o=o;}}window.docx={Paragraph:K('p'),TextRun:K('r'),Document:K('d'),Packer:{toBlob:function(d){return Promise.resolve(new Blob([JSON.stringify(d)]));}}};})()` }));
  await open(page);
  await withText(page, 'team 1.wav');
  let [d] = await Promise.all([page.waitForEvent('download'), page.click('#txtSrt')]);
  expect(d.suggestedFilename()).toBe('team 1.srt');
  const fs = require('fs');
  expect(fs.readFileSync(await d.path(), 'utf8')).toContain('00:00:20,000 --> 00:00:33,000\r\nงบประมาณ');
  await page.check('#asrTimeChk');
  [d] = await Promise.all([page.waitForEvent('download'), page.click('#txtWord')]);
  expect(d.suggestedFilename()).toBe('team 1.docx');
  const t = fs.readFileSync(await d.path(), 'utf8');
  for (const w of ['team 1', 'งบประมาณ', '0:20']) expect(t).toContain(w);
});

test('แต่งเสียง: ตัดหัวท้ายได้ไฟล์ใหม่ที่เล่นได้ ข้อความย้ายเวลาตาม ไฟล์เดิมไม่เปลี่ยน', async ({ page }) => {
  const errors = await open(page);
  await withText(page, 'ก.wav');
  const [b0] = await rows(page, 'blobs');
  await page.click('#recEditBtn');
  await expect(page.locator('#edSave')).toBeDisabled();
  await page.click('#recFwd'); await page.click('#edFrom');
  await page.click('#recFwd'); await page.click('#recFwd'); await page.click('#edTo');
  await expect(page.locator('#edRange')).toHaveText('0:15–0:45');
  await page.click('#edSave');
  await expect(page.locator('.rec-row')).toHaveCount(2, { timeout: 20000 });
  await expect(page.locator('#recName')).toHaveText('ก (แต่งแล้ว)');
  await expect(page.locator('#recDur')).toHaveText('0:30');
  await expect(page.locator('.rec-line .tm')).toHaveText(['0:05', '0:25']);
  await expect(page.locator('#recDl')).toHaveAttribute('download', 'ก (แต่งแล้ว).mp3');
  await page.click('#recPlay');
  await expect.poll(() => page.evaluate(() => document.getElementById('recAudio').currentTime)).toBeGreaterThan(0.3);
  const all = await rows(page, 'recs'), blobs = await rows(page, 'blobs'), old = all.find((r) => r.name === 'ก');
  expect(old.dur).toBe(60); expect(old.segs.length).toBe(3); expect(blobs.find((b) => b.id === old.id).blob).toBe(b0.blob);
  expect(all.find((r) => r.name !== 'ก').peaks.length).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('แต่งเสียง: ไม่มีอะไรให้ตัด = ไม่สร้างไฟล์ · ยกเลิกกลางทางได้', async ({ page }) => {
  await open(page);
  await page.setInputFiles('#asrFile', { name: 'tone.wav', mimeType: 'audio/wav', buffer: (() => { const b = wav(5); for (let i = 0; i < 40000; i++) b.writeInt16LE(Math.round(Math.sin(i / 4) * 9000), 44 + i * 2); return b; })() });
  await expect(page.locator('#recDur')).toHaveText('0:05');
  await page.click('#recEditBtn'); await page.check('#edSilence'); await page.check('#edNoise'); await page.click('#edSave');
  await expect(page.locator('#edStatus')).toContainText('ไม่ได้สร้างไฟล์ใหม่', { timeout: 20000 });
  await expect(page.locator('.rec-row')).toHaveCount(1);
  await page.evaluate(() => { const W = window.Worker; window.Worker = function (u) { return /audio-edit/.test(u) ? { postMessage() {}, terminate() { window.__killed = true; } } : new W(u); }; });
  await page.click('#edSave');
  await expect(page.locator('#edCancel')).toBeVisible();
  await page.waitForTimeout(500);
  await page.click('#edCancel');
  await expect(page.locator('#edCancel')).toBeHidden(); await expect(page.locator('#edSave')).toBeEnabled();
  expect(await page.evaluate(() => window.__killed)).toBe(true);
});
