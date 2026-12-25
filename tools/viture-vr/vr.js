// ทำให้หน้าเว็บเห็นแว่น VITURE เป็นแว่น VR: iwer จำลอง WebXR ทั้งชุด ไฟล์นี้ป้อนการหันหัว เมาส์ และจอยเกมให้
(() => {
  const IWER = window.IWER;
  delete window.IWER;
  if (!(document instanceof HTMLDocument)) return;

  // สเปก 46° วัดตามแนวทแยงของภาพ 16:9 ต่อตา → แนวตั้ง 23.5° · ค่านี้ผิด = ภาพไม่ขยับเท่ากับที่หัน
  const FOVY = 2 * Math.atan(Math.tan((46 / 2) * Math.PI / 180) * 9 / Math.hypot(16, 9));
  const device = new IWER.XRDevice({
    ...IWER.metaQuest3,
    name: 'VITURE',
    supportedSessionModes: ['inline', 'immersive-vr'],
    supportedFeatures: ['viewer', 'local', 'local-floor', 'bounded-floor', 'unbounded'],
    userAgent: navigator.userAgent,
  }, { stereoEnabled: true, fovy: FOVY });
  device.installRuntime({ forceInstall: true });
  device.canvasContainer.style.zIndex = 2147483647;

  let relay = null;
  let session = null;
  let youtube = null;      // ตัวเล่น YouTube ที่กำลังเต็มจอ
  let angles = [0, 0, 0];  // จากแว่น [หันซ้าย, เงย, เอียงซ้าย] องศา
  let front = null;        // ทิศที่นับเป็นด้านหน้า [หัน, เงย] · null = ใช้ค่าถัดไปที่แว่นส่งมา
  let tracking = false;
  let mouse = [0, 0];      // มุมที่เมาส์หันเพิ่ม
  const buttons = [0, 0];  // เมาส์ซ้าย, ขวา (0 หรือ 1)
  let viewHeld = false;
  let canvas = null;
  let canvasStyle = '';

  /* ── หัวและมือ ── */
  function rotation(yaw, pitch, roll) { // องศา ลำดับ YXZ → x, y, z, w
    const [y, x, z] = [yaw, pitch, roll].map((a) => a * Math.PI / 360);
    const [sy, cy, sx, cx, sz, cz] = [Math.sin(y), Math.cos(y), Math.sin(x), Math.cos(x), Math.sin(z), Math.cos(z)];
    return [sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
  }
  function pose() {
    const [frontYaw, frontPitch] = front || angles;
    const pitch = angles[1] - frontPitch + mouse[1];
    device.quaternion.set(...rotation(angles[0] - frontYaw + mouse[0], Math.max(-90, Math.min(90, pitch)), angles[2]));
    // จอยสองข้างตามหัว เล็งเข้าจุดกลางสายตาที่ 4 ม. → หันไปทางไหนก็ชี้ทางนั้น
    for (const [hand, side] of [['left', -1], ['right', 1]]) {
      const { position, quaternion } = device.controllers[hand];
      position.set(0.15 * side, -0.12, -0.4).applyQuaternion(device.quaternion).add(device.position);
      const aim = quaternion.clone().set(...rotation(Math.atan2(0.15 * side, 3.6) * 180 / Math.PI, Math.atan2(0.12, 3.6) * 180 / Math.PI, 0));
      quaternion.copy(device.quaternion).multiply(aim);
    }
  }
  const show = () => (youtube ? turnVideo() : pose());
  function recenter() { front = tracking ? angles : null; mouse = [0, 0]; show(); }

  window.addEventListener('message', function handshake(event) {
    if (event.source !== window || event.data !== 'tanot-vr' || !event.ports[0]) return;
    window.removeEventListener('message', handshake);
    event.stopImmediatePropagation();
    relay = event.ports[0];
    if (session || youtube) relay.postMessage('start');
    relay.onmessage = ({ data }) => {
      if (!session && !youtube) return;
      if (data === 'recenter') recenter();
      else if (Array.isArray(data)) {
        if (!tracking) mouse = [0, 0];
        tracking = true;
        angles = data;
        front = front || data;
        show();
      }
    };
  });

  /* ── จอยเกมและเมาส์ → จอย VR ── */
  const PAD = [ // [ข้าง, ปุ่มของจอย VR, ลำดับปุ่มแบบ standard gamepad]
    ['right', 'a-button', 0], ['right', 'b-button', 1], ['left', 'x-button', 2], ['left', 'y-button', 3],
    ['left', 'squeeze', 4], ['right', 'squeeze', 5], ['left', 'trigger', 6], ['right', 'trigger', 7],
    ['left', 'thumbstick', 10], ['right', 'thumbstick', 11],
  ];
  const rest = (value, limit) => (Math.abs(value) < limit ? 0 : value); // ก้าน/ไกของจอยจริงไม่กลับมาที่ 0 พอดี
  function pads() { try { return [...navigator.getGamepads()]; } catch { return []; } } // บางเว็บห้าม iframe ใช้จอย
  function controls() {
    const pad = pads().find((p) => p && p.mapping === 'standard');
    device.controllers.left.connected = !!pad; // เมาส์อย่างเดียว = มือขวามือเดียว ไม่งั้นบางเว็บเลือกมือซ้ายเป็นตัวชี้แล้วคลิกไม่ติด
    for (const [hand, id, index] of PAD) {
      const button = pad?.buttons[index];
      let value = id === 'trigger' ? rest(button?.value || 0, 0.1) : Number(!!button?.pressed);
      if (hand === 'right' && id === 'trigger') value = Math.max(value, buttons[0]);
      if (hand === 'right' && id === 'squeeze') value = Math.max(value, buttons[1]);
      device.controllers[hand].updateButtonValue(id, value);
    }
    const [lx, ly, rx, ry] = pad ? pad.axes.map((a) => rest(a, 0.15)) : [0, 0, 0, 0];
    device.controllers.left.updateAxes('thumbstick', lx, ly);
    device.controllers.right.updateAxes('thumbstick', rx, ry);
    const view = !!pad?.buttons[8]?.pressed;
    if (view && !viewHeld) recenter();
    viewHeld = view;
  }
  // pointer ไม่ใช่ mouse: เว็บที่ preventDefault ตอนกด (Babylon.js) ทำให้ไม่มี mousedown
  function onPointer(event) {
    buttons[0] = event.buttons & 1;
    buttons[1] = (event.buttons & 2) >> 1;
    if (!document.pointerLockElement) {
      if (event.type === 'pointerdown') device.canvasContainer.requestPointerLock()?.catch(() => {}); // กันเมาส์หลุดไปจออื่น
      return;
    }
    mouse[0] -= event.movementX * 0.1;
    if (!tracking) mouse[1] = Math.max(-90, Math.min(90, mouse[1] - event.movementY * 0.1)); // มีแว่น = เงย/ก้มมาจากหัวเท่านั้น เส้นขอบฟ้าจะได้ไม่เลื่อน
    pose();
  }
  const EVENTS = {
    pointerdown: onPointer,
    pointerup: onPointer,
    pointermove: onPointer,
    contextmenu(event) { event.preventDefault(); },
    keydown(event) { if (event.key === 'Escape') session.end(); },
  };

  /* ── เข้าและออกจาก VR ── */
  function fit() { // iwer ตั้งขนาดภาพครั้งเดียวและไม่คิดการขยายจอของ Windows
    if (!device.appCanvas) return;
    if (device.appCanvas !== canvas) {
      canvas = device.appCanvas;
      canvasStyle = canvas.style.cssText;
      for (const side of ['width', 'height']) {
        canvas.style.setProperty(side, '100%', 'important');
        canvas.style.setProperty('max-' + side, 'none', 'important');
      }
    }
    const width = Math.round(innerWidth * devicePixelRatio);
    const height = Math.round(innerHeight * devicePixelRatio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  }
  function tick() {
    if (!session) return;
    requestAnimationFrame(tick);
    fit();
    controls();
  }
  const onFullscreen = () => { if (!document.fullscreenElement) session.end(); };

  function begin(started) {
    session = started;
    angles = [0, 0, 0];
    tracking = false;
    recenter();
    // iwer ใช้ท่าหัวตอนนั้นเป็นแกนของ 'local' — ขอระหว่างก้มหรือเอียงหัว โลกในเกมจะเอียงค้าง
    const request = session.requestReferenceSpace.bind(session);
    session.requestReferenceSpace = (type) => {
      const now = device.quaternion.clone();
      device.quaternion.set(0, 0, 0, 1);
      device[IWER.P_DEVICE].updateViews();
      const space = request(type);
      device.quaternion.copy(now);
      return space;
    };
    session.addEventListener('end', finish, { once: true });
    for (const type in EVENTS) window.addEventListener(type, EVENTS[type], true);
    if (document.fullscreenElement) document.addEventListener('fullscreenchange', onFullscreen);
    relay?.postMessage('start');
    tick();
  }
  function finish() {
    session = null;
    buttons.fill(0);
    relay?.postMessage('end');
    for (const type in EVENTS) window.removeEventListener(type, EVENTS[type], true);
    document.removeEventListener('fullscreenchange', onFullscreen);
    if (canvas) canvas.style.cssText = canvasStyle;
    canvas = null;
    if (document.pointerLockElement) document.exitPointerLock();
    if (document.fullscreenElement) document.exitFullscreen();
  }

  /* ── YouTube: ปุ่ม Enter VR = ภาพแยกซ้าย-ขวา · เต็มจอ (f) = ภาพเดียวหันตามหัว ── */
  const FOVX = 2 * Math.atan(Math.tan(FOVY / 2) * 16 / 9) * 180 / Math.PI; // YouTube วัด fov ตามด้านยาวของภาพ
  let before = null;
  let drawing = 0;
  let entering = false; // กำลังเข้า VR ซึ่งเปิดเต็มจอเหมือนกัน
  function turnVideo() {
    drawing = drawing || requestAnimationFrame(() => {
      drawing = 0;
      if (!youtube || !front) return;
      // วิดีโอธรรมดา: ตัวเล่นไม่ทำอะไรกับคำสั่งนี้ · yaw บวก = ซ้าย, pitch บวก = เงย, roll บวก = เอียงซ้าย
      youtube.setSphericalProperties({
        yaw: (angles[0] - front[0] + 720) % 360,
        pitch: Math.max(-90, Math.min(90, angles[1] - front[1])),
        roll: angles[2],
        fov: FOVX,
      });
    });
  }
  function followVideo(player) { // null = เลิก
    if (youtube && !player) {
      relay?.postMessage('end');
      if (tracking && before.fov) youtube.setSphericalProperties({ ...before, roll: 0 });
    } else if (player && !youtube) {
      before = player.getSphericalProperties();
      tracking = false;
      front = null;
      relay?.postMessage('start');
    }
    youtube = player;
  }
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname)) {
    document.addEventListener('fullscreenchange', () => {
      const player = document.getElementById('movie_player');
      followVideo(!entering && !session && player?.setSphericalProperties && document.fullscreenElement?.contains(player) ? player : null);
    });
    // ตัวเล่นมีปุ่ม Enter VR ที่วาดภาพแยกซ้าย-ขวาอยู่แล้ว แต่ YouTube ทยอยเปิดทีละบัญชี → เปิดให้: 360 ธรรมดา, 3D, ถ่ายทอดสด
    const VR_BUTTON = '45827813=true&45877455=true&45877456=true';
    let ytcfg;
    Object.defineProperty(window, 'ytcfg', {
      configurable: true,
      get: () => ytcfg,
      set(value) {
        ytcfg = value;
        const set = value?.set;
        if (set) value.set = function () {
          set.apply(this, arguments);
          for (const config of Object.values(value.get?.('WEB_PLAYER_CONTEXT_CONFIGS') || {})) {
            const flags = config.serializedClientExperimentFlags || '';
            if (!flags.startsWith(VR_BUTTON)) config.serializedClientExperimentFlags = VR_BUTTON + '&' + flags; // ค่าแรกชนะเมื่อซ้ำ
          }
        };
      },
    });
  }

  const xr = navigator.xr;
  const requestSession = xr.requestSession.bind(xr);
  xr.offerSession = undefined; // เว็บจะใช้ปุ่มเข้า VR ของตัวเอง
  xr.requestSession = async (mode, options) => {
    if (mode !== 'immersive-vr') return requestSession(mode, options);
    entering = true;
    followVideo(null);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); // ตัวเล่นที่เต็มจออยู่จะบังภาพสองตา
    // เต็มจอก่อน เพราะเว็บจดขนาดภาพตอนเริ่ม · iframe ที่ห้ามเต็มจอยังเล่นในกรอบได้
    await document.documentElement.requestFullscreen().catch(() => {});
    try {
      const started = await requestSession(mode, options);
      begin(started);
      return started;
    } catch (error) {
      if (document.fullscreenElement) document.exitFullscreen();
      throw error;
    } finally { entering = false; }
  };
})();
