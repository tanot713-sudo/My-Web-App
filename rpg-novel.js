// rpg-novel.js — นิยายองก์ 1 (บทนำ–บทที่ 6) และหน้าต่างอ่าน (โครงหน้าต่างอยู่ใน rpg-window.js)
// ไทยต้องตรงกับ docs/rpg-novel.md ทุกตัวอักษร (tests/rpg-novel.test.js เทียบ) · when = ย่อหน้าของทางที่เลือก · en เจ้าของอนุมัติแล้ว 2026-12-29
(function (root) {
  "use strict";
  const node = typeof require === "function";
  const Q = node ? require("./rpg-quests.js") : root.RpgQuests, S = node ? require("./rpg-story.js") : root.RpgStory, C = node ? require("./rpg-content.js") : root.RpgContent;
  const CHAPTERS = [
    { id: "0", quest: null, title: { th: "คืนที่น้ำมา", en: "The Night the Water Came" }, text: [
      { th: "ยามคนหนึ่งวิ่งลงจากเขาในความมืด", en: "A guard runs down the mountain in the dark." },
      { th: "เขาทิ้งหอกไว้ที่ไหนสักแห่งบนทางหิมะ ทิ้งเกราะไหล่ไว้ตรงลำธาร เหลือแต่ตะเกียงที่ดับไปนานแล้วแต่ยังกำไว้ในมือ ข้างหน้าควรมีแสงไฟจากกำแพงเมือง คืนนี้เป็นคืนเทศกาล เด็กๆ จะแขวนโคมทุกบ้าน", en: "He has dropped his spear somewhere on the snow path and left his shoulder plates by the stream. All he has now is a lantern. It went out long ago, and he is still holding it. There should be lights ahead, along the town wall. Tonight is festival night. The children hang lanterns on every house." },
      { th: "ไม่มีโคมสักดวง", en: "There is not one lantern." },
      { th: "มีแต่เสียงน้ำ เบามาก เหมือนใครกวาดลานบ้านตอนเช้ามืด น้ำใสจนเห็นถนนข้างใต้ เห็นรองเท้าเด็กข้างหนึ่ง เห็นถาดขนมปังที่ยังเรียงเป็นแถว", en: "There is only the sound of water, very soft, like someone sweeping a yard before dawn. The water is so clear that he can see the street beneath it. He sees one child's shoe. He sees a tray of bread, still in neat rows." },
      { th: "เขาลุยลงไปถึงเอว อ้าปากจะเรียกชื่อคนแรกที่นึกออก แล้วพบว่านึกไม่ออก", en: "He wades in to the waist. He opens his mouth to call the first name that comes to him, and finds that none comes." },
      { th: "น้ำกำลังพาชื่อนั้นไป", en: "The water is carrying that name away." },
      { th: "ยามหันกลับไปมองทางที่น้ำไหลมา แล้วทำสิ่งที่ไม่เคยมีใครทำกับป่านี้มาก่อน", en: "The guard turns to look at where the water is coming from. Then he does something no one has ever done to this forest." },
      { th: "เขากั้นมันไว้", en: "He dams it." },
    ] },
    { id: "1", quest: "M01", title: { th: "แสงบนภูเขา", en: "Light on the Mountain" }, text: [
      { th: "เจ้ามาถึงหมู่บ้านตอนเย็น ทุกบ้านปิดหน้าต่างหมดแล้วทั้งที่ฟ้ายังไม่มืด", en: "You reach the village in the evening. Every window is already shut, though the sky isn't dark yet." },
      { th: "\"ลมมันแรง\" ชายที่ยืนอยู่หน้าร้านค้าบอก เขาชื่อ Khem ใบไม้ข้างตัวเขาไม่กระดิกสักใบ", en: "\"Strong wind,\" says the man standing in front of the shop. His name is Khem. Not one leaf stirs on the bush beside him." },
      { th: "เจ้ามองข้ามไหล่เขาไปทางตะวันตก สันเขาตรงนั้นมีแสงสีฟ้าซึมออกมาจากรอยแยก สว่างขึ้น แล้วหรี่ลง แล้วสว่างขึ้นอีก ช้าเท่าจังหวะคนหลับ", en: "You look past his shoulder to the west. On the ridge, blue light seeps from a crack in the rock. It swells, then fades, then swells again, slow as someone sleeping." },
      { th: "\"เห็นด้วยใช่ไหม\" Khem ถามเสียงเบาลง \"ดี ข้านึกว่าข้าเห็นคนเดียว\"", en: "\"You see it too, don't you?\" Khem says, more quietly. \"Good. I thought it was only me.\"" },
      { th: "ในทุ่งหน้าหมู่บ้าน ลูกนาคตัวหนึ่งขดอยู่กลางทาง ปกติพวกมันกลัวคน ตัวนี้ไม่กลัว มันจ้องเจ้าแล้วขู่ฟ่อเหมือนเคยเจอกันมาก่อน และเหมือนครั้งนั้นจบไม่ดี", en: "In the meadow outside the village, a naga hatchling lies coiled in the middle of the path. They are usually afraid of people. This one isn't. It stares at you and hisses as if you two have met before, and as if that time ended badly." },
      { th: "เจ้าปราบมันได้ไม่ยาก ตัวที่สองก็เช่นกัน พอถึงตัวที่สาม เจ้าหันกลับไปดูตรงที่ตัวแรกล้ม", en: "You beat it without much trouble. The second one too. At the third, you turn to look at the place where the first one fell." },
      { th: "มันขดอยู่ที่เดิม กำลังจ้องเจ้า", en: "It is coiled in the same spot, staring at you." },
    ] },
    { id: "2", quest: "M02", title: { th: "คนเดินในป่าเหนือ", en: "Walkers in the North Woods" }, text: [
      { th: "พ่อค้าชื่อ Thong ยอมขายเสบียงให้ในราคาเพื่อน ซึ่งเท่ากับราคาเดิมทุกประการ แล้วแถมคำเตือนมาหนึ่งข้อ ป่าทางเหนือมีคนเดิน เดินทั้งคืน ไม่เคยไปถึงไหน", en: "A trader named Thong agrees to sell you supplies at a friend's price, which is exactly the usual price, and adds one warning for free. Something walks the north woods. It walks all night and never gets anywhere." },
      { th: "พวกมันคือ Pret ร่างผอมสูง ผิวสีเถ้า เดินเรียงกันเป็นแถว ตัวหน้าสุดสูงกว่าเพื่อนและมีเศษผ้าพันคอ เจ้าเพิ่งเห็นตอนเข้าใกล้ว่าเป็นผ้าลายดอกอย่างที่คนใส่ไปงานเทศกาล", en: "They are Pret, tall and thin, with skin the color of ash, walking in single file. The one in front is taller than the rest and wears a scrap of scarf. Only when you get close do you see that the cloth is flowered, the kind people wear to a festival." },
      { th: "การต่อสู้กินเวลานาน Pret Lord ไม่รีบ มันสู้เหมือนคนทำงานที่ทำมาแล้วหลายพันวัน ตอนที่มันทรุดลงในที่สุด มันเงยหน้ามองเจ้า ตาคู่นั้นไม่ได้โกรธ", en: "The fight is a long one. The Pret Lord is in no hurry. It fights like someone doing a job they have done for thousands of days. When it finally sinks to the ground, it looks up at you. There is no anger in those eyes." },
      { th: "\"อีกแล้วหรือ\" มันถาม", en: "\"Again?\" it asks." },
      { th: "แล้วก็กลายเป็นเถ้า", en: "Then it turns to ash." },
      { th: "เจ้ายืนอยู่ตรงนั้นจนได้ยินเสียงฝีเท้าลากพื้นดังขึ้นอีกครั้งหลังแนวไม้ จึงเดินกลับโดยไม่หันไปมอง", en: "You stand there until you hear dragging footsteps start up again behind the trees. Then you walk back, and you don't look round." },
    ] },
    { id: "3", quest: "M03", title: { th: "หิมะที่ไม่ยอมละลาย", en: "Snow That Won't Melt" }, text: [
      { th: "Krai ครูฝึกในค่ายทหารดูแผลที่แขนของเจ้าแล้วพยักหน้า \"แย่น้อยกว่าที่คิด\" คนในค่ายบอกภายหลังว่านั่นคือคำชม", en: "Krai, the trainer at the barracks, looks at the cut on your arm and nods. \"Less bad than I expected.\" People at the barracks tell you later that this was praise." },
      { th: "เขาส่งเจ้าขึ้น Snow Peaks ไปหา Kumbhan Chieftain ซึ่งลงมาทุบรั้วหมู่บ้านทุกคืนที่แสงบนเขาแรง", en: "He sends you up Snow Peaks to find the Kumbhan Chieftain, which comes down and breaks the village fence every night the mountain light is strong." },
      { th: "เจ้าพบมันนั่งอยู่กลางหิมะ กระบองวางบนตัก มันกำลังนับอะไรบางอย่างด้วยนิ้วหนาๆ พอเห็นเจ้า มันหยุดนับ", en: "You find it sitting in the middle of the snow with its club across its lap. It is counting something on its thick fingers. When it sees you, it stops." },
      { th: "\"เจ้าเคยฆ่าข้าหรือยัง\" มันถามอย่างจริงจัง", en: "\"Have you killed me yet?\" it asks, quite seriously." },
      { th: "\"ยัง\"", en: "\"No.\"" },
      { th: "\"งั้นข้านับผิด\" มันถอนใจแล้วลุกขึ้นยืน หิมะร่วงจากบ่ามันเป็นแผ่น \"เริ่มใหม่ก็ได้\"", en: "\"Then I miscounted.\" It sighs and gets to its feet. Snow slides off its shoulders in sheets. \"I can start over.\"" },
      { th: "หลังจากนั้น เจ้าพบเศษผลึกก้อนหนึ่งใต้ที่ที่มันนั่ง ฝังลึกลงไปในน้ำแข็ง เต้นเป็นจังหวะเดียวกับแสงบนภูเขา", en: "Afterward, you find a crystal shard under the place where it sat. It is buried deep in the ice, beating in time with the light on the mountain." },
    ] },
    { id: "4", quest: "M04", title: { th: "ราชินีเฝ้ารังเปล่า", en: "The Queen of an Empty Nest" }, text: [
      { th: "ทะเลทรายร้อนจนเส้นขอบฟ้าสั่น Golden Hera Queen อยู่กลางวงทรายที่ถูกกวาดจนเรียบ มันเดินวนรอบหลุมหลุมหนึ่ง และไม่ยอมให้เงาของเจ้าทับปากหลุม", en: "The desert is so hot that the horizon shakes. The Golden Hera Queen stands in a circle of sand swept smooth. It walks round and round a pit, and it will not let your shadow touch the edge." },
      { th: "ในหลุมไม่มีอะไรเลย", en: "There is nothing in the pit." },
      { th: "เจ้าเข้าใจตอนที่สู้กันไปครึ่งทาง ไม่ว่าเจ้าจะถอยไปไกลแค่ไหน มันไม่ตาม มันแค่กลับไปยืนคร่อมหลุมนั้น มันจำได้ว่าเคยมีบางอย่างให้เฝ้า และจำได้ทุกครั้งที่เฝ้าไม่สำเร็จ", en: "You understand halfway through the fight. However far you back away, it doesn't follow. It only goes back to stand over the pit. It remembers that there was once something here to guard, and it remembers every time it failed." },
      { th: "เมื่อมันล้มลง เจ้าเห็นเศษผลึกอีกก้อนโผล่พ้นทรายตรงที่มันยืนคร่อมไว้ เจ้างัดมันออก แล้วทรายก็ไหลลงไปปิดหลุมช้าๆ เจ้าช่วยกลบอีกแรง", en: "When it falls, you see another crystal shard showing through the sand where it stood. You pry the shard loose, and the sand begins to slide down and slowly fill the pit. You help it along with your hands." },
      { th: "คืนนั้น Prik แม่ครัวโรงเตี๊ยมตักซุปให้เจ้าชามใหญ่ผิดปกติ \"โลกจะแตกก็แตกไป\" นางบอก \"กินข้าวก่อน\" เจ้ากินจนหมดโดยไม่พูดอะไร นางก็ไม่ถาม", en: "That night Prik, the cook at the tavern, ladles you a bowl of soup that is far too big. \"If the world ends, it ends,\" she says. \"Eat first.\" You finish it all without a word, and she doesn't ask." },
    ] },
    { id: "5", quest: "M05", title: { th: "ข้างในมีชีวิต", en: "Alive in There" }, text: [
      { th: "\"ข้าเคยเข้าไปครั้งหนึ่ง\" Singkhon นักสำรวจบอก เขาเล่าได้ทั้งวันเรื่องทะเลทราย เรื่องบึง เรื่องกระบองเพชรที่นั่งไม่ได้ แต่พอเจ้าชี้ไปที่รอยแยกสีฟ้า เขากลับม้วนแผนที่เก็บ", en: "\"I went in once,\" says Singkhon, the explorer. He can talk all day about the desert, about the marsh, about which cactus not to sit on. But when you point at the blue crack in the mountain, he rolls up his map." },
      { th: "\"เข้าไปสองคน\" เขาพูดกับแผนที่ \"กลับออกมาคนเดียว\"", en: "\"Two of us went in,\" he tells the map. \"I came out alone.\"" },
      { th: "ใกล้ๆ กันมีเด็กหญิงชื่อ Fai นั่งกอดเข่าอยู่บนขอนไม้ เธอทำจี้หล่นที่เชิงเขา เป็นของแม่ Singkhon มองเด็กคนนั้นแวบหนึ่ง แล้วไม่มองอีก", en: "Nearby, a girl named Fai sits on a log, hugging her knees. She dropped a pendant at the foot of the mountain. It was her mother's. Singkhon glances at the girl, then doesn't look at her again." },
      { th: "ในถ้ำไม่มืด ผลึกงอกจากพื้นและผนัง ทุกก้อนมีแสงข้างใน เจ้าแตะก้อนหนึ่งโดยไม่ตั้งใจ แล้วรู้ทันทีว่ากวางตัวหนึ่งเคยตายริมลำธารในวันที่แดดดี มันเห็นอะไรเป็นสิ่งสุดท้าย และหญ้าวันนั้นมีกลิ่นอย่างไร", en: "It isn't dark in the cave. Crystals grow from the floor and the walls, and there is light inside every one. You touch one by accident, and at once you know that a deer died by a stream on a sunny day. You know the last thing it saw, and how the grass smelled." },
      { th: "เจ้าชักมือกลับ รอบตัวเจ้ามีผลึกเป็นพันก้อน", en: "You pull your hand back. A thousand crystals stand around you." },
      { th: "ยิ่งลึกลงไป เสียงยิ่งดัง ตอนแรกเจ้านึกว่าเป็นน้ำ แล้วเจ้าก็แยกออกว่าเป็นคำพูด คนหลายคนกำลังพูดพร้อมกัน เรื่องธรรมดาทั้งนั้น ใครลืมปิดประตูเล้า พรุ่งนี้จะแขวนโคมตรงไหน", en: "The deeper you go, the louder the sound. At first you take it for water. Then you begin to make out words. Many people are talking at once, all about ordinary things. Who left the coop open. Where to hang the lanterns tomorrow." },
      { th: "ที่ก้นถ้ำ ในแก่นผลึกที่สูงกว่าบ้าน มีคนทั้งเมืองกำลังคุยกันอยู่", en: "At the bottom of the cave, inside a crystal core taller than a house, a whole town is talking." },
    ] },
    { id: "6", quest: "M06", title: { th: "ผนึกหรือใช้", en: "Seal It or Use It" }, text: [
      { th: "\"แล้วเจ้าทำอย่างไรกับมัน\" Khem ถาม เขาชงชาไว้สองถ้วย มือที่ถือกาสั่นจนฝากากระทบกันเบาๆ", en: "\"So what did you do with it?\" Khem asks. He has made two cups of tea. The hand holding the pot shakes, and the lid rattles softly." },
      { when: "seal", th: "เจ้าเล่าว่าเจ้ากลิ้งหินมาปิด ปิดทีละก้อน เสียงข้างในเบาลงทีละเสียง คนสุดท้ายที่ยังได้ยินคือเด็กที่ถามว่าทำไมมืดจัง Khem จับมือเจ้าขอบคุณ เจ้าไม่ได้เล่าเรื่องเด็กคนนั้นให้เขาฟัง", en: "You tell him that you rolled the stones in place, one after another, and that the voices faded one by one. The last one you could still hear was a child, asking why it was so dark. Khem takes your hand and thanks you. You haven't told him about the child." },
      { when: "use", th: "เจ้าแบมือให้ดู แสงสีฟ้าวิ่งอยู่ใต้ผิวหนังเหมือนเส้นเลือดอีกชุดหนึ่ง Khem ถอยไปครึ่งก้าว แล้วบังคับตัวเองให้ก้าวกลับมา \"ข้าไว้ใจเจ้า\" เขาบอก คืนนั้นเจ้านอนฟังคนแปลกหน้าคุยกันเรื่องโคมไฟจนเช้า", en: "You open your hand to show him. Blue light runs under the skin like a second set of veins. Khem takes half a step back, then forces himself to step forward again. \"I trust you,\" he says. That night you lie awake until morning, listening to strangers talk about lanterns." },
      { th: "ไม่ว่าทางไหน ภูเขาก็ดับลงในคืนนั้น คนทั้งหมู่บ้านออกมายืนดูความมืดธรรมดาๆ ด้วยกัน Khem เปิดหน้าต่างเป็นครั้งแรกในรอบหลายเดือน", en: "Either way, the mountain goes dark that night. The whole village comes out to look at the plain dark together. Khem opens his window for the first time in months." },
      { th: "มันมืดอยู่เจ็ดคืน", en: "It stays dark for seven nights." },
    ] },
  ];
  const say = (x, l) => x[l] || x.th;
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
