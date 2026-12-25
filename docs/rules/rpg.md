# เกม Himavanta (`rpg.html`)

ออกแบบ: `docs/rpg-design.md` · แผนด่าน: `docs/rpg-game-plan.md` (แถว 13g* ใน ROADMAP)

## ไฟล์
- `rpg.html` + `rpg-start.js` = หน้าไตเติลเต็มจอ (เล่นต่อ/ตัวละครใหม่/เซฟ → นำเข้า ส่งออก กู้; ธีมเกม + ฉาก ดู `docs/rules/games.md`) · เกมหนัก (`vendor/phaser/` + `rpg-main.js` และโมดูล) โหลดเมื่อกดเล่นเท่านั้น · โหมดเต็มจอ = `body.rpg-playing`
- `rpg-save.js` (UMD, ไม่แตะ DOM) = รูปเซฟ `{v:3,savedAt,char,gear,story,stats}` · `rpg-migrate.js` แปลง v65 → 2 → 3 ทีละขั้น · `rpg-core.js` ตรรกะล้วน · `rpg-text.js` ข้อความ UI th/en (`RT("m.xxx",{…})`) · `rpg-content.js` เนื้อหา + ชื่อเฉพาะ · `rpg-input.js` กรองคีย์
- Phaser 3.70 (`vendor/phaser/phaser.min.js` — sha256 ตรงกับ npm `phaser@3.70.0`) · หน้าเกมไม่มี three.js / CDN / Google Fonts
- **คลังโมเดลอาหาร** (เจ้าของสั่งเก็บไว้ใช้ในเกม 2026-12-24, ยังไม่ได้ใช้): `tools/cooking-art/models/` 41 ชิ้น = `dish-*` 13 จาน + วัตถุดิบ 20 + เครื่องครัว 8 · ต่อชิ้น `.webp` พื้นใส 256px (ไอคอนไอเทม) `.glb` (≤ ~37k สามเหลี่ยม สีที่จุด) `.blend` (วัสดุครบ) · สร้างใหม่/เพิ่ม: `tools/cooking-art/food_models.py` · ใช้จริงให้คัดลอกไป `assets/rpg/items/`
- ภาพ `assets/rpg/` เรนเดอร์ด้วย `tools/rpg-models/` · แคช SW `tanot-rpg-v1` (Phaser + ภาพ, stale-while-revalidate, ไม่ถูกลบตอน bump `CACHE`)
- **ตัวผู้เล่น** (ตัวหญิง anim28 ทุกอาชีพ): `assets/rpg/sprites/hero/f_<ชุด>_<อาวุธ>.webp/.json` 35 ชีท = ชุด `base ev ar es evh arh esh` (h = สวมหมวก) × `sword axe staff bow dagger` · 240px ต่อเฟรม 64px/เมตร · ชื่อชีทมาจากของที่สวมผ่าน `RpgSprites.heroLook` (มือเปล่า = อาวุธประจำอาชีพ) โหลดเฉพาะชุดที่ใช้ `syncHero()` สลับภาพเมื่อโหลดเสร็จ โหลดไม่ขึ้นคงภาพเดิม · เปลี่ยนขนาดเฟรม/ระยะกล้องต้องแก้ `HERO.origin/scale` ด้วย · เทสต์ `tests/rpg-hero.test.js`

## ระบบของ (G5) และหน้าต่าง
- ตัวเลขและกติกา: `docs/rpg-design.md` 3.1–3.7 · รูปเซฟ: 6.4 · ตรรกะทั้งหมดอยู่ใน `rpg-core.js` (สุ่มผ่าน `setRng` เท่านั้น) หน้าต่างแค่เรียก
- หน้าต่าง DOM สร้างด้วย `RpgWin.create` (`rpg-window.js`): `rpg-ui.js` กระเป๋า+หิน+เศษ (I) · `rpg-yant.js` (G) · `rpg-path.js` (T) · `rpg-school.js` (J) · `rpg-scroll.js` (N) · เปิดได้ทีละบาน ข้อความผลใช้ `RpgWin.note` · ปุ่มที่กดไม่ได้ใช้ `aria-disabled` + เหตุผล (ไม่ใช่ `disabled`)
- กดในหน้าต่างห้ามทะลุไปแคนวาส: Phaser ฟังที่ `window` ด้วย `RpgWin` จึงหยุด `mousedown`/`touchstart` ไว้
- โจมตี/เลือด/เกราะมาจากไอเทมที่สวม (`effAtk`, `effMaxHp`) ตัวละครที่ไม่ได้อัปอะไรต้องได้ดาเมจเท่าเดิม (`rpg-feel` ตรวจ)
- ม้วนแผนที่ใช้พื้นที่ `mp1` ซ้ำ: `configureMap` สร้างผังใหม่จาก `scrollLayout(seed)` และล้างของตกค้าง
- เซฟรุ่นใหม่ในอนาคต: เพิ่มขั้นใน `rpg-migrate.js` + fixture จากโค้ดบน `origin/main` จริง (`tests/fixtures/`) ห้ามใช้เลขรุ่นซ้ำ

## จอสัมผัส (`rpg-touch.js`)
- โหมดสัมผัส = `(hover: none) and (pointer: coarse)` · ปุ่มเป็น DOM, `rpg-main.js` ส่ง api เข้า `RpgTouch.create` · HUD ปุ่มบนแคนวาสถูกซ่อนใน `layoutUI` (ของใหม่บน HUD ต้องซ่อนที่นั่นด้วย)
- แผงบนแคนวาสถูกทำสำเนาเป็นแผ่น DOM (`mirrorPanel`): เนื้อหาต้องเป็น `scene.add.text` กับ `makeTextButton` ที่ push เข้า `uiPanelContentObjs` เท่านั้น (ของอื่นจะไม่ขึ้นบนมือถือ)
- Phaser ตั้ง `input.windowEvents:false` บนจอสัมผัส (ไม่งั้นนิ้วที่แตะปุ่ม DOM ทะลุไปโดนแคนวาส) · เหตุผลที่หยุดเกมอยู่ใน `pauses` (`setPause`)
- หน้าตาเกมของปุ่มออก/ตัวโหลด/กล่องยืนยันระหว่างเล่นอยู่ใน `SKIN` ของ `rpg-touch.js` (ใช้ทุกโหมด)

## ความรู้สึกตอนกด (G3b)
- ค่าทั้งหมด (คูลดาวน์ตี, เวลากด→ดาเมจ, กลิ้ง, เดิน, ระยะพุ่ง, จำปุ่ม, hit-stop) อยู่ใน `FEEL` ของ `rpg-core.js` ที่เดียว ห้ามฝังตัวเลขใน `rpg-main.js` · ปรับแล้วรัน `tests/rpg-feel.spec.js` (มีเพดานเวลา + ดาเมจ/วินาทีเทียบของเดิม ±5%)
- ดาเมจออกด้วย `scene.time.delayedCall` ไม่ผูกกับ `onComplete` ของ tween (ท่า/ภาพถูกตัดได้ ดาเมจที่ปล่อยแล้วต้องโดน)
- ทุกอย่างที่ขยับต่อเฟรมต้องคูณเวลา: ผู้เล่นใช้ `dt` + `RpgCore.walkStep`, มอนใช้ `frameK` · Phaser ตั้ง `fps.smoothStep:false` (ค่าเริ่มต้นกด delta ไว้ที่ 16.7 ms หลังโฟกัส)
- แรงผลักผู้เล่นใส่ใน `velX/velY` (จางเอง) ไม่ใช่ `walkX/walkY` · ย้ายตัวผู้เล่นใช้ `dashTo` + `clearPath` (ไม่ทะลุกำแพง, การเดินตัดได้)
- hit-stop หยุดเฉพาะมอนที่โดน (`m.holdUntil`) ห้ามแตะ `tweens.timeScale` / `anims.globalTimeScale` · ท่าง้างของมอนห้ามสั้นลง · การสั่น/ซูมจอทุกจุดผ่าน `shakeCam`/`zoomPunch` (ปิดได้ `tanot:rpg:settings.shake`, ค่าเริ่มต้นตาม prefers-reduced-motion)
- สกิลบนจอสัมผัสออกตอนนิ้วแตะ กดค้าง 450 ms = ดูชื่อ/ค่า (สกิลออกไปแล้ว)

## กฎที่พังง่าย
- เทกซ์เจอร์ที่อบเป็นชิ้นต่อกันห้ามมีขนาดเป็นเลขยกกำลังสอง (Phaser ตั้ง REPEAT → เส้นตรงรอยต่อ)
- เฟรมเรต: `cullWorld` ถอดของนอกจอออกจาก display list ไปไว้ใน `parked` (โค้ดที่ต้องหาของทุกชิ้นในโลกต้อง `concat(parked)` · ความลึกเท่ากันเรียงตาม `__seq`) · `Graphics` คำนวณรูปใหม่ทุกเฟรม (อย่าวาดวงกลมเป็นร้อยจุด) · คำนำหน้ามอนและชื่อเฉพาะเป็นอังกฤษทั้งสองภาษา
- ข้อมูลผู้เล่นห้ามหาย: เขียนทับเซฟต้องสำรองก่อน (`RpgSave.applyImport/startNew`) · `write()` ไม่ยอมทับเซฟ `v` ใหม่กว่า · เซฟอ่านไม่ได้เก็บดิบไว้ใน `tanot:rpg:backup.corrupt` · ฟิลด์ที่ไม่รู้จักไม่ตัดทิ้ง
- เกมถือ `gear`/`story` อยู่ใน `myChar`; แยกเป็นระดับบนตอนเขียนเท่านั้น (`fromRuntime`/`toRuntime`)
- เขียนเซฟแบบหน่วง 30 วินาที + ทันทีตอนเลเวลอัป/เปลี่ยนพื้นที่/ปิดหน้าต่าง/ซ่อนแท็บ · มีเซฟใหม่จากเครื่องอื่นระหว่างเล่น = หยุดเขียนจนผู้เล่นเลือก
- ข้อความ UI ใหม่ต้องเข้า `rpg-text.js` ทั้ง th/en (เกมอ่านภาษาตอนโหลด: สลับภาษาระหว่างเล่น = บันทึกแล้วเปิดหน้าใหม่) · คีย์ลัดใหม่ต้องผ่าน `RpgKeys.accept`
- สีใน canvas/หน้าต่างเกมเป็นสีงานศิลป์ (`rpg-palette.js`, `rpg-ui.js`) ไม่ตาม token — `theme-guards.mjs` สแกนเฉพาะ `<style>`/.css ของหน้า · ส่วน DOM ของหน้าเริ่มใช้คอมโพเนนต์กลางที่ได้สีจาก `game-theme.css`

## ค้างไว้ให้ด่านถัดไป
- แคนวาสวาดที่ 1× (ตัวอักษรบนแคนวาสเบลอบนจอ iPhone) — ปรับตอนทำภาพ G7
- G4: ข้อความใต้ตัวละคร "คุยกับ …" ทับแถบกลิ้งบนจอคอม
