/* rpg-sfx.js — เสียงประจำท่าของ Himavanta สังเคราะห์สด ไม่มีไฟล์เสียง (ผู้เรียกเช็กปุ่มปิดเสียงเอง: sfx.skill ใน rpg-main.js)
   ชั้นเสียง: t = [ชนิดคลื่น, Hz ต้น, Hz ปลาย, นาน, ดัง, เริ่ม, สั่น Hz] · n = [ฟิลเตอร์, Hz ต้น, Hz ปลาย, นาน, ดัง, เริ่ม, Q, สั่น Hz]
   v = ความดังรวมของท่า (ปรับให้ทุกท่าดังพอกัน) · เวลาเป็นวินาทีหลังกด · เสียงปะทะวางให้ตรงกับ FEEL.SKILL_HIT ของท่านั้น · สั่น = คำราม (ความดังกระเพื่อม) */
(function (root) {
  "use strict";
  const MOVES = {
    // จักรพยัคฆ์: ดาบหวือสองรอบ + เสือขู่ต่ำ
    k_cleave: { v: 2.6, n: [["bandpass", 420, 2600, 0.2, 0.5, 0, 1.4], ["bandpass", 600, 3200, 0.2, 0.42, 0.11, 1.6], ["bandpass", 520, 300, 0.42, 0.5, 0.08, 1.2, 34]],
      t: [["sawtooth", 150, 82, 0.42, 0.13, 0.07, 31], ["triangle", 1500, 2300, 0.16, 0.05, 0.09]] },
    // คชสารทลายทัพ: เท้าช้างกระทืบ โล่ก้อง แล้วแปร๋น
    k_bash: { v: 0.85, t: [["sine", 170, 46, 0.3, 0.42, 0.07], ["triangle", 740, 700, 0.3, 0.09, 0.08], ["sawtooth", 330, 640, 0.13, 0.085, 0.12, 22], ["sawtooth", 640, 520, 0.34, 0.1, 0.24, 27], ["square", 1285, 1040, 0.34, 0.025, 0.24, 27]],
      n: [["lowpass", 1500, 180, 0.2, 0.6, 0.075, 0.8]] },
    // สีหนาทก้องภพ: สิงห์คำรามยาว + ฆ้อง
    k_cry: { v: 1.2, t: [["sawtooth", 105, 188, 0.2, 0.14, 0.02, 27], ["sawtooth", 188, 72, 0.72, 0.19, 0.2, 24], ["square", 282, 110, 0.66, 0.045, 0.22, 24], ["sine", 196, 193, 1.3, 0.13, 0.06], ["sine", 311, 308, 0.9, 0.055, 0.06]],
      n: [["bandpass", 420, 900, 0.24, 0.45, 0.04, 0.9, 27], ["bandpass", 900, 260, 0.7, 0.75, 0.22, 0.9, 24]] },
    // พสุธากัมปนาท: ดาบแหวกลงมา กลองทัดหนัก แผ่นดินครืน ฆ้องใหญ่
    k_slam: { v: 0.5, t: [["sine", 210, 34, 0.75, 0.6, 0.1], ["triangle", 120, 52, 0.4, 0.3, 0.1], ["sine", 147, 145, 1.6, 0.12, 0.12], ["sine", 233, 230, 1.1, 0.06, 0.12]],
      n: [["bandpass", 2600, 700, 0.11, 0.5, 0, 1.2], ["lowpass", 3600, 150, 0.5, 0.9, 0.1, 0.7], ["lowpass", 420, 90, 1.1, 0.8, 0.18, 1, 13]] },
    // อัคนีผลาญภพ: คทาครูดพื้น ไฟพุ่งวูบ แล้วลุกคำรามพร้อมเสียงปะทุ
    m_fire: { v: 1.1, n: [["bandpass", 900, 2600, 0.12, 0.4, 0, 1.1], ["lowpass", 500, 2400, 0.16, 0.7, 0.03, 0.8], ["lowpass", 2200, 260, 0.62, 0.85, 0.1, 0.7, 19], ["highpass", 3200, 5200, 0.4, 0.12, 0.16, 0.8, 38]],
      t: [["sine", 150, 48, 0.36, 0.4, 0.09], ["sawtooth", 92, 60, 0.5, 0.09, 0.11, 23]] },
    // หอกเหมันต์: หอกแหวกลมสูง ปักแล้วแก้วแตกก้องเป็นระนาดแก้ว
    m_ice: { v: 1.25, n: [["bandpass", 3400, 6200, 0.1, 0.34, 0, 2.2], ["highpass", 4200, 2600, 0.24, 0.42, 0.085, 0.9], ["bandpass", 1500, 500, 0.3, 0.32, 0.09, 1.4]],
      t: [["triangle", 2093, 2080, 0.7, 0.12, 0.09], ["sine", 3136, 3120, 0.9, 0.085, 0.115], ["sine", 4186, 4170, 0.7, 0.05, 0.15], ["triangle", 1568, 1560, 0.6, 0.08, 0.19], ["sine", 190, 70, 0.22, 0.3, 0.085]] },
    // ประกายทิพย์: ระฆังแก้วไล่ขึ้นห้าเสียงแบบบันไดเสียงไทย หยดน้ำ และลมอุ่น
    m_heal: { v: 1.15, t: [["sine", 587, 586, 0.9, 0.16, 0.02], ["sine", 659, 658, 0.9, 0.15, 0.11], ["sine", 784, 783, 0.95, 0.15, 0.2], ["sine", 880, 879, 1, 0.14, 0.29], ["sine", 1175, 1173, 1.5, 0.15, 0.38], ["triangle", 2349, 2346, 1.1, 0.035, 0.4, 9], ["sine", 1400, 2300, 0.07, 0.08, 0.24], ["sine", 1700, 2700, 0.06, 0.06, 0.46]],
      n: [["bandpass", 700, 2400, 0.8, 0.12, 0.05, 0.8]] },
    // ดาราดับโลกา: ฟ้าครางต่ำ ดาวหวีดลงมา แล้วกระแทก แผ่นดินครืนกับฆ้องใหญ่ (ปะทะที่ 0.52 วิ)
    m_meteor: { v: 0.62, t: [["sine", 58, 92, 0.52, 0.3, 0, 11], ["triangle", 1180, 1760, 0.3, 0.045, 0.1], ["sawtooth", 1500, 210, 0.42, 0.07, 0.11, 30], ["sine", 190, 28, 1.0, 0.75, 0.52], ["triangle", 110, 44, 0.5, 0.36, 0.52], ["sine", 131, 129, 1.9, 0.14, 0.54], ["sine", 208, 205, 1.4, 0.07, 0.54]],
      n: [["bandpass", 420, 2800, 0.42, 0.42, 0.1, 0.9, 26], ["lowpass", 4200, 140, 0.62, 1.0, 0.515, 0.7], ["lowpass", 460, 80, 1.35, 0.85, 0.6, 1, 12], ["highpass", 3600, 5600, 0.6, 0.09, 0.62, 0.8, 34]] },
    // ศรวายุกระหน่ำ: สายธนูดีดรัวสามครั้ง ลมหวีดตามศร แล้วลมหมุนกวาดพื้น
    a_multi: { v: 1.15, t: [["triangle", 262, 196, 0.16, 0.3, 0.028], ["triangle", 294, 220, 0.16, 0.26, 0.078], ["triangle", 330, 247, 0.18, 0.24, 0.128], ["sine", 130, 62, 0.16, 0.26, 0.08]],
      n: [["bandpass", 1900, 5200, 0.1, 0.42, 0.03, 1.6], ["bandpass", 2100, 5600, 0.1, 0.36, 0.08, 1.6], ["bandpass", 2300, 6000, 0.1, 0.32, 0.13, 1.6], ["bandpass", 520, 1500, 0.52, 0.42, 0.09, 0.9, 15]] },
    // ศรทะลวงเวหา: สายหนักดีดผาง อากาศแตกเปรี้ยง ศรคว้านลมทะลุไป ดินถูกไถ
    a_power: { v: 0.8, t: [["triangle", 175, 98, 0.3, 0.42, 0.058], ["sine", 210, 40, 0.42, 0.6, 0.09], ["triangle", 1568, 1175, 0.5, 0.09, 0.1], ["sine", 98, 97, 0.8, 0.14, 0.1]],
      n: [["bandpass", 700, 2400, 0.07, 0.24, 0, 1.4], ["highpass", 1800, 5200, 0.09, 0.62, 0.06, 0.8], ["bandpass", 4200, 480, 0.5, 0.62, 0.095, 0.9, 32], ["lowpass", 900, 140, 0.5, 0.6, 0.1, 0.8, 21]] },
    // พิรุณพันศร: ศรนำหวีดขึ้นฟ้า ห่าศรซู่ลงสามระลอก ปักพื้นถี่ๆ ปิดด้วยระฆังลม (ระลอกที่ 0.18, 0.46, 0.74 วิ)
    a_rain: { v: 0.95, t: [["triangle", 220, 165, 0.2, 0.34, 0.068], ["sine", 900, 2500, 0.2, 0.05, 0.08], ["sine", 170, 60, 0.18, 0.34, 0.18], ["sine", 160, 56, 0.18, 0.34, 0.46], ["sine", 150, 48, 0.26, 0.38, 0.74], ["triangle", 1175, 1172, 0.9, 0.06, 0.2], ["triangle", 1319, 1316, 0.9, 0.06, 0.48], ["triangle", 1568, 1564, 1.2, 0.07, 0.76]],
      n: [["bandpass", 1500, 5000, 0.16, 0.36, 0.07, 1.5], ["highpass", 5200, 2200, 0.16, 0.36, 0.09, 0.9], ["highpass", 5200, 2200, 0.16, 0.36, 0.37, 0.9], ["highpass", 5200, 2000, 0.18, 0.4, 0.65, 0.9], ["lowpass", 1700, 300, 0.24, 0.6, 0.18, 0.8, 42], ["lowpass", 1700, 300, 0.24, 0.6, 0.46, 0.8, 42], ["lowpass", 1700, 240, 0.4, 0.66, 0.74, 0.8, 42]] },
    // เนตรครุฑ: ปีกใหญ่กระพือสองครั้ง เหยี่ยวร้องก้อง แล้วฆ้องกับระฆังใสตอนเนตรวาบ (0.33 วิ)
    a_focus: { v: 0.95, t: [["sawtooth", 1180, 1760, 0.12, 0.05, 0.13], ["sawtooth", 1820, 980, 0.52, 0.06, 0.24, 26], ["triangle", 1830, 990, 0.52, 0.12, 0.24, 26], ["sine", 98, 97, 1.7, 0.3, 0.32], ["sine", 156, 154, 1.3, 0.12, 0.33], ["sine", 880, 879, 1.3, 0.1, 0.33], ["sine", 1319, 1317, 1.5, 0.09, 0.37], ["triangle", 2637, 2632, 1, 0.03, 0.4, 9]],
      n: [["lowpass", 260, 1100, 0.17, 0.75, 0.02, 0.8], ["lowpass", 1500, 240, 0.34, 0.95, 0.25, 0.7], ["bandpass", 700, 2600, 0.7, 0.14, 0.3, 0.8]] },
  };
  let noise = null;
  function hiss(ctx) {
    if (noise && noise.sampleRate === ctx.sampleRate) return noise;
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  // ซอง: ขึ้นเร็ว ลงโค้ง · trem = ตัวกระเพื่อมความดัง
  function envelope(ctx, out, t0, dur, vol, trem) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (!trem) { g.connect(out); return g; }
    const am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    am.gain.value = 0.6; depth.gain.value = 0.4; lfo.type = "triangle"; lfo.frequency.setValueAtTime(trem, t0); lfo.frequency.linearRampToValueAtTime(trem * 0.7, t0 + dur);
    lfo.connect(depth); depth.connect(am.gain); g.connect(am); am.connect(out); lfo.start(t0); lfo.stop(t0 + dur);
    return g;
  }
  // เล่นเสียงของท่า · คืน false เมื่อท่านี้ยังไม่มีเสียงของตัวเอง
  function play(ctx, id, at, moves) {
    const m = (moves || MOVES)[id]; if (!m) return false;
    const now = at == null ? ctx.currentTime : at, out = ctx.createGain(); out.gain.value = m.v || 1; out.connect(ctx.destination);
    (m.t || []).forEach(([type, f0, f1, dur, vol, delay, trem]) => {
      const t0 = now + delay, o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      o.connect(envelope(ctx, out, t0, dur, vol, trem)); o.start(t0); o.stop(t0 + dur + 0.02);
    });
    (m.n || []).forEach(([type, f0, f1, dur, vol, delay, q, trem]) => {
      const t0 = now + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = hiss(ctx); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      s.connect(f); f.connect(envelope(ctx, out, t0, dur, vol, trem)); s.start(t0, Math.random() * 0.4); s.stop(t0 + dur + 0.02);
    });
    return true;
  }
  root.RpgSfx = { MOVES, play };
})(typeof window !== "undefined" ? window : globalThis);
