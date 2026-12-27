"""รวมชีทเงาของมอน (จาก render_sprites.py --shadow) เป็นแผ่นเดียว: โหลดครั้งเดียว วาดรวดเดียว
ใช้:  python tools/rpg-models/merge_shades.py <โฟลเดอร์ชีทเงา> naga kumbhan pret kochasi hera --out assets/rpg/sprites/shd/mon
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from render_fx import pack


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src")
    ap.add_argument("names", nargs="+")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    items, meta, origins = {}, {}, {}
    for n in a.names:
        j = json.loads((Path(a.src) / f"{n}.json").read_text(encoding="utf-8"))
        im = np.asarray(Image.open(Path(a.src) / f"{n}.webp").convert("RGBA"))
        origins[n] = j["origin"]
        for k, f in j["frames"].items():
            b = f["frame"]
            items[k], meta[k] = (None, im[b["y"] : b["y"] + b["h"], b["x"] : b["x"] + b["w"]]), f
    pos, w, h = pack(items)
    sheet = np.zeros((h, w, 4), np.uint8)
    for k, (_, px) in items.items():
        x, y = pos[k]
        sheet[y : y + px.shape[0], x : x + px.shape[1], 3] = px[:, :, 3]
        meta[k]["frame"].update(x=x, y=y)
    out = Path(a.out)
    Image.fromarray(sheet, "RGBA").save(out.with_suffix(".webp"), quality=80, alpha_quality=80, method=6)
    data = {"frames": meta, "origins": origins, "meta": {"image": out.name + ".webp", "size": {"w": w, "h": h}, "scale": "1"}}
    out.with_suffix(".json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    print(f"{len(meta)} frames {w}x{h} {out.with_suffix('.webp').stat().st_size // 1024} KB, {w * h * 4 / 1048576:.1f} MB in memory")


if __name__ == "__main__":
    main()
