/* ══════════════════════════════════════════════════════════════════
   Tanot Service Worker — ให้เว็บเปิดออฟไลน์ได้ (เนื้อหาเรียนเป็น static เกือบหมด)
   กลยุทธ์: network-first สำหรับหน้า HTML (ได้ของใหม่เสมอเมื่อออนไลน์)
            cache-first สำหรับ asset อื่น (css/js/รูป/ฟอนต์)
   ══════════════════════════════════════════════════════════════════ */
'use strict';

const CACHE = 'ome-v981';
/* ภาพพื้นหลังรายหน้า (assets/backgrounds/) — แคชแยกที่ไม่ถูกล้างตอน bump CACHE (ภาพไม่ต้องโหลดใหม่ทุกรอบ deploy)
   ไม่ precache ทั้ง 30 ไฟล์: โหลดตอนเปิดหน้าที่ใช้ภาพนั้นครั้งแรก แล้วเสิร์ฟจากแคชก่อน + เช็คของใหม่เบื้องหลัง
   (stale-while-revalidate) — แทนไฟล์ภาพบนเว็บแล้วเครื่องเดิมได้ภาพใหม่ในการเปิดครั้งถัดไป */
const BG_CACHE = 'ome-bg-v1';
/* ภาพพื้นหลังที่ผู้ใช้ตั้งเอง (/api/files?id=…&bg=1) — cache-first, ไม่ถูกลบตอน bump CACHE; bg-custom.js ลบรายการเองตอนเปลี่ยน/ล้าง */
const BGC_CACHE = 'ome-bgc-v1';
/* ภาพประกอบคำศัพท์ของหน้าเรียนภาษา (L9: /api/files?id=…&lp=1) — แบบเดียวกับ &bg=1: cache-first แยก ไม่ถูกลบตอน bump CACHE (id ไม่ซ้ำ = เนื้อไม่เปลี่ยน) · lang-pics.js ลบรายการเองตอนภาพถูกเอาออก */
const LP_CACHE = 'tanot-langpics-v1';
/* เนื้อหาเรียนกฎหมายส่วนตัว (แถว 9h: /api/files?id=…&law=1 = ไฟล์ gzip ใน R2 ns law) — แบบเดียวกับ &lp=1: cache-first แยก ไม่อยู่ใน PRECACHE
   ไม่ถูกลบตอน bump CACHE (id ใหม่ทุกครั้งที่อัปโหลด = เนื้อไม่เปลี่ยน) · law-content.js ลบรายการที่ดัชนีใหม่ไม่อ้างถึงเอง */
const LAW_CACHE = 'tanot-law-v1';
/* บทเรียนวิศวกรรม (/api/files?id=…&eng=1 = gzip ใน R2 ns eng) — กฎเดียวกับ &law=1 · eng-content.js ลบรายการเก่าเอง */
const ENG_CACHE = 'tanot-eng-v1';
/* สถานะเล็กๆ ของ SW ที่ต้องอยู่รอดตอน iOS ปิด SW ทิ้ง (ตอนนี้มีแค่ "หน้าเว็บยืนยันว่าเซสชันใช้ได้ถึงเวลา…") — ไม่ถูกล้างตอน bump CACHE */
const STATE_CACHE = 'ome-state-v1';
/* โมเดล ONNX ของ "อ่านแบบใหม่ (ทดลอง)" (PaddleOCR ~51 MB จาก Hugging Face — ocr-paddle-worker.js เขียนเอง ตอนใช้ครั้งแรก) — ไม่อยู่ใน PRECACHE
   และไม่ถูกล้างตอน bump CACHE (URL มี revision ของโมเดลอยู่แล้ว: เปลี่ยนรุ่น = คีย์ใหม่) */
const PADDLE_CACHE = 'tanot-paddle-models';
/* แคชที่ activate "ลบได้" — ลบเฉพาะที่รู้ว่าเป็นของเราและเลิกใช้แล้ว ที่เหลือเก็บไว้ทั้งหมด
   (เดิมลบทุกแคชที่ไม่อยู่ในรายการเก็บ → bump CACHE ทีไรแคชโมเดลเสียง/Whisper `transformers-cache` ที่หนักหลายสิบ–ร้อย MB
   ถูกลบ มือถือโหลดใหม่หมดทุก deploy) · แคชใหม่ที่ต้องอยู่รอดข้าม deploy ไม่ต้องมาแก้ที่นี่ แค่ไม่ใส่ในรายการนี้
   · ome-v<เลข> ที่ไม่ใช่ CACHE ปัจจุบัน = precache รุ่นเก่าของเราเอง
   · tanot-f5-models- = โมเดลหน้าทดลอง f5-lab ที่เอาออกแล้ว (#71) */
/* ไลบรารี wasm ตระกูล *Craft (vendor/craft/<lib>-<รุ่น>/ — ดู CLAUDE.md "ไลบรารี wasm ตระกูล *Craft") — cache-first ในแคชแยกนี้
   ไม่อยู่ใน PRECACHE และไม่ถูกล้างตอน bump CACHE (ไฟล์ละหลาย MB ไม่ต้องโหลดใหม่ทุก deploy) · path มีรุ่นในชื่อโฟลเดอร์และห้ามเปลี่ยนเนื้อไฟล์
   (repo-guards) → รุ่นใหม่ = URL ใหม่ · activate ลบรายการที่ไม่อยู่ใน manifest ปัจจุบันแล้ว (รุ่นเก่า) · craft-loader.js ตรวจ sha256 ทุกครั้ง
   ไม่ตรง → ขอใหม่ด้วย cache:'reload' ซึ่งที่นี่ไปเครือข่ายแล้วเขียนทับ · manifest.json เอง network-first (มีใน PRECACHE ไว้ใช้ออฟไลน์)
   — HTML มาสดจากเครือข่ายเสมอ ถ้า manifest ยังเป็นของแคชเก่า เปิดครั้งแรกหลัง deploy จะขึ้น "ไม่พบไฟล์ของเครื่องมือนี้" */
const CRAFT_CACHE = 'tanot-craft-v1';
const CRAFT_DIR = '/vendor/craft/';
const CRAFT_MANIFEST = './vendor/craft/manifest.json';
/* เกม Himavanta: Phaser (vendor/phaser/) + สไปรต์ (assets/rpg/) หลาย MB — ไม่อยู่ใน PRECACHE และไม่ถูกล้างตอน bump CACHE
   stale-while-revalidate (ภาพถูกเรนเดอร์ทับชื่อเดิมได้ใน G7) · โค้ด rpg-*.js อยู่แคชหลักตามปกติ */
const RPG_CACHE = 'tanot-rpg-v1';
const OBSOLETE_CACHE_PREFIXES = ['tanot-f5-models-'];
const isObsoleteCache = (k) => k !== CACHE && (/^ome-v\d+$/.test(k) || OBSOLETE_CACHE_PREFIXES.some((p) => k.indexOf(p) === 0));
const PRECACHE = [
  './',
  './index.html',
  './index.js',
  './home-calc.js',
  './palette.js',
  './quick-add.js',
  './bg-custom.js',
  './404.html',
  './documents.html',
  './area.html',
  './area.js',
  './run.html',
  './est-calc.js',
  './est-map.js', './est-show.js', './est-out.js', './est-view.js',
  './est-view.css', './est-show.css',
  './soon.html',
  './classroom-law.html',
  './law-figure-calc.js',
  './law-calc.js',
  './law-exam-calc.js',
  './law-feedback-calc.js',
  './law-form.js',
  './law-pack-load.js',
  './law-content.js',
  './classroom-law.js',
  './fsrs.js',
  './lang-calc.js',
  './lang-strokes.js',
  './learn-core.js',
  './lang-calc.js',
  './review.html',
  './review.js',
  './bar-prep.html',
  './classroom-business.html',
  './classroom-business.compiled.js',
  './biz-content.js',
  './biz-labs.js',
  './biz-theme.css',
  './classroom-engineering.html',
  './classroom-engineering.compiled.js',
  './eng-content.js',
  './eng-sims.js',
  './eng-3d.js', './assets/eng/glb/parts.json', './assets/eng/glb/lab-tensile.glb', './assets/eng/glb/lab-electronics.glb',
  './eng-bench.js',
  './eng-work.js',
  './eng-figs.js',
  './eng-sims.css',
  './eng-theme.css',
  './languages.html',
  './languages.compiled.js',
  './lang-tts.js',
  './lang-pics.js',
  './legal.html',
  './react-pages.css',
  './vendor/react/react.production.min.js',
  './vendor/react/react-dom.production.min.js',
  './vendor/lucide/lucide.min.js',
  './budget.html',
  './text-to-speech.html',
  './text-to-speech.js',
  './tts-worker.js',
  './media-core.js',
  './media-models.js',
  './audio-encode-worker.js',
  './file-reader.js',
  './ocr-prep.js',
  './ocr-prep-worker.js',
  './ocr-paddle-calc.js',
  './ocr-paddle-worker.js',
  './ocr-vision.js',
  './vendor/lamejs/lamejs.iife.js',
  './ai-client.js',
  './ai-chat-widget.js',
  './ai-chat-worker.js',
  './asr-worker.js',
  './asr-calc.js',
  './rec-calc.js',
  './rec-page.js',
  './audio-edit.js',
  './audio-edit-worker.js',
  './tts-normalize.js',
  './audio-gain.js',
  './tts-long.js',
  './tts-misread.js',
  './asr-cloud.js',
  /* หมายเหตุ: ตั้งใจไม่ precache './vendor/transformers/*' (ไลบรารีแปลงข้อความ↔เสียงด้วย AI,
     ~14MB, โหลดผ่าน dynamic import() เฉพาะตอนกดใช้เท่านั้น) ที่นี่ — จะบังคับให้ทุกคนที่เปิดเว็บนี้
     โหลดไฟล์ใหญ่ก้อนนี้ทันทีแม้ไม่เคยใช้เครื่องมือนั้นเลย ปล่อยให้ fetch handler ด้านล่าง
     (cache-first สำหรับไฟล์ same-origin ทั่วไป) แคชให้เองอัตโนมัติตอนผู้ใช้เปิดใช้เครื่องมือนี้
     ครั้งแรกแทน (lazy caching) */
  './doc-check.html',
  './doc-check-file.html',
  './doc-check.js',
  './electrical.html',
  './electrical.js',
  './electrical-calc.js',
  './tax.html',
  './tax-theme.css',
  './tax.js',
  './tax-calc.js',
  './tax-rules/index.json',
  './tax-rules/2568.json',
  './tax-rules/2569.json',
  './tax-rules/sso.json',
  './tax-rules/biz-2569.json',
  './insurance.html',
  './insurance.js',
  './insurance-calc.js',
  './receipts.html',
  './receipts.js',
  './receipts-calc.js',
  './car.html',
  './car.js',
  './car-calc.js',
  './appointments.html',
  './appointments.js',
  './appt-calc.js',
  './ics-calc.js',
  './books.html',
  './books.js',
  './books-calc.js',
  './lecture.html',
  './lecture.js',
  './lecture-calc.js',
  './palette-calc.js',
  './sem-calc.js',
  './sem-index.js',
  './lecture-gen.js',
  './compare.html',
  './compare.js',
  './compare-calc.js',
  './xlsx-recalc.js',
  './xlsx-recalc-worker.js',
  './pdf-pages-worker.js',
  './cad-dxf-worker.js',
  './slides-pptx-worker.js',
  './craft-loader.js',
  './craft-app.js',
  './craft-xfer.js',
  './craft-frame.html',
  './craft-frame.js',
  './craft-touch.js',
  './craft-touch-cad.js',
  './games.html', './games.js', './game-scene.js', './game-theme.css',
  './codespace.html', './codespace.js', './codespace-make.html', './codespace-make.js', './codespace-make-core.js', './codespace-make-cards.js', './code-tutor.js', './codespace-core.js', './codespace-art.js', './codespace-web.js', './codespace-3d.js', './codespace-worker.js', './codespace-py.js', './codespace-pyd.js', './codespace-screen.js', './codespace-node.js', './codespace-git.js', './codespace-ts.js', './codespace-rust.js', './codespace-java-run.js', './codespace-java.js', './codespace-sh.js', './codespace-react.js', './codespace-docker.js', './codespace-ai.js', './codespace-plot.js', './codespace-qa.js', './codespace-go.js', './codespace-go-worker.js', './codespace-xl.js', './codespace-react-dom.js', './codespace-react-worker.js', './codespace-ts-worker.js', './codespace-node-worker.js', './codespace-sql.js', './codespace-sql-worker.js', './codespace-py-worker.js',
  './rpg.html', './rpg-start.js', './rpg-save.js', './rpg-input.js', './rpg-skin.js', './rpg-hud.js', './rpg-panel.js', './rpg-map.js', './rpg-touch.js', './rpg-text.js', './rpg-content.js', './rpg-core.js', './rpg-story.js', './rpg-quests.js', './rpg-novel.js', './rpg-titles.js', './rpg-town.js', './rpg-art.js', './rpg-migrate.js', './rpg-window.js', './rpg-ui.js', './rpg-vault.js', './rpg-yant.js', './rpg-path.js', './rpg-scroll.js', './rpg-school.js', './rpg-palette.js', './rpg-sprites.js', './rpg-fx.js', './rpg-sfx.js', './rpg-ground.js', './rpg-main.js',
  './apps.html', './apps.js', './craft-continue.js', './craft-load.js',
  './docs/app-icons/verbo.svg', './docs/app-icons/pagino.svg', './docs/app-icons/plano.svg', './docs/app-icons/excel.svg',
  './docs/app-icons/slides.svg', './docs/app-icons/extract-text.svg', './docs/app-icons/doc-check.svg', './docs/app-icons/compare.svg', './docs/app-icons/speech.svg', './docs/app-icons/cad.svg', './docs/app-icons/estimate.svg', './docs/app-icons/repairs.svg', './docs/app-icons/electrical.svg', './docs/app-icons/reports.svg',
  './pdf-pro.html',
  './pdf-pro.js', './pdf-pro-tools.js',
  './excel-pro.html',
  './excel-pro.js',
  './word-pro.html',
  './word-pro.js', './word-pro-tools.js', './word-pro-legal.js', './meeting-summary.js',
  './cad-legacy.js',
  './assets/cad/template-a4-landscape.dxf',
  './assets/cad/template-a4-portrait.dxf',
  './assets/cad/template-a3-landscape.dxf',
  './assets/cad/template-a1-landscape.dxf',
  './assets/cad/blocks-th.dxf',
  './cad-pro.html',
  './cad-pro.js',
  CRAFT_MANIFEST,
  /* ตั้งใจไม่ precache ไฟล์ใน vendor/craft/<lib>-<รุ่น>/ (เช่น wasm ของ GridCraft ~1.9MB) — fetch handler แคชลง CRAFT_CACHE ตอนใช้ครั้งแรก */
  './image-gen.html',
  './image-gen.js',
  './image-cutout-calc.js',
  './image-cutout-worker.js',
  './image-bgremove-worker.js',
  './image-gen-calc.js',
  './slides.html',
  './slides.js',
  './slides-calc.js',
  './vendor/pptxgenjs/pptxgen.bundle.js',
  './health.html',
  './health.js',
  './health-calc.js',
  './maintenance.html',
  './maintenance.js',
  './mnt-calc.js',
  './mnt-qr.js',
  './vendor/qrcode-generator/qrcode.js',
  './vendor/jsqr/jsQR.js',
  './cad.html',
  './cad.js',
  './cad3d.html',
  './cad3d.js',
  './report-dashboard.html',
  './report-dashboard.utils.js',
  './report-dashboard.model.js',
  './report-dashboard.view.js',
  './report-dashboard.mnt.js',
  './report-dashboard.prj.js',
  './report-dashboard.law.js',
  './report-dashboard.risk.js',
  './report-dashboard.fin.js',
  './report-dashboard.safe.js',
  './report-dashboard.hr.js',
  './report-dashboard.it.js',
  './report-dashboard.kpi.js',
  './report-dashboard.kpisrc.js',
  './report-dashboard.org.js',
  './report-dashboard.client.js',
  './report-dashboard.view.css',
  './report-dashboard.map.js',
  './thai-provinces.js',
  './report-dashboard.core.js',
  './report-dashboard.mntsrc.js',
  './report-dashboard.bi-plus.js',
  './typing.html',
  './typing.js',
  './typing-town.js',
  './typing-game.js',
  './typing-3d.js',
  './typing-people.js',
  './coding.html',
  './coding.js',
  './coding-solutions.js',
  './py-runner-worker.js',
  './code-runner-worker.js',
  './dom-runner-worker.js',
  './music.html',
  './music-core.js',
  './music-beat.js',
  './music-thai.js',
  './music-chord.js',
  './music-glass.js',
  './music-song.js',
  './music-make.js',
  './music-game.js',
  './music-3d.js',
  './music-models.js',
  './music-models2.js',
  './music-models3.js',
  './music-pitch.js',
  './music-sound.js',
  './sports.html',
  './sports.js',
  './sports-data.js',
  './sport-rules.js',
  './sport-3d.js', './sport-arena.js', './sport-props.js',
  './sport-body.js',
  './sport-human.js',
  './sport-glb.js', './sport-toon.js',
  './sport-face.js', './sport-boxface.js', './assets/sports/face.bin', './assets/sports/face-f.webp', './assets/sports/boxer-m.bin', './assets/sports/face-box-m.webp', './assets/sports/face-box-n.webp',
  './assets/sports/glb/athlete-m.glb', './assets/sports/glb/toon-m.glb',
  './assets/sports/glb/kit-football-m.glb', './assets/sports/glb/kit-badminton-m.glb', './assets/sports/glb/kit-table-tennis-m.glb', './assets/sports/glb/kit-tennis-m.glb',
  './assets/sports/glb/bike.glb', './assets/sports/glb/road.glb', './assets/sports/leaf.webp',
  './assets/sports/human.bin',
  './assets/sports/human-m.webp',
  './assets/sports/human-f.webp',
  './assets/sports/wear-boxing.webp',
  './assets/sports/wear-football.webp',
  './assets/sports/wear-basketball.webp',
  './assets/sports/wear-badminton.webp',
  './assets/sports/wear-table-tennis.webp',
  './assets/sports/wear-tennis.webp',
  './assets/sports/wear-taekwondo.webp',
  './assets/sports/wear-judo.webp',
  './assets/sports/wear-bjj.webp',
  './assets/sports/wear-muay-thai.webp',
  './assets/sports/wear-boxing-m.webp',
  './assets/sports/wear-muay-thai-m.webp',
  './assets/sports/wear-football-m.webp', './assets/sports/wear-golf-m.webp',
  './assets/sports/wear-basketball-m.webp',
  './assets/sports/wear-badminton-m.webp',
  './assets/sports/wear-table-tennis-m.webp',
  './assets/sports/wear-tennis-m.webp',
  './assets/sports/wear-taekwondo-m.webp',
  './assets/sports/wear-judo-m.webp',
  './assets/sports/wear-bjj-m.webp',
  './sport-3d-more.js',
  './sport-clips-more.js',
  './sport-play-more.js',
  './assets/sports/wear-athletics-m.webp',
  './assets/sports/wear-athletics.webp',
  './assets/sports/wear-baseball-m.webp',
  './assets/sports/wear-baseball.webp',
  './assets/sports/wear-cycling-m.webp',
  './assets/sports/wear-cycling.webp',
  './assets/sports/wear-dance-m.webp',
  './assets/sports/wear-dance.webp',
  './assets/sports/wear-golf.webp',
  './assets/sports/wear-gymnastics-m.webp',
  './assets/sports/wear-gymnastics.webp',
  './assets/sports/wear-shooting-m.webp',
  './assets/sports/wear-shooting.webp',
  './assets/sports/wear-swim-m.webp',
  './assets/sports/wear-swim.webp',
  './assets/sports/wear-weightlifting-m.webp',
  './assets/sports/wear-weightlifting.webp',
  './assets/sports/wear-wrestling-m.webp',
  './assets/sports/wear-wrestling.webp',
  './sport-clip.js',
  './sport-clips-ball.js',
  './sport-clips-fight.js',
  './sport-view.js',
  './sport-play.js',
  './sport-play-rally.js', './sport-play-tennis.js',
  './sport-play-fight.js', './sport-play-box.js',
  './sports-log.js',
  './cooking.html',
  './cooking.js', './cook-reel.js',
  './cooking-plan.js',
  './cooking-plan-calc.js',
  './cook-theme.css', './cook-str.js', './cook-art.js', './cook-scene.js', './cook-play.js', './cook-gear.js', './cook-home.js', // ภาพ assets/cooking/ อยู่ RPG_CACHE
  './extract-text.html',
  './extract-text.js',
  './word.html',
  './excel.html',
  './excel.js',
  './invest.html',
  './invest-calc.js',
  './invest-core.js',
  './invest-buy.js',
  './invest-hub.js',
  './invest-stock.html',
  './invest-stock.js',
  './invest-scan.js',
  './invest-paper.js',
  './invest-thai-stock.html',
  './invest-set50-scanner.html',
  './invest-trade-journal.html',
  './invest-trade-journal.js',
  './invest-global-stock.html',
  './invest-fund.html',
  './invest-fund.js',
  './invest-global-fund.html',
  './invest-thai-fund.html',
  './invest-gold.html',
  './invest-gold.js',
  './invest-markets.js',
  './invest-commodities.html',
  './invest-news.html',
  './invest-news.js',
  './invest-portfolio.html',
  './invest-business.html',
  './invest-business.js',
  './invest-bitcoin.html',
  './invest-bitcoin.js',
  './invest-gov-bond.html',
  './invest-gov-bond.js',
  './invest-gsb-lottery.html',
  './invest-baac-lottery.html',
  './invest-lottery.html',
  './invest-lottery.js',
  './invest-savings-lottery.js',
  './sim-objects.html',
  './sim-objects.js',
  './vendor/lightweight-charts.standalone.js',
  './vendor/three/three.module.min.js',
  './vendor/three/three.core.min.js',
  './vendor/three/jsm/controls/OrbitControls.js',
  './vendor/three/jsm/controls/TransformControls.js',
  './vendor/three/jsm/loaders/GLTFLoader.js',
  './vendor/three/jsm/loaders/OBJLoader.js',
  './vendor/three/jsm/loaders/PLYLoader.js',
  './vendor/three/jsm/loaders/STLLoader.js',
  './vendor/three/jsm/loaders/FBXLoader.js',
  './vendor/three/jsm/curves/NURBSCurve.js',
  './vendor/three/jsm/curves/NURBSUtils.js',
  './vendor/three/jsm/libs/fflate.module.js',
  './vendor/three/jsm/exporters/GLTFExporter.js',
  './vendor/three/jsm/exporters/STLExporter.js',
  './vendor/three/jsm/utils/BufferGeometryUtils.js',
  './vendor/three/jsm/utils/SkeletonUtils.js',
  './vendor/three/jsm/modifiers/SimplifyModifier.js',
  './vendor/three/jsm/environments/RoomEnvironment.js',
  './vendor/three/jsm/webxr/ARButton.js',
  './vendor/gsap.min.js',
  './vendor/planegcs/index.js',
  './vendor/planegcs/planegcs_dist/enums.js',
  './vendor/planegcs/planegcs_dist/constraints.js',
  './vendor/planegcs/planegcs_dist/constraint_param_index.js',
  './vendor/planegcs/planegcs_dist/planegcs.js',
  './vendor/planegcs/planegcs_dist/planegcs.wasm',
  './vendor/planegcs/sketch/sketch_primitive.js',
  './vendor/planegcs/sketch/sketch_index.js',
  './vendor/planegcs/sketch/gcs_wrapper.js',
  './vendor/planegcs/sketch/emsc_vectors.js',
  './vendor/planegcs/sketch/geom_params.js',
  './credits.html',
  './theme.css',
  './theme-boot.js',
  './chart-theme.js',
  './icons.svg',
  './shell.js',
  './data-registry.js',
  './tanot-data.js',
  './data-import.js',
  './drive-backup.js',
  './data.html',
  './data.js',
  './notifications.html',
  './notifications.js',
  './tanot-push.js',
  './migrate.html',
  './migrate.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './i18n.js',
  './session-guard.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter(isObsoleteCache).map((k) => caches.delete(k))))
      .then(pruneCraftCache)
      .then(() => self.clients.claim())
  );
});

/* ลบไฟล์ใน CRAFT_CACHE ที่ manifest ของ CACHE ปัจจุบันไม่มีแล้ว (รุ่นเก่า) — อ่าน manifest ไม่ได้ = ไม่ลบอะไร */
async function pruneCraftCache() {
  try {
    if (!(await caches.keys()).includes(CRAFT_CACHE)) return;
    const res = await (await caches.open(CACHE)).match(new URL(CRAFT_MANIFEST, self.registration.scope).href);
    const man = res && await res.json();
    if (!man || !man.libs || typeof man.libs !== 'object') return;
    const keep = new Set();
    for (const lib of Object.values(man.libs)) {
      for (const f of Object.keys((lib && lib.files) || {})) keep.add(new URL(lib.dir + '/' + f, self.registration.scope).pathname);
    }
    const c = await caches.open(CRAFT_CACHE);
    for (const req of await c.keys()) if (!keep.has(new URL(req.url).pathname)) await c.delete(req);
  } catch (e) {}
}

/* ── Cloudflare Access (เฉพาะโดเมน *.pages.dev) ──
   พอเซสชัน Access หมดอายุ การเปิดหน้าจะถูก redirect ไปหน้าล็อกอินที่โดเมนอื่น ซึ่งแอปบนหน้าจอโฮม iPhone
   มักค้างอยู่ตรงนั้น จึงแสดงหน้าจากแคชพร้อมลิงก์เข้าสู่ระบบใหม่แทน — แต่ Pages เองก็ redirect ปกติด้วย
   (ตัด .html ออกจาก URL) และ SW อ่านปลายทางของ opaqueredirect ไม่ได้ เลยต้องถาม /api/session ก่อนว่า
   ยังล็อกอินอยู่ไหม (endpoint นี้ไม่โดน redirect ของ Pages จะ redirect ก็ต่อเมื่อ Access ไม่ผ่านเท่านั้น)
   ผลของ SW เองเชื่อไม่ได้ทั้งหมด: บน iPhone เคยได้ opaqueredirect/401/403 ทุกครั้งทั้งที่หน้าเว็บเข้า /api/session ได้
   → SW ไม่ตัดสินเอง: เสิร์ฟหน้าจากแคชพร้อมแถบ "แบบซ่อน" + session-guard.js ให้หน้าเว็บตรวจเอง
   (ผ่าน = postMessage มาบอกให้เชื่อ SESSION_TRUST_MS แล้วโหลดหน้าจริง · ไม่ผ่าน = แสดงแถบ + บันทึกปัญหา) */
const RELOGIN_PARAM = 'relogin';
const BYPASS_PARAM = 'swnet'; // session-guard.js ใช้โหลดหน้าจริงแบบไม่ผ่านการตรวจของ SW (กันวน)
const SESSION_TRUST_MS = 10 * 60 * 1000;
const SESSION_TRUST_KEY = '/__tanot-sw/session-ok';
let sessionOkUntil = null; // null = ยังไม่ได้อ่านจาก STATE_CACHE

async function sessionTrusted() {
  if (sessionOkUntil === null) {
    sessionOkUntil = 0;
    try {
      const hit = await (await caches.open(STATE_CACHE)).match(SESSION_TRUST_KEY);
      if (hit) sessionOkUntil = Number(await hit.text()) || 0;
    } catch (err) {}
  }
  return sessionOkUntil > Date.now();
}

async function setSessionTrust(ok) {
  sessionOkUntil = ok ? Date.now() + SESSION_TRUST_MS : 0;
  try {
    const c = await caches.open(STATE_CACHE);
    if (ok) await c.put(SESSION_TRUST_KEY, new Response(String(sessionOkUntil)));
    else await c.delete(SESSION_TRUST_KEY);
  } catch (err) {}
}

// คืน { expired, type, status } — เครือข่ายล้ม = ไม่ถือว่าหมดอายุ (เหมือนเดิม)
async function checkSessionFromSw() {
  try {
    const r = await fetch('/api/session', { redirect: 'manual', credentials: 'same-origin', cache: 'no-store' });
    return { expired: r.type === 'opaqueredirect' || r.status === 401 || r.status === 403, type: r.type, status: r.status };
  } catch (err) {
    return { expired: false, type: 'error', status: 0 };
  }
}

async function cachedPageFor(url) {
  const path = url.pathname;
  const candidates = [url.href];
  if (path.endsWith('.html')) candidates.push(path.slice(0, -5));
  else if (!path.endsWith('/')) candidates.push(path + '.html');
  if (path.endsWith('/index.html') || path.endsWith('/index')) candidates.push(path.replace(/index(\.html)?$/, ''));
  if (path.endsWith('/')) candidates.push(path + 'index.html');
  for (const c of candidates) {
    const hit = await caches.match(c, { ignoreSearch: true });
    if (hit && hit.ok) return hit;
  }
  return null;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// JSON ใน <script> — กัน </script> หลุดจาก URL
function scriptJson(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c');
}

async function handleRedirectedNavigation(req, redirectRes) {
  if (!/\.pages\.dev$/.test(location.hostname)) return redirectRes;
  if (await sessionTrusted()) return redirectRes;
  const sw = await checkSessionFromSw();
  if (!sw.expired) {
    if (sw.type !== 'error') await setSessionTrust(true);
    return redirectRes;
  }
  const url = new URL(req.url);
  const cached = await cachedPageFor(url);
  if (!cached) return redirectRes;

  const relogin = new URL(url.href);
  relogin.searchParams.set(RELOGIN_PARAM, '1');
  const bypass = new URL(url.href);
  bypass.searchParams.set(BYPASS_PARAM, '1');
  // ตัวตรวจฝั่งหน้าเว็บอ่านจากแคช (อยู่ใน PRECACHE) แล้วฝังทั้งไฟล์ — ตอนเซสชันหมดอายุโหลดไฟล์จากเครือข่ายไม่ได้
  const guardHit = await caches.match('session-guard.js', { ignoreSearch: true });
  const guardSrc = guardHit ? (await guardHit.text()).replace(/<\/script/gi, '<\\/script') : '';
  const cfg = { url: url.href, bypass: bypass.href, relogin: relogin.href, sw: { type: sw.type, status: sw.status } };
  // แถบเริ่มซ่อน (display:none) — แสดงเมื่อหน้าเว็บตรวจเองแล้วไม่ผ่านเท่านั้น
  const bar =
    '<div id="tanot-relogin" role="status" style="position:fixed;left:0;right:0;bottom:var(--ome-tb-space,0px);z-index:99999;display:none;gap:12px;' +
    'align-items:center;justify-content:center;flex-wrap:wrap;padding:10px calc(16px + env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) calc(16px + env(safe-area-inset-left,0px));' +
    'background:var(--ome-surface-2,#1B2030);color:var(--ome-text-1,#E6EAF2);border-top:1px solid var(--ome-border,#2A3040);' +
    'font:600 14px/1.4 var(--ome-f,system-ui),system-ui,sans-serif;box-shadow:0 -4px 16px rgba(0,0,0,.25)">' +
    '<span id="tanot-relogin-msg">เซสชันหมดอายุ — กำลังแสดงหน้าจากแคช</span>' +
    '<a id="tanot-relogin-go" href="' + escapeHtml(relogin.href) + '" style="display:inline-flex;align-items:center;min-height:40px;' +
    'color:var(--ome-on-accent,#fff);background:var(--ome-accent,#0F8475);padding:0 16px;border-radius:999px;text-decoration:none">เข้าสู่ระบบใหม่</a></div>' +
    (guardSrc ? '<script>' + guardSrc + '</script>' : '<script src="session-guard.js"></script>') +
    '<script>window.TanotSession&&TanotSession.guard(' + scriptJson(cfg) + ');</script>';
  let html = await cached.text();
  const i = html.lastIndexOf('</body>');
  html = i === -1 ? html + bar : html.slice(0, i) + bar + html.slice(i);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// session-guard.js (หน้าเว็บตรวจ /api/session เอง) / tanot-data.js (ซิงก์ผ่านหรือโดนปฏิเสธ) บอกผลมา
self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.type !== 'tanot:session') return;
  const port = e.ports && e.ports[0];
  const reply = () => { if (port) port.postMessage({ ok: true }); };
  e.waitUntil(setSessionTrust(!!d.ok).then(reply, reply));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // ข้าม API ภายนอก (Google/CDN ที่ต้อง online เท่านั้น เช่น OAuth/Drive)
  if (url.origin !== location.origin) {
    // แคช CDN แบบ cache-first เฉพาะไฟล์สคริปต์/ฟอนต์ที่โหลดซ้ำบ่อย
    const cacheable = /fonts\.g(oogleapis|static)\.com|cdn\.jsdelivr\.net|unpkg\.com|cdn\.tailwindcss\.com/.test(url.host);
    if (!cacheable) return;
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  // เนื้อหากฎหมาย/วิศวกรรม (เฉพาะ GET /api/files?id=…&law=1 หรือ &eng=1 ที่เป็น gzip จริง) — ออฟไลน์ใช้ได้ · ไม่ ok/ไม่ใช่ gzip = ผ่านไปเครือข่ายตามปกติ ไม่แคช
  if (url.pathname === '/api/files' && (url.searchParams.get('law') === '1' || url.searchParams.get('eng') === '1') && req.method === 'GET') {
    e.respondWith(caches.open(url.searchParams.get('eng') === '1' ? ENG_CACHE : LAW_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic' && /^application\/gzip/.test(res.headers.get('Content-Type') || '')) e.waitUntil(c.put(req, res.clone()));
      return res;
    }))));
    return;
  }

  // ภาพประกอบคำศัพท์ (เฉพาะ GET /api/files?id=…&lp=1 ที่เป็นรูปจริง) — ออฟไลน์ใช้ได้ · ไม่ใช่รูป/ไม่ ok = ผ่านไปเครือข่ายตามปกติ ไม่แคช
  if (url.pathname === '/api/files' && url.searchParams.get('lp') === '1' && req.method === 'GET') {
    e.respondWith(caches.open(LP_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic' && /^image\//.test(res.headers.get('Content-Type') || '')) e.waitUntil(c.put(req, res.clone()));
      return res;
    }))));
    return;
  }

  // ภาพพื้นหลังของผู้ใช้ (เฉพาะ GET /api/files?id=…&bg=1 ที่เป็นรูปจริง) — ออฟไลน์ใช้ได้ · ไม่ใช่รูป/ไม่ ok = ผ่านไปเครือข่ายตามปกติ ไม่แคช
  if (url.pathname === '/api/files' && url.searchParams.get('bg') === '1' && req.method === 'GET') {
    e.respondWith(caches.open(BGC_CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic' && /^image\//.test(res.headers.get('Content-Type') || '')) e.waitUntil(c.put(req, res.clone()));
      return res;
    }))));
    return;
  }

  // API (Pages Functions) และหน้าล็อกอินของ Cloudflare Access ต้องไปถึงเครือข่ายเสมอ ห้ามแคช
  // (รวม /api/hf/ — ไฟล์โมเดลของ Tanotfin หลายร้อย MB: transformers.js เก็บสำเนาใน 'transformers-cache' เอง ห้ามลงแคชหลัก)
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/cdn-cgi/')) return;

  // ลิงก์ "เข้าสู่ระบบใหม่" จากแถบเซสชันหมดอายุ / ทางเลี่ยงของ session-guard.js — ปล่อยให้เบราว์เซอร์ตาม redirect เอง
  if (req.mode === 'navigate' && (url.searchParams.has(RELOGIN_PARAM) || url.searchParams.has(BYPASS_PARAM))) return;

  if (url.pathname.indexOf('/assets/backgrounds/') !== -1) {
    e.respondWith(caches.open(BG_CACHE).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })));
    return;
  }

  if (url.pathname.indexOf('/vendor/phaser/') !== -1 || url.pathname.indexOf('/assets/rpg/') !== -1 || url.pathname.indexOf('/assets/games/') !== -1 || url.pathname.indexOf('/assets/music/') !== -1 || url.pathname.indexOf('/assets/cooking/') !== -1) {
    e.respondWith(caches.open(RPG_CACHE).then((c) => c.match(req).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })));
    return;
  }

  // vendor/craft/<lib>-<รุ่น>/* → CRAFT_CACHE (manifest.json ใช้ทาง network-first เดียวกับ HTML ด้านล่าง)
  if (url.pathname.indexOf(CRAFT_DIR) !== -1 && !url.pathname.endsWith('/manifest.json')) {
    const reload = req.cache === 'reload' || req.cache === 'no-cache';
    e.respondWith(caches.open(CRAFT_CACHE).then((c) => (reload ? Promise.resolve(undefined) : c.match(req)).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') e.waitUntil(c.put(req, res.clone()));
      return res;
    }))));
    return;
  }

  // lang-packs/index.json · law-packs/index.json ชี้ไปไฟล์ชุดรุ่นล่าสุด (ชื่อไฟล์มี hash → ไฟล์ชุด cache-first ตอนใช้ ไม่ precache) — ต้องได้ของสดเมื่อออนไลน์ จึงใช้ทางเดียวกับ HTML
  const isHTML = req.mode === 'navigate' || /\.html$/.test(url.pathname) || url.pathname.endsWith('/') || url.pathname.endsWith('/lang-packs/index.json') || url.pathname.endsWith('/law-packs/index.json') || url.pathname.endsWith(CRAFT_DIR + 'manifest.json');
  if (isHTML) {
    // network-first: ออนไลน์ได้ของสด ออฟไลน์ fallback แคช
    e.respondWith(
      fetch(req).then((res) => {
        if (res.type === 'opaqueredirect') return handleRedirectedNavigation(req, res);
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }))
    );
  } else {
    // cache-first: asset in-origin
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});

/* ── Web Push (ROADMAP Phase 3) — ผู้ส่ง: Scheduler Worker / /api/push/test ผ่าน functions/_lib/webpush.js
   payload = JSON { title, body, url (หน้าในเว็บนี้ เช่น 'insurance.html'), tag } ── */
function notifyTarget(url) {
  // เปิดได้เฉพาะหน้าใน scope ของเว็บนี้ — URL นอกโดเมน/รูปแบบแปลกกลับไปหน้าแรก
  const base = self.registration.scope;
  try {
    const u = new URL(url || 'index.html', base);
    if (u.origin === location.origin && u.href.indexOf(base) === 0) return u.href;
  } catch (err) {}
  return new URL('index.html', base).href;
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = String(d.title || 'Tanot');
  const opts = {
    body: String(d.body || ''),
    icon: new URL('icon-192.png', self.registration.scope).href,
    badge: new URL('icon-192.png', self.registration.scope).href,
    data: { url: notifyTarget(d.url) },
    lang: 'th',
  };
  if (d.tag) { opts.tag = String(d.tag); opts.renotify = true; }
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = notifyTarget(e.notification.data && e.notification.data.url);
  const path = new URL(target).pathname.replace(/\.html$/, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    // หน้าเดียวกันเปิดค้างอยู่แล้ว (Pages ตัด .html ออกจาก URL ได้) → พาไป URL เป้าหมาย (hash อาจต่าง) แล้วโฟกัส
    for (const c of list) {
      if (new URL(c.url).pathname.replace(/\.html$/, '') !== path) continue;
      const go = c.url === target || !c.navigate ? Promise.resolve(c) : c.navigate(target).then((n) => n || c, () => c);
      return go.then((w) => (w.focus ? w.focus() : w));
    }
    return self.clients.openWindow(target);
  }));
});

// เบราว์เซอร์ต่ออายุ/เปลี่ยน subscription เอง → แจ้งเซิร์ฟเวอร์ (ยังล็อกอิน Access อยู่ คุกกี้ไปกับคำขอ same-origin)
self.addEventListener('pushsubscriptionchange', (e) => {
  const old = e.oldSubscription;
  const key = old && old.options && old.options.applicationServerKey;
  e.waitUntil((e.newSubscription ? Promise.resolve(e.newSubscription)
    : key ? self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : Promise.resolve(null)
  ).then((sub) => {
    const post = (path, body) => fetch('/api/push/' + path, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return Promise.all([
      sub ? post('subscribe', { subscription: sub.toJSON(), device: 'ต่ออายุอัตโนมัติ' }) : null,
      old && (!sub || old.endpoint !== sub.endpoint) ? post('unsubscribe', { endpoint: old.endpoint }) : null,
    ]);
  }).catch(() => {}));
});
