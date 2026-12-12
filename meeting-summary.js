/* meeting-summary.js — สรุปการประชุมจากบทถอดเสียง (ใช้ร่วม: text-to-speech.js, word-pro-tools.js) — window.TanotMeeting
   ย้ายมาจาก text-to-speech.js ทั้งก้อน (prompt/ตัดท่อน/กรองคำสั่งที่หลุด/ทางคลาวด์) ไม่แก้ถ้อยคำ — แคช D1 ai_cache ผูกกับข้อความ
   prompt (sha256 ของ messages) จึงห้ามแก้ข้อความ prompt โดยไม่ตั้งใจ · ทางโมเดลในเบราว์เซอร์ (Worker) ยังอยู่ใน text-to-speech.js
   cloud(transcript, {onPart(i, n), onMerge()}) → Promise<ข้อความสรุป> · reject = AiClient.Error (ผู้เรียกตัดสินเรื่องถอยเอง) */
(function () {
  'use strict';
  if (window.TanotMeeting) return;

  /* โมเดลเล็กบางครั้ง "พูดตาม" ข้อความ system/reminder ที่สั่งห้ามออกมาเป็นเนื้อหาจริง แทนที่จะทำตามคำสั่ง
     เงียบๆ — กรองทิ้งบรรทัดที่ขึ้นต้นด้วย "ห้าม"/"Never" (ปัญหาเดียวกับที่เจอในหน้าสรุปข่าวหุ้น) */
  function stripLeakedInstructions(text) {
    return (text || '').split('\n').filter(function (line) {
      return !/^\s*(ห้าม|Never\b)/i.test(line);
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function chunkText(text, maxChars) {
    var paras = text.split(/\n+/), chunks = [], cur = '';
    for (var i = 0; i < paras.length; i++) {
      var p = paras[i];
      if (cur && (cur.length + p.length + 1) > maxChars) { chunks.push(cur); cur = p; }
      else cur = cur ? cur + '\n' + p : p;
    }
    if (cur) chunks.push(cur);
    return chunks;
  }

  var CHUNK_SYSTEM = 'คุณเป็นผู้ช่วยสรุปการประชุม อ่านข้อความถอดเสียงประชุมส่วนหนึ่งด้านล่าง แล้วสรุปประเด็นสำคัญที่พูดถึงเป็นข้อๆ สั้นๆ เท่านั้น (ขึ้นต้นแต่ละข้อด้วย "- ") ห้ามทักทาย ห้ามใส่ความเห็นส่วนตัว ห้ามเดาสิ่งที่ไม่ได้พูดถึงในข้อความ';
  var FINAL_STRUCTURE = ' (แต่ละหัวข้อขึ้นบรรทัดใหม่ จบด้วย ":" ตามด้วยเนื้อหา):\n\nภาพรวมการประชุม:\n(ย่อหน้าสั้นๆ 2-3 ประโยค)\n\nประเด็นสำคัญที่พูดคุย:\n(รายการ ขึ้นต้นแต่ละข้อด้วย "- ")\n\nการตัดสินใจ:\n(รายการ หรือถ้าไม่มีการตัดสินใจชัดเจนให้เขียนว่า "ไม่มีการตัดสินใจที่ชัดเจนในบันทึกนี้")\n\nงานที่ต้องติดตาม:\n(รายการ หรือถ้าไม่มีให้เขียนว่า "ไม่มีงานที่ต้องติดตามที่ระบุชัดเจน")';
  /* โครงหัวข้อสรุปฉบับสมบูรณ์ใช้ร่วมกัน 2 ทาง: จากบันทึกย่อหลายช่วง (โมเดลในเบราว์เซอร์ ที่บทถอดเสียงยาวเกิน context) หรือจากบทถอดเสียงตรงๆ (คลาวด์) */
  function finalSystem(source) {
    return 'คุณเป็นผู้ช่วยเขียนสรุปการประชุมฉบับสมบูรณ์ จาก' + source + 'ด้านล่าง ให้เขียนตามโครงสร้างหัวข้อนี้เป๊ะๆ' + FINAL_STRUCTURE;
  }
  var FINAL_SYSTEM = finalSystem('บันทึกย่อหลายช่วงของการประชุมเดียวกัน');
  var FINAL_REMINDER = 'ตอบตามโครงสร้างหัวข้อด้านบนเท่านั้น เริ่มตอบด้วย "ภาพรวมการประชุม:" ทันที ไม่ต้องมีคำนำ ไม่ต้องอธิบายว่ากำลังทำอะไร';

  /* สรุปด้วยคลาวด์ (Workers AI): context ของ SEA-LION ใหญ่พอให้สรุปบทถอดเสียงทั้งก้อนในคำขอเดียว (ผลแคชใน D1 — สรุปซ้ำบทเดิมไม่เสียโควตา)
     เฉพาะบทที่ยาวมากจริงๆ (> 40,000 ตัวอักษร ≈ ประชุมหลายชั่วโมง) ค่อยแบ่งท่อนละ ~12,000 ตัวอักษร สรุปย่อด้วยโมเดลเร็วก่อนแล้วรวมด้วยโมเดลหลัก
     ⚠️ บทถอดเสียงถูกส่งไปประมวลผลที่ Workers AI (Cloudflare) — ต่างจากโมเดลในเบราว์เซอร์ที่ไม่ส่งข้อมูลออกไปไหน */
  var CLOUD_DIRECT_MAX = 40000;
  function cloud(transcript, cb) {
    cb = cb || {};
    var reminder = { role: 'system', content: FINAL_REMINDER };
    if (transcript.length <= CLOUD_DIRECT_MAX) {
      return AiClient.summarize({
        task: 'meeting', maxTokens: 1000,
        messages: [{ role: 'system', content: finalSystem('ข้อความถอดเสียงการประชุม') }, { role: 'user', content: transcript }, reminder]
      }).then(function (r) { return stripLeakedInstructions(r.text); });
    }
    var parts = chunkText(transcript, 12000), notes = [];
    function next(i) {
      if (i >= parts.length) return Promise.resolve();
      if (cb.onPart) cb.onPart(i, parts.length);
      return AiClient.summarize({
        task: 'meeting-part', model: 'fast', maxTokens: 600,
        messages: [{ role: 'system', content: CHUNK_SYSTEM }, { role: 'user', content: parts[i] }]
      }).then(function (r) { notes.push(stripLeakedInstructions(r.text)); return next(i + 1); });
    }
    return next(0).then(function () {
      if (cb.onMerge) cb.onMerge();
      return AiClient.summarize({
        task: 'meeting', maxTokens: 1000,
        messages: [{ role: 'system', content: FINAL_SYSTEM }, { role: 'user', content: notes.join('\n\n') }, reminder]
      }).then(function (r) { return stripLeakedInstructions(r.text); });
    });
  }

  window.TanotMeeting = {
    CHUNK_SYSTEM: CHUNK_SYSTEM, FINAL_SYSTEM: FINAL_SYSTEM, FINAL_REMINDER: FINAL_REMINDER,
    stripLeakedInstructions: stripLeakedInstructions, chunkText: chunkText, cloud: cloud
  };
})();
