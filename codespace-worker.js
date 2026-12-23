/* codespace-worker.js — รันโค้ดผู้เรียนกับแผนที่เดียวแล้วจบ (หน้าเว็บสร้าง Worker ใหม่ต่อแผนที่ + terminate เมื่อหมดเวลา)
   โหลดโค้ดผู้เรียนด้วย importScripts(blob) ไม่ใช่ eval เพราะ blob ให้เลขบรรทัดจริงทั้งใน stack และ onerror
   error ปล่อยหลุดไป onerror ของหน้าเว็บโดยตั้งใจ (ได้ lineno แม้เป็น SyntaxError) — ผลที่เดินไปแล้วส่งใน finally */
'use strict';
importScripts('codespace-core.js');
self.onmessage = function (e) {
  var url = URL.createObjectURL(new Blob([e.data.code], { type: 'text/javascript' }));
  var bot = CodeSpace.makeRobot(CodeSpace.maps(CodeSpace.level(e.data.level))[e.data.map], function () {
    var s = String(new Error().stack), i = s.lastIndexOf(url); // เฟรมนอกสุดของโค้ดผู้เรียน
    return i < 0 ? 0 : parseInt(s.slice(i + url.length + 1), 10) || 0;
  });
  var post = self.postMessage.bind(self), done = false;
  self.robot = bot.api;
  try { importScripts(url); done = true; }
  finally { post({ result: bot.result(), done: done }); }
};
