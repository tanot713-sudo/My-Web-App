# source จาก build.sh ของ wasm ทุกตัว: craft_remap_flags → ข้อความ --remap-path-prefix ที่ซ่อนพาธเครื่อง build
# (ชื่อผู้ใช้ใน C:\Users\<ชื่อ>\.cargo\... เคยหลุดลง wasm ที่ commit — repo เป็น public)
# บน Windows rustc/cargo ใช้พาธแบบ C:\… แต่ $HOME ใน Git Bash เป็น /c/… จึงต้องใส่ทั้งสองรูป (cygpath -w)
# ลำดับ: ตัวที่เจาะจงกว่าไว้ท้าย (rustc ใช้ตัวท้ายที่ตรงก่อน)
# ใช้: craft_remap_flags [พาธ=ชื่อ ...]   เช่น craft_remap_flags "$src=/wordcraft" "$fonts=/craft-fonts"
# พาธใน $HOME/$CARGO_HOME/$RUSTUP_HOME/sysroot/โฟลเดอร์ซอร์ส (root ของ repo นี้) ใส่ให้เอง
craft_native() { if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else printf '%s' "$1"; fi; }
craft_remap_flags() {
  local home="${HOME:-}" cargo_home="${CARGO_HOME:-$HOME/.cargo}" rustup_home="${RUSTUP_HOME:-$HOME/.rustup}"
  local sysroot pair p name out="" root
  sysroot="$(rustc --print sysroot 2>/dev/null || true)"
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
  local -a pairs=("$home=/home" "$cargo_home=/cargo" "$rustup_home=/rustup" "$root=/repo")
  [ -z "$sysroot" ] || pairs+=("$sysroot=/toolchain")
  pairs+=("$@")
  for pair in "${pairs[@]}"; do
    p="${pair%%=*}"; name="${pair#*=}"
    [ -n "$p" ] || continue
    out="$out --remap-path-prefix=$p=$name"
    [ "$(craft_native "$p")" = "$p" ] || out="$out --remap-path-prefix=$(craft_native "$p")=$name"
  done
  printf '%s' "${out# }"
}
