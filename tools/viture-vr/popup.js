import { VENDOR_ID } from './viture.mjs';

const $ = (id) => document.getElementById(id);
const text = chrome.i18n.getMessage;
document.documentElement.lang = chrome.i18n.getUILanguage();
for (const el of document.querySelectorAll('[data-msg]')) el.textContent = text(el.dataset.msg);

/* ── แว่น ── */
let angles = false;
let head;
(function connect() {
  head = chrome.runtime.connect({ name: 'head' });
  head.onMessage.addListener(show);
  head.onDisconnect.addListener(connect); // Chrome พัก service worker หลัง 30 วินาทีเมื่อไม่มีแว่น
})();
function show(message) {
  if (Array.isArray(message)) {
    angles = true;
    $('raw').hidden = true;
    $('status').textContent = text('angles', message.map((a) => String(Math.round(a))));
  } else if (message.raw) {
    $('raw').hidden = angles;
    $('raw').textContent = message.raw;
  } else if ('glasses' in message) {
    angles = false;
    $('status').textContent = text(message.glasses ? 'waiting' : 'none');
    $('connect').hidden = message.glasses;
  }
}
$('connect').onclick = async () => {
  await navigator.hid.requestDevice({ filters: [{ vendorId: VENDOR_ID }] });
  head.postMessage('granted');
};

/* ── เปิด/ปิด: ปิดแล้วไม่มีโค้ดของเราในหน้าเว็บใดเลย ── */
const common = { matches: ['<all_urls>'], allFrames: true, runAt: 'document_start' };
const SCRIPTS = [
  { id: 'vr', js: ['iwer.min.js', 'vr.js'], world: 'MAIN', ...common },
  { id: 'relay', js: ['relay.js'], ...common },
];
$('enable').checked = (await chrome.scripting.getRegisteredContentScripts()).length > 0;
$('enable').onchange = async ({ target }) => {
  if (target.checked) await chrome.scripting.registerContentScripts(SCRIPTS);
  else await chrome.scripting.unregisterContentScripts();
  chrome.action.setBadgeText({ text: target.checked ? 'ON' : '' });
  $('reload').hidden = false;
};
$('reload').onclick = () => { chrome.tabs.reload(); window.close(); };
