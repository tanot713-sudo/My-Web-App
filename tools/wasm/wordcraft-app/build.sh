#!/usr/bin/env bash
# build โปรแกรมเอกสารแบบเต็ม → vendor/craft/wordcraft-app-<commit 7 ตัว><CRAFT_SUFFIX>/ + ลงทะเบียน libs["wordcraft-app"] ใน vendor/craft/manifest.json
# หน้า word-pro.html โหลดผ่าน craft-app.js (แม่แบบเดียวกับ pdf-pro / cad-pro — tools/wasm/cadcraft-app/build.sh)
#
# ซอร์ส (ล็อก commit ทั้งหมด):
#   - เอดิเตอร์ = ฟอร์กภาษาไทยของ WordCraft v0.12.0 (KhianKrub 0.24.0, MIT OR Apache-2.0):
#     chanonss/kruboffice-desktop โฟลเดอร์ sources/khiankrub (sparse checkout เฉพาะโฟลเดอร์นั้น)
#   - ตัวรันเว็บ = apps/wordcraft-web ของ storytold/wordcraft v0.12.0 (ตัวรันเว็บของฟอร์กเป็น private) — คัดลอกเข้า workspace ของฟอร์ก
#   - craft-fonts (UI ญี่ปุ่น + Noto Sans Thai ฝังใน wasm, OFL) · google/fonts ofl/sarabun (ฟอนต์เมนูไทย, OFL — ไฟล์แยก)
# patches/*.patch (ใช้ตามลำดับ แล้วค่อย rebrand.mjs):
#   0001 ตัวรันเว็บเข้ากับฟอร์ก: ฟอร์กไม่มี Services::host_save (บันทึกไปทาง download แทน), raw_input_hook ไม่รับ ctx,
#        + รับฟอนต์เอกสารที่หน้าแม่โหลดมา (window.__craftDocFonts → FontDb::add_document_fonts) ก่อนแอปเริ่ม
#   0002 crates/fonts/build.rs: บน wasm ฝังหน้า Thai Regular ของ craft-fonts (Noto Sans Thai) เพิ่มจาก BIZ UDPGothic
#   0003 ลิงก์/ปุ่มของฟอร์ก: About ไม่มีลิงก์เว็บ/repo/แจ้งปัญหาของฟอร์ก, เอาเมนูสลับไปแอปอื่นของชุดออก, ตัวอักษรโลโก้สำรอง
#   0004 คำสั่งจากหน้าแม่ (document.text / document.selection / edit.paste) · 0005 ปุ่ม "เสียงพูด" ในริบบอน
#   0006 กราฟในไฟล์ docx: แท่ง 3 มิติมีความลึก, เส้น/พื้นที่/วงกลม 3 มิติวาดแบบแบน, ตารางข้อมูลใต้กราฟ, ตัวหนังสือไทยใช้ฟอนต์สำรอง
#   0007 รูป WMF/EMF/EMF+ ใช้ craft-metafile (rev เดียวกับ craft-drawingml ที่ฟอร์กใช้) — มีตัวหนังสือ/การตัดขอบ/ลายพื้น ทั้งบนจอและ PDF
#        + Cargo.toml: opt-level 3 เฉพาะ crate ที่วาดหน้า/ฟอนต์/ถอดรูป + Cargo.lock ที่ล็อกครบ (รวม wordcraft-web)
#   0008 เลื่อน/พิมพ์เร็วขึ้น: ไม่เดินทั้งเอกสารทุกเฟรม, วาดหน้าใหม่ไม่เกินเวลา 1 เฟรม, นับคำเมื่อหยุดพิมพ์
#   0009 Google Drive ในหน้าเปิด/บันทึก (krub-drive ของฟอร์ก + OAuth client ของเว็บนี้, scope drive.file): ต่อกับตัวรันเว็บ + ไฟล์ > 5 MB ส่งแบบ resumable ได้ถึง 200 MB
#   rebrand.mjs: ชื่อแบรนด์ในข้อความ (literal ใน .rs + คำแปล .tsv) → ชื่อกลาง · โลโก้ของฟอร์กถูกแทนด้วยไอคอนของเว็บนี้
#   build ล้มถ้า wasm/glue ยังมีชื่อแบรนด์ (ยกเว้นชื่อที่เป็นรูปแบบข้อมูลในไฟล์ — KEEP ใน rebrand.mjs)
# ฟอนต์เอกสาร TH Sarabun New (GPL-2.0-or-later + font exception) — ไม่ฝังใน wasm (ฝังแล้วทั้งโปรแกรมต้องเป็น GPL):
#   วางเป็นไฟล์แยกข้างแอปพร้อมใบอนุญาต · ใส่เมื่อมี THAI_DOC_FONTS_DIR (ไฟล์ต้นฉบับจาก f0nt.com ที่เจ้าของดาวน์โหลดเอง:
#   THSarabunNew.ttf / THSarabunNew Bold.ttf / THSarabunNew Italic.ttf / THSarabunNew BoldItalic.ttf + ใบอนุญาตในชุด)
#   ตรวจ sha256 ตาม SARABUN_NEW_SHA ด้านล่าง · ./build.sh --fonts-only = เพิ่มเฉพาะไฟล์ฟอนต์ลงโฟลเดอร์เดิม (ไม่ build wasm ใหม่;
#   ไฟล์เดิมในโฟลเดอร์ไม่เปลี่ยน — เพิ่ม path ใหม่เท่านั้น)
# ต้องมี: rustup (+ wasm32), git, node, wasm-bindgen-cli ตาม Cargo.lock ของฟอร์ก · ไม่บังคับ: wasm-opt (binaryen) — WASM_OPT=<path>
# ขนาด: profile "web" ของฟอร์กเอง (opt-level z, fat LTO, codegen-units 1; crate ที่วาดหน้าเป็น 3 — patch 0007) + SIMD 128 บิต
#   (Safari/iOS 16.4+, Chrome 91+, Firefox 89+) + ตัด name section (wasm-bindgen --remove-name-section)
# หลัง build: bump CACHE ใน sw.js + tests/word-pro.spec.js
set -euo pipefail

REV=363a7030d8e08f51b8d801d3149b7017e3f2a1a0        # chanonss/kruboffice-desktop main 2026-12-12 (KhianKrub 0.24.0)
WC_REV=3de6ff95af86c19d67030cd96dba15cd6a45a25e     # storytold/wordcraft v0.12.0 (ฐานของฟอร์ก) — เอาเฉพาะ apps/wordcraft-web
FONTS_REV=b076417b5880bd4154bd22f00695b1d28c6bea83  # storytold/craft-fonts ตาม .github/workflows/release.yml ของ v0.12.0
GFONTS_REV=8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5 # google/fonts (commit เดียวกับที่ craft-fonts อ้างสำหรับ Noto Sans Thai)
RUST=1.100.0

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
shared="$here/../pdfcraft-app"
work="$here/target"
kb="$work/src/kb"
src="$kb/sources/khiankrub"
wc="$work/src/wc"
fonts="$work/src/craft-fonts"
gfonts="$work/src/google-fonts"
SUFFIX="${CRAFT_SUFFIX--3}"
out="$root/vendor/craft/wordcraft-app-${REV:0:7}$SUFFIX"
mkdir -p "$work/src"

# sparse = โฟลเดอร์ที่ต้องการ (ว่าง = ทั้ง repo) · core.autocrlf=false ให้ patch ตรงทุกเครื่อง
fetch() { # <url> <dir> <rev> [sparse dirs…]
  local url="$1" dir="$2" rev="$3"; shift 3
  [ -d "$dir/.git" ] || git init -q "$dir"
  git -C "$dir" config core.autocrlf false
  if [ "$#" -gt 0 ]; then git -C "$dir" sparse-checkout set --cone "$@"; fi
  git -C "$dir" fetch -q --depth 1 --filter=blob:none "$url" "$rev"
  git -C "$dir" checkout -q --force FETCH_HEAD
  git -C "$dir" clean -qfdx
  [ "$(git -C "$dir" rev-parse HEAD)" = "$rev" ] || { echo "$dir ไม่ใช่ $rev" >&2; exit 1; }
}

# ── ฟอนต์เอกสารที่เป็นไฟล์แยก (ไม่อยู่ใน wasm) ───────────────────────────────────────────────────
# Sarabun (OFL) = ฟอนต์เมนูไทยของรุ่นเว็บ (theme.rs WEB_THAI_UI_FALLBACK) · TH Sarabun New = ฟอนต์เริ่มต้นของเอกสารใหม่
# ชื่อไฟล์ปลายทางคงที่ — word-pro.js โหลดตามรายการ fonts ใน manifest (craft-app.js)
SARABUN_NEW_SHA=(  # "<ชื่อไฟล์ต้นฉบับ>|<ชื่อปลายทาง>|<sha256>" — เติม sha256 ตอนได้ไฟล์จากเจ้าของ (ว่าง = ไม่ตรวจไม่ได้ → ล้ม)
  "THSarabunNew.ttf|THSarabunNew-Regular.ttf|"
  "THSarabunNew Bold.ttf|THSarabunNew-Bold.ttf|"
  "THSarabunNew Italic.ttf|THSarabunNew-Italic.ttf|"
  "THSarabunNew BoldItalic.ttf|THSarabunNew-BoldItalic.ttf|"
)
doc_fonts() { # <out>
  fetch https://github.com/google/fonts "$gfonts" "$GFONTS_REV" ofl/sarabun
  for f in Sarabun-Regular Sarabun-SemiBold Sarabun-Bold; do cp "$gfonts/ofl/sarabun/$f.ttf" "$1/$f.ttf"; done
  cp "$gfonts/ofl/sarabun/OFL.txt" "$1/OFL-sarabun.txt"
  if [ -n "${THAI_DOC_FONTS_DIR-}" ]; then
    for e in "${SARABUN_NEW_SHA[@]}"; do
      IFS='|' read -r from to sum <<<"$e"
      [ -n "$sum" ] || { echo "ยังไม่ได้ล็อก sha256 ของ $from ใน build.sh" >&2; exit 1; }
      [ "$(sha256sum "$THAI_DOC_FONTS_DIR/$from" | cut -d' ' -f1)" = "$sum" ] || { echo "$from ไม่ตรง sha256 ที่ล็อก" >&2; exit 1; }
      cp "$THAI_DOC_FONTS_DIR/$from" "$1/$to"
    done
    cp "$here/fonts/LICENSE-THSarabunNew.txt" "$1/LICENSE-THSarabunNew.txt"
    cp "$here/fonts/GPL-2.0.txt" "$1/GPL-2.0.txt"
  fi
}

register() { # <wasm ทั้งก้อน> <rustc> <wasm-bindgen> <wasm-opt>
  node "$here/manifest.mjs" "$root" "$out" "$1" "$REV" "$WC_REV" "$FONTS_REV" "$GFONTS_REV" \
    "$(awk '/^\[/ { p = ($0 == "[workspace.package]"); next } p && $1 == "version" { gsub(/[" ]/, "", $3); print $3; exit }' "$src/Cargo.toml")" "$2" "$3" "$4"
}

if [ "${1-}" = "--fonts-only" ]; then
  [ -d "$out" ] || { echo "ยังไม่มี $out — build ทั้งหมดก่อน" >&2; exit 1; }
  before="$(cd "$out" && sha256sum -- * | sort)"
  doc_fonts "$out"
  after="$(cd "$out" && sha256sum -- * | sort)"
  # ไฟล์ที่มีอยู่แล้วห้ามเปลี่ยนเนื้อ
  comm -23 <(echo "$before") <(echo "$after") | grep . && { echo "ไฟล์เดิมใน $out เปลี่ยน" >&2; exit 1; }
  old="$(node -e "const m=require('$root/vendor/craft/manifest.json').libs['wordcraft-app'];console.log([m.rustc,m.wasmBindgen,m.wasmOpt||''].join('\t'))")"
  IFS=$'\t' read -r r w o <<<"$old"
  whole="$(mktemp)"; trap 'rm -f "$whole"' EXIT
  if ls "$out"/wordcraft_app_bg.*.wasm >/dev/null 2>&1; then cat $(ls "$out"/wordcraft_app_bg.*.wasm | sort -t. -k2 -n) > "$whole"; else cp "$out/wordcraft_app_bg.wasm" "$whole"; fi
  register "$whole" "$r" "$w" "$o"
  echo "→ $out (เพิ่มฟอนต์)"; exit 0
fi

# ── ซอร์ส ───────────────────────────────────────────────────────────────────────────────────────
fetch https://github.com/chanonss/kruboffice-desktop "$kb" "$REV" sources/khiankrub
fetch https://github.com/storytold/wordcraft "$wc" "$WC_REV" apps/wordcraft-web .github
fetch https://github.com/storytold/craft-fonts "$fonts" "$FONTS_REV"
grep -q "craft-fonts-ref: $FONTS_REV" "$wc/.github/workflows/release.yml" || { echo "FONTS_REV ไม่ตรงกับ release.yml ของ v0.12.0" >&2; exit 1; }
grep -q '^version = "0.24.0"' "$src/Cargo.toml" || { echo "ฟอร์กไม่ใช่รุ่น 0.24.0" >&2; exit 1; }
cp -r "$wc/apps/wordcraft-web" "$src/apps/wordcraft-web"
for p in "$here"/patches/*.patch; do git -C "$kb" apply --directory=sources/khiankrub --whitespace=nowarn "$p"; done
node "$here/rebrand.mjs" "$src"
# โลโก้ของฟอร์ก (และของแอปอื่นในชุด) → ไอคอนของเว็บนี้
for a in khiankrub khitkrub phutkrub; do cp "$root/apple-touch-icon.png" "$src/crates/krub-icons/assets/$a-128.png"; done
brand='khiankrub|kruboffice|khitkrub|phutkrub|artcraft|discord\.gg|chanonss|เขียนครับ|คิดครับ|พูดครับ'
! grep -nIiE "$brand" "$src"/crates/ui-egui/src/i18n/*.tsv || { echo "คำแปลยังมีชื่อแบรนด์" >&2; exit 1; }

# ── build ───────────────────────────────────────────────────────────────────────────────────────
if [ "$(rustc --version | awk '{ print $2 }')" = "$RUST" ]; then tc=""; else
  rustup toolchain install "$RUST" --profile minimal --target wasm32-unknown-unknown >/dev/null; tc="+$RUST"; fi
wbg="$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"/, ""); print; exit }' "$src/Cargo.lock")"
command -v wasm-bindgen >/dev/null || { echo "ไม่พบ wasm-bindgen — cargo install wasm-bindgen-cli --version $wbg --locked" >&2; exit 1; }
have="$(wasm-bindgen --version | awk '{ print $2 }')"
[ "$have" = "$wbg" ] || { echo "wasm-bindgen $have ไม่ตรงกับ Cargo.lock ($wbg)" >&2; exit 1; }

cargo_home="${CARGO_HOME:-$HOME/.cargo}"
export CARGO_TARGET_DIR="$work/cargo"
export CRAFT_FONTS_DIR="$fonts" CRAFT_FONTS_REQUIRED=1
export SOURCE_DATE_EPOCH="$(git -C "$kb" log -1 --format=%ct)"
export WORDCRAFT_BUILD_SHA="${REV:0:9}-tanot"
export RUSTFLAGS="-C target-feature=+simd128 --remap-path-prefix=$src=/wordcraft --remap-path-prefix=$fonts=/craft-fonts --remap-path-prefix=$cargo_home=/cargo --remap-path-prefix=$HOME/.rustup=/rustup"
(cd "$src" && cargo $tc build --locked --profile web --target wasm32-unknown-unknown -p wordcraft-web)

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# --target web = ES module (craft-frame.js import จาก Blob URL) · --weak-refs ตาม index.html ของตัวรัน · ไม่เก็บ name section
wasm-bindgen --target web --no-typescript --weak-refs --remove-name-section --remove-producers-section --out-dir "$tmp" --out-name wordcraft_app \
  "$CARGO_TARGET_DIR/wasm32-unknown-unknown/web/wordcraft-web.wasm"
node "$shared/inline-snippets.mjs" "$tmp" wordcraft_app.js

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
# ชื่อแบรนด์ต้องไม่เหลือในสิ่งที่ส่งให้ผู้ใช้ (ยกเว้นชื่อที่เป็นรูปแบบข้อมูลในไฟล์ — KEEP ของ rebrand.mjs)
node "$here/brand-check.mjs" "$tmp/wordcraft_app_bg.wasm" "$tmp/wordcraft_app.js"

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
# license ตามต้นฉบับ (ไม่แก้ข้อความ) + OFL ของฟอนต์ที่ฝังใน wasm (BIZ UDPGothic + Noto Sans Thai ตาม patch 0002)
cp "$src/LICENSE-MIT" "$out/LICENSE-MIT"
cp "$src/NOTICE" "$out/NOTICE.txt"
cp "$src/ATTRIBUTION.md" "$out/ATTRIBUTION.md"
cp "$src/FORK-CHANGES.md" "$out/FORK-CHANGES.md"
cp "$fonts/fonts/biz-ud-pgothic/OFL.txt" "$out/OFL-biz-ud-pgothic.txt"
cp "$fonts/fonts/noto-sans-thai/OFL.txt" "$out/OFL-noto-sans-thai.txt"
doc_fonts "$out"
node "$shared/third-party.mjs" "$src" wordcraft > "$out/THIRD-PARTY.txt"
register "$whole" "$(rustc $tc --version)" "wasm-bindgen $have" "$optver"
ls -l "$out"
echo "→ $out"
