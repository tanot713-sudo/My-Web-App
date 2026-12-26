"""ปรับแสงชีทตัวผู้เล่นให้อ่านออกบนฉาก โดยไม่เรนเดอร์ใหม่: ย้อมเสื้อชุดเริ่มต้นให้แยกจากผิว ยกเงากับโทนกลาง + ขอบรับแดดบาง ๆ ด้านซ้ายบน (ทิศเดียวกับแสงของฉาก)

รูปทรง ตำแหน่งเฟรม และไฟล์ .json ไม่เปลี่ยน · อ่านเฟรมดิบจากแคชของ render_sprites.py (--cache) จึงไม่เสียคุณภาพซ้ำซ้อน
ใช้: python tools/rpg-models/grade_heroes.py --cache E:/rpg-build/out/game/cache2 [--only f_base_sword] [--out assets/rpg/sprites/hero]
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def redye(rgba):
    """ชุดเริ่มต้น f_base_*: ผ้าส้มใกล้สีผิว → แดงครั่งเข้ม · แยกจากผิวด้วยเฉดสี (ผ้า < 16° ผิว > 20°) ลายพับและรูปทรงคงเดิม"""
    c = rgba[:, :, :3]
    hi, lo = c.max(2), c.min(2)
    span = np.maximum(hi - lo, 1e-4)
    hue = 60 * (c[:, :, 1] - c[:, :, 2]) / span
    k = np.clip((17.5 - hue) / 4, 0, 1) * np.clip((span / np.maximum(hi, 1e-4) - 0.4) / 0.1, 0, 1) * (c[:, :, 0] >= hi)
    new = np.array([0.5, 0.155, 0.15], np.float32) * ((c @ LUMA) / 0.48)[:, :, None] ** 0.7
    k = (k * np.clip(hi / 0.25, 0, 1))[:, :, None]  # เงามืดในผมไม่ย้อม
    return np.dstack([c + (new - c) * k, rgba[:, :, 3]])


def grade(rgba, gamma, sat, rim):
    """rgba 0–1 (อัลฟาแยก) → ภาพที่ยกโทน: คูณ RGB ด้วยอัตราส่วนความสว่าง สีจึงไม่เพี้ยน"""
    a = rgba[:, :, 3]
    c = rgba[:, :, :3]
    lum = np.maximum(c @ LUMA, 1e-3)
    up = lum**gamma
    c = c * (up / lum)[:, :, None]
    c = up[:, :, None] + (c - up[:, :, None]) * sat
    # ขอบรับแดด: ส่วนที่อยู่ในตัวแต่จุดซ้ายบน 2 พิกเซลอยู่นอกตัว
    edge = np.zeros_like(a)
    for d in (1, 2):
        out = np.zeros_like(a)
        out[d:, d:] = a[:-d, :-d]
        edge += np.clip(a - out, 0, 1) / 2
    c = c + (np.array([1.0, 0.94, 0.8], np.float32) - c) * (edge * rim)[:, :, None]
    return np.dstack([np.clip(c, 0, 1), a])


def main():
    from PIL import Image  # Blender ไม่มี PIL แต่ render_sprites.py ใช้ grade() ร่วมกัน

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", default="assets/rpg/sprites/hero")
    ap.add_argument("--only", default="", help="ชื่อชีท คั่นด้วยจุลภาค")
    ap.add_argument("--gamma", type=float, default=0.74)
    ap.add_argument("--sat", type=float, default=0.94)
    ap.add_argument("--rim", type=float, default=0.35)
    ap.add_argument("--quality", type=int, default=88)
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    out, only = Path(a.out), [x for x in a.only.split(",") if x]
    for jf in sorted(out.glob("f_*.json")):
        if only and jf.stem not in only:
            continue
        m = json.loads(jf.read_text(encoding="utf-8"))
        size = m["meta"]["size"]
        sheet = np.zeros((size["h"], size["w"], 4), np.float32)
        for name, f in m["frames"].items():
            src = np.asarray(Image.open(Path(a.cache) / f"{name}_{m['frame']}.png").convert("RGBA"), np.float32) / 255
            if jf.stem.startswith("f_base_"):
                src = redye(src)
            p, q = f["frame"], f["spriteSourceSize"]
            sheet[p["y"] : p["y"] + p["h"], p["x"] : p["x"] + p["w"]] = grade(src, a.gamma, a.sat, a.rim)[q["y"] : q["y"] + q["h"], q["x"] : q["x"] + q["w"]]
        sheet[sheet[:, :, 3] < 0.004] = 0
        img = Image.fromarray((sheet * 255 + 0.5).astype(np.uint8), "RGBA")
        img.save(jf.with_suffix(".webp"), quality=a.quality, method=6)
        body = sheet[sheet[:, :, 3] > 0.5][:, :3] @ LUMA
        print(f"{jf.stem}: สว่างเฉลี่ย {body.mean() * 255:.0f} · {jf.with_suffix('.webp').stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
