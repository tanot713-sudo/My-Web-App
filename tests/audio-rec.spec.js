// หน้าเสียง (text-to-speech.html): อัดเสียง คลังไฟล์ และเครื่องเล่น — rec-calc.js + rec-page.js
// ไมค์ = สัญญาณปลอมของ Chromium (บี๊บทุกวินาที) · ข้อมูลทั้งหมดแต่งเอง · ไม่ถอดเสียงจริง (โมเดลอยู่ใน asr*.spec.js)
const { test, expect } = require('@playwright/test');
const C = require('../rec-calc.js');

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
  expect(r.state).toBe('done'); expect(r.dur).toBeGreaterThan(3.5); expect(r.dur).toBeLessThan(8); expect(b.blob).toBe(r.size); expect(Math.max(...r.peaks)).toBeGreaterThan(0.05);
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
