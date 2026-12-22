#!/usr/bin/env bash
# build โปรแกรมเอกสารแบบเต็ม → vendor/craft/wordcraft-app-<commit 7 ตัว><CRAFT_SUFFIX>/ + ลงทะเบียน libs["wordcraft-app"] ใน vendor/craft/manifest.json
# หน้า word-pro.html โหลดผ่าน craft-app.js (แม่แบบเดียวกับ pdf-pro / cad-pro — tools/wasm/cadcraft-app/build.sh)
#
# ซอร์ส (ล็อก commit ทั้งหมด):
#   - storytold/wordcraft v0.18.1 (MIT OR Apache-2.0) — ตัวแอป + ตัวรันเว็บ apps/wordcraft-web
#   - craft-fonts (UI + Noto Sans Thai, OFL) · craft-i18n (คำแปลไทยส่วนกลาง + พจนานุกรมตัวสะกดอังกฤษ — เอาเฉพาะ locales/th, language-data/en-*)
# patches/ (ใช้ตามลำดับ แล้วค่อย rebrand.mjs):
#   0001-thai-desktop.patch.gz  รุ่นไทยของโปรแกรมในคอมของเจ้าของ (E:\TanotPDF\wordcraft 9c666bd): เมนูไทยครบ locales/th/wordcraft.tsv,
#        ฟอนต์ไทยในเอกสาร (Sarabun/Noto Serif Thai/IBM Plex Sans Thai — OFL), ตัดคำไทย, กระจายบรรทัดแบบไทย, วันที่/เลขไทย, ตารางรูป,
#        กราฟ 3 มิติ, เลื่อนเร็ว — ไม่รวมตัวช่วยที่รันได้เฉพาะในคอม (เปิด PDF, ถอดเสียง, เสียงอ่าน), เทสต์, เอกสาร
#   0002-web.patch.gz  ของเว็บนี้: ตรายางราชการ + แม่แบบบันทึกข้อความ/หนังสือภายนอก (จาก KhianKrub ของ Chanon Sarasuk),
#        Google Drive ในหน้าเปิด/บันทึก (crates/krub-drive + OAuth client ของเว็บนี้, scope drive.file, ≤ 200 MB), ปุ่มเสียงในแท็บตรวจทาน
#        (ส่ง wordcraft:tool ให้หน้า), ซ่อนของที่ใช้บนเว็บไม่ได้, profile web, About ไม่มีลิงก์ชุมชน + คำแปลไทยของส่วนที่เพิ่ม
#   0003-builtin-styles.patch.gz  = E:\TanotPDF\wordcraft d43871c1 (เฉพาะ crates/): สไตล์มาตรฐานที่ไฟล์ไม่มี (Heading 1-3, สไตล์ตาราง/ตัวอักษร)
#        ถูกเติมเข้าไฟล์ก่อนใช้ — เดิมไฟล์ที่ไม่เคยใช้หัวเรื่องขึ้น "no style Heading1" / แทรกสเปรดชีตขึ้น "no table style GridTable1Light"
#   0004-legal-templates.patch.gz  ของเว็บนี้ (เจ้าของสั่ง 2026-12-19): ร่างกฎหมาย 7 แบบของหน้า legal.html เดิม เป็นแม่แบบในตัวแอป
#        หมวด "กฎหมาย" (Legal templates) ในหน้าแรกและหน้า "แม่แบบเพิ่มเติม" (file.new {template: "legal-<ชนิด>"})
#        crates/engine/templates/legal-*.docx สร้างจาก word-pro-legal.js (TanotWordLegal.toDocx — ข้อความครบทุกตัวอักษร + checklist)
#   0005-phone-table.patch.gz  แถบปุ่มมือถือ (ribbon/phone.rs) ของแท็บออกแบบตาราง/เค้าโครงตาราง: ไม่กางริบบอนเต็ม — เมนูกริดสไตล์ตาราง + เมนู
#        ตัวเลือกสไตล์/เส้นขอบ, แรเงา · เลือก/แทรก/ลบ(เมนู)/ผสาน/แยก/ปรับพอดี(เมนู)/กระจาย/จัดแนวเซลล์(เมนู)/หัวตารางซ้ำ/เรียง/เส้นตาราง/คุณสมบัติ
#   สร้างใหม่จากโฟลเดอร์ที่แก้แล้ว: git diff --no-textconv --binary <commit ก่อนหน้า> | gzip -9n  (ไม่มี --no-textconv = Git บน Windows แปลง .docx เป็นข้อความ)
#   rebrand.mjs: ชื่อแบรนด์ในข้อความ → ชื่อกลาง (ยกเว้นบรรทัดที่มาใน About) · ไอคอนแอปถูกแทนด้วยไอคอนของเว็บนี้
#   build ล้มถ้า wasm/glue ยังมีชื่อแบรนด์ (brand-check.mjs)
# ต้องมี: rustup (+ wasm32), git, node, wasm-bindgen-cli ตาม Cargo.lock · ไม่บังคับ: wasm-opt (binaryen) — WASM_OPT=<path>
# ขนาด: profile "web" (opt-level z, fat LTO, codegen-units 1; crate ที่วาดหน้าเป็น 3) + SIMD 128 บิต (Safari/iOS 16.4+) + ตัด name section
# หลัง build: bump CACHE ใน sw.js + tests/word-pro.spec.js
set -euo pipefail

REV=678f9473d8f488d33a923442730972308e4bd948        # storytold/wordcraft v0.18.1
FONTS_REV=b076417b5880bd4154bd22f00695b1d28c6bea83  # storytold/craft-fonts (ฟอนต์ที่ repo ต้นทางใช้ build รุ่นนี้)
I18N_REV=e56d26244bbac099bfd42e23fb12f78a4be418a7   # storytold/craft-i18n = craft-i18n.rev ของ REV (ตรวจด้านล่าง)
RUST=1.100.0

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
shared="$here/../pdfcraft-app"
work="$here/target"
src="$work/src/wordcraft"
fonts="$work/src/craft-fonts"
i18n="$work/src/craft-i18n"
SUFFIX="${CRAFT_SUFFIX-}"
out="$root/vendor/craft/wordcraft-app-${REV:0:7}$SUFFIX"
mkdir -p "$work/src"

# sparse = โฟลเดอร์ที่ต้องการ (ว่าง = ทั้ง repo) · ไฟล์เป็น LF เสมอให้ patch ตรงทุกเครื่อง
fetch() { # <url> <dir> <rev> [sparse dirs…]
  local url="$1" dir="$2" rev="$3"; shift 3
  [ -d "$dir/.git" ] || git init -q "$dir"
  git -C "$dir" config core.autocrlf false
  git -C "$dir" config core.eol lf
  if [ "$#" -gt 0 ]; then git -C "$dir" sparse-checkout set --cone "$@"; fi
  git -C "$dir" cat-file -e "$rev^{commit}" 2>/dev/null || git -C "$dir" fetch -q --depth 1 --filter=blob:none "$url" "$rev" # มีในเครื่องแล้ว = ไม่ใช้เน็ต
  git -C "$dir" checkout -q --force "$rev"
  git -C "$dir" clean -qfdx
  [ "$(git -C "$dir" rev-parse HEAD)" = "$rev" ] || { echo "$dir ไม่ใช่ $rev" >&2; exit 1; }
}

# ── ซอร์ส ───────────────────────────────────────────────────────────────────────────────────────
fetch https://github.com/storytold/wordcraft "$src" "$REV"
fetch https://github.com/storytold/craft-fonts "$fonts" "$FONTS_REV"
fetch https://github.com/storytold/craft-i18n "$i18n" "$I18N_REV" locales/th language-data/en-us language-data/en-gb language-data/en-ca language-data/en-au language-data/ru
[ "$(tr -d '[:space:]' < "$src/craft-i18n.rev")" = "$I18N_REV" ] || { echo "I18N_REV ไม่ตรงกับ craft-i18n.rev ของ $REV" >&2; exit 1; }
gunzip -c "$here/patches/0001-thai-desktop.patch.gz" | git -C "$src" apply --whitespace=nowarn
gunzip -c "$here/patches/0002-web.patch.gz" | git -C "$src" apply --whitespace=nowarn
gunzip -c "$here/patches/0003-builtin-styles.patch.gz" | git -C "$src" apply --whitespace=nowarn
gunzip -c "$here/patches/0004-legal-templates.patch.gz" | git -C "$src" apply --whitespace=nowarn
gunzip -c "$here/patches/0005-phone-table.patch.gz" | git -C "$src" apply --whitespace=nowarn
node "$here/rebrand.mjs" "$src" "$i18n"
cp "$root/apple-touch-icon.png" "$src/assets/app-icon/hicolor/128x128/apps/ai.storyteller.wordcraft.png"

# ── build ───────────────────────────────────────────────────────────────────────────────────────
if [ "$(rustc --version | awk '{ print $2 }')" = "$RUST" ]; then tc=""; else
  rustup toolchain install "$RUST" --profile minimal --target wasm32-unknown-unknown >/dev/null; tc="+$RUST"; fi
wbg="$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"/, ""); print; exit }' "$src/Cargo.lock")"
command -v wasm-bindgen >/dev/null || { echo "ไม่พบ wasm-bindgen — cargo install wasm-bindgen-cli --version $wbg --locked" >&2; exit 1; }
have="$(wasm-bindgen --version | awk '{ print $2 }')"
[ "$have" = "$wbg" ] || { echo "wasm-bindgen $have ไม่ตรงกับ Cargo.lock ($wbg)" >&2; exit 1; }

cargo_home="${CARGO_HOME:-$HOME/.cargo}"
export CARGO_TARGET_DIR="$work/cargo"
export CRAFT_FONTS_DIR="$fonts" CRAFT_FONTS_REQUIRED=1 CRAFT_I18N_DIR="$i18n" CRAFT_I18N_REQUIRED=1 CRAFT_PROOF_EMBED=en
export SOURCE_DATE_EPOCH="$(git -C "$src" log -1 --format=%ct)"
export WORDCRAFT_BUILD_SHA="${REV:0:9}-tanot"
source "$here/../remap-paths.sh"
export RUSTFLAGS="-C target-feature=+simd128 $(craft_remap_flags "$src=/wordcraft" "$fonts=/craft-fonts" "$i18n=/craft-i18n")"
# SKIP_CARGO=1 = ใช้ wasm ที่คอมไพล์ไว้แล้ว (แก้เฉพาะขั้นหลังคอมไพล์)
[ -n "${SKIP_CARGO-}" ] || (cd "$src" && cargo $tc build --locked --profile web --target wasm32-unknown-unknown -p wordcraft-web)

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# --target web = ES module (craft-frame.js import จาก Blob URL) · --weak-refs ตาม index.html ของตัวรัน · ไม่เก็บ name section
wasm-bindgen --target web --no-typescript --weak-refs --remove-name-section --remove-producers-section --out-dir "$tmp" --out-name wordcraft_app \
  "$CARGO_TARGET_DIR/wasm32-unknown-unknown/web/wordcraft-web.wasm"
node "$shared/inline-snippets.mjs" "$tmp" wordcraft_app.js
node "$here/scrub.mjs" "$tmp/wordcraft_app_bg.wasm"

opt="${WASM_OPT:-$(command -v wasm-opt || true)}"
optver=""
if [ -n "$opt" ]; then
  "$opt" -Oz --strip-debug --strip-producers \
    --enable-bulk-memory --enable-mutable-globals --enable-sign-ext --enable-nontrapping-float-to-int \
    --enable-multivalue --enable-reference-types --enable-simd \
    "$tmp/wordcraft_app_bg.wasm" -o "$tmp/opt.wasm"
  mv "$tmp/opt.wasm" "$tmp/wordcraft_app_bg.wasm"
  optver="$("$opt" --version)"
else
  echo "ไม่มี wasm-opt — ข้าม -Oz" >&2
fi
# ชื่อแบรนด์ต้องไม่เหลือในสิ่งที่ส่งให้ผู้ใช้ (ดูข้อยกเว้นใน brand-check.mjs)
node "$here/brand-check.mjs" "$tmp/wordcraft_app_bg.wasm" "$tmp/wordcraft_app.js"
node "$here/../path-check.mjs" "$tmp/wordcraft_app_bg.wasm" "$tmp/wordcraft_app.js" # พาธเครื่อง build ห้ามหลุด (repo public)

rm -rf "$out"
mkdir -p "$out"
cp "$tmp/wordcraft_app.js" "$out/"
# Cloudflare Pages รับไฟล์ละ ≤ 25 MiB — เกิน 24 MiB แบ่งเป็นส่วนเท่าๆ กัน (wordcraft_app_bg.<n>.wasm) แบบ pdfcraft-app
whole="$tmp/wordcraft_app_bg.wasm"
cap=$((24 * 1024 * 1024))
size="$(stat -c %s "$whole")"
if [ "$size" -le "$cap" ]; then
  cp "$whole" "$out/wordcraft_app_bg.wasm"
else
  n=$(( (size + cap - 1) / cap ))
  chunk=$(( (size + n - 1) / n ))
  for i in $(seq 1 "$n"); do
    dd if="$whole" of="$out/wordcraft_app_bg.$i.wasm" bs="$chunk" skip=$((i - 1)) count=1 status=none
  done
fi
# license ตามต้นฉบับ (ไม่แก้ข้อความ) + OFL ของฟอนต์ที่ฝังใน wasm + ที่มาของตรายาง/แม่แบบ/krub-drive
cp "$src/LICENSE-MIT" "$out/LICENSE-MIT"
cp "$src/ATTRIBUTION.md" "$out/ATTRIBUTION.md"
cp "$here/NOTICE.txt" "$out/NOTICE.txt"
cp "$fonts/fonts/noto-sans-thai/OFL.txt" "$out/OFL-noto-sans-thai.txt"
node "$shared/third-party.mjs" "$src" wordcraft > "$out/THIRD-PARTY.txt"
node "$here/manifest.mjs" "$root" "$out" "$whole" "$REV" "$FONTS_REV" "$I18N_REV" \
  "$(awk '/^\[/ { p = ($0 == "[workspace.package]"); next } p && $1 == "version" { gsub(/[" ]/, "", $3); print $3; exit }' "$src/Cargo.toml")" \
  "$(rustc $tc --version)" "wasm-bindgen $have" "$optver"
ls -l "$out"
echo "→ $out"
