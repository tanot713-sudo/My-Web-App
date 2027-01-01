/* เนื้อหาห้องเรียนธุรกิจ — แผนที่ 35 สาขา/237 บท (ลำดับที่แสดงทุกหน้า) + เนื้อหาจาก R2 ns business ผ่าน /api/files (หลัง Access)
   ใช้โดย classroom-business, review.js, index.js · window.TanotBiz (ส่วนที่ไม่แตะ DOM/เครือข่าย require() ได้ในเทสต์)
   ชุดเนื้อหา = gzip ของ { business: { <สาขา>: { title, overview, keyConcepts[], lesson (markdown), quiz: [{q, options[4], answer, why?}],
     lessons?: { <รหัสบท b1…/m1…/h1… ตามตำแหน่งในแผนที่>: { overview?, keyConcepts?, lesson, quiz: [{id, q, options, answer, why?}] } } } } }
   คีย์การ์ดทบทวน: บทสรุป business:<สาขา>:<ลำดับ> (ของเดิม ห้ามสลับลำดับ) · บทย่อย business:<สาขา>:<บท>-<id> · บททดลอง business:<สาขา>:lab-<รหัส>
   12 สาขาเดิมยังอยู่ใน <script id="course-data"> ของหน้า = ใช้ได้ก่อนนำเข้าและนอก pages.dev · ชุดจาก R2 ทับรายสาขา
   ชุดล่าสุดเก็บใน Cache Storage 'tanot-business-v1' ไว้เปิดออฟไลน์ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.TanotBiz = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // กลุ่ม: id → ชื่อ
  var GROUPS = [['base', 'รากฐานธุรกิจ', 'Foundations'], ['acct', 'บัญชีและภาษี', 'Accounting and tax'], ['fin', 'การเงินและการลงทุน', 'Finance and investing'],
    ['mkt', 'การตลาดและการขาย', 'Marketing and sales'], ['people', 'คนและองค์การ', 'People and organisations'], ['ops', 'การดำเนินงาน', 'Operations'],
    ['data', 'ข้อมูลและเทคโนโลยี', 'Data and technology'], ['grow', 'กลยุทธ์และการเติบโต', 'Strategy and growth'], ['law', 'กฎหมายและความยั่งยืน', 'Law and sustainability'],
    ['sector', 'ธุรกิจเฉพาะอุตสาหกรรม', 'Industry sectors']];
  // [id, ชื่อ, กลุ่ม, [พื้นฐาน[], กลาง[], สูง[]]] — id และตำแหน่งบทเป็นส่วนของคีย์ความคืบหน้า: ต่อท้ายได้ ห้ามสลับ/ลบ
  var ROWS = [
    ["management","การจัดการ","base",[["หน้าที่ผู้จัดการและทักษะที่ต้องมี","วางแผนและตั้งเป้าหมาย","โครงสร้างองค์การและการมอบอำนาจ"],["การตัดสินใจเมื่อข้อมูลไม่ครบ","การควบคุมและตัวชี้วัด","ประชุมและมอบหมายงานให้เสร็จ"],["บริหารการเปลี่ยนแปลง","วินิจฉัยปัญหาธุรกิจ","บริหารหลายหน่วยงานพร้อมกัน"]]],
    ["business-economics","เศรษฐศาสตร์ธุรกิจ","base",[["อุปสงค์ อุปทาน และราคา","ความยืดหยุ่น","ต้นทุนการผลิตระยะสั้นและยาว"],["โครงสร้างตลาด","ตั้งราคาตามอำนาจตลาด","เงินเฟ้อ ดอกเบี้ย และอัตราแลกเปลี่ยน"],["ทฤษฎีเกมกับคู่แข่ง","ผลกระทบภายนอกและนโยบายรัฐ","อ่านวัฏจักรเศรษฐกิจเพื่อวางแผน"]]],
    ["financial-accounting","บัญชีการเงิน","acct",[["สมการบัญชี","เดบิต เครดิต และการลงรายวัน","งบทดลองและรายการปรับปรุง"],["สินค้าคงเหลือและต้นทุนขาย","ลูกหนี้ ที่ดิน อาคาร อุปกรณ์ และค่าเสื่อมราคา","งบกำไรขาดทุน งบฐานะการเงิน และส่วนของเจ้าของ"],["งบกระแสเงินสด","หนี้สิน สัญญาเช่า และประมาณการ","งบการเงินรวมเบื้องต้น"]]],
    ["financial-statement-analysis","วิเคราะห์งบการเงิน","acct",[["อ่านงบสามใบให้ต่อกัน","วิเคราะห์แนวตั้งและแนวนอน","อัตราส่วนสภาพคล่อง"],["อัตราส่วนกำไรและประสิทธิภาพ","โครงสร้างหนี้และความสามารถจ่ายดอกเบี้ย","แยก ROE แบบ DuPont"],["คุณภาพกำไรและสัญญาณเตือน","เทียบบริษัทในอุตสาหกรรม","ประมาณการงบล่วงหน้า"]]],
    ["corporate-finance","การเงินธุรกิจ","fin",[["มูลค่าเงินตามเวลา","ดอกเบี้ยและตารางผ่อน","เงินทุนหมุนเวียน"],["NPV IRR และระยะคืนทุน","ต้นทุนเงินทุน WACC","แหล่งเงินทุนของกิจการ"],["โครงสร้างเงินทุน","ประเมินมูลค่ากิจการ","ควบรวมและซื้อกิจการ"]]],
    ["investment","การลงทุน","fin",[["ผลตอบแทนและความเสี่ยง","หุ้น ตราสารหนี้ กองทุน","กระจายความเสี่ยง"],["ประเมินมูลค่าหุ้น","ราคาและผลตอบแทนพันธบัตร","เบต้าและ CAPM"],["อนุพันธ์เพื่อป้องกันความเสี่ยง","จัดพอร์ตและวัดผล","อคติของนักลงทุน"]]],
    ["marketing","การตลาด","mkt",[["ความต้องการของลูกค้าและคุณค่า","แบ่งตลาด เลือกกลุ่ม วางตำแหน่ง","ส่วนประสมการตลาด"],["วิจัยตลาด","กลยุทธ์ราคา","ช่องทางจัดจำหน่าย"],["วัดผลและงบการตลาด","ออกผลิตภัณฑ์ใหม่","การตลาดบริการ"]]],
    ["hrm","การบริหารทรัพยากรมนุษย์","people",[["วางแผนกำลังคน","สรรหาและคัดเลือก","ปฐมนิเทศและฝึกอบรม"],["ค่าตอบแทนและสวัสดิการ","ประเมินผลงาน","กฎหมายแรงงานพื้นฐาน"],["แรงงานสัมพันธ์และข้อขัดแย้ง","วางผู้สืบทอดตำแหน่ง","วิเคราะห์ข้อมูลบุคลากร"]]],
    ["organizational-behavior","พฤติกรรมองค์การและภาวะผู้นำ","people",[["แรงจูงใจ","บุคคลและการรับรู้","การทำงานเป็นทีม"],["ภาวะผู้นำตามสถานการณ์","สื่อสารและให้ผลสะท้อน","อำนาจและการเมืองในองค์การ"],["วัฒนธรรมองค์การ","จัดการความขัดแย้ง","ความหลากหลายและทีมข้ามวัฒนธรรม"]]],
    ["operations-management","การดำเนินงานและคุณภาพ","ops",[["กระบวนการและคอขวด","กำลังการผลิต","ผังและที่ตั้ง"],["พยากรณ์ความต้องการ","สินค้าคงคลังและ EOQ","ควบคุมคุณภาพ"],["ลีนและการลดความสูญเปล่า","จัดตารางการผลิต","แถวคอยและระดับบริการ"]]],
    ["strategic-management","การจัดการเชิงกลยุทธ์","grow",[["วิสัยทัศน์ พันธกิจ เป้าหมาย","วิเคราะห์สภาพแวดล้อม","แรงกดดันห้าประการ"],["ทรัพยากรและความสามารถหลัก","กลยุทธ์ระดับธุรกิจ","กลยุทธ์ระดับบริษัท"],["นำกลยุทธ์ไปใช้และวัดผล","พันธมิตรและการขยายกิจการ","กลยุทธ์ในตลาดที่เปลี่ยนเร็ว"]]],
    ["entrepreneurship","การเป็นผู้ประกอบการ","grow",[["หาโอกาสและทดสอบไอเดีย","แบบจำลองธุรกิจ","จุดคุ้มทุน"],["แผนธุรกิจและประมาณการเงิน","รูปแบบกิจการและการจดทะเบียน","หาเงินทุน"],["ขยายกิจการ","แฟรนไชส์และธุรกิจครอบครัว","ออกจากกิจการหรือเลิกกิจการ"]]],
    ["managerial-accounting","บัญชีต้นทุนและบัญชีบริหาร","acct",[["จำแนกต้นทุน","ต้นทุนงานและต้นทุนช่วง"],["วิเคราะห์ต้นทุน ปริมาณ กำไร","งบประมาณ","ต้นทุนมาตรฐานและผลต่าง"],["ต้นทุนฐานกิจกรรม","ตัดสินใจผลิตเองหรือซื้อ"]]],
    ["taxation","ภาษีธุรกิจ","acct",[["ภาษีที่กิจการต้องรู้จัก","ภาษีมูลค่าเพิ่ม"],["ภาษีหัก ณ ที่จ่าย","ภาษีเงินได้นิติบุคคล","ภาษีเงินได้บุคคลธรรมดา"],["ต่างระหว่างกำไรบัญชีกับภาษี","ภาษีกับการวางโครงสร้างกิจการ"]]],
    ["audit-control","สอบบัญชีและควบคุมภายใน","acct",[["การควบคุมภายในและการแบ่งแยกหน้าที่","ความเสี่ยงและความมีสาระสำคัญ"],["หลักฐานและวิธีตรวจสอบ","ตรวจวงจรรายได้และรายจ่าย"],["สัญญาณทุจริต","รายงานผู้สอบบัญชี"]]],
    ["quant-methods","สถิติและวิธีเชิงปริมาณ","base",[["สรุปข้อมูลและค่ากลาง","ความน่าจะเป็น"],["การแจกแจงและการสุ่มตัวอย่าง","ทดสอบสมมติฐาน","การถดถอย"],["โปรแกรมเชิงเส้น","ต้นไม้การตัดสินใจและการจำลอง"]]],
    ["business-communication","สื่อสารและเจรจาทางธุรกิจ","base",[["เขียนอีเมลและบันทึกให้ชัด","นำเสนองาน"],["รายงานและสรุปผู้บริหาร","เตรียมและเจรจาต่อรอง"],["สื่อสารในภาวะวิกฤต","สื่อสารข้ามวัฒนธรรม"]]],
    ["digital-commerce","การตลาดดิจิทัลและอีคอมเมิร์ซ","mkt",[["เส้นทางลูกค้าออนไลน์","ร้านค้าและการชำระเงิน"],["ค้นหา โฆษณา และเนื้อหา","วัดผล CAC และ LTV"],["ทดลองแบบ A/B","ข้อมูลส่วนบุคคลกับการตลาด"]]],
    ["supply-chain","โลจิสติกส์และโซ่อุปทาน","ops",[["ภาพรวมโซ่อุปทาน","จัดซื้อและเลือกผู้ขาย"],["คลังสินค้าและการขนส่ง","สินค้าคงคลังเผื่อขาด"],["ความเสี่ยงและความยืดหยุ่นของโซ่อุปทาน","ออกแบบเครือข่าย"]]],
    ["business-analytics","วิเคราะห์ข้อมูลธุรกิจและ AI","data",[["ตั้งคำถามและเตรียมข้อมูล","เลือกกราฟให้ตรงคำถาม"],["ตัวชี้วัดและแดชบอร์ด","พยากรณ์เบื้องต้น"],["ใช้ AI ในงานธุรกิจอย่างตรวจสอบได้","ตัดสินใจจากข้อมูลที่มีอคติ"]]],
    ["business-law","กฎหมายธุรกิจ","law",[["สัญญาและความรับผิด","ห้างหุ้นส่วนและบริษัท"],["ซื้อขาย เช่าทรัพย์ ค้ำประกัน จำนอง","ทรัพย์สินทางปัญญา","คุ้มครองผู้บริโภคและข้อมูลส่วนบุคคล"],["แข่งขันทางการค้า","ล้มละลายและฟื้นฟูกิจการ"]]],
    ["international-business","ธุรกิจระหว่างประเทศ","grow",[["เหตุผลที่ธุรกิจออกต่างประเทศ","รูปแบบเข้าสู่ตลาด"],["นำเข้า ส่งออก และศุลกากร","อัตราแลกเปลี่ยนและการชำระเงิน"],["ข้อตกลงการค้า","บริหารบริษัทข้ามชาติ"]]],
    ["banking-markets","ธนาคารและตลาดการเงิน","fin",[["หน้าที่ของสถาบันการเงิน","ธนาคารกลางและนโยบายการเงิน"],["วิเคราะห์สินเชื่อ","ตลาดเงินและตลาดทุน"],["ความเสี่ยงและการกำกับดูแล"]]],
    ["insurance-risk","ประกันภัยและบริหารความเสี่ยง","fin",[["หลักประกันภัย","ระบุและจัดลำดับความเสี่ยง"],["ประกันชีวิตและประกันวินาศภัย","โอน ลด หรือรับความเสี่ยง"],["แผนความต่อเนื่องทางธุรกิจ"]]],
    ["real-estate","อสังหาริมทรัพย์","fin",[["ประเภททรัพย์และสิทธิ","ทำเลและความต้องการ"],["ประเมินมูลค่า","สินเชื่อและกระแสเงินสดค่าเช่า"],["ความเป็นไปได้ของโครงการ"]]],
    ["sales-retail","การขายและค้าปลีก","mkt",[["ขั้นตอนการขาย","บริหารหน้าร้าน"],["ดูแลลูกค้าและ CRM","กำไรต่อพื้นที่และการหมุนสินค้า"],["บริหารทีมขาย"]]],
    ["brand-communication","แบรนด์ โฆษณา และประชาสัมพันธ์","mkt",[["ตัวตนของแบรนด์","สื่อและสาร"],["วางแผนแคมเปญ","วัดผลการสื่อสาร"],["กู้ความเชื่อมั่นของแบรนด์"]]],
    ["office-admin","งานสำนักงานและธุรการ","people",[["เอกสารและการจัดเก็บ","นัดหมายและประสานงาน"],["เครื่องมือสำนักงานดิจิทัล","จัดประชุมและรายงานการประชุม"],["ปรับปรุงขั้นตอนงานสำนักงาน"]]],
    ["project-management","บริหารโครงการ","ops",[["ขอบเขตและโครงสร้างงาน","ตารางเวลาและสายงานวิกฤต"],["งบประมาณและมูลค่าที่ได้รับ","ความเสี่ยงและผู้มีส่วนได้เสีย"],["โครงการก่อสร้างและสัญญา"]]],
    ["business-information-systems","ระบบสารสนเทศธุรกิจ","data",[["ข้อมูล ระบบ และกระบวนการ","ฐานข้อมูลสำหรับผู้บริหาร"],["ERP CRM และระบบบัญชี","ความปลอดภัยทางไซเบอร์"],["เลือกและนำระบบมาใช้"]]],
    ["innovation","นวัตกรรมและการเติบโต","grow",[["ประเภทของนวัตกรรม","คิดเชิงออกแบบ"],["ทดลองและเรียนรู้เร็ว","บริหารพอร์ตโครงการใหม่"],["เปลี่ยนผ่านองค์กรสู่ดิจิทัล"]]],
    ["ethics-esg","จริยธรรม ธรรมาภิบาล และความยั่งยืน","law",[["จริยธรรมในการตัดสินใจ","ธรรมาภิบาลและกรรมการ"],["ความรับผิดชอบต่อสังคม","ข้อมูลและรายงาน ESG"],["กล่าวอ้างเกินจริงด้านสิ่งแวดล้อม"]]],
    ["hospitality-mice","โรงแรม ท่องเที่ยว และไมซ์","sector",[["ภาพรวมอุตสาหกรรมบริการ","งานส่วนหน้าและมาตรฐานบริการ"],["ราคาและรายได้ต่อห้อง","จัดประชุม นิทรรศการ และอีเวนต์"],["บริหารรายได้และฤดูกาล"]]],
    ["health-business","ธุรกิจสุขภาพ","sector",[["ระบบสุขภาพและผู้จ่ายเงิน","คุณภาพและความปลอดภัยผู้ป่วย"],["ต้นทุนและกำลังให้บริการ","การตลาดบริการสุขภาพ"],["ตัดสินใจลงทุนเครื่องมือแพทย์"]]],
    ["industry-special","ธุรกิจเฉพาะทาง","sector",[["ธุรกิจเกษตรและอาหาร","ธุรกิจกีฬาและบันเทิง"],["ธุรกิจโทรคมนาคมและแพลตฟอร์ม","ธุรกิจพลังงานและสาธารณูปโภค"],["เลือกตัวชี้วัดให้ตรงอุตสาหกรรม"]]]
  ];
  var LV = ['b', 'm', 'h'];
  // เรียงตามกลุ่ม = ลำดับที่เห็นบนหน้าจอ
  var FIELDS = [];
  GROUPS.forEach(function (g) {
    ROWS.forEach(function (r) {
      if (r[2] !== g[0]) return;
      FIELDS.push({ id: r[0], title: r[1], group: r[2], levels: r[3].map(function (names, k) {
        return names.map(function (t, i) { return { id: LV[k] + (i + 1), title: t }; });
      }) });
    });
  });
  var BY_ID = {};
  FIELDS.forEach(function (f) { BY_ID[f.id] = f; });

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v) { return typeof v === 'string' ? v : ''; }
  function strs(v) { return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }) : []; }
  function bad(code, where) { var e = new Error(code + (where ? ' ' + where : '')); e.code = code; e.where = where || ''; return e; }

  function cleanQuiz(list, where, needId) {
    var seen = {};
    return (Array.isArray(list) ? list : []).map(function (q, i) {
      var w = where + ' #' + (i + 1);
      if (!isObj(q) || !str(q.q).trim() || strs(q.options).length !== 4 || q.options.length !== 4) throw bad('bad', w);
      if (new Set(q.options).size !== 4 || [0, 1, 2, 3].indexOf(q.answer) < 0) throw bad('bad', w);
      var out = { q: q.q, options: q.options.slice(), answer: q.answer };
      if (str(q.why)) out.why = q.why;
      if (needId) {
        if (!/^[a-z0-9_]{1,24}$/i.test(str(q.id)) || seen[q.id]) throw bad('bad', w);
        seen[q.id] = 1; out.id = q.id;
      }
      return out;
    });
  }
  function cleanUnit(u, where, needId) {
    return { overview: str(u.overview), keyConcepts: strs(u.keyConcepts), lesson: str(u.lesson), quiz: cleanQuiz(u.quiz, where, needId) };
  }
  /** ไฟล์เนื้อหา → { <สาขา>: … } ตามลำดับแผนที่ · ผิดรูปแบบตรงไหน = throw code 'bad' + where (ไม่ข้ามเงียบๆ เพราะลำดับคำถามคือคีย์) */
  function clean(raw) {
    var src = isObj(raw) && isObj(raw.business) ? raw.business : null, out = {};
    if (!src || !Object.keys(src).length) throw bad('bad');
    Object.keys(src).forEach(function (id) { if (!BY_ID[id] || !isObj(src[id])) throw bad('bad', id); });
    FIELDS.forEach(function (f) {
      var s = src[f.id];
      if (!s) return;
      var u = cleanUnit(s, f.id, false);
      u.title = f.title;
      if (isObj(s.lessons)) {
        var ids = {}; f.levels.forEach(function (l) { l.forEach(function (t) { ids[t.id] = 1; }); });
        u.lessons = {};
        Object.keys(s.lessons).forEach(function (k) {
          if (!ids[k] || !isObj(s.lessons[k])) throw bad('bad', f.id + '/' + k);
          u.lessons[k] = cleanUnit(s.lessons[k], f.id + '/' + k, true);
        });
      }
      out[f.id] = u;
    });
    return out;
  }
  function inOrder(course) {
    var out = {};
    FIELDS.forEach(function (f) { if (course[f.id]) out[f.id] = course[f.id]; });
    return out;
  }
  /** รวมชุดใหม่ทับชุดเดิมรายสาขา/รายบท · คำถามที่เคยมีต้องอยู่ที่เดิม (ไม่งั้นการ์ดทบทวนชี้ผิดข้อ) → throw code 'order' */
  function merge(old, next) {
    var out = Object.assign({}, old);
    Object.keys(next).forEach(function (id) {
      var a = old[id], b = next[id];
      if (a) {
        // แก้ถ้อยคำได้ แต่ห้ามหายหรือย้ายตำแหน่ง
        if (b.quiz.length < a.quiz.length) throw bad('order', id);
        a.quiz.forEach(function (q, i) {
          var j = b.quiz.findIndex(function (x) { return x.q === q.q; });
          if (b.quiz[i].q !== q.q && j >= 0) throw bad('order', id + ' #' + (i + 1));
        });
        Object.keys(a.lessons || {}).forEach(function (k) {
          var l = (b.lessons || {})[k];
          if (l && a.lessons[k].quiz.some(function (q) { return !l.quiz.some(function (x) { return x.id === q.id; }); })) throw bad('order', id + '/' + k);
        });
      }
      out[id] = Object.assign({}, b);
      if ((a && a.lessons) || b.lessons) out[id].lessons = Object.assign({}, a && a.lessons, b.lessons);
    });
    return inOrder(out);
  }
  /** คำถามของหน่วยเรียน: unit = '<สาขา>' (บทสรุป) หรือ '<สาขา>/<บท>' */
  function questions(course, unit) {
    var p = unit.split('/'), f = course[p[0]], u = f && (p[1] ? (f.lessons || {})[p[1]] : f);
    if (!u) return [];
    return u.quiz.map(function (q, i) {
      return { key: 'business:' + p[0] + ':' + (p[1] ? p[1] + '-' + q.id : i), unit: unit, topic: unitTitle(unit), q: q.q, options: q.options, answer: q.answer, why: q.why || '' };
    });
  }
  function units(course) {
    var out = [];
    FIELDS.forEach(function (f) {
      var c = course[f.id];
      if (!c) return;
      out.push(f.id);
      f.levels.forEach(function (l) { l.forEach(function (t) { if (c.lessons && c.lessons[t.id]) out.push(f.id + '/' + t.id); }); });
    });
    return out;
  }
  /* ── บทเรียนแบบทดลอง (ไดอะแกรม/ภารกิจอยู่ใน biz-labs.js) · คำถามอยู่ที่นี่เพราะ review.js ต้องใช้หน้าการ์ด · รหัสเป็นส่วนของคีย์ ห้ามเปลี่ยน ── */
  var LABS = {
    price: { field: 'business-economics', topic: 'b1', title: 'ราคามาจากไหน', quiz: { q: 'อุปสงค์ Q = 600 − 4P และอุปทาน Q = 120 + 4P ราคาดุลยภาพเท่าไร?', options: ['60 บาท', '90 บาท', '45 บาท', '120 บาท'], answer: 0,
      why: '600 − 4P = 120 + 4P ได้ 480 = 8P ดังนั้น P = 60 บาท', hint: 'ตั้งสองสมการให้เท่ากัน แล้วย้าย P ไปอยู่ฝั่งเดียว' } },
    equation: { field: 'financial-accounting', topic: 'b1', title: 'เงินของร้านมาจากไหน', quiz: { q: 'ร้านซื้อตู้เย็น 50,000 บาท จ่ายสด 20,000 บาท ที่เหลือค้างไว้ สินทรัพย์รวมเปลี่ยนเท่าไร?', options: ['เพิ่ม 30,000 บาท', 'เพิ่ม 50,000 บาท', 'ลด 20,000 บาท', 'ไม่เปลี่ยน'], answer: 0,
      why: 'ได้ตู้เย็น 50,000 แต่เงินสดออกไป 20,000 จึงเพิ่มสุทธิ 30,000 เท่ากับหนี้ที่เพิ่ม', hint: 'ได้ของมา แต่เงินสดก็ออกไปด้วย ลองหักกันดู' } },
    breakeven: { field: 'entrepreneurship', topic: 'b3', title: 'ขายกี่แก้วถึงคุ้มทุน', quiz: { q: 'ต้นทุนคงที่ 30,000 บาท ขายแก้วละ 80 บาท ต้นทุนแก้วละ 30 บาท อยากได้กำไร 10,000 บาท ต้องขายกี่แก้ว?', options: ['800 แก้ว', '600 แก้ว', '500 แก้ว', '1,000 แก้ว'], answer: 0,
      why: '(30,000 + 10,000) ÷ (80 − 30) = 800 แก้ว', hint: 'เอากำไรที่อยากได้บวกกับต้นทุนคงที่ก่อน แล้วหารด้วยกำไรต่อแก้ว' } }
  };
  function labQuestion(id) {
    var l = LABS[id];
    return Object.assign({ key: 'business:' + l.field + ':lab-' + id, unit: 'lab:' + id, topic: l.title }, l.quiz);
  }
  /** ตัดบทสรุปเป็นบทย่อยตามหัวข้อ ## · ไม่มีหัวข้อ = บทเดียว (h ว่าง) */
  function parts(u) {
    var out = [], cur = { h: '', md: '' };
    str(u.lesson).split('\n').forEach(function (l) {
      var m = /^#{1,2}\s+(.*)/.exec(l);
      if (!m) { cur.md += l + '\n'; return; }
      if (cur.h || cur.md.trim()) out.push(cur);
      cur = { h: m[1].trim(), md: '' };
    });
    if (cur.h || cur.md.trim() || !out.length) out.push(cur);
    return out;
  }
  /** บทเรียนทั้งหมดของสาขาตามลำดับเรียน: ทดลอง → บทสรุปทีละหัวข้อ → คำถามท้ายสาขา → บทย่อยที่นำเข้า
      id = คีย์ใน lbe:business:mastery · to = hash ของหน้า */
  function lessons(course, fid) {
    var c = course[fid], f = BY_ID[fid], out = [];
    Object.keys(LABS).forEach(function (k) { if (LABS[k].field === fid) out.push({ id: 'lab:' + k, kind: 'lab', title: LABS[k].title, to: 'l/' + k }); });
    if (!c) return out;
    parts(c).forEach(function (p, i) { out.push({ id: fid + '@' + p.h, kind: 'read', title: p.h, to: 'u/' + fid + '@' + i }); });
    if (c.quiz.length) out.push({ id: fid, kind: 'quiz', title: '', n: c.quiz.length, to: 'q/' + fid });
    f.levels.forEach(function (l) { l.forEach(function (t) { if (c.lessons && c.lessons[t.id]) out.push({ id: fid + '/' + t.id, kind: 'topic', title: t.title, to: 'u/' + fid + '/' + t.id }); }); });
    return out;
  }
  /** เรียนแล้วหรือยัง: lvOf(id) = ระดับความชำนาญ · ผ่านคำถามท้ายสาขาแล้ว (รวมข้อมูลเก่า) = บทสรุปของสาขานั้นนับว่าเรียนแล้ว */
  function isDone(l, mastery, lvOf) { return l.kind === 'read' ? !!mastery[l.id] || lvOf(l.id.split('@')[0]) > 0 : lvOf(l.id) > 0; }
  /** บททั้งหมดที่ทำเป็นการ์ดทบทวนได้ = คำถามทุกหน่วย + คำถามของบททดลอง */
  function cards(course) { return bank(course).concat(Object.keys(LABS).map(labQuestion)); }
  function bank(course) { return units(course).reduce(function (a, u) { return a.concat(questions(course, u)); }, []); }
  function unitTitle(unit) {
    if (unit.slice(0, 4) === 'lab:' && LABS[unit.slice(4)]) return LABS[unit.slice(4)].title;
    var p = unit.split('/'), f = BY_ID[p[0]], t = '';
    if (!f) return unit;
    if (!p[1]) return f.title;
    f.levels.forEach(function (l) { l.forEach(function (x) { if (x.id === p[1]) t = x.title; }); });
    return t || f.title;
  }

  /* ── ความชำนาญ: 0 ยังไม่เริ่ม · 1 กำลังฝึก · 2 คล่อง (≥ 80%) · 3 แม่น (คล่องแล้วและผ่านทดสอบท้ายระดับ) ── */
  var PASS = 0.8;
  /** จบคำถามท้ายบท → ระดับใหม่ (ทำใหม่แล้วแย่ลงไม่ลด — ลดเฉพาะจากทดสอบท้ายระดับ) */
  function afterUnit(lv, ok, n) { return Math.max(lv || 0, n && ok / n >= PASS ? 2 : 1); }
  /** จบทดสอบท้ายระดับ: answers = [{unit, ok}] → { <unit>: ระดับใหม่ } · บทที่มีข้อผิดลด 1 ขั้น (ไม่ต่ำกว่า 1) · ผ่านแล้วบทที่คล่องเป็นแม่น */
  function afterTest(lvOf, unitIds, answers) {
    var wrong = {}, right = answers.filter(function (a) { if (!a.ok) wrong[a.unit] = 1; return a.ok; }).length;
    var pass = answers.length > 0 && right / answers.length >= PASS, out = {};
    unitIds.forEach(function (u) {
      var lv = lvOf(u);
      if (wrong[u]) { if (lv > 1) out[u] = lv - 1; } else if (pass && lv === 2) out[u] = 3;
    });
    return out;
  }

  /* ── R2 ── */
  var API = '/api/files', STORE = 'tanot-business-v1', SLOT = '/__business-pack.json';
  function enabled() {
    return typeof location !== 'undefined' && (/\.pages\.dev$/.test(location.hostname) || !!(window.TANOT_FILES && window.TANOT_FILES.enabled));
  }
  function pipe(data, stream) { return new Response(new Blob([data]).stream().pipeThrough(stream)); }
  function saved() {
    if (typeof caches === 'undefined') return Promise.resolve(null);
    return caches.open(STORE).then(function (c) { return c.match(SLOT); }).then(function (r) { return r ? r.json() : null; })
      .then(function (v) { return v && v.id ? { id: v.id, course: clean({ business: v.business }) } : null; }).catch(function () { return null; });
  }
  function keep(id, course) {
    if (typeof caches === 'undefined') return Promise.resolve();
    return caches.open(STORE).then(function (c) {
      return c.put(SLOT, new Response(JSON.stringify({ id: id, business: course }), { headers: { 'Content-Type': 'application/json' } }));
    }).catch(function () {}); // เก็บไม่ได้ (พื้นที่เต็ม) = แค่เปิดออฟไลน์ไม่ได้
  }
  function latestId() {
    return fetch(API + '?ns=business&latest=pack', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return '';
      if (!r.ok) throw bad('offline');
      return r.json().then(function (j) { return str(j && j.id); });
    }, function () { throw bad('offline'); });
  }
  function download(id) {
    return fetch(API + '?id=' + encodeURIComponent(id), { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw bad('offline');
      return r.arrayBuffer();
    }, function () { throw bad('offline'); }).then(function (buf) {
      var b = new Uint8Array(buf); // เบราว์เซอร์อาจแตกให้แล้ว
      return b[0] === 0x1f && b[1] === 0x8b ? pipe(buf, new DecompressionStream('gzip')).text() : new TextDecoder().decode(b);
    }).then(function (t) {
      var raw; try { raw = JSON.parse(t); } catch (e) { throw bad('bad'); }
      return clean(raw);
    });
  }
  /** ชุดล่าสุดบน Cloudflare → { state: 'off'|'none'|'ok'|'offline'|'bad', course } (ออฟไลน์/เสีย = ชุดที่จำไว้ ถ้ามี) */
  function remote() {
    if (!enabled()) return Promise.resolve({ state: 'off', course: {} });
    return saved().then(function (old) {
      return latestId().then(function (id) {
        if (!id) return { state: 'none', course: {} };
        if (old && old.id === id) return { state: 'ok', course: old.course };
        return download(id).then(function (course) { return keep(id, course).then(function () { return { state: 'ok', course: course }; }); });
      }).catch(function (e) { return { state: e && e.code === 'bad' ? 'bad' : 'offline', course: old ? old.course : {}, saved: !!old }; });
    });
  }
  /** เนื้อหาที่ใช้จริง: 12 สาขาในหน้า (builtin = COURSE.business) + ชุดจาก R2 ทับ — ไม่ reject */
  function load(builtin) {
    return remote().then(function (r) { r.course = inOrder(Object.assign({}, builtin, r.course)); return r; });
  }
  /** ชุดที่จำไว้ในเครื่อง (ให้หน้าเปิดได้ทันทีก่อนถามเครือข่าย) → เนื้อหาเต็ม หรือ null */
  function cached(builtin) {
    return !enabled() ? Promise.resolve(null) : saved().then(function (o) { return o ? inOrder(Object.assign({}, builtin, o.course)) : null; });
  }
  /** ตรวจไฟล์ก่อนนำเข้า → { course (ชุดเต็มที่จะอัปโหลด), fields, questions } · อ่านชุดล่าสุดไม่ได้ = throw (กันทับของที่มองไม่เห็น) */
  function prepare(text, builtin) {
    var next;
    try { next = clean(JSON.parse(text)); } catch (e) { return Promise.reject(e && e.code ? e : bad('bad')); }
    return latestId().then(function (id) { return id ? download(id) : {}; }).then(function (cur) {
      var course = merge(inOrder(Object.assign({}, builtin, cur)), next);
      return { course: course, fields: Object.keys(course).length, questions: bank(course).length };
    });
  }
  function upload(course) {
    return pipe(JSON.stringify({ business: course }), new CompressionStream('gzip')).arrayBuffer().then(function (gz) {
      return fetch(API + '?ns=business&ref=pack&name=business.json.gz', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/gzip' }, body: gz });
    }).then(function (r) {
      if (!r.ok) throw bad('offline');
      return r.json();
    }).then(function (j) { return keep(j.id, course); });
  }

  return { GROUPS: GROUPS, FIELDS: FIELDS, field: function (id) { return BY_ID[id] || null; }, clean: clean, merge: merge, questions: questions, units: units, bank: bank, cards: cards, LABS: LABS, labQuestion: labQuestion, parts: parts, lessons: lessons, isDone: isDone,
    unitTitle: unitTitle, PASS: PASS, afterUnit: afterUnit, afterTest: afterTest, enabled: enabled, cached: cached, load: load, prepare: prepare, upload: upload };
});
