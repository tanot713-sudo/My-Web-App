/* codespace-node-worker.js — รันโค้ดผู้เรียนใน Node จำลอง (codespace-node.js) สองชุดข้อมูล · รับ {level, code} (code = null: ขอแค่คำตอบที่ถูก) · ส่ง {want, got}
   โหลดโค้ดด้วย importScripts(blob) บรรทัดแรกต่อจากหัวฟังก์ชันพอดี เลขบรรทัดจึงตรง · เขียนไวยากรณ์ผิด = error หลุดไป onerror ของหน้า */
'use strict';
importScripts('codespace-core.js', 'codespace-node.js');
function load(code) { importScripts(URL.createObjectURL(new Blob(['self.__main = function (require, console, process, module) {' + code + '\n};'], { type: 'text/javascript' }))); return self.__main; }
self.onmessage = function (e) { var lv = CodeSpaceNode.level(e.data.level); go(lv, e.data.code == null ? null : load(e.data.code), load(lv.solution)); }; // โหลดนอก async ไม่งั้น error ไวยากรณ์ไม่ถึง onerror
async function go(lv, main, right) {
  var N = CodeSpaceNode, out = { want: [], got: [] }, i;
  for (i = 0; i < 2; i++) { out.want.push(await N.makeNode(right, N.DISKS[i], lv.asks[i])); if (main) out.got.push(await N.makeNode(main, N.DISKS[i], lv.asks[i])); }
  self.postMessage(out);
}
