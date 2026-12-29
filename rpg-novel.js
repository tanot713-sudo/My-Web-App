// rpg-novel.js — นิยายองก์ 1 (บทนำ–บทที่ 6) และหน้าต่างอ่าน (โครงหน้าต่างอยู่ใน rpg-window.js)
// ไทยต้องตรงกับ docs/rpg-novel.md ทุกตัวอักษร (tests/rpg-novel.test.js เทียบ) · when = ย่อหน้าของทางที่เลือก · en ว่าง = แสดงไทย
(function (root) {
  "use strict";
  const node = typeof require === "function";
  const Q = node ? require("./rpg-quests.js") : root.RpgQuests, S = node ? require("./rpg-story.js") : root.RpgStory, C = node ? require("./rpg-content.js") : root.RpgContent;
  const CHAPTERS = [
    { id: "0", quest: null, title: { th: "คืนที่น้ำมา", en: "" }, text: [
      { th: "ยามคนหนึ่งวิ่งลงจากเขาในความมืด", en: "" },
      { th: "เขาทิ้งหอกไว้ที่ไหนสักแห่งบนทางหิมะ ทิ้งเกราะไหล่ไว้ตรงลำธาร เหลือแต่ตะเกียงที่ดับไปนานแล้วแต่ยังกำไว้ในมือ ข้างหน้าควรมีแสงไฟจากกำแพงเมือง คืนนี้เป็นคืนเทศกาล เด็กๆ จะแขวนโคมทุกบ้าน", en: "" },
      { th: "ไม่มีโคมสักดวง", en: "" },
      { th: "มีแต่เสียงน้ำ เบามาก เหมือนใครกวาดลานบ้านตอนเช้ามืด น้ำใสจนเห็นถนนข้างใต้ เห็นรองเท้าเด็กข้างหนึ่ง เห็นถาดขนมปังที่ยังเรียงเป็นแถว", en: "" },
      { th: "เขาลุยลงไปถึงเอว อ้าปากจะเรียกชื่อคนแรกที่นึกออก แล้วพบว่านึกไม่ออก", en: "" },
      { th: "น้ำกำลังพาชื่อนั้นไป", en: "" },
      { th: "ยามหันกลับไปมองทางที่น้ำไหลมา แล้วทำสิ่งที่ไม่เคยมีใครทำกับป่านี้มาก่อน", en: "" },
      { th: "เขากั้นมันไว้", en: "" },
    ] },
    { id: "1", quest: "M01", title: { th: "แสงบนภูเขา", en: "" }, text: [
      { th: "เจ้ามาถึงหมู่บ้านตอนเย็น ทุกบ้านปิดหน้าต่างหมดแล้วทั้งที่ฟ้ายังไม่มืด", en: "" },
      { th: "\"ลมมันแรง\" ชายที่ยืนอยู่หน้าร้านค้าบอก เขาชื่อ Khem ใบไม้ข้างตัวเขาไม่กระดิกสักใบ", en: "" },
      { th: "เจ้ามองข้ามไหล่เขาไปทางตะวันตก สันเขาตรงนั้นมีแสงสีฟ้าซึมออกมาจากรอยแยก สว่างขึ้น แล้วหรี่ลง แล้วสว่างขึ้นอีก ช้าเท่าจังหวะคนหลับ", en: "" },
      { th: "\"เห็นด้วยใช่ไหม\" Khem ถามเสียงเบาลง \"ดี ข้านึกว่าข้าเห็นคนเดียว\"", en: "" },
      { th: "ในทุ่งหน้าหมู่บ้าน ลูกนาคตัวหนึ่งขดอยู่กลางทาง ปกติพวกมันกลัวคน ตัวนี้ไม่กลัว มันจ้องเจ้าแล้วขู่ฟ่อเหมือนเคยเจอกันมาก่อน และเหมือนครั้งนั้นจบไม่ดี", en: "" },
      { th: "เจ้าปราบมันได้ไม่ยาก ตัวที่สองก็เช่นกัน พอถึงตัวที่สาม เจ้าหันกลับไปดูตรงที่ตัวแรกล้ม", en: "" },
      { th: "มันขดอยู่ที่เดิม กำลังจ้องเจ้า", en: "" },
    ] },
    { id: "2", quest: "M02", title: { th: "คนเดินในป่าเหนือ", en: "" }, text: [
      { th: "พ่อค้าชื่อ Thong ยอมขายเสบียงให้ในราคาเพื่อน ซึ่งเท่ากับราคาเดิมทุกประการ แล้วแถมคำเตือนมาหนึ่งข้อ ป่าทางเหนือมีคนเดิน เดินทั้งคืน ไม่เคยไปถึงไหน", en: "" },
      { th: "พวกมันคือ Pret ร่างผอมสูง ผิวสีเถ้า เดินเรียงกันเป็นแถว ตัวหน้าสุดสูงกว่าเพื่อนและมีเศษผ้าพันคอ เจ้าเพิ่งเห็นตอนเข้าใกล้ว่าเป็นผ้าลายดอกอย่างที่คนใส่ไปงานเทศกาล", en: "" },
      { th: "การต่อสู้กินเวลานาน Pret Lord ไม่รีบ มันสู้เหมือนคนทำงานที่ทำมาแล้วหลายพันวัน ตอนที่มันทรุดลงในที่สุด มันเงยหน้ามองเจ้า ตาคู่นั้นไม่ได้โกรธ", en: "" },
      { th: "\"อีกแล้วหรือ\" มันถาม", en: "" },
      { th: "แล้วก็กลายเป็นเถ้า", en: "" },
      { th: "เจ้ายืนอยู่ตรงนั้นจนได้ยินเสียงฝีเท้าลากพื้นดังขึ้นอีกครั้งหลังแนวไม้ จึงเดินกลับโดยไม่หันไปมอง", en: "" },
    ] },
    { id: "3", quest: "M03", title: { th: "หิมะที่ไม่ยอมละลาย", en: "" }, text: [
      { th: "Krai ครูฝึกในค่ายทหารดูแผลที่แขนของเจ้าแล้วพยักหน้า \"แย่น้อยกว่าที่คิด\" คนในค่ายบอกภายหลังว่านั่นคือคำชม", en: "" },
      { th: "เขาส่งเจ้าขึ้น Snow Peaks ไปหา Kumbhan Chieftain ซึ่งลงมาทุบรั้วหมู่บ้านทุกคืนที่แสงบนเขาแรง", en: "" },
      { th: "เจ้าพบมันนั่งอยู่กลางหิมะ กระบองวางบนตัก มันกำลังนับอะไรบางอย่างด้วยนิ้วหนาๆ พอเห็นเจ้า มันหยุดนับ", en: "" },
      { th: "\"เจ้าเคยฆ่าข้าหรือยัง\" มันถามอย่างจริงจัง", en: "" },
      { th: "\"ยัง\"", en: "" },
      { th: "\"งั้นข้านับผิด\" มันถอนใจแล้วลุกขึ้นยืน หิมะร่วงจากบ่ามันเป็นแผ่น \"เริ่มใหม่ก็ได้\"", en: "" },
      { th: "หลังจากนั้น เจ้าพบเศษผลึกก้อนหนึ่งใต้ที่ที่มันนั่ง ฝังลึกลงไปในน้ำแข็ง เต้นเป็นจังหวะเดียวกับแสงบนภูเขา", en: "" },
    ] },
    { id: "4", quest: "M04", title: { th: "ราชินีเฝ้ารังเปล่า", en: "" }, text: [
      { th: "ทะเลทรายร้อนจนเส้นขอบฟ้าสั่น Golden Hera Queen อยู่กลางวงทรายที่ถูกกวาดจนเรียบ มันเดินวนรอบหลุมหลุมหนึ่ง และไม่ยอมให้เงาของเจ้าทับปากหลุม", en: "" },
      { th: "ในหลุมไม่มีอะไรเลย", en: "" },
      { th: "เจ้าเข้าใจตอนที่สู้กันไปครึ่งทาง ไม่ว่าเจ้าจะถอยไปไกลแค่ไหน มันไม่ตาม มันแค่กลับไปยืนคร่อมหลุมนั้น มันจำได้ว่าเคยมีบางอย่างให้เฝ้า และจำได้ทุกครั้งที่เฝ้าไม่สำเร็จ", en: "" },
      { th: "เมื่อมันล้มลง เจ้าเห็นเศษผลึกอีกก้อนโผล่พ้นทรายตรงที่มันยืนคร่อมไว้ เจ้างัดมันออก แล้วทรายก็ไหลลงไปปิดหลุมช้าๆ เจ้าช่วยกลบอีกแรง", en: "" },
      { th: "คืนนั้น Prik แม่ครัวโรงเตี๊ยมตักซุปให้เจ้าชามใหญ่ผิดปกติ \"โลกจะแตกก็แตกไป\" นางบอก \"กินข้าวก่อน\" เจ้ากินจนหมดโดยไม่พูดอะไร นางก็ไม่ถาม", en: "" },
    ] },
    { id: "5", quest: "M05", title: { th: "ข้างในมีชีวิต", en: "" }, text: [
      { th: "\"ข้าเคยเข้าไปครั้งหนึ่ง\" Singkhon นักสำรวจบอก เขาเล่าได้ทั้งวันเรื่องทะเลทราย เรื่องบึง เรื่องกระบองเพชรที่นั่งไม่ได้ แต่พอเจ้าชี้ไปที่รอยแยกสีฟ้า เขากลับม้วนแผนที่เก็บ", en: "" },
      { th: "\"เข้าไปสองคน\" เขาพูดกับแผนที่ \"กลับออกมาคนเดียว\"", en: "" },
      { th: "ใกล้ๆ กันมีเด็กหญิงชื่อ Fai นั่งกอดเข่าอยู่บนขอนไม้ เธอทำจี้หล่นที่เชิงเขา เป็นของแม่ Singkhon มองเด็กคนนั้นแวบหนึ่ง แล้วไม่มองอีก", en: "" },
      { th: "ในถ้ำไม่มืด ผลึกงอกจากพื้นและผนัง ทุกก้อนมีแสงข้างใน เจ้าแตะก้อนหนึ่งโดยไม่ตั้งใจ แล้วรู้ทันทีว่ากวางตัวหนึ่งเคยตายริมลำธารในวันที่แดดดี มันเห็นอะไรเป็นสิ่งสุดท้าย และหญ้าวันนั้นมีกลิ่นอย่างไร", en: "" },
      { th: "เจ้าชักมือกลับ รอบตัวเจ้ามีผลึกเป็นพันก้อน", en: "" },
      { th: "ยิ่งลึกลงไป เสียงยิ่งดัง ตอนแรกเจ้านึกว่าเป็นน้ำ แล้วเจ้าก็แยกออกว่าเป็นคำพูด คนหลายคนกำลังพูดพร้อมกัน เรื่องธรรมดาทั้งนั้น ใครลืมปิดประตูเล้า พรุ่งนี้จะแขวนโคมตรงไหน", en: "" },
      { th: "ที่ก้นถ้ำ ในแก่นผลึกที่สูงกว่าบ้าน มีคนทั้งเมืองกำลังคุยกันอยู่", en: "" },
    ] },
    { id: "6", quest: "M06", title: { th: "ผนึกหรือใช้", en: "" }, text: [
      { th: "\"แล้วเจ้าทำอย่างไรกับมัน\" Khem ถาม เขาชงชาไว้สองถ้วย มือที่ถือกาสั่นจนฝากากระทบกันเบาๆ", en: "" },
      { when: "seal", th: "เจ้าเล่าว่าเจ้ากลิ้งหินมาปิด ปิดทีละก้อน เสียงข้างในเบาลงทีละเสียง คนสุดท้ายที่ยังได้ยินคือเด็กที่ถามว่าทำไมมืดจัง Khem จับมือเจ้าขอบคุณ เจ้าไม่ได้เล่าเรื่องเด็กคนนั้นให้เขาฟัง", en: "" },
      { when: "use", th: "เจ้าแบมือให้ดู แสงสีฟ้าวิ่งอยู่ใต้ผิวหนังเหมือนเส้นเลือดอีกชุดหนึ่ง Khem ถอยไปครึ่งก้าว แล้วบังคับตัวเองให้ก้าวกลับมา \"ข้าไว้ใจเจ้า\" เขาบอก คืนนั้นเจ้านอนฟังคนแปลกหน้าคุยกันเรื่องโคมไฟจนเช้า", en: "" },
      { th: "ไม่ว่าทางไหน ภูเขาก็ดับลงในคืนนั้น คนทั้งหมู่บ้านออกมายืนดูความมืดธรรมดาๆ ด้วยกัน Khem เปิดหน้าต่างเป็นครั้งแรกในรอบหลายเดือน", en: "" },
      { th: "มันมืดอยู่เจ็ดคืน", en: "" },
    ] },
  ];
  const say = (x, l) => (l === "en" && x.en) || x.th;
  const seen = (c) => (Array.isArray(c.novelRead) ? c.novelRead : []);

  // บทที่เปิดอ่านได้ของตัวละคร c: บทนำเสมอ ที่เหลือเมื่อเควสต์หลักของบทนั้นจบ
  function open(c, lang) {
    const l = lang || C.lang(), done = {}, end = S.ending(c.story);
    Q.mainList(c).forEach((r) => { done[r.id] = r.state === "done"; });
    return CHAPTERS.filter((h) => !h.quest || done[h.quest]).map((h) => ({
      id: h.id, title: say(h.title, l), unread: !seen(c).includes(h.id),
      text: h.text.filter((p) => !p.when || p.when === end).map((p) => say(p, l)),
    }));
  }
  // รายการที่อ่านแล้วหลังเปิดบท id (เก็บใน char.novelRead ของเซฟ)
  const markRead = (c, id) => (seen(c).includes(id) ? seen(c) : [...seen(c), id]);

  // ----- หน้าต่างอ่าน: สารบัญ → บท (ก่อนหน้า/ถัดไป) · host: { char(), read(ids), onToggle(open) } -----
  function create(host) {
    const RT = root.RpgText.T, W = root.RpgWin, el = W.el, btn = W.btn;
    document.head.appendChild(Object.assign(document.createElement("style"), { textContent: `
    .hw.nv-win{font-size:17px;line-height:1.8;color:#f1e2bd}.hw.nv-win button{font-size:15px}
    .hw.nv-win button.hw-row{font-size:16px}
    .nv-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#ff8a5b}
    .nv-text{max-width:36em;margin:0 auto;overflow-wrap:break-word}
    .nv-text h2{margin:6px 0 14px;font-size:21px;line-height:1.45;color:#ffe9a8}.nv-text p{margin:0 0 1em}
    .nv-foot{position:sticky;bottom:-14px;display:grid;grid-template-columns:1fr auto 1fr;gap:8px;margin:10px -14px -14px;padding:8px 14px;background:#120b06;border-top:1px solid #5a4326}
    .nv-foot>:last-child{justify-self:end}.nv-foot>:first-child{justify-self:start}
    body.rpg-touch .nv-foot{bottom:calc(-14px - env(safe-area-inset-bottom,0px));padding-bottom:calc(8px + env(safe-area-inset-bottom,0px));margin-bottom:calc(-14px - env(safe-area-inset-bottom,0px))}` }));
    let at = null; // null = สารบัญ
    const name = (h) => (h.id === "0" ? RT("n.intro", { t: h.title }) : h.id + ". " + h.title);
    function go(id) {
      at = id; if (id != null) host.read(markRead(host.char(), id));
      ui.render(); ui.win.scrollTop = 0;
    }
    function draw(body) {
      const list = open(host.char()), i = list.findIndex((h) => h.id === at), h = list[i];
      if (!h) {
        const box = el("div", "hw-list"); box.setAttribute("data-i18n-skip", ""); body.appendChild(box);
        list.forEach((c) => {
          const f = document.createDocumentFragment(); f.append(el("span", "g", name(c)));
          if (c.unread) { const d = el("span", "nv-dot"); d.setAttribute("role", "img"); d.setAttribute("aria-label", RT("n.new")); f.append(d); }
          box.appendChild(btn(f, () => go(c.id), { cls: "hw-row", k: "ch:" + c.id }));
        });
        return;
      }
      const t = el("article", "nv-text"); t.setAttribute("data-i18n-skip", ""); t.append(el("h2", null, name(h))); h.text.forEach((p) => t.append(el("p", null, p)));
      const foot = el("div", "nv-foot"), step = (to, k) => (to ? btn(RT("m." + k), () => go(to.id), { k }) : el("span"));
      foot.append(step(list[i - 1], "prev"), btn(RT("n.list"), () => go(null), { k: "list" }), step(list[i + 1], "next"));
      body.append(t, foot);
    }
    const ui = W.create({ id: "novel-root", cls: "nv-win narrow", title: RT("n.title"), draw, onToggle: host.onToggle, onOpen() { at = null; } });
    return { toggle: ui.toggle, isOpen: ui.isOpen };
  }

  const api = { CHAPTERS, open, markRead, create, hasNew: (c) => open(c).some((h) => h.unread) };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RpgNovel = api;
})(typeof window !== "undefined" ? window : globalThis);
