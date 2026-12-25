import { VENDOR_ID, IMU_ON, headAngles } from './viture.mjs';

// ผู้ที่ต้องการค่าการหันหัวตอนนี้: หน้าที่อยู่ใน VR + popup ที่เปิดอยู่ · ไม่มีใครต้องการ = ปล่อยแว่นให้โปรแกรมอื่น
const listeners = new Set();
const send = (message) => listeners.forEach((port) => port.postMessage(message));

function onReport({ data }) {
  // raw ไว้ให้ popup แสดงเมื่อแว่นส่งรูปแบบที่ไม่รู้จัก
  send(headAngles(data) || { raw: Array.from(new Uint8Array(data.buffer, data.byteOffset, Math.min(data.byteLength, 32)), (b) => b.toString(16).padStart(2, '0')).join(' ') });
}

// ทำทีละรอบ เพราะเปิด/ปิดอุปกรณ์ตัวเดียวกันซ้อนกันแล้วเบราว์เซอร์โยน error
let queue = Promise.resolve();
const sync = () => (queue = queue.then(async () => {
  const devices = (await navigator.hid.getDevices()).filter((d) => d.vendorId === VENDOR_ID);
  // แว่นหนึ่งอันมีหลายช่อง HID (ช่องคำสั่งกับช่องเซนเซอร์) จึงเปิดทุกช่อง ช่องที่ไม่รับคำสั่งจะ error แล้วข้ามไป
  for (const device of devices) {
    try {
      if (!listeners.size) await device.close();
      else if (!device.opened) {
        await device.open();
        device.oninputreport = onReport;
        await device.sendReport(0, IMU_ON);
      }
    } catch (error) { console.warn(device.productName, error); }
  }
  send({ glasses: devices.length > 0 });
}));

chrome.runtime.onConnect.addListener((port) => {
  listeners.add(port);
  port.onDisconnect.addListener(() => { listeners.delete(port); sync(); });
  port.onMessage.addListener(sync); // popup เพิ่งได้สิทธิ์ใช้แว่น
  sync();
});
navigator.hid.addEventListener('connect', sync);
navigator.hid.addEventListener('disconnect', sync);

chrome.commands.onCommand.addListener(() => send('recenter'));

// ป้าย ON ไม่อยู่ข้ามการเปิด Chrome ใหม่ แต่สคริปต์ที่ลงทะเบียนไว้อยู่
const badge = async () => chrome.action.setBadgeText({ text: (await chrome.scripting.getRegisteredContentScripts()).length ? 'ON' : '' });
chrome.runtime.onStartup.addListener(badge);
