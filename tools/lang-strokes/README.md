# ตัวสร้าง `lang-strokes.js`

ลำดับและทิศขีดอยู่ใน `recipes.py` (ถอดจากแหล่งอ้างอิงใน `docs/rules/languages.md`) ตัวสร้างดูดเส้นเข้าเส้นกลางของ glyph จริง

```sh
python3 -m venv /tmp/ls && /tmp/ls/bin/pip install fonttools brotli numpy scipy scikit-image pillow
mkdir -p /tmp/ls-src && cd /tmp/ls-src
npm pack @fontsource/andika@6.0.1 hangul-writer@1.0.1 @jayasree-stroke/hi@1.0.1 @fontsource/noto-sans-devanagari@6.0.0 @fontsource/noto-naskh-arabic@6.0.0 @fontsource/noto-sans-lao-looped@6.0.0 @fontsource/siemreap && for f in *.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done
for n in latin vietnamese cyrillic; do /tmp/ls/bin/fonttools ttLib.woff2 decompress -o andika-$n.ttf fontsource-andika-6.0.1/package/files/andika-$n-400-normal.woff2; done
git clone https://github.com/moarznainglinkhant-cloud/burmese-stroke-order && git -C burmese-stroke-order checkout 00c98ec && cp burmese-stroke-order/data/strokes.json mm-strokes.json
cp hangul-writer-1.0.1/package/dist/index.esm.js hangul-writer.mjs
cp jayasree-stroke-hi-1.0.1/package/stroke-data.json hi-stroke-data.json
/tmp/ls/bin/fonttools ttLib.woff2 decompress -o deva.ttf fontsource-noto-sans-devanagari-6.0.0/package/files/noto-sans-devanagari-devanagari-400-normal.woff2
/tmp/ls/bin/fonttools ttLib.woff2 decompress -o arab.ttf fontsource-noto-naskh-arabic-6.0.0/package/files/noto-naskh-arabic-arabic-400-normal.woff2
/tmp/ls/bin/fonttools ttLib.woff2 decompress -o lao-looped.ttf fontsource-noto-sans-lao-looped-6.0.0/package/files/noto-sans-lao-looped-lao-400-normal.woff2
/tmp/ls/bin/fonttools ttLib.woff2 decompress -o khmer.ttf fontsource-siemreap-*/package/files/siemreap-khmer-400-normal.woff2
cd <repo>/tools/lang-strokes && /tmp/ls/bin/python -B build.py /tmp/ls-src
```

- แก้ลำดับขีด: แก้ `recipes.py` ตัวเดียว แล้วรันใหม่ ห้ามแก้ `lang-strokes.js` ด้วยมือ
- ฮินดีอยู่ใน `hindi.py` (แปลงเส้นจาก `@jayasree-stroke/hi` แล้วเติมเส้นบน) · อาหรับและลาวอยู่ใน `arabic_lao.py` · พม่าอยู่ใน `myanmar.py`
- เขมรทั้งชุด ลาว 26 ตัว และอาหรับ `ص ض م ه` อยู่ใน `khmer_lao.py` (วาดเส้นเองบนรูปตัวของฟอนต์) ตรวจด้วย `check_strokes.py <src> [โฟลเดอร์แอนิเมชันที่ดูมา] [โฟลเดอร์ภาพ]`
- ตัวที่ไม่มีหลักฐาน ใส่ชื่อใน `MISSING` อย่าเดา
