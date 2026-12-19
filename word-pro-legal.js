/* word-pro-legal.js — ร่างกฎหมายของโปรแกรมเอกสาร (word-pro.html) — window.TanotWordLegal
   ร่าง 7 แบบ (ย้ายมาจากหน้า legal.html เดิมทุกตัวอักษร: html + checklist) — ต้นฉบับของไฟล์แม่แบบในแอป
     tools/wasm/wordcraft-app/patches/0004 (crates/engine/templates/legal-*.docx สร้างด้วย toDocx ของไฟล์นี้) → แกลเลอรีของแอปหมวด "กฎหมาย"
     แก้ข้อความแม่แบบ = แก้ที่นี่ แล้วสร้าง .docx ใหม่ใส่แพตช์ + build WordCraft รุ่นใหม่
   แบบร่างที่ผู้ใช้บันทึกไว้ในหน้าเดิม: คีย์ 'legal:drafts' ({id: {type, name, html, updatedAt}}) + 'legal:checked' ({type: [bool]})
     อ่านอย่างเดียวผ่าน TanotData.read — ไม่เขียน ไม่ลบ ไม่เปลี่ยนชื่อคีย์ (กฎข้อมูลผู้ใช้ห้ามหาย) · เปิดเป็น .docx ได้เหมือนแม่แบบ
   เอกสารที่สร้างเป็นไทยเสมอ (เนื้อหา ไม่ใช่ UI): ฟอนต์ TH Sarabun New 16pt (แอปวาดแทนด้วย Sarabun ขนาดเทียบ) · A4 ขอบซ้าย 3 ซม.
   checklist ของแต่ละแบบอยู่หน้าสุดท้ายของเอกสาร (☑ = ข้อที่เคยติ๊กไว้ในหน้าเดิม) · รูปในแบบร่าง (data URL) ฝังเป็นรูปใน .docx */
(function () {
  'use strict';
  var G = window;

  var TEMPLATES = {
    "plaint": {"title":"ร่างคำฟ้อง","html":"<p style=\"text-align:center\"><strong>คำฟ้อง</strong></p><p style=\"text-align:right\">เขียนที่ [สถานที่เขียน]</p><p style=\"text-align:right\">วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อโจทก์] อายุ ... ปี อยู่บ้านเลขที่ ... ขอยื่นฟ้อง [ชื่อจำเลย] เป็นจำเลย ต่อศาล [ชื่อศาล] ในคดี [ประเภทคดี] โดยมีข้อเท็จจริงและข้อกฎหมายดังนี้</p><p>ข้อ 1. [บรรยายข้อเท็จจริงเกี่ยวกับความสัมพันธ์ระหว่างโจทก์และจำเลย เช่น สัญญา/เหตุการณ์ที่เกิดขึ้น]</p><p>ข้อ 2. [บรรยายการกระทำของจำเลยที่ก่อให้เกิดความเสียหายหรือการผิดสัญญา พร้อมวันเวลาที่เกิดเหตุ]</p><p>ข้อ 3. [บรรยายความเสียหายที่โจทก์ได้รับ และจำนวนค่าเสียหายที่เรียกร้อง]</p><p>เหตุดังกล่าวข้างต้น ขอศาลโปรดพิจารณาและพิพากษาให้จำเลยรับผิดตามคำขอท้ายฟ้องนี้ด้วย</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลหรือหน่วยงานจริง</em></p>","checklist":["สำเนาบัตรประชาชน/ทะเบียนบ้านของโจทก์","หลักฐานสัญญา หนี้ หรือเอกสารที่เกี่ยวข้องกับข้อพิพาท","หนังสือมอบอำนาจ (ถ้าให้ทนายความยื่นแทน)","ค่าธรรมเนียมศาลตามทุนทรัพย์","สำเนาคำฟ้องสำหรับส่งให้จำเลยแต่ละคน"]},
    "answer": {"title":"ร่างคำให้การ","html":"<p style=\"text-align:center\"><strong>คำให้การ</strong></p><p style=\"text-align:right\">เขียนที่ [สถานที่เขียน]</p><p style=\"text-align:right\">วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อจำเลย] จำเลยในคดีหมายเลข [เลขคดี] ของศาล [ชื่อศาล] ระหว่าง [ชื่อโจทก์] โจทก์ กับข้าพเจ้า จำเลย ขอให้การแก้คำฟ้องของโจทก์ดังนี้</p><p>ข้อ 1. [ยอมรับหรือปฏิเสธข้อกล่าวหาแต่ละข้อในคำฟ้องของโจทก์ ระบุเป็นข้อ ๆ ตามคำฟ้อง]</p><p>ข้อ 2. [บรรยายข้อเท็จจริงโต้แย้งของจำเลย พร้อมเหตุผลและหลักฐานสนับสนุน]</p><p>ข้อ 3. [ระบุข้อต่อสู้ทางกฎหมาย เช่น อายุความ หรือเหตุยกเว้นความรับผิด]</p><p>ด้วยเหตุดังกล่าว ขอศาลโปรดพิพากษายกฟ้องโจทก์ พร้อมให้โจทก์ชดใช้ค่าฤชาธรรมเนียมและค่าทนายความแก่จำเลย</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลหรือหน่วยงานจริง</em></p>","checklist":["สำเนาคำฟ้องและหมายเรียกที่ได้รับ","หลักฐานโต้แย้งข้อกล่าวหาของโจทก์","สำเนาบัตรประชาชน/ทะเบียนบ้านของจำเลย","ตรวจกำหนดเวลายื่นคำให้การตามหมายเรียกให้ทันกำหนด","หนังสือมอบอำนาจ (ถ้าให้ทนายความยื่นแทน)"]},
    "petition": {"title":"ร่างคำขอ","html":"<p style=\"text-align:center\"><strong>คำขอ</strong></p><p style=\"text-align:right\">เขียนที่ [สถานที่เขียน]</p><p style=\"text-align:right\">วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อผู้ขอ] ขอยื่นคำขอต่อศาล [ชื่อศาล] ในคดีหมายเลข [เลขคดี] (ถ้ามี) ดังมีข้อความต่อไปนี้</p><p>ข้อ 1. [ระบุเรื่องที่ขอ เช่น ขอเลื่อนนัด ขอคุ้มครองชั่วคราว ขอคัดถ่ายเอกสาร เป็นต้น]</p><p>ข้อ 2. [บรรยายเหตุผลและความจำเป็นของคำขอนี้]</p><p>ข้อ 3. [ระบุเอกสารหรือหลักฐานที่แนบประกอบคำขอ]</p><p>จึงขอศาลโปรดพิจารณาอนุญาตตามคำขอนี้ด้วย</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลหรือหน่วยงานจริง</em></p>","checklist":["ระบุเลขคดีและศาลให้ถูกต้องครบถ้วน","เอกสาร/หลักฐานประกอบเหตุผลของคำขอ","ตรวจสอบว่าคำขอประเภทนี้มีกำหนดเวลายื่นหรือไม่"]},
    "statement": {"title":"ร่างคำแถลง","html":"<p style=\"text-align:center\"><strong>คำแถลง</strong></p><p style=\"text-align:right\">เขียนที่ [สถานที่เขียน]</p><p style=\"text-align:right\">วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อผู้แถลง] ในคดีหมายเลข [เลขคดี] ของศาล [ชื่อศาล] ขอแถลงต่อศาลดังนี้</p><p>ข้อ 1. [ระบุข้อเท็จจริงหรือความคืบหน้าที่ต้องการแถลงให้ศาลทราบ]</p><p>ข้อ 2. [ระบุเหตุผลหรือความจำเป็นที่ต้องแถลงในเรื่องนี้]</p><p>ข้อ 3. [ระบุเอกสารแนบประกอบคำแถลง หากมี]</p><p>จึงขอแถลงต่อศาลเพื่อทราบและพิจารณาดำเนินการต่อไปด้วย</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลหรือหน่วยงานจริง</em></p>","checklist":["ระบุเลขคดีและศาลให้ถูกต้องครบถ้วน","เอกสารแนบประกอบคำแถลง (ถ้ามี)"]},
    "counterclaim": {"title":"ร่างฟ้องแย้ง","html":"<p style=\"text-align:center\"><strong>ฟ้องแย้ง</strong></p><p style=\"text-align:right\">เขียนที่ [สถานที่เขียน]</p><p style=\"text-align:right\">วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อจำเลย] จำเลยในคดีหมายเลข [เลขคดี] ขอฟ้องแย้ง [ชื่อโจทก์] โจทก์ ในคดีเดียวกันนี้ มีข้อความดังนี้</p><p>ข้อ 1. [บรรยายข้อเท็จจริงที่เกี่ยวเนื่องกับฟ้องเดิม ซึ่งทำให้จำเลยมีสิทธิเรียกร้องจากโจทก์]</p><p>ข้อ 2. [บรรยายการกระทำของโจทก์ที่ก่อให้เกิดความเสียหายต่อจำเลย พร้อมวันเวลา]</p><p>ข้อ 3. [ระบุจำนวนค่าเสียหายหรือสิทธิที่จำเลยขอเรียกร้องจากโจทก์]</p><p>ด้วยเหตุดังกล่าว ขอศาลโปรดพิพากษาให้โจทก์รับผิดต่อจำเลยตามฟ้องแย้งนี้ด้วย</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลหรือหน่วยงานจริง</em></p>","checklist":["ต้องเป็นเรื่องที่เกี่ยวเนื่องกับฟ้องเดิมเท่านั้น","หลักฐานความเสียหายที่จำเลยได้รับ","ค่าธรรมเนียมศาลตามทุนทรัพย์ของฟ้องแย้ง"]},
    "prayer": {"title":"ร่างคำขอท้ายฟ้อง","html":"<p style=\"text-align:center\"><strong>คำขอท้ายฟ้อง</strong></p><p>ควรมิควรแล้วแต่จะโปรด ขอศาลได้โปรดพิจารณาพิพากษา หรือมีคำสั่ง ดังนี้</p><p>1. [ระบุคำขอข้อแรก เช่น ให้จำเลยชำระเงินจำนวน ... บาท พร้อมดอกเบี้ยอัตราร้อยละ ... ต่อปี]</p><p>2. [ระบุคำขออื่น เช่น ให้จำเลยส่งมอบ/กระทำการ/ห้ามกระทำการ ...]</p><p>3. ให้จำเลยชำระค่าฤชาธรรมเนียมและค่าทนายความแทนโจทก์</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... [ผู้ยื่น]</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างเพื่อช่วยจัดทำเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางกฎหมาย ควรให้ทนายความหรือนิติกรตรวจสอบก่อนยื่นต่อศาลจริง</em></p>","checklist":["แนบท้ายคำฟ้องเสมอ ไม่ยื่นเดี่ยวโดยลำพัง","ตรวจว่าคำขอตรงกับข้อเท็จจริงในคำฟ้อง"]},
    "police-report": {"title":"ร่างเพื่อนำไปแจ้งความ","html":"<p style=\"text-align:center\"><strong>บันทึกประกอบการแจ้งความ</strong></p><p>เขียนที่ [สถานที่เขียน]</p><p>วันที่ [วัน เดือน พ.ศ.]</p><p>ข้าพเจ้า [ชื่อผู้แจ้ง] อายุ ... ปี อยู่บ้านเลขที่ ... เลขประจำตัวประชาชน ... ขอแจ้งความไว้เป็นหลักฐานต่อพนักงานสอบสวน สถานีตำรวจ [ชื่อสถานี] ดังนี้</p><p>1. [บรรยายเหตุการณ์ที่เกิดขึ้น วันเวลา และสถานที่เกิดเหตุโดยละเอียด]</p><p>2. [ระบุชื่อผู้ถูกกล่าวหา (ถ้าทราบ) และพฤติการณ์ที่กระทำ]</p><p>3. [ระบุความเสียหายที่ได้รับ และพยานหลักฐาน/รูปภาพที่แนบประกอบ]</p><p>ข้าพเจ้าขอให้การไว้ตามความสัตย์จริงทุกประการ และขอให้พนักงานสอบสวนดำเนินการตามกฎหมายต่อไป</p><p>&nbsp;</p><p style=\"text-align:right\">ลงชื่อ ......................................... ผู้แจ้ง</p><p style=\"text-align:right\">(......................................... )</p><p><em>หมายเหตุ: เอกสารนี้เป็นแบบร่างสำหรับเตรียมข้อมูลก่อนไปแจ้งความที่สถานีตำรวจเท่านั้น ไม่ใช่เอกสารทางราชการ และไม่ใช่คำแนะนำทางกฎหมาย</em></p>","checklist":["บัตรประชาชนตัวจริง","หลักฐาน รูปภาพ คลิป หรือเอกสารประกอบ","รายชื่อ/ข้อมูลติดต่อพยานบุคคล (ถ้ามี)","สำเนาบันทึกนี้ไปด้วยเพื่อให้พนักงานสอบสวนอ้างอิงได้สะดวก"]}
  };
  var ORDER = ['plaint', 'answer', 'petition', 'statement', 'counterclaim', 'prayer', 'police-report'];
  var CHECKLIST_FOR = 'เอกสาร/สิ่งที่ควรเตรียมสำหรับ'; // เนื้อหาในเอกสาร (ไทยเสมอ) — ข้อความเดิมของหน้า legal.html

  var T = G.OME_I18N.scope('wpl', {
    th: {
      btn: 'แบบร่างกฎหมายเดิม', close: 'ปิด', open: 'เปิด', openName: 'เปิด {name}',
      fail: 'เปิดแม่แบบไม่สำเร็จ — ลองใหม่อีกครั้ง',
      'plaint': 'ร่างคำฟ้อง', 'answer': 'ร่างคำให้การ', 'petition': 'ร่างคำขอ', 'statement': 'ร่างคำแถลง',
      'counterclaim': 'ร่างฟ้องแย้ง', 'prayer': 'ร่างคำขอท้ายฟ้อง', 'police-report': 'ร่างเพื่อนำไปแจ้งความ'
    },
    en: {
      btn: 'Saved legal drafts', close: 'Close', open: 'Open', openName: 'Open {name}',
      fail: 'Couldn\'t open the template — try again',
      'plaint': 'Plaint', 'answer': 'Answer', 'petition': 'Petition', 'statement': 'Statement',
      'counterclaim': 'Counterclaim', 'prayer': 'Prayer for relief', 'police-report': 'Police report'
    }
  });

  /* ── zip แบบไม่บีบอัด (store) — พอสำหรับ .docx ที่แอปเปิด ── */
  var CRC = (function () {
    var t = [];
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = -1; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function head(sig, n) { var b = new DataView(new ArrayBuffer(n)); b.setUint32(0, sig, true); return b; }
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var l = head(0x04034b50, 30);
      l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true);
      l.setUint16(10, 0, true); l.setUint16(12, 0x21, true); // 1980-01-01 (ไบต์เดิมทุกครั้ง)
      l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true);
      l.setUint16(26, name.length, true); l.setUint16(28, 0, true);
      var c = head(0x02014b50, 46);
      c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(l.buffer), name, data);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var e = head(0x06054b50, 22);
    e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
    var all = parts.concat(central, [new Uint8Array(e.buffer)]);
    var out = new Uint8Array(off + cdSize + 22), at = 0;
    all.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }

  /* ── HTML ของแบบร่าง → ย่อหน้า [{align, runs:[{t, b, i, u} | {br} | {img}]}] ── */
  var BLOCK = /^(p|div|h[1-6]|li|blockquote|pre|section|article|header|footer|tr|table|ul|ol)$/;
  function alignOf(el) {
    var a = (el.style && el.style.textAlign) || el.getAttribute('align') || '';
    a = a.toLowerCase();
    return a === 'center' ? 'center' : a === 'right' || a === 'end' ? 'right' : a === 'justify' ? 'both' : '';
  }
  function paragraphs(html) {
    var doc = new DOMParser().parseFromString('<!DOCTYPE html><body>' + String(html || ''), 'text/html');
    var out = [], cur = null, stack = [];
    function flush() { if (cur && cur.runs.length) out.push(cur); cur = null; }
    function ensure(align) { if (!cur) cur = { align: align, runs: [] }; return cur; }
    function walk(node, fmt, align) {
      if (node.nodeType === 3) {
        var t = node.nodeValue.replace(/[\r\n\t]+/g, ' ');
        if (t) ensure(align).runs.push({ t: t, b: fmt.b, i: fmt.i, u: fmt.u });
        return;
      }
      if (node.nodeType !== 1) return;
      var tag = node.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style') return;
      if (tag === 'br') { ensure(align).runs.push({ br: true }); return; }
      if (tag === 'img') { var src = node.getAttribute('src') || ''; if (/^data:image\//.test(src)) ensure(align).runs.push({ img: src }); return; }
      var f = { b: fmt.b, i: fmt.i, u: fmt.u }, s = node.style || {};
      if (/^(b|strong|h[1-6]|th)$/.test(tag) || /bold|[6-9]00/.test(s.fontWeight || '')) f.b = true;
      if (/^(i|em)$/.test(tag) || s.fontStyle === 'italic') f.i = true;
      if (tag === 'u' || /underline/.test(s.textDecoration || s.textDecorationLine || '')) f.u = true;
      if (BLOCK.test(tag)) {
        flush();
        if (stack.length) stack[stack.length - 1].nested = true;
        var mine = cur = { align: alignOf(node) || align, runs: [] };
        stack.push(mine);
        if (tag === 'li') {
          var p = node.parentNode, n = 1;
          if (p && p.tagName && p.tagName.toLowerCase() === 'ol') { for (var x = node.previousElementSibling; x; x = x.previousElementSibling) n++; mine.runs.push({ t: n + '. ' }); }
          else mine.runs.push({ t: '• ' });
        }
        for (var c = node.firstChild; c; c = c.nextSibling) walk(c, f, mine.align);
        stack.pop();
        if (cur === mine && !mine.runs.length && !mine.nested) out.push(mine); // ย่อหน้าว่าง (บรรทัดเว้น) คงไว้
        flush();
        return;
      }
      for (var k = node.firstChild; k; k = k.nextSibling) walk(k, f, align);
    }
    for (var c = doc.body.firstChild; c; c = c.nextSibling) walk(c, {}, '');
    flush();
    return out;
  }

  /* รูป data URL → png/jpeg + ขนาด (รูปชนิดอื่นวาดลง canvas เป็น png) */
  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 1, h = img.naturalHeight || 1;
        var m = /^data:image\/(png|jpeg|jpg);base64,(.*)$/i.exec(src);
        if (m) {
          var bin = G.atob(m[2]), bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve({ bytes: bytes, ext: m[1].toLowerCase() === 'png' ? 'png' : 'jpeg', w: w, h: h });
          return;
        }
        try {
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          cv.getContext('2d').drawImage(img, 0, 0);
          cv.toBlob(function (b) {
            if (!b) { resolve(null); return; }
            b.arrayBuffer().then(function (ab) { resolve({ bytes: new Uint8Array(ab), ext: 'png', w: w, h: h }); }, function () { resolve(null); });
          }, 'image/png');
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var FONT = 'TH Sarabun New';
  var MAX_EMU = 5760000; // กว้างสุด 16 ซม. = พื้นที่พิมพ์ของ A4 ขอบ 3 + 2 ซม.

  function runXml(r) {
    var pr = (r.b ? '<w:b/><w:bCs/>' : '') + (r.i ? '<w:i/><w:iCs/>' : '') + (r.u ? '<w:u w:val="single"/>' : '');
    return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(r.t) + '</w:t></w:r>';
  }
  function imageXml(im, n) {
    var cx = im.w * 9525, cy = im.h * 9525;
    if (cx > MAX_EMU) { cy = Math.round(cy * MAX_EMU / cx); cx = MAX_EMU; }
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="' + n + '" name="Picture ' + n + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:nvPicPr><pic:cNvPr id="' + n + '" name="image' + n + '.' + im.ext + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="rIdImg' + n + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  }
  function paraXml(p, body) {
    return '<w:p>' + (p.align ? '<w:pPr><w:jc w:val="' + p.align + '"/></w:pPr>' : '') + body + '</w:p>';
  }

  /* html ของแบบร่าง + checklist ([{text, done}]) → Uint8Array ของไฟล์ .docx */
  function toDocx(html, checklist, checklistTitle) {
    var paras = paragraphs(html);
    var imgs = [];
    paras.forEach(function (p) { p.runs.forEach(function (r) { if (r.img) imgs.push(r); }); });
    return Promise.all(imgs.map(function (r) { return loadImage(r.img).then(function (im) { r.im = im; }); })).then(function () {
      var media = [], body = '';
      paras.forEach(function (p) {
        var x = '';
        p.runs.forEach(function (r) {
          if (r.br) x += '<w:r><w:br/></w:r>';
          else if (r.img) { if (r.im) { media.push(r.im); x += imageXml(r.im, media.length); } }
          else x += runXml(r);
        });
        body += paraXml(p, x);
      });
      if (checklist && checklist.length) {
        body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
        body += paraXml({}, runXml({ t: CHECKLIST_FOR + checklistTitle, b: true }));
        checklist.forEach(function (c) { body += paraXml({}, runXml({ t: (c.done ? '☑ ' : '☐ ') + c.text })); });
      }
      var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="' + NS_W + '" xmlns:r="' + NS_R + '" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
        '<w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
        '<w:pgMar w:top="1418" w:right="1134" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>';
      var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="' + NS_W + '"><w:docDefaults><w:rPrDefault><w:rPr>' +
        '<w:rFonts w:ascii="' + FONT + '" w:hAnsi="' + FONT + '" w:eastAsia="' + FONT + '" w:cs="' + FONT + '"/><w:sz w:val="32"/><w:szCs w:val="32"/>' +
        '<w:lang w:val="th-TH" w:eastAsia="th-TH" w:bidi="th-TH"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
      var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdStyles" Type="' + NS_R + '/styles" Target="styles.xml"/>' +
        media.map(function (im, i) { return '<Relationship Id="rIdImg' + (i + 1) + '" Type="' + NS_R + '/image" Target="media/image' + (i + 1) + '.' + im.ext + '"/>'; }).join('') +
        '</Relationships>';
      var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
      var root = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + NS_R + '/officeDocument" Target="word/document.xml"/></Relationships>';
      var enc = new TextEncoder();
      var files = [
        { name: '[Content_Types].xml', data: enc.encode(types) },
        { name: '_rels/.rels', data: enc.encode(root) },
        { name: 'word/document.xml', data: enc.encode(doc) },
        { name: 'word/styles.xml', data: enc.encode(styles) },
        { name: 'word/_rels/document.xml.rels', data: enc.encode(rels) }
      ];
      media.forEach(function (im, i) { files.push({ name: 'word/media/image' + (i + 1) + '.' + im.ext, data: im.bytes }); });
      return zip(files);
    });
  }

  function readJson(key) {
    try { return G.TanotData && G.TanotData.read ? G.TanotData.read(key, {}) || {} : JSON.parse(G.localStorage.getItem(key) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function checklistOf(type) {
    var t = TEMPLATES[type], done = readJson('legal:checked')[type] || [];
    return t && t.checklist ? t.checklist.map(function (text, i) { return { text: text, done: !!done[i] }; }) : [];
  }
  function savedDrafts() {
    var d = readJson('legal:drafts');
    return Object.keys(d).map(function (id) { return { id: id, d: d[id] }; })
      .filter(function (x) { return x.d && typeof x.d.html === 'string'; })
      .sort(function (a, b) { return (b.d.updatedAt || 0) - (a.d.updatedAt || 0); });
  }
  function fileName(name) { return String(name || 'document').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) + '.docx'; }

  /* ── แบบร่างเดิม: ปุ่ม #wpLegalBtn โผล่เฉพาะเมื่อมีแบบร่างใน legal:drafts + <dialog #wpLegal> ──
     แม่แบบ 7 แบบอยู่ในแกลเลอรีของแอปเอง (หมวด "กฎหมาย" ในหน้าแรก/แม่แบบเพิ่มเติม — patches/0004 ของ tools/wasm/wordcraft-app) */
  var wantGallery = /^#legal\b/.test(G.location.hash); // ลิงก์เก่า legal.html → word-pro.html#legal
  if (wantGallery) { try { G.history.replaceState(null, '', G.location.pathname + G.location.search); } catch (e) {} }
  function attach(app) {
    var $ = function (id) { return document.getElementById(id); };
    var dlg = $('wpLegal'), btn = $('wpLegalBtn');
    if (!dlg || !btn || !app) return;
    function open(name, html, type) {
      dlg.close();
      var title = TEMPLATES[type] ? TEMPLATES[type].title : '';
      toDocx(html, checklistOf(type), title).then(function (bytes) {
        app.openBytes(fileName(name), bytes.buffer);
      }, function () { if (G.tanotToast) G.tanotToast(T('fail'), 'err'); });
    }
    function row(title, meta, onClick) {
      var li = document.createElement('div');
      li.className = 'list-row';
      var g = document.createElement('div'); g.className = 'grow';
      var t = document.createElement('div'); t.className = 'title'; t.textContent = title; t.title = title;
      t.setAttribute('data-i18n-skip', '');
      g.appendChild(t);
      if (meta) { var m = document.createElement('div'); m.className = 'meta'; m.textContent = meta; g.appendChild(m); }
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sm'; b.textContent = T('open');
      b.setAttribute('aria-label', T('openName', { name: title }));
      b.addEventListener('click', onClick);
      var end = document.createElement('div'); end.className = 'end'; end.appendChild(b);
      li.appendChild(g); li.appendChild(end);
      return li;
    }
    function draw() {
      var saved = $('wpLegalSaved');
      saved.textContent = '';
      savedDrafts().forEach(function (x) {
        var name = x.d.name || (TEMPLATES[x.d.type] ? TEMPLATES[x.d.type].title : '');
        var when = x.d.updatedAt ? G.OME_I18N.date(new Date(x.d.updatedAt), { day: 'numeric', month: 'short', year: 'numeric' }) : '';
        var kind = TEMPLATES[x.d.type] ? T(x.d.type) : '';
        saved.appendChild(row(name, [kind, when].filter(Boolean).join(' · '), function () { open(name, x.d.html, x.d.type); }));
      });
    }
    function refresh() {
      var has = savedDrafts().length > 0;
      btn.hidden = !has;
      if (dlg.open) { if (has) draw(); else dlg.close(); }
    }
    btn.addEventListener('click', function () { draw(); if (!dlg.open) dlg.showModal(); });
    $('wpLegalClose').addEventListener('click', function () { dlg.close(); });
    if (G.OME_LANG && G.OME_LANG.onChange) G.OME_LANG.onChange(function () { if (dlg.open) draw(); });
    if (G.TanotData && G.TanotData.onChange) G.TanotData.onChange(refresh); // แบบร่างที่ซิงก์มาจากเครื่องอื่นทีหลัง
    refresh();
  }
  /* แอปพร้อมแล้ว: มาจากลิงก์เก่า = เปิดหน้า "สร้าง" (แกลเลอรีแม่แบบ มีหมวดกฎหมาย) ของแอป */
  function ready(app) {
    if (!wantGallery || !app) return;
    wantGallery = false;
    app.command('ui.backstage', { value: true, page: 'new' }).catch(function () {});
  }

  G.TanotWordLegal = { TEMPLATES: TEMPLATES, ORDER: ORDER, toDocx: toDocx, paragraphs: paragraphs, attach: attach, ready: ready };
})();
