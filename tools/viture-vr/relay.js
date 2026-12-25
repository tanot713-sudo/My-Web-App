// สะพานระหว่าง vr.js (อยู่ในโลกของหน้าเว็บ ใช้ chrome.* ไม่ได้) กับ background.js
(() => {
  const { port1: page, port2 } = new MessageChannel();
  let head = null;
  let active = false;
  function connect() {
    if (!active || head) return;
    head = chrome.runtime.connect({ name: 'head' });
    head.onMessage.addListener((message) => page.postMessage(message));
    head.onDisconnect.addListener(() => { head = null; setTimeout(connect, 1000); }); // Chrome พัก service worker เมื่อไม่มีแว่น
  }
  page.onmessage = ({ data }) => {
    active = data === 'start';
    if (active) connect();
    else if (head) { head.disconnect(); head = null; }
  };
  window.postMessage('tanot-vr', '*', [port2]);
})();
