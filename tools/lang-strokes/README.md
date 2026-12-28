# ตัวสร้าง `lang-strokes.js`

ลำดับและทิศขีดอยู่ใน `recipes.py` (ถอดจากแหล่งอ้างอิงใน `docs/rules/languages.md`) ตัวสร้างดูดเส้นเข้าเส้นกลางของ glyph จริง

```sh
python3 -m venv /tmp/ls && /tmp/ls/bin/pip install fonttools brotli numpy scipy scikit-image pillow
mkdir -p /tmp/ls-src && cd /tmp/ls-src
npm pack @fontsource/andika@6.0.1 hangul-writer@1.0.1 && for f in *.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done
for n in latin vietnamese cyrillic; do /tmp/ls/bin/fonttools ttLib.woff2 decompress -o andika-$n.ttf fontsource-andika-6.0.1/package/files/andika-$n-400-normal.woff2; done
cp hangul-writer-1.0.1/package/dist/index.esm.js hangul-writer.mjs
cd <repo>/tools/lang-strokes && /tmp/ls/bin/python -B build.py /tmp/ls-src
```

- แก้ลำดับขีด: แก้ `recipes.py` ตัวเดียว แล้วรันใหม่ ห้ามแก้ `lang-strokes.js` ด้วยมือ
- ตัวที่ไม่มีหลักฐาน ใส่ชื่อใน `MISSING` อย่าเดา
