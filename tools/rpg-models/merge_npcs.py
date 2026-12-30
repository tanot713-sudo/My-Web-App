"""รวมชีทชาวบ้าน (ตัว + เงาครึ่งความละเอียดจาก render_sprites.py) เป็นแผ่นเดียว: วาดเงาใต้ตัวไว้ในเฟรมเลย เพราะชาวบ้านยืนอยู่กับที่
ใช้:  python tools/rpg-models/merge_npcs.py <โฟลเดอร์ชีทตัว> <โฟลเดอร์ชีทเงา> npc_villager npc_innlady --out assets/rpg/sprites/npc
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from render_fx import pack

SHADOW = 0.74  # เท่ากับ BODY_SHADOW ใน rpg-sprites.js


def frames(folder, name):
    j = json.loads((Path(folder) / f"{name}.json").read_text(encoding="utf-8"))
    im = Image.open(Path(folder) / f"{name}.webp").convert("RGBA")
    for k, f in j["frames"].items():
        b, at = f["frame"], f["spriteSourceSize"]
        full = Image.new("RGBA", (j["frame"], j["frame"]))
        full.paste(im.crop((b["x"], b["y"], b["x"] + b["w"], b["y"] + b["h"])), (at["x"], at["y"]))
        yield k, full, j["origin"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src")
    ap.add_argument("shades")
    ap.add_argument("names", nargs="+")
    ap.add_argument("--out", required=True)
    ap.add_argument("--quality", type=int, default=86)
    a = ap.parse_args()
    items, meta, origin = {}, {}, None
    for n in a.names:
        shade = {k: im for k, im, _ in frames(a.shades, n)}
        for k, im, origin in frames(a.src, n):
            under = shade[k].resize(im.size, Image.BILINEAR)
            under.putalpha(under.getchannel("A").point(lambda v: round(v * SHADOW)))
            under.alpha_composite(im)
            px = np.asarray(under)
            ys, xs = np.nonzero(px[:, :, 3] > 2)
            x, y, w, h = int(xs.min()), int(ys.min()), int(np.ptp(xs)) + 1, int(np.ptp(ys)) + 1
            items[k] = (None, px[y : y + h, x : x + w])
            size = im.size[0]
            meta[k] = {"frame": {"x": 0, "y": 0, "w": w, "h": h}, "rotated": False, "trimmed": True, "spriteSourceSize": {"x": x, "y": y, "w": w, "h": h}, "sourceSize": {"w": size, "h": size}}
    pos, w, h = pack(items)
    sheet = np.zeros((h, w, 4), np.uint8)
    for k, (_, px) in items.items():
        x, y = pos[k]
        sheet[y : y + px.shape[0], x : x + px.shape[1]] = px
        meta[k]["frame"].update(x=x, y=y)
    out = Path(a.out)
    Image.fromarray(sheet, "RGBA").save(out.with_suffix(".webp"), quality=a.quality, method=6)
    data = {"frames": meta, "origin": origin, "meta": {"image": out.name + ".webp", "size": {"w": w, "h": h}, "scale": "1"}}
    out.with_suffix(".json").write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(meta)} frames {w}x{h} {out.with_suffix('.webp').stat().st_size // 1024} KB, {w * h * 4 / 1048576:.1f} MB in memory")


if __name__ == "__main__":
    main()
