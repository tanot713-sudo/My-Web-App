#!/usr/bin/env bash
# build โปรแกรมตารางคำนวณ (ตัวเว็บ apps/table-web) → vendor/craft/table-<commit 7 ตัว><CRAFT_SUFFIX>/ + ลงทะเบียน libs["table"] ใน vendor/craft/manifest.json
# หน้า excel-pro.html (ด่าน W3) โหลดผ่าน craft-app.js เหมือน word-pro / cad-pro
#
# ซอร์ส (ล็อก commit ทั้งหมด):
#   - chanonss/kruboffice-desktop @ KHIT_REV, โฟลเดอร์ sources/khitkrub (KhitKrub = ฟอร์กไทยของ GridCraft, MIT OR Apache-2.0)
#   - storytold/craft-fonts @ FONTS_REV (ฟอนต์ที่ฝังใน wasm — OFL และใบอนุญาตใกล้เคียง)
#   - google/fonts @ SARABUN_REV, ofl/sarabun (Sarabun Regular/Bold, OFL-1.1) — ไฟล์ฟอนต์ไทยที่หน้าโหลดแยก (build เว็บไม่ฝังฟอนต์ไทย)
# patches/ (ตามลำดับชื่อ; 001–111 ใช้ร่วมกับโปรแกรมบนเครื่องของเจ้าของ, 120+ เป็นของเว็บนี้):
#   001–005 สูตร/ไฟล์/กราฟ · 090–105 รุ่นไทย (เมนู ฟอนต์ เลขไทย พ.ศ. ไอคอน) · 110 ตัวเว็บ apps/table-web · 111 ตัด CJK + [profile.web]
#   120-web-font-base: ที่อยู่ฟอนต์ไทยเป็นชื่อแบน beside หน้า และเลือกโฟลเดอร์ได้ด้วย ?fonts=
#   140-web-phone: จอ < 600pt (iPhone) ไม่มีริบบอน/แถบสถานะ — แถบปุ่มแถวเดียวล่างจอ (ribbon/phone.rs) + เมนูแท็บ + ^ กางริบบอนเหนือแถบ
#   แก้แอป = แก้ในสำเนาที่ลงแพตช์แล้ว (PREPARE_ONLY=1 ./build.sh) แล้ว git diff --binary → patches/NNN-ชื่อ.patch (gzip -9n)
# ชื่อแบรนด์ในข้อความที่ผู้ใช้เห็นถูกแทนที่แล้วในแพตช์ (090/110) · brand-check.mjs ตรวจ wasm/glue อีกชั้น (ดูข้อยกเว้นในไฟล์นั้น)
# ต้องมี: rustup (+ wasm32), git, node, wasm-bindgen-cli ตาม Cargo.lock · ไม่บังคับ: wasm-opt (binaryen) — WASM_OPT=<path>
# ตัวแปรสภาพแวดล้อม: KHITKRUB_REMOTE / FONTS_REMOTE / GOOGLE_FONTS_REMOTE (แทน URL ด้วย clone ในเครื่องได้) · SKIP_CARGO=1 · PREPARE_ONLY=1 · CRAFT_SUFFIX=-2
# หลัง build: bump CACHE ใน sw.js
set -euo pipefail

KHIT_REV=32d0ebfd377e2eb82eb01a73533c3d4095dd032e   # chanonss/kruboffice-desktop (sources/khitkrub)
FONTS_REV=aced4137c022f1f587624d48e81ec77e1914a9cc  # storytold/craft-fonts
SARABUN_REV=e774067705989f0bcb5e32eb0e8f76c24d679f92 # google/fonts (ofl/sarabun)
SARABUN_REG=226d4f368fbc0457990ddef2692679badfd2c1a4e89e5ac4d43c10ba7743b2f1
SARABUN_BOLD=d38308ca27d067b9a1b79006337c1f9a66c29aa016d96a9d88d3801da7fa83b9
RUST=1.100.0

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
shared="$here/../pdfcraft-app"
work="$here/target"
up="$work/src/kruboffice-desktop"
src="$work/src/table"
fonts="$work/src/craft-fonts"
gfonts="$work/src/google-fonts"
SUFFIX="${CRAFT_SUFFIX-}"
out="$root/vendor/craft/table-${KHIT_REV:0:7}$SUFFIX"
mkdir -p "$work/src"

# พาธแบบที่ rustc ของระบบนี้เข้าใจ (Git Bash บน Windows: /e/x → E:\x)
native() { if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else printf '%s' "$1"; fi; }

# sparse = โฟลเดอร์ที่ต้องการ (ว่าง = ทั้ง repo) · ไฟล์เป็นไบต์ตามที่เก็บ (ไม่แปลง CRLF) ให้ patch ตรงทุกเครื่อง
fetch() { # <url> <dir> <rev> [sparse dirs…]
  local url="$1" dir="$2" rev="$3"; shift 3
  [ -d "$dir/.git" ] || git init -q "$dir"
  git -C "$dir" config core.autocrlf false
  git -C "$dir" config core.eol lf
  if [ "$#" -gt 0 ]; then git -C "$dir" sparse-checkout set --cone "$@"; fi
  git -C "$dir" cat-file -e "$rev^{commit}" 2>/dev/null || git -C "$dir" fetch -q --depth 1 --filter=blob:none "$url" "$rev"
  git -C "$dir" checkout -q --force "$rev"
  git -C "$dir" clean -qfdx
  [ "$(git -C "$dir" rev-parse HEAD)" = "$rev" ] || { echo "$dir ไม่ใช่ $rev" >&2; exit 1; }
}

# ── ซอร์ส ───────────────────────────────────────────────────────────────────────────────────────
fetch "${KHITKRUB_REMOTE:-https://github.com/chanonss/kruboffice-desktop}" "$up" "$KHIT_REV"
# แพตช์ 001–111 ทำบนซอร์สที่ git archive แปลงเป็น CRLF (core.autocrlf=true ของ Windows) — ตั้งค่าเองให้ได้ไบต์เดียวกันทุกเครื่อง
git -C "$up" config core.autocrlf true
fetch "${FONTS_REMOTE:-https://github.com/storytold/craft-fonts}" "$fonts" "$FONTS_REV"
fetch "${GOOGLE_FONTS_REMOTE:-https://github.com/google/fonts}" "$gfonts" "$SARABUN_REV" ofl/sarabun
for f in Regular:$SARABUN_REG Bold:$SARABUN_BOLD; do
  [ "$(sha256sum "$gfonts/ofl/sarabun/Sarabun-${f%%:*}.ttf" | cut -d' ' -f1)" = "${f##*:}" ] || { echo "Sarabun-${f%%:*}.ttf ไม่ตรง sha256 ที่ล็อก" >&2; exit 1; }
done

# ซอร์สใหม่ทุกครั้งจาก git archive (แบบเดียวกับ build-grid.ps1 ของโปรแกรมบนเครื่อง) แล้วลงแพตช์ตามลำดับ
rm -rf "$src"; mkdir -p "$src"
git -C "$up" -c core.autocrlf=true archive --format=tar "$KHIT_REV" sources/khitkrub | tar -x -C "$src" --strip-components=2
[ -f "$src/Cargo.toml" ] || { echo "ไม่มี Cargo.toml หลังแตกซอร์ส" >&2; exit 1; }
git -C "$src" init -q
git -C "$src" config core.autocrlf false
n=0
for p in "$here"/patches/*.patch.gz; do
  name="$(basename "$p")"
  [[ "$name" =~ ^[0-9]{3}-[a-z0-9][a-z0-9-]*\.patch\.gz$ ]] || { echo "ชื่อแพตช์ไม่ถูกรูป: $name" >&2; exit 1; }
  gunzip -c "$p" | git -C "$src" -c core.safecrlf=false apply --whitespace=nowarn || { echo "แพตช์ $name ใช้ไม่ได้" >&2; exit 1; }
  n=$((n + 1))
done
git -C "$src" add -A
git -C "$src" -c user.name=table-build -c user.email=table-build@localhost commit -q --no-gpg-sign -m "locked ${KHIT_REV:0:7} + $n patches"
echo "ซอร์ส: ${KHIT_REV:0:7} + $n แพตช์ → $src"
[ -z "${PREPARE_ONLY-}" ] || exit 0

# ── build ───────────────────────────────────────────────────────────────────────────────────────
if [ "$(rustc --version | awk '{ print $2 }')" = "$RUST" ]; then tc=""; else
  rustup toolchain install "$RUST" --profile minimal --target wasm32-unknown-unknown >/dev/null; tc="+$RUST"; fi
wbg="$(awk '/^name = "wasm-bindgen"$/ { getline; gsub(/version = |"|\r/, ""); print; exit }' "$src/Cargo.lock")"
command -v wasm-bindgen >/dev/null || { echo "ไม่พบ wasm-bindgen — cargo install wasm-bindgen-cli --version $wbg --locked" >&2; exit 1; }
have="$(wasm-bindgen --version | awk '{ print $2 }')"
[ "$have" = "$wbg" ] || { echo "wasm-bindgen $have ไม่ตรงกับ Cargo.lock ($wbg)" >&2; exit 1; }

cargo_home="${CARGO_HOME:-$HOME/.cargo}"
rustup_home="${RUSTUP_HOME:-$HOME/.rustup}"
sysroot="$(rustc $tc --print sysroot)"
export CARGO_TARGET_DIR="$work/cargo"
export CRAFT_FONTS_DIR="$(native "$fonts")"
# ไม่ให้มีพาธของเครื่องนี้ใน wasm (panic location, file!()): ลำดับสำคัญ — ตัวหลังเจาะจงกว่าและมีผลก่อน
export RUSTFLAGS="--remap-path-prefix=$(native "$HOME")=/home --remap-path-prefix=$(native "$cargo_home")=/cargo --remap-path-prefix=$(native "$sysroot")=/toolchain --remap-path-prefix=$(native "$rustup_home")=/rustup --remap-path-prefix=$(native "$src")=/table-src"
# SKIP_CARGO=1 = ใช้ wasm ที่คอมไพล์ไว้แล้ว (แก้เฉพาะขั้นหลังคอมไพล์)
[ -n "${SKIP_CARGO-}" ] || (cd "$src" && cargo $tc build --profile web --locked --target wasm32-unknown-unknown -p table-web)

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
wasm-bindgen --target web --no-typescript --out-dir "$tmp" --out-name table-web \
  "$CARGO_TARGET_DIR/wasm32-unknown-unknown/web/table-web.wasm"
node "$shared/inline-snippets.mjs" "$tmp" table-web.js

opt="${WASM_OPT:-$(command -v wasm-opt || true)}"
optver=""
if [ -n "$opt" ]; then
  # ฟีเจอร์ที่ rustc 1.100 เปิดให้ wasm32-unknown-unknown เอง
  "$opt" -Oz --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext --enable-mutable-globals \
    --enable-reference-types --enable-multivalue "$tmp/table-web_bg.wasm" -o "$tmp/opt.wasm"
  mv "$tmp/opt.wasm" "$tmp/table-web_bg.wasm"
  optver="$("$opt" --version)"
else
  echo "ไม่มี wasm-opt — ข้าม -Oz" >&2
fi
cp "$src/apps/table-web/index.html" "$tmp/index.html"
# ชื่อแบรนด์และพาธเครื่องต้องไม่เหลือในสิ่งที่ส่งให้ผู้ใช้ (ดูข้อยกเว้นใน brand-check.mjs)
node "$here/brand-check.mjs" "$tmp/table-web_bg.wasm" "$tmp/table-web.js" "$tmp/index.html"

rm -rf "$out"
mkdir -p "$out"
cp "$tmp/table-web.js" "$tmp/index.html" "$out/"
# Cloudflare Pages รับไฟล์ละ ≤ 25 MiB — เกิน 24 MiB แบ่งเป็นส่วนเท่าๆ กัน (table-web_bg.<n>.wasm) แบบ pdfcraft-app
whole="$tmp/table-web_bg.wasm"
cap=$((24 * 1024 * 1024))
size="$(stat -c %s "$whole")"
if [ "$size" -le "$cap" ]; then
  cp "$whole" "$out/table-web_bg.wasm"
else
  parts=$(( (size + cap - 1) / cap ))
  chunk=$(( (size + parts - 1) / parts ))
  for i in $(seq 1 "$parts"); do
    dd if="$whole" of="$out/table-web_bg.$i.wasm" bs="$chunk" skip=$((i - 1)) count=1 status=none
  done
fi
# ฟอนต์ไทยที่หน้าโหลดแยก (ชื่อแบน — manifest ไม่รับโฟลเดอร์ย่อย) + license ตามต้นฉบับ (ไม่แก้ข้อความ)
cp "$gfonts/ofl/sarabun/Sarabun-Regular.ttf" "$gfonts/ofl/sarabun/Sarabun-Bold.ttf" "$out/"
cp "$gfonts/ofl/sarabun/OFL.txt" "$out/OFL-Sarabun.txt"
cp "$src/LICENSE-MIT" "$src/LICENSE-APACHE" "$src/ATTRIBUTION.md" "$out/"
cp "$here/NOTICE.txt" "$out/NOTICE.txt"
node "$shared/third-party.mjs" "$src" table > "$out/THIRD-PARTY.txt"
node "$here/manifest.mjs" "$root" "$out" "$whole" "$KHIT_REV" "$FONTS_REV" "$SARABUN_REV" \
  "$(rustc $tc --version)" "wasm-bindgen $have" "$optver"
ls -l "$out"
echo "→ $out"
