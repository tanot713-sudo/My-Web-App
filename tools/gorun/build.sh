#!/usr/bin/env bash
# สร้าง vendor/gorun/ (ตัวรัน Go ของเกม Homeward) — ต้องมี Go ตามรุ่นใน go.mod
# sym_*.go มาจาก stdlib/go1_22_*.go ของ yaegi (Apache-2.0) เปลี่ยนแค่ชื่อแพ็กเกจและตัวแปร
set -euo pipefail
cd "$(dirname "$0")"
out=../../vendor/gorun
tmp=$(mktemp)
GOOS=js GOARCH=wasm go build -trimpath -ldflags='-s -w -buildid=' -o "$tmp" .
gzip -9nc "$tmp" > "$out/gorun.wasm.gz"
rm -f "$tmp"
install -m 644 "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
cp "$(go list -m -f '{{.Dir}}' github.com/traefik/yaegi)/LICENSE" "$out/LICENSE-yaegi"
cp "$(go env GOROOT)/LICENSE" "$out/LICENSE-go"
chmod 644 "$out"/*
ls -l "$out"
