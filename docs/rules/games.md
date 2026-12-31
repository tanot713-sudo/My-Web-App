# หน้ารวมเกม + ธีมเกม (`games.html`, `game-theme.css`)

เจ้าของสั่ง 2026-12-22: เข้าเกมแล้วต้องเป็นธีมเกม ไม่ใช่ธีมเว็บ + หน้ารวมเกมแบบเว็บเกม (เลือกประเภท กดไอคอนเข้าเล่น มีแอนิเมชัน)

## ไฟล์
- `games.html` + `games.js` = หน้ารวม: เกมเด่น, ชิปประเภท, ตารางไอคอน · ข้อมูลทั้งหมดมาจากตาราง `GAMES` ใน `games.js`
- `game-theme.css` = สี/รูปทรงของหน้าเกมทั้งหมด (`--game-*`) ภายใต้ `body.game` แล้วชี้ `--ome-*` ไปที่ค่านั้น คอมโพเนนต์กลาง (`.btn/.chip/.card/...`) จึงเปลี่ยนตามเอง
- `game-scene.js` = ฉากหลังหลายชั้น (ขยับตามเมาส์ + หิ่งห้อย) ใช้ทั้งหน้ารวมและไตเติลของ `rpg.html`
- ภาพ: `assets/games/<id>-bg.webp` (ฉากทึบ) + `<id>-fg.webp` (ตัวเด่น พื้นโปร่ง) 640×640 · ฉากป่า `assets/rpg/title/` · อยู่ในแคช SW `tanot-rpg-v1` ไม่อยู่ใน `PRECACHE`

## เพิ่มเกม
1 แถวใน `GAMES` (`id`, `cat`, `href`, `meta`) + ชื่อใน STR ทั้ง th/en + สีประจำเกม `.g-<id>` ใน `game-theme.css` + ภาพ 2 ไฟล์ · ไม่มี `href` = "เร็วๆ นี้" กดไม่ได้ · หมวดสร้างจากเกมที่มีอยู่ จึงไม่มีหมวดว่าง · `meta` ใช้ข้อมูลจริงของผู้เล่นผ่าน `TanotData.read` เท่านั้น ห้ามใส่ตัวเลขสมมติ (ยอดคนเล่น คะแนน ดาว)
- ใส่เฉพาะเกมที่กดแล้วเข้าเล่นได้ทันที (`languages.html` จึงไม่อยู่ในรายการ — เปิดโหมดเกมตรงๆ ไม่ได้)

## ข้อยกเว้นจากกฎธีมกลาง (เฉพาะหน้าเกม)
- `theme-guards.mjs` ไม่นับสีใน `game-theme.css` เพราะเป็นไฟล์ token แบบเดียวกับ `theme.css` · ใช้ได้เฉพาะหน้าใน `GAME_PAGES` (`games.html`, `rpg.html`, `codespace.html`, `coding.html`, `typing.html`, `music.html`) หน้าอื่นลิงก์ไฟล์นี้ = `repo-guards` ล้ม · `<style>` ของ 2 หน้านี้ยังห้ามมีสี hex/rgb และห้ามนิยาม `.btn` เหมือนหน้าอื่น
- หน้าเกมเป็นโทนมืดชุดเดียว ไม่เปลี่ยนตามสว่าง/มืดหรือสีเน้นของเว็บ · คอนทราสต์ เป้ากด ขนาดตัวอักษรยังต้องผ่าน `theme-audit` เท่าหน้าอื่น (baseline 0)
- `rpg.html` ซ่อนแถบเว็บ/ฟุตเตอร์/ปุ่มแชทตั้งแต่หน้าไตเติล จึงต้องมีปุ่มกลับ `games.html` และปุ่มสลับภาษา `#rpg-lang` ของตัวเอง (`NO_NAV` ใน `tests/helpers.js`)
- แอนิเมชันเข้าฉาก/เอียงการ์ด/ภาพขยายใช้ได้เฉพาะ 2 หน้านี้ · ขยับเฉพาะ `transform`/`opacity` · `prefers-reduced-motion` = ปิดทั้งหมดและลิงก์ทำงานแบบปกติ

- `typing.html` ใช้โครงเดียวกัน ภาษาของเว็บอยู่ในกล่องตั้งค่า สีอยู่ใน `body.game.keytown` ปกสร้างจาก `tools/typing/render-cover.mjs` (ไม่ใช่ Blender) — กฎเต็ม `docs/rules/typing.md`
- `music.html` ใช้โครงเดียวกับ `typing.html` สีอยู่ใน `body.game.music` (3 ฉาก) ปกสร้างจาก `tools/music/render-cover.mjs` — กฎเต็ม `docs/rules/music.md`
- `codespace.html` ใช้โครงเดียวกันกับ `rpg.html` (ซ่อนแถบเว็บ, ปุ่ม `#cs-back` + `#cs-lang`) สีอวกาศอยู่ใน `body.game.space` — กฎเต็ม `docs/rules/codespace.md`

## สร้างภาพใหม่
```
node tools/rpg-models/render-sprites.mjs --meshes heroes.json
blender -b -P tools/rpg-models/render_covers.py -- --meshes heroes.json --out assets [--only title] [--draft]
```
ฉาก/วัตถุทุกชิ้นสร้างจากโค้ดในสคริปต์ ตัวละครเป็นโมเดลเดียวกับในเกม (`models3d.js`) — ห้ามใช้ภาพจากเกม/เว็บอื่น · โลโก้ `assets/rpg/title/logo.svg` เป็นเส้นล้วน ไม่ใช้ฟอนต์

เทสต์: `tests/games.spec.js` + ส่วนหน้าเริ่มใน `tests/rpg.spec.js`

`game-theme.css` ใช้กับ `sports.html` ด้วย (`body.game.sport`) — กฎของหน้านั้นอยู่ที่ `docs/rules/sports.md`
