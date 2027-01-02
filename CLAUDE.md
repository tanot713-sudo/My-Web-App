# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Tanot" (แบรนด์เดิม OME) — a static site (no build step at deploy time, no `package.json`; the only server code is the Cloudflare-only Pages Functions under `functions/api/` — see "Cloudflare Pages backend" below) served from **Cloudflare Pages** (`my-web-app-5w2.pages.dev`, auto-deploys from the repo, behind Cloudflare Access). **GitHub Pages** (`tanot713-sudo.github.io/My-Web-App` — the path is case-sensitive and follows the repo name) is **redirect-only** since 2026-10-02: the `deploy` job in `.github/workflows/deploy-pages.yml` runs `.github/scripts/github-pages-redirect.mjs`, which publishes a stub per `.html` that redirects to the same page on pages.dev, a 404 that redirects any other path, a `sw.js` that unregisters the old service worker, and the real `migrate-export.html` (+ the scripts it loads) because github.io's localStorage can only be read from that origin. Change `TARGET` in that script if the site moves to a custom domain. It's a personal toolbox: study tools (law/business/engineering classrooms), document tools (Word/Excel/PDF split, doc-check), an investment-education hub (12 sub-pages), a text-to-speech/speech-to-text page (one-step text → voice → file; Thai voices Jori/Riko/Nat), a budget tracker, a 3D object sim, etc. Everything is vanilla ES5-leaning JS, no framework, no bundler — files are served as-is. The one exception is the three React pages (`languages`, `classroom-business`, `classroom-engineering`), which have a **local-only, pre-commit** build step (`./build-react.sh`) — see "The 4 React pages" below — nothing about the deploy pipeline itself changes.

## กฎที่ใช้ทุกงาน (สรุป — รายละเอียดเต็มอยู่ใน `docs/rules/`)

- **ไม่มี secret/hash ในไฟล์ใดของ repo** (repo เป็น public): `ANTHROPIC_API_KEY`, `OCR_PIN`, `VAPID_PRIVATE_KEY`, `HF_TOKEN` อยู่ใน dashboard เท่านั้น · **ห้ามมี `package.json` ที่ root** (Pages จะรัน npm install) — ของเทสต์/เครื่องมืออยู่ใน `tests/package.json`
- **bump `CACHE` ใน `sw.js`** ทุกครั้งที่เพิ่ม/แก้ไฟล์ JS/HTML ที่ cache-first (และเพิ่มไฟล์ใหม่ที่ต้องออฟไลน์ใน `PRECACHE`) ไม่งั้นผู้ใช้เดิมได้โค้ดเก่าตลอด
- **คีย์ storage ใหม่ทุกตัวต้องมีกฎใน `data-registry.js`** (`sync`/`local`/`cache`, วางเหนือ `{prefix:'tanot:'}`) · คีย์ที่ถือ API key = `local` · อ่านข้อมูลข้ามหน้าด้วย `TanotData.read/raw/readIdb/onChange` ห้าม `localStorage.getItem` ตรงๆ ในหน้าที่ไม่ได้เป็นเจ้าของคีย์ · ห้ามเปลี่ยนชื่อ/รูปแบบคีย์เดิม
- **no-explainer**: ห้ามใส่ข้อความอธิบายการใช้งาน/subtitle/disclaimer/hint ถาวรในหน้าใดๆ เว้นแต่เจ้าของสั่งในข้อความนั้น (รายละเอียดในหัวข้อ "Per-tool pages")
- **i18n**: ทุกข้อความ UI มีไทย/อังกฤษ ผ่าน `i18n.js` (`OME_I18N`/`OME_LANG`) — ห้ามเขียนระบบสลับภาษาของตัวเอง · เนื้อหาบทเรียน/ข้อมูลผู้ใช้ = `data-i18n-skip`
- **ธีม**: สี/ฟอนต์/ระยะแก้ที่ token (`theme.css`/`theme-boot.js`) เท่านั้น ห้ามฮาร์ดโค้ดสีรายหน้า (`theme-guards` จะ ratchet) · ห้ามอ่าน/เขียน `ome:theme|accent|style|font|bg` นอก `theme-boot.js` · ใช้คอมโพเนนต์กลาง (`.btn/.card/.tabs/...`) · **ออกแบบ UI ตามวิจารณญาณของตัวเอง** — skill `tanot-design` เป็นตัวช่วยอ้างอิง ไม่ใช่หลักและไม่บังคับโหลด (เจ้าของสั่ง 2027-01-01; มีผลเหนือข้อความใน skill อื่นที่บังคับให้โหลด) · หน้าที่เจ้าของเลือกแบบเองมีไฟล์ธีมของหน้าได้ (แบบ `biz-theme.css`) พร้อม guard ให้ใช้ได้หน้าเดียว · รายละเอียดทั้งหมด: `docs/rules/shell-theme.md`
- **ลำดับ `<head>` ของทุกหน้า**: `theme-boot.js` → `data-registry.js` → `tanot-data.js` → `i18n.js` (หลัง tanot-data), `shell.js defer` (บังคับโดย `repo-guards.mjs`)
- **โมเดลของ `Tanotfin/*` (Hugging Face private) โหลดผ่าน `/api/hf/` เท่านั้น** — ทุกจุดที่โหลด transformers.js ต้องเรียก `TanotMediaModels.useHfProxy(env)` · ห้ามเพิ่มทางถอยไปเสียง/โมเดลอื่นเงียบๆ · ห้ามชื่อ repo ของ Tanotfin ใน `credits.html` · รายละเอียด: `docs/rules/tts-asr.md`
- **3 หน้า React** (`languages`, `classroom-business`, `classroom-engineering` — หน้าร่างกฎหมาย `legal` ถูกรวมเป็นแม่แบบกฎหมายของ `word-pro.html` แล้ว 2026-12): แก้ `.jsx`/`.html` แล้วต้องรัน `./build-react.sh` และ commit `*.compiled.js` + `react-pages.css` ด้วยกัน · รายละเอียด: `docs/rules/react-pages.md`
- **workflow YAML**: ชื่อขั้นตอน `name:` ห้ามมี `: ` · ลง `credits.html` เฉพาะของที่ license/ข้อกำหนด**บังคับ**ให้แสดงที่มา หรือเจ้าของสั่ง (ดู "Licensing / attribution")
- **Skills ไม่เก็บใน repo** (อยู่ในบัญชี Claude ของเจ้าของ; `.claude/skills/` ถูก gitignore ห้าม commit skill) · ลำดับความสำคัญ: คำสั่งผู้ใช้ > กฎของเว็บ (CLAUDE.md + `docs/rules/`, `tanot-pr-review`) > skill อื่นทั้งหมด รวม `tanot-design` · ตอบเป็นภาษาไทยเสมอ · เริ่มทุก session ด้วย skill `tanot-session` · กฎเต็มของ skill (รวมวิธีรับ skill ภายนอก): `docs/rules/skills.md`
- **ข้อมูลผู้ใช้ห้ามหาย**: ไม่ลบ/เปลี่ยนชื่อคีย์เดิม, ข้อมูลตัวบทกฎหมายห้ามย่อ, การนำเข้า/กู้คืนต้องสำรองของเดิมก่อนทับ (ดู "Data layer / sync")

## กฎรายฟีเจอร์ — แตะส่วนนี้ ต้องอ่านไฟล์นี้ก่อน

CLAUDE.md นี้เป็นแกนกลาง ส่วนที่เหลือถูกย้าย (ทุกตัวอักษรเดิม) ไปไว้ใน `docs/rules/` — **ก่อนแก้ไฟล์ในแถวไหน ให้อ่านไฟล์กฎของแถวนั้นก่อน** (เนื้อหามีกฎที่พังง่าย/ข้อตัดสินของเจ้าของ/คีย์ storage/พอร์ตเทสต์ที่ไม่มีที่อื่น)

| ถ้าแตะ | อ่านก่อน |
|---|---|
| `theme.css`, `theme-boot.js`, `shell.js`, `i18n.js`, `palette*.js`, `quick-add.js`, `index.html/js`, `home-calc.js`, `area.html`, `bg-custom.js`, `icons.svg`, `chart-theme.js`, เมนู `MENU`, ภาพพื้นหลัง | `docs/rules/shell-theme.md` |
| รายการ spec ของ `tests/`, เพิ่ม/แก้เทสต์, `theme-audit`, visual baseline | `docs/rules/tests.md` |
| `*.jsx`, `*.compiled.js`, `react-pages.css`, `build-react.sh` | `docs/rules/react-pages.md` |
| `languages.*`, `lang-*.js`, `lang-packs/`, `lang-pics.js`, `lang-tts.js` | `docs/rules/languages.md` |
| `invest*.html/js`, `invest-calc.js`, `invest-core.js` | `docs/rules/invest.md` |
| `functions/api/ai/*`, `ai-client.js`, `ai-chat-widget.js`, `sem-*.js`, ค้นความหมาย | `docs/rules/cloud-ai.md` |
| `tanot-push.js`, `notifications.html`, `functions/api/push/*`, `workers/scheduler/`, `*reminders*` | `docs/rules/push-reminders.md` |
| `learn-core.js`, `fsrs.js`, `review.html/js`, `classroom-business.*`, `biz-content.js`, `biz-labs.js`, `biz-theme.css` | `docs/rules/learning.md` |
| `coding.*`, `py-runner-worker.js` | `docs/rules/coding.md` |
| `classroom-law.*`, `law-*.js`, `law-packs/` | `docs/rules/law.md` |
| `classroom-engineering.*`, `eng-content.js`, `eng-sims.*`, `eng-bench.js`, `eng-work.js`, `eng-figs.js`, `eng-3d.js`, `eng-theme.css`, `tools/eng-content/`, `assets/eng/`, `tools/eng-models/` | `docs/rules/engineering.md` |
| `maintenance.*`, `mnt-*.js` | `docs/rules/maintenance.md` |
| `health.*` | `docs/rules/health.md` |
| `receipts.*` | `docs/rules/receipts.md` |
| `compare.*`, `xlsx-recalc*` | `docs/rules/compare-xlsx.md` |
| `vendor/craft/`, `craft-*.js`, `pdf-pro.*`, `cad-pro.*`, `word-pro.*`, `excel-pro.*`, `tools/wasm/` | `docs/rules/craft.md` |
| `run.html`, `est-calc.js`, `est-view.*`, `est-map.js`, `est-show.*`, `tool/est-cost/*`, `tool/tools.json` (ประเมินราคา) | `docs/rules/estimate.md` |
| `slides.*` | `docs/rules/slides.md` |
| `cooking*.js/html`, `cook-*.js`, `cook-theme.css`, `assets/cooking/`, `tools/cooking-art/` | `docs/rules/cooking.md` |
| `books.*`, `lecture*.js/html` | `docs/rules/books-lecture.md` |
| `car.*`, `appointments.*`, `appt-calc.js`, `ics-calc.js` | `docs/rules/car-appointments.md` |
| `text-to-speech.*`, `rec-*.js`, `tts-*.js`, `asr-*.js`, `media-*.js`, `audio-*.js` (รวม `audio-edit*.js` แต่งเสียง), `functions/api/hf/`, `functions/_lib/hf.js` | `docs/rules/tts-asr.md` |
| `ocr-*.js`, `file-reader.js`, `functions/api/ocr.js`, `doc-check*.js`, PaddleOCR | `docs/rules/ocr.md` |
| `rpg.html`, `rpg-*.js`, `vendor/phaser/`, `assets/rpg/`, `tools/rpg-models/` | `docs/rules/rpg.md` |
| `codespace*.html/js`, `tools/codespace/` (เกมเขียนโค้ด) | `docs/rules/codespace.md` |
| `music.html`, `music-*.js`, `tools/music/` (เกมเรียนดนตรี) | `docs/rules/music.md` |
| `typing.*`, `typing-*.js`, `tools/typing/` (เกมสอนพิมพ์) | `docs/rules/typing.md` |
| `games.html/js`, `game-theme.css`, `game-scene.js`, `assets/games/`, ไตเติลของ `rpg.html` | `docs/rules/games.md` |
| `functions/api/*`, `functions/_lib/*`, `sw.js`, `session-guard.js`, `wrangler.toml`, การดึงราคา/ข่าวสด | `docs/rules/cloud-backend.md` |
| `data-registry.js`, `tanot-data.js`, `functions/api/sync.js`, `migrate*.html/js`, `data.html/js`, `drive-backup.js`, `insurance.*` | `docs/rules/data-sync.md` |
| `electrical*.js/html`, `tax*.js/html`, `tax-theme.css`, `tax-rules/` | `docs/rules/calc-pages.md` |
| `report-dashboard.*`, `sim-objects.js` | `docs/rules/other-tools.md` |
| `sports.*`, `sport-*.js`, `sports-data.js`, `assets/sports/`, `tools/sports/` | `docs/rules/sports.md` |
| สร้าง/แก้/รับ skill | `docs/rules/skills.md` |

## Commands

There is no deploy-time build — this is plain HTML/CSS/JS served directly. CI (`.github/workflows/deploy-pages.yml`): PR = `check` (`node --check`) + `guards` + `functional` (ทุก `tests/*.spec.js` แบ่ง 4 เครื่อง — spec ใหม่เข้า CI เอง ไม่ต้องแก้ workflow) + `word` (`word-pro.spec.js` รันทีละตัว 3 เครื่อง) + `audit` (`*-audit.spec.js` ยกเว้น `final-audit` ที่ช้ามาก — รันเฉพาะกลางคืน; แก้ languages/sim-objects ให้รันเองก่อนเปิด PR) + `visual` + `theme` (PR ตรวจเฉพาะหน้าที่ดิฟฟ์กระทบ เลือกโดย `tests/affected-pages.js`; ไฟล์กลาง/ไม่แน่ใจ = ครบทุกหน้า), สรุปผลที่ job `tests` · push เข้า `main` = `check` + `guards` แล้ว deploy (ไม่รันเทสต์ซ้ำ) · ทุกคืน 02:17 เวลาไทย = ชุดเต็มบน `main`. spec ที่เรียก `/__reset` ต้องมีพอร์ตของตัวเองใน `playwright.config.js` เพราะทุกไฟล์รันพร้อมกัน.

- **Test suite** (`tests/`, own `package.json` — never at root): `cd tests && npm ci && npx playwright install chromium`, แล้ว `node repo-guards.mjs` (ต้องผ่านก่อนเปิด PR — ตรวจ bump `CACHE`, PRECACHE, ไฟล์ ≤ 25 MiB, ลำดับ script ของทุกหน้า, ratchet ธีม, `*.compiled.js` ตรง `.jsx`, `credits.html` ฯลฯ; base ref ผ่าน `GUARD_BASE` ค่าเริ่มต้น `origin/main`) และ `npx playwright test <spec>` ของส่วนที่แก้. **รายการ spec ทั้งหมด + สิ่งที่แต่ละตัวตรวจ + พอร์ต/ข้อควรระวัง อยู่ที่ `docs/rules/tests.md`** — อ่านก่อนเลือก/เพิ่ม spec. ทุก spec ในแถวรายฟีเจอร์ของตารางด้านล่างอยู่ในไฟล์กฎของฟีเจอร์นั้นด้วย. Visual baseline: `npm run test:update` เท่านั้น (หรือ label `update-snapshots` ที่ PR). ค่า baseline ธีม: `THEME_AUDIT_UPDATE=1` + `node theme-guards.mjs --update` หลังปรับปรุงหน้า (ดู skill `tanot-design`).
- **Syntax-check a JS file before committing**: `node --check path/to/file.js`
- **Local server for manual/Playwright testing**: `python3 -m http.server <port>` from the repo root, then open `http://localhost:<port>/<page>.html`
- **Testing is done ad hoc with Playwright** (browser automation), not an installed test suite — write a throwaway script under a scratch dir, seed `localStorage` with synthetic data for anything that would otherwise hit the network (most pages have a "demo data" fallback specifically to make this possible without real network access), screenshot at a few widths (~390/760/1100px) in both themes, and check for zero console/page errors.
- **ชื่อขั้นตอน (`name:`) ใน `.github/workflows/*.yml` ห้ามมี `: ` (โคลอนตามด้วยเว้นวรรค)** — YAML จะอ่านไม่ออกและ CI ไม่รันเลย (ไม่มี error ให้เห็นนอกจากไม่มี workflow run) · ใช้ ` — ` หรือ `,` แทน · ก่อน commit ทุกครั้งที่แตะ workflow ให้รัน `python3 -c "import yaml;yaml.safe_load(open('.github/workflows/deploy-pages.yml'))"` (ทุกไฟล์ที่แก้)
- **Deploy verification**: after pushing to `main`, check the `deploy-pages.yml` workflow run for that commit's SHA via GitHub Actions (list workflow runs filtered to `event: workflow_dispatch` or `push`). Concurrency: the workflow runs in `ci-pr-<n>` per PR (a new push cancels that PR's older run) or `ci-<ref>` for push/dispatch, so PRs never cancel each other or a queued deploy; only the `deploy` job sits in the `pages` group with `cancel-in-progress: false` — a stuck/`waiting` deploy (e.g. blocked on an environment protection rule) will silently queue-block every subsequent deploy until it's cancelled.

## Architecture

### Service worker / cache versioning (`sw.js`)
Network-first for HTML, cache-first for other same-origin assets; also handles Web Push. `PRECACHE` lists every file that must work offline. **Whenever you add or change a cache-first JS/HTML file, bump the `CACHE` const (`ome-vNNN`)** or returning users keep stale code indefinitely — the most common way a "fix" silently fails to ship. `activate` deletes only known-obsolete caches of ours, so model/wasm caches survive a bump. Heavy vendored libraries stay out of `PRECACHE` (lazy-cached). Full rules (background cache, `OBSOLETE_CACHE_PREFIXES`, Access session flow): `docs/rules/cloud-backend.md`.

### Per-tool pages
Each tool is a `<name>.html` + `<name>.js` pair (occasionally split further). There's no router or shared app shell beyond the nav — navigation between tools is a plain page load. Calculator pages split formulas into a DOM-free UMD `*-calc.js` (tested directly, known-answer test per formula, units + source in the comment); yearly tax numbers live only in `tax-rules/<ปี พ.ศ.>.json`, never in JS — `docs/rules/calc-pages.md`. Investment tools: `docs/rules/invest.md`.

Common conventions across tool pages:
- **localStorage namespacing**: everything is prefixed `tanot:<feature>:<key>` (e.g. `tanot:invest:thstock`, `tanot:tts:gcloudkey`). Check for existing keys before picking a new one — collisions between two tools sharing a prefix have caused real bugs before.
- **Live values (prices, FX, news)**: only through the site's own `/api/proxy?url=` (`functions/api/proxy.js`, `ALLOWED_HOSTS`; invest pages via `InvestCore.fetchText`). **No public CORS proxies anywhere.** Every fetch has a timestamped `localStorage` cache fallback and a manual-entry fallback, and never renders a hard error state. Details: `docs/rules/cloud-backend.md`.
- **Google Drive**: there is no per-page `DriveSync` any more (the invest family, `languages`, `legal`, `classroom-law/business/engineering` all had theirs removed; 2026-11) — D1 sync (`tanot-data.js`) + `drive-backup.js` (one daily whole-site snapshot, the only Google Identity user besides `run.html`'s own estimate-file history) cover it. Old `*:driveConnected` keys (`tanot:barprep:driveConnected` etc.) and their `data-registry.js` rule stay in place, unused; never delete user data. Do not add a new page-level Drive sync.
- **Firebase is gone** (budget data lives in D1 via `tanot-data.js`): `firebase-sync.js`, `ai-summary-cache.js` and `vendor/firebase` were deleted 2026-10-02. `database.rules.json` at the root is a leftover mirror of the Firebase Console rules (project `tanot-budget`) kept for history only — never touch the `tanot-budget*` data or `budget:*` keys.
- **Risk/finance tools carry real disclaimers** — these are educational calculators, not financial advice, and the copy says so explicitly. Preserve that framing when extending them.
- **No explainer clutter in the UI — absolute rule, not a default, applies to every page in this repo.** Never add a "เรียนรู้"/"Learn" card, a subtitle under the `<h1>`, a disclaimer paragraph, a hint/caption next to a control, a shortcut/gesture cheat-sheet, a walkthrough or any "how this works" text **unless the user explicitly asks for it in that message** — not even shortened, not even if it seems helpful. If you see such text on a page you are touching for any reason, remove it. When in doubt, delete the sentence rather than trim it. Allowed: feedback that exists only because of the current state (active multi-click prompt, validation error, empty state, live warning) and cards that carry live data. A risk disclaimer the user asked for = one short line. History and exact examples: `docs/rules/no-explainer.md`.

### Cloudflare Pages backend (`wrangler.toml`, `functions/api/*`, `migrations/*`)
The Cloudflare Pages deploy (not GitHub Pages) has server code: **Pages Functions** under `functions/api/` (only `/api/*` invokes them; everything else stays static). `wrangler.toml` at the root is the source of truth for Pages config — once it exists Cloudflare **ignores** the bindings and plain-text vars set in the dashboard, so `OWNER_EMAIL` / `ACCESS_AUD` / `TEAM_DOMAIN` live in its `[vars]`, plus bindings `DB` (D1 `tanot-db`), `FILES` (R2 `tanot-files`), `AI` (Workers AI). **Secrets (`ANTHROPIC_API_KEY`, `OCR_PIN`, `VAPID_PRIVATE_KEY`, `HF_TOKEN`) stay dashboard-only — never put a secret (or a hash of one) in `wrangler.toml` or any file; the repo is public.** **Never add a root `package.json`** (Pages would run `npm install` on every build) — which is also why Functions call the Anthropic API with plain `fetch` rather than the SDK.
- **Auth**: Cloudflare Access (Zero Trust, owner's email only) guards the whole `my-web-app-5w2.pages.dev` domain. `functions/api/_middleware.js` re-verifies the Access JWT on every `/api/*` request (signature via `https://<TEAM_DOMAIN>/cdn-cgi/access/certs`, `aud`, `iss`, expiry, email == `OWNER_EMAIL`) and fails closed, so paid endpoints don't depend solely on dashboard config. There are no client-side passwords for paid features any more.
- **Endpoints** (`functions/api/`): `proxy`, `ai/*`, `asr`, `ocr`, `files`, `hf/*`, `session`, `push/*`, `sync`. Each one's validation, limits and quota rules are in `docs/rules/cloud-backend.md` — **read it before touching any Function**. Keep the OCR prompt verbatim (it must not fix typos).
- **Pages-only features**: `/api/*` doesn't exist on GitHub Pages, so client code gates cloud features on `/\.pages\.dev$/.test(location.hostname)` and hides the option elsewhere (see `doc-check.js`, `text-to-speech.js`).
- **`sw.js` + Access**: never cache/intercept `/api/` or `/cdn-cgi/` (two listed exceptions for images); only cache `ok` + `basic` HTML. The expired-session flow (`opaqueredirect`, `/api/session`, `session-guard.js`, `?relogin`/`?swnet`) is easy to loop or to log the owner out — read `docs/rules/cloud-backend.md` before changing it. Tests: `tests/session-layout.spec.js`. Manifest links use `crossorigin="use-credentials"`.
- **D1 schema**: `migrations/0001_init.sql` (idempotent `IF NOT EXISTS`, pasted into the D1 console by the owner) + `0002_push.sql` (`reminders.kind`) + `0003_ocr_pin.sql` (`ocr_pin_attempts`/`ocr_pin_lock` — กันเดา `OCR_PIN`, เก็บแค่เวลา ไม่เก็บรหัส). Add schema changes as new numbered files; never edit an applied migration — and tell the owner to run the new file in the D1 console (nothing applies migrations automatically). `tests/sync-server.mjs` runs every file in `migrations/` in order.

### Data layer / sync (ROADMAP Phase 1: `data-registry.js`, `tanot-data.js`, `functions/api/sync.js`)
Every page loads `<script src="data-registry.js"></script><script src="tanot-data.js"></script>` right after `theme-boot.js` in `<head>`, not deferred (enforced by `tests/repo-guards.mjs`). Page data stays where it always was (localStorage / the page's own IndexedDB); `tanot-data.js` patches `Storage.prototype` and `IDBObjectStore.prototype` to track changes and syncs diffs with D1 `docs` via `GET/POST /api/sync` (last-write-wins per doc, max 40 docs per POST). It is **inert everywhere except `*.pages.dev`** (tests enable it with `window.TANOT_SYNC = { enabled: true }`).
- **New storage key** = a rule in `data-registry.js` (`sync` with mode `blob`/`list`/`map`, `local`, `cache`); anything holding an API key = `local`; never sync an `autoIncrement` IndexedDB store.
- **Data must never be lost** — 3-way merge at `setItem`, `history` copies, no tombstones on mass deletion, imports that write only after a confirmed press and a backup: read `docs/rules/data-sync.md` before touching `tanot-data.js`, `data-registry.js`, `sync.js`, `migrate*`, `data.html` or `drive-backup.js`.
- The dirty queue (`tanot-sync:dirty`) is shared by all tabs: always read-modify-write it, never cache it in memory.
- Reading another page's data: `TanotData.read/raw/readIdb/onChange`, not `localStorage.getItem`.
- Insurance math and tax-deduction caps come from `insurance-calc.js` only; deleting a policy/file must also `DELETE` it in R2.

## Response style

When you finish a task in this repo, **do not close with a heavy formatted summary** — no `## สรุป...` heading, no bold-labeled bullet recap of everything you touched. The user said explicitly (Sept 2026) not to do this going forward. Just say plainly, in a line or two of plain text, what changed and that it's deployed; if there's something the user actually needs to decide or check, say that directly instead of wrapping it in a report structure. This applies to routine "I made the changes, tested them, shipped them" replies — it doesn't forbid genuinely explaining something complicated when asked, or answering a question that requires structure to answer clearly.

## Licensing / attribution

`credits.html` lists third-party material whose license or terms **require** attribution or a license notice (MIT, Apache-2.0, OFL, CC BY, an API that asks for a link back, …). **Owner's rule (2026-12-30): if the license/terms do not require credit, do not add one unless the owner asks** — e.g. images the owner generates with a paid Gemini plan get no entry.

- Read the actual license/terms before deciding; when attribution is required, the entry is still mandatory. If the terms cannot be found or are unclear, ask the owner instead of guessing.
- Entries already in `credits.html` stay unless the owner asks to remove them, and `tests/repo-guards.mjs` still checks CDN/vendor libraries against it.
