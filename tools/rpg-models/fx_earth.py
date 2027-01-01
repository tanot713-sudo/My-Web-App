"""เอฟเฟกต์และไอคอนของสกิลธาตุดิน (ธรณีสูบ แผ่นดินพิโรธ เกราะธรณี)

แผ่นเอฟเฟกต์:  python tools/rpg-models/render_fx.py --only earth
ไอคอน:        python tools/rpg-models/fx_earth.py --icons <โฟลเดอร์ของ relics.py --only earth> --out <โฟลเดอร์ทดลอง>
ไอคอนที่เกมใช้ตอนนี้เป็นภาพของเจ้าของ อย่าเขียนทับ assets/rpg/ui
"""

import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SOIL = [(0.0, (26, 13, 6)), (0.3, (92, 52, 22)), (0.58, (176, 112, 48)), (0.8, (236, 186, 96)), (1.0, (255, 244, 206))]
GILT = [(0.0, (60, 30, 8)), (0.4, (168, 104, 30)), (0.72, (244, 190, 82)), (1.0, (255, 248, 214))]


def earth(a):
    """maw = วังวนดินลายกนกดูดเข้ากลาง (วง 79) · crest = รอยดินแตกใต้กำแพงดินแต่ละก้าว (วง 46) · clod = แท่งดินผุด"""
    import fx_bosses as fb
    from render_fx import around, relic

    def hem(R, n, off=0.0):
        """ชายขอบกนกดินสลับทอง ไม่ใช้สีแดง (แดงเป็นสีของศัตรู)"""
        ln = R * 0.2
        return [(around(n, R - ln, ln, 0.8, 0.3, 0.3, off), SOIL, 0.5), (around(n, R - ln, ln * 0.8, 0.8, 0.28, 0.3, off + 0.5), GILT, 0.6)]

    out = {f"clod_{i}": relic(a.earth, f"clod_{i}") for i in range(4)}
    w = 176
    arms = [fb.spiral(k / 5 * math.tau, 15, 72, 2.3, 5.2) for k in range(5)]
    thin = [fb.spiral((k + 0.5) / 5 * math.tau, 20, 74, 2.3, 2.0) for k in range(5)]
    out |= fb.inlay("maw", w, 79, [*hem(79, 24), (arms, SOIL, 0.55), (thin, GILT, 0.66), (fb.coils(5, 18, 66, 2.3, 21, 0.9, 0.12), GILT, 0.7), (fb.hoop(w, 0, 13), SOIL, 0.06), (fb.hoop(w, 12, 15.5), GILT, 0.8)], 611)
    w = 104
    out |= fb.inlay("crest", w, 46, [*hem(46, 16), (fb.hoop(w, 0, 30), SOIL, 0.34), (around(8, 9, 19, 0.0, 0.34), GILT, 0.66), (around(8, 7, 13, 0.0, 0.34, 0.0, 0.5), SOIL, 0.72), (fb.hoop(w, 0, 7), GILT, 0.8)], 617)
    return out


SETS = {"earth": earth}


def icon(path, glow, deep):
    """ของสามมิติบนฉากหลังมืดเรืองแสง ขนาดกับโทนเดียวกับไอคอนสกิลเดิม (192 พิกเซล)"""
    n = 384
    y, x = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1
    rng = np.random.default_rng(7)
    lit = np.clip(1.05 - np.hypot(x, y + 0.05), 0, 1) ** 1.4
    rgb = np.array((14, 9, 6)) + lit[..., None] * np.array(deep)
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    art = Image.open(path).convert("RGBA")
    box = art.getbbox()
    art = art.crop(box)
    k = n * 0.9 / max(art.size)
    art = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
    full = Image.new("RGBA", (n, n))
    full.paste(art, ((n - art.width) // 2, (n - art.height) // 2))
    mask = full.getchannel("A")
    for r, s in ((40, 0.5), (9, 0.35)):  # แสงรอบรูปทรง
        halo = Image.new("RGBA", (n, n), (*glow, 0))
        halo.putalpha(mask.filter(ImageFilter.GaussianBlur(r)).point(lambda v, s=s: int(v * s)))
        im.alpha_composite(halo)
    im.alpha_composite(full)
    hot = np.asarray(full.convert("RGB"), np.float32) * (np.asarray(mask, np.float32)[..., None] / 255)
    bloom = np.clip(hot - 165, 0, 255) * 1.5  # รอยแยกทองเรืองออกมา
    bloom = np.asarray(Image.fromarray(np.clip(bloom, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32)
    px = np.asarray(im.convert("RGB"), np.float32) * 1.04 + bloom * 0.45
    for _ in range(46):  # ละอองดินทอง
        cx, cy, r = *rng.uniform(0, n, 2), rng.uniform(0.8, 2.4)
        d = np.hypot((x + 1) / 2 * (n - 1) - cx, (y + 1) / 2 * (n - 1) - cy)
        px += np.exp(-((d / r) ** 2))[..., None] * np.array((255, 190, 90)) * rng.uniform(0.3, 0.9)
    edge = np.clip(1.25 - 0.42 * np.maximum(np.abs(x), np.abs(y)) ** 6, 0, 1)[..., None]
    return Image.fromarray(np.clip(px * edge, 0, 255).astype(np.uint8)).resize((192, 192), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--icons", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    for name, glow, deep in (("guard", (214, 150, 60), (96, 62, 24)), ("pull", (255, 176, 70), (120, 66, 20)), ("wave", (226, 140, 54), (110, 58, 22))):
        icon(Path(a.icons) / f"ico_{name}.png", glow, deep).save(Path(a.out) / f"i-earth_{name}.webp", quality=88, method=6)


if __name__ == "__main__":
    main()
