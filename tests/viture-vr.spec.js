// ส่วนขยาย Chrome tools/viture-vr: โหลดของจริงเข้าเบราว์เซอร์ + แว่น HID ปลอมใน service worker + หน้า three.js จริงของ repo
const { test, expect, chromium } = require('@playwright/test');
const path = require('path');

const EXT = path.resolve(__dirname, '../tools/viture-vr');
const URL = 'http://localhost:8123/__viture-vr.html';
const W = 1920, H = 540; // ครึ่งหนึ่งของ 3840×1080 สัดส่วนเดียวกัน

// กล่องแดงตรงหน้า (ไกลมาก ไม่มีเหลื่อมซ้าย-ขวา), เขียวเยื้องขวา 10°, น้ำเงินใกล้ 1 ม. (ต้องเหลื่อม)
const PAGE = `<!doctype html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><button id="vr">VR</button>
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.min.js"}}</script>
<script type="module">
import * as T from 'three';
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(800, 450); document.body.append(r.domElement);
r.xr.enabled = true; r.xr.setReferenceSpaceType(new URLSearchParams(location.search).get('space') || 'local');
const s = new T.Scene(), c = new T.PerspectiveCamera(60, 16 / 9, 0.01, 2000), g = new T.Group(); s.add(g);
const add = (color, x, y, z, size) => { const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ color, side: 2 })); m.position.set(x, y, z); g.add(m); };
add(0xff0000, 0, 0, -1000, 20); add(0x00ff00, 1000 * Math.tan(10 * Math.PI / 180), 0, -1000, 20); add(0x0000ff, 0, -0.1, -1, 0.02);
window.events = [];
for (const i of [0, 1]) { const k = r.xr.getController(i); k.addEventListener('connected', (e) => k.hand = e.data.handedness); for (const t of ['selectstart', 'select', 'squeezestart', 'squeeze']) k.addEventListener(t, () => events.push(k.hand + ' ' + t)); }
r.setAnimationLoop(() => { r.render(s, c); window.sources = r.xr.getSession() && [...r.xr.getSession().inputSources].map((i) => ({ hand: i.handedness, axes: [...i.gamepad.axes], pressed: i.gamepad.buttons.map((b) => b.pressed) })); });
const enter = async (mode) => { const x = await navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor'] }); await r.xr.setSession(x); };
document.getElementById('vr').onclick = () => enter('immersive-vr').then(() => window.state = 'in', (e) => window.state = String(e));
window.R = r;
addEventListener('pointerdown', (e) => { if (e.target.id !== 'vr') e.preventDefault(); }); // แบบ Babylon.js: ทำให้ไม่มี mousedown ตามมา
</script>`;

// แพ็กเก็ตเซนเซอร์ตามรูปแบบของแว่น: FF FC … roll, pitch, yaw เป็น float big-endian ที่ไบต์ 18
const packet = (roll, pitch, yaw) => {
  const v = new DataView(new ArrayBuffer(64));
  v.setUint16(0, 0xfffc);
  [roll, pitch, yaw].forEach((a, i) => v.setFloat32(18 + i * 4, a));
  return v;
};

test('โปรโตคอล: คำสั่งเปิดเซนเซอร์มี CRC ถูก และแปลงมุมตามแกนของ WebXR', async () => {
  const { IMU_ON, headAngles } = await import(path.join(EXT, 'viture.mjs'));
  let crc = 0xffff;
  for (const byte of IMU_ON.slice(4)) { crc ^= byte << 8; for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff; }
  expect((IMU_ON[2] << 8) | IMU_ON[3]).toBe(crc);
  expect(IMU_ON[4]).toBe(IMU_ON.length - 6);
  expect(headAngles(packet(10, 20, 30))).toEqual([30, -20, -10]);
  expect(headAngles(packet(NaN, 0, 0))).toBeNull();
  expect(headAngles(packet(500, 0, 0))).toBeNull();
  expect(headAngles(new DataView(Uint8Array.of(0xff, 0xfd, 1).buffer))).toBeNull();
});

test.describe('ในเบราว์เซอร์', () => {
  let ctx, sw, popup, page, errors;

  test.beforeEach(async ({ launchOptions }) => {
    ctx = await chromium.launchPersistentContext('', { ...launchOptions, channel: 'chromium', viewport: { width: W, height: H }, env: { ...process.env, LANGUAGE: 'th' }, args: ['--lang=th', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader'] });
    sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
    await expect.poll(() => sw.evaluate(() => typeof chrome)).toBe('object'); // Playwright เห็น worker ก่อน Chrome เตรียม API เสร็จ
    // แว่นปลอม 2 ช่อง: ช่องแรกไม่รับคำสั่ง (เหมือนช่องเซนเซอร์จริง) ช่องที่สองรับ
    await sw.evaluate(() => {
      const make = (accepts) => ({ vendorId: 0x35ca, productName: 'VITURE', opened: false, sent: [], async open() { this.opened = true; }, async close() { this.opened = false; }, async sendReport(id, data) { if (!accepts) throw new Error('no output report'); this.sent.push(Array.from(data)); } });
      self.glasses = [make(false), make(true)];
      self.plugged = true;
      navigator.hid.getDevices = async () => (self.plugged ? self.glasses : []);
      self.head = (roll, pitch, yaw) => { const v = new DataView(new ArrayBuffer(64)); v.setUint16(0, 0xfffc); [roll, pitch, yaw].forEach((a, i) => v.setFloat32(18 + i * 4, a)); self.glasses[0].oninputreport({ data: v }); };
    });
    popup = await ctx.newPage();
    await popup.goto(sw.url().replace('background.js', 'popup.html'));
    errors = [];
    await ctx.route(URL + '*', (route) => route.fulfill({ contentType: 'text/html', body: PAGE }));
    page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
  });
  test.afterEach(async () => { await ctx.close(); expect(errors).toEqual([]); });

  const enable = () => popup.locator('#enable').check().then(() => expect.poll(() => sw.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).length)).toBe(2));
  const enter = async (query = '') => {
    await page.bringToFront();
    await page.goto(URL + query);
    await page.click('#vr');
    await expect.poll(() => page.evaluate(() => window.state)).toBe('in');
  };
  const head = (...a) => sw.evaluate((a) => self.head(...a), a);
  // จุดกลางของสีในแต่ละตา เป็นสัดส่วน 0–1 ของภาพตานั้น · null = ไม่เห็น
  const look = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const gl = window.R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const out = {};
    for (const [name, on] of [['red', [1, 0, 0]], ['green', [0, 1, 0]], ['blue', [0, 0, 1]]]) out[name] = [0, 1].map((eye) => {
      let n = 0, sx = 0, sy = 0;
      for (let y = 0; y < h; y++) for (let x = eye * w / 2; x < (eye + 1) * w / 2; x++) { const i = (y * w + x) * 4; if (on.every((v, k) => (v ? px[i + k] > 200 : px[i + k] < 60))) { n++; sx += x - eye * w / 2; sy += y; } }
      return n ? [sx / n / (w / 2), 1 - sy / n / h] : null;
    });
    done({ size: [w, h], ...out });
  }))));
  const HALF = Math.tan(23 * Math.PI / 180) / Math.hypot(16, 9); // ครึ่งภาพ = HALF×16 แนวนอน, HALF×9 แนวตั้ง
  const at = (deg) => 0.5 + Math.tan(deg * Math.PI / 180) / (HALF * 16) / 2;

  test('ปิดอยู่ = ไม่มีโค้ดของเราในหน้าเว็บ · popup บอกสถานะแว่นและค่ามุม', async () => {
    await page.goto(URL);
    expect(await page.evaluate(() => navigator.xr.constructor === XRSystem && /native code/.test(navigator.xr.requestSession.toString()))).toBe(true);
    await expect(popup.locator('#status')).toHaveText('เชื่อมต่อแล้ว รอค่าการหันหัว');
    await sw.evaluate(() => self.glasses[1].oninputreport({ data: new DataView(Uint8Array.of(0xff, 0xfd, 7).buffer) }));
    await expect(popup.locator('#raw')).toHaveText('ff fd 07');
    await head(-3, -5, 12);
    await expect(popup.locator('#status')).toHaveText('หัน 12° · เงย 5° · เอียง 3°');
    await expect(popup.locator('#raw')).toBeHidden();
    expect(await sw.evaluate(() => self.glasses.map((g) => [g.opened, g.sent.length]))).toEqual([[true, 0], [true, 1]]);
    await sw.evaluate(() => { self.plugged = false; navigator.hid.dispatchEvent(new Event('disconnect')); });
    await expect(popup.locator('#status')).toHaveText('ยังไม่ได้เชื่อมต่อแว่น');
    await expect(popup.locator('#connect')).toBeVisible();
  });

  test('popup: เลือกแว่นแล้วเชื่อมต่อทันที · เปิดค้างจน Chrome พัก service worker ก็ยังเลือกแว่นได้', async () => {
    popup.on('pageerror', (e) => errors.push(e.message));
    await popup.bringToFront();
    await popup.evaluate(() => { window.asked = 0; navigator.hid.requestDevice = async () => { window.asked++; return []; }; });
    await sw.evaluate(() => { self.plugged = false; navigator.hid.dispatchEvent(new Event('disconnect')); });
    await expect(popup.locator('#status')).toHaveText('ยังไม่ได้เชื่อมต่อแว่น');
    await sw.evaluate(() => { self.plugged = true; });
    await popup.click('#connect');
    await expect(popup.locator('#status')).toHaveText('เชื่อมต่อแล้ว รอค่าการหันหัว');
    const cdp = await ctx.newCDPSession(popup);
    await cdp.send('ServiceWorker.enable');
    await cdp.send('ServiceWorker.stopAllWorkers');
    await expect(popup.locator('#status')).toHaveText('ยังไม่ได้เชื่อมต่อแว่น'); // มาจาก worker ตัวใหม่ ซึ่งไม่มีแว่นปลอม
    await popup.click('#connect');
    await expect.poll(() => popup.evaluate(() => window.asked)).toBe(2);
  });

  test('เข้า VR: แยกภาพสองตา หันหัวแล้วภาพขยับเท่าที่หันจริง ตั้งด้านหน้าใหม่ได้หลายครั้ง', async () => {
    await enable();
    await popup.close();
    await enter();
    await head(0, 0, 40); // ค่าแรกจากแว่น = ด้านหน้า
    await expect.poll(async () => (await look()).red[0]?.[0]).toBeCloseTo(0.5, 2);
    let v = await look();
    expect(v.size).toEqual([W, H]);
    expect(v.green[0][0]).toBeCloseTo(at(10), 2);
    expect(v.green[1][0]).toBeCloseTo(at(10), 2);
    expect(v.blue[0][0] - v.blue[1][0]).toBeCloseTo(0.063 / (HALF * 16) / 2, 2); // ของใกล้เหลื่อมตามระยะตา 63 มม.
    await head(0, 0, 30); // หันขวา 10° → กล่องเขียวมาอยู่กลาง
    await expect.poll(async () => (await look()).green[0]?.[0]).toBeCloseTo(0.5, 2);
    await head(0, 5, 40); // ก้ม 5° → กล่องแดงขึ้นบน
    await expect.poll(async () => (await look()).red[0]?.[1]).toBeCloseTo(0.5 - Math.tan(5 * Math.PI / 180) / (HALF * 9) / 2, 2);
    await head(30, 0, 40); // เอียงขวา 30° → กล่องเขียวขึ้นบน (โลกหมุนทวนเข็ม)
    await expect.poll(async () => (await look()).green[0]?.[1]).toBeLessThan(0.35);
    for (const yaw of [70, 95]) {
      await head(0, 0, yaw);
      await expect.poll(async () => (await look()).red[0]).toBeNull();
      await sw.evaluate(() => chrome.commands.onCommand.dispatch('recenter'));
      await expect.poll(async () => (await look()).red[0]?.[0]).toBeCloseTo(0.5, 2);
    }
  });

  test('หันแล้วเอียงหัว: เอียงรอบแนวสายตา ไม่กลายเป็นก้มเงย', async () => {
    await enable();
    await enter();
    await head(0, 0, 0);
    await head(20, 0, -10);
    await expect.poll(async () => (await look()).green[0]).not.toBeNull();
    const [x, y] = (await look()).green[0];
    expect(x).toBeCloseTo(0.5, 2);
    expect(y).toBeCloseTo(0.5, 2);
  });

  test('ขอ local ระหว่างเอียงหัว โลกไม่เอียงค้าง', async () => {
    await enable();
    await enter();
    await head(0, 0, 0);
    await head(25, 0, 0);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const up = await page.evaluate(async () => {
      const s = window.R.xr.getSession(), local = await s.requestReferenceSpace('local'), floor = await s.requestReferenceSpace('local-floor');
      return new Promise((r) => s.requestAnimationFrame((t, f) => r(f.getPose(local, floor).transform.orientation.w)));
    });
    expect(up).toBeCloseTo(1, 5);
  });

  test('เมาส์และจอยเกมเป็นจอย VR ที่ชี้ตามหัว · Esc ออกแล้วหน้าเว็บกลับเหมือนเดิม', async () => {
    await enable();
    await popup.close();
    await page.addInitScript(() => { window.pad = null; navigator.getGamepads = () => [null, window.pad]; });
    await enter();
    expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await expect.poll(() => page.evaluate(() => sources.map((s) => s.hand))).toEqual(['right']); // เมาส์อย่างเดียว = มือเดียว
    await page.mouse.move(400, 200);
    await page.mouse.down(); await expect.poll(() => page.evaluate(() => events.join())).toBe('right selectstart');
    await page.mouse.up(); await expect.poll(() => page.evaluate(() => events.join())).toBe('right selectstart,right select');
    await page.mouse.down({ button: 'right' }); await expect.poll(() => page.evaluate(() => events.at(-1))).toBe('right squeezestart');
    await page.mouse.up({ button: 'right' }); await expect.poll(() => page.evaluate(() => events.at(-1))).toBe('right squeeze');
    const pad = (axes, on) => page.evaluate(([axes, on]) => { window.pad = { mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0.02 })) }; }, [axes, on]);
    await pad([0, 0, 0, 0], []);
    await expect.poll(() => page.evaluate(() => sources.map((s) => s.hand).sort())).toEqual(['left', 'right']);
    await pad([0.04, -1, 0.5, 0], [0, 6]);
    await expect.poll(() => page.evaluate(() => events.at(-1))).toBe('left selectstart');
    const src = await page.evaluate(() => sources);
    const left = src.find((s) => s.hand === 'left'), right = src.find((s) => s.hand === 'right');
    expect(left.axes.slice(2)).toEqual([0, -1]);
    expect(right.axes.slice(2)).toEqual([0.5, 0]);
    expect(right.pressed[0]).toBe(false); // ไกขวาค้างที่ 0.02 ไม่นับว่ากด
    expect(right.pressed[4]).toBe(true);  // A
    await page.evaluate(() => { window.pad = null; });

    await head(0, 0, 0);
    await head(0, 0, 35);
    await expect.poll(() => page.evaluate(() => new Promise((done) => {
      const s = window.R.xr.getSession();
      s.requestAnimationFrame(async (t, f) => { const m = f.getPose([...s.inputSources].find((i) => i.handedness === 'right').targetRaySpace, window.R.xr.getReferenceSpace()).transform; const o = m.orientation; done(Math.round(2 * Math.atan2(o.y, o.w) * 180 / Math.PI)); });
    }))).toBe(37); // หันซ้าย 35° + หุบเข้ากลางสายตา 2.4°

    expect(await sw.evaluate(() => self.glasses[1].opened)).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => window.R.xr.isPresenting)).toBe(false);
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    expect(await page.evaluate(() => { const c = window.R.domElement; return [c.style.width, c.style.height, c.parentElement.tagName]; })).toEqual(['800px', '450px', 'BODY']);
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(false); // ปล่อยแว่นให้โปรแกรมอื่น
    await page.click('#vr'); // เข้าใหม่ได้
    await expect.poll(() => page.evaluate(() => window.R.xr.isPresenting)).toBe(true);
  });

  test('ไม่มีแว่น: เมาส์หันมองรอบตัวได้ · จอที่ขยาย 150% วาดเต็มความละเอียด', async () => {
    await sw.evaluate(() => { self.plugged = false; });
    await enable();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 360, deviceScaleFactor: 1.5, mobile: false });
    await enter();
    await expect.poll(async () => (await look()).size).toEqual([1920, 540]);
    expect(await page.evaluate(() => { const b = window.R.domElement.getBoundingClientRect(); return [b.width, b.height]; })).toEqual([1280, 360]);
    await page.mouse.move(300, 100);
    await page.mouse.down(); await page.mouse.up();
    await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
    await page.mouse.move(400, 100); // 100 px = 10° ไปทางขวา
    await expect.poll(async () => (await look()).green[0]?.[0]).toBeCloseTo(0.5, 2);
  });

  test('YouTube: วิดีโอ 360 เต็มจอหันตามหัว ออกจากเต็มจอแล้วกลับเหมือนเดิม', async () => {
    // ตัวเล่นปลอมตามเอกสาร IFrame API: ไม่ใช่วิดีโอ 360 = คืน {} และไม่รับค่า
    await ctx.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><div id="movie_player" style="width:640px;height:360px">x</div><script>
      const p = document.getElementById('movie_player'); window.view = { yaw: 0, pitch: 0, roll: 0, fov: 100 };
      p.getSphericalProperties = () => ({ ...window.view }); p.setSphericalProperties = (v) => { if (window.view.fov) Object.assign(window.view, v); };
      p.onclick = () => p.requestFullscreen();</script>` }));
    await enable();
    await popup.close();
    await page.bringToFront();
    await page.goto('https://www.youtube.com/watch?v=x');
    const view = () => page.evaluate(() => Object.fromEntries(Object.entries(window.view).map(([k, v]) => [k, Math.round(v) + 0])));
    expect(await sw.evaluate(() => self.glasses[1].opened)).toBe(false); // ยังไม่เต็มจอ = ไม่แตะแว่น
    await page.click('#movie_player');
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(true);
    await head(0, 0, 40);
    await expect.poll(view).toEqual({ yaw: 0, pitch: 0, roll: 0, fov: 41 });
    await head(-3, -20, 25); // หันขวา 15°, เงย 20°, เอียงซ้าย 3°
    await expect.poll(view).toEqual({ yaw: 345, pitch: 20, roll: 3, fov: 41 });
    await sw.evaluate(() => chrome.commands.onCommand.dispatch('recenter'));
    await expect.poll(view).toEqual({ yaw: 0, pitch: 0, roll: 3, fov: 41 });
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(view).toEqual({ yaw: 0, pitch: 0, roll: 0, fov: 100 });
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(false);
    await page.evaluate(() => { window.view = {}; }); // วิดีโอธรรมดา
    await page.click('#movie_player');
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(true);
    await head(0, 0, 10);
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(false);
    expect(await view()).toEqual({});
  });

  test('YouTube: เปิดปุ่ม Enter VR ของตัวเล่น และกดจากในเต็มจอได้ภาพสองตาไม่ถูกบัง', async () => {
    // หน้าปลอมตั้งค่าแบบเดียวกับ YouTube: ytcfg.set(...) แล้วตัวเล่นอ่านค่าแรกของแต่ละเลข
    await ctx.route('https://www.youtube.com/**', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html><script>
      var ytcfg = { data: {}, get(k) { return ytcfg.data[k]; }, set(...a) { a.length > 1 ? ytcfg.data[a[0]] = a[1] : Object.assign(ytcfg.data, a[0]); } };
      ytcfg.set({ WEB_PLAYER_CONTEXT_CONFIGS: { WATCH: { serializedClientExperimentFlags: '45827813=false&1=2' } } }); ytcfg.set('OTHER', 1);
      </script><div id="movie_player" style="width:640px;height:360px"><button id="full">f</button><button id="vr">VR</button></div><script>
      const p = document.getElementById('movie_player'); window.view = { yaw: 0, pitch: 0, roll: 0, fov: 100 };
      p.getSphericalProperties = () => ({ ...window.view }); p.setSphericalProperties = (v) => Object.assign(window.view, v);
      document.getElementById('full').onclick = () => p.requestFullscreen();
      document.getElementById('vr').onclick = async () => { window.S = await navigator.xr.requestSession('immersive-vr'); };</script>` }));
    await enable();
    await popup.close();
    await page.bringToFront();
    await page.goto('https://www.youtube.com/watch?v=x');
    const flags = new URLSearchParams(await page.evaluate(() => window.ytcfg.get('WEB_PLAYER_CONTEXT_CONFIGS').WATCH.serializedClientExperimentFlags));
    expect([flags.get('45827813'), flags.get('45877455'), flags.get('45877456'), flags.get('1')]).toEqual(['true', 'true', 'true', '2']);
    const yaw = () => page.evaluate(() => Math.round(window.view.yaw));
    await page.click('#full');
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(true);
    await head(0, 0, 0);
    await head(0, 0, 10);
    await expect.poll(yaw).toBe(10);
    await page.click('#vr');
    await expect.poll(() => page.evaluate(() => !!window.S)).toBe(true);
    expect(await page.evaluate(() => [document.fullscreenElement.tagName, document.querySelector('#movie_player').matches(':fullscreen')])).toEqual(['HTML', false]);
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(true);
    await head(0, 0, 30);
    expect(await yaw()).toBe(0); // เข้า VR แล้วเลิกหมุนมุมมองของตัวเล่น
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBe(null);
    await expect.poll(() => sw.evaluate(() => self.glasses[1].opened)).toBe(false);
  });
});
