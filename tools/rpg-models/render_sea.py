"""ลายพื้นของที่ดินใหม่ (ทะเล ฟองคลื่น ไม้สะพาน หน้าผา ลานเมืองบาดาล) → assets/rpg/env/sea_*.webp

ภาพ 512×512 ต่อกันได้ทุกด้าน ในระนาบจอของเกม (1.5 พิกเซลต่อหน่วยโลก: หนึ่งช่องกว้าง 96 สูง 48)
คำนวณด้วย numpy ล้วน ไม่ใช้ Blender · สีวาดไว้สว่างสุด เกมคูณให้เข้มเอง (landSurf ใน rpg-main.js)

    python tools/rpg-models/render_sea.py --out assets/rpg/env
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

N = 512
Y, X = np.mgrid[0:N, 0:N].astype(np.float64)


def noise(rng, fx, fy, octaves=4):
    """นอยส์นุ่มที่ต่อกันได้: fx, fy = จำนวนก้อนต่อภาพ"""
    total, amp, out = 0.0, 1.0, np.zeros((N, N))
    for _ in range(octaves):
        grid = rng.random((fy, fx))
        u, v = X / N * fx, Y / N * fy
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        i1, j1 = (i + 1) % fx, (j + 1) % fy
        top = grid[j, i] * (1 - a) + grid[j, i1] * a
        out += amp * (top * (1 - b) + (grid[j1, i] * (1 - a) + grid[j1, i1] * a) * b)
        total += amp
        amp *= 0.5
        fx, fy = fx * 2, fy * 2
    return out / total


def cells(rng, nx, ny, dx=0.0, dy=0.0):
    """เซลล์โวโรนอยที่ต่อกันได้ → ระยะถึงขอบเซลล์ (พิกเซล) และเลขสุ่มประจำเซลล์"""
    w, h = N / nx, N / ny
    px, py, tone = rng.random((ny, nx)), rng.random((ny, nx)), rng.random((ny, nx))
    x, y = X + dx, Y + dy
    i, j = np.floor(x / w).astype(int), np.floor(y / h).astype(int)
    d1, d2, who = np.full((N, N), 1e9), np.full((N, N), 1e9), np.zeros((N, N))
    for dj in (-2, -1, 0, 1, 2):
        for di in (-2, -1, 0, 1, 2):
            a, b = (i + di) % nx, (j + dj) % ny
            d = np.hypot(
                (x - (i + di + px[b, a]) * w) / w, (y - (j + dj + py[b, a]) * h) / h
            )
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d))
            who = np.where(near, tone[b, a], who)
            d1 = np.where(near, d, d1)
    return (d2 - d1) * min(w, h), who


def ramp(t, *stops):
    t = np.clip(t, 0, 1)[..., None] * (len(stops) - 1)
    i = np.minimum(t.astype(int), len(stops) - 2)
    table = np.array(stops, float)
    return table[i[..., 0]] * (1 - (t - i)) + table[i[..., 0] + 1] * (t - i)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def water(rng):
    """น้ำใสสีเขียวฟ้า: ลายแดดเป็นตาข่ายบาง ริ้วคลื่นแบน"""
    swell = noise(rng, 3, 7)
    net = np.zeros((N, N))
    for nx, ny, amp in ((7, 15, 1.0), (13, 27, 0.55)):
        e, _ = cells(
            rng, nx, ny, (noise(rng, 4, 8) - 0.5) * 70, (noise(rng, 4, 8) - 0.5) * 34
        )
        net += amp * (1 - smooth(0.4, 5.5, e))
    rgb = ramp(0.25 + swell * 0.55, (58, 150, 172), (82, 184, 198), (112, 208, 212))
    rgb += (net * smooth(0.35, 0.7, noise(rng, 5, 10)))[..., None] * np.array(
        (46, 42, 34)
    )
    return rgb, None


def foam(rng):
    """ฟองขาวเป็นลูกไม้ พื้นโปร่ง"""
    e, _ = cells(
        rng, 24, 48, (noise(rng, 8, 16) - 0.5) * 26, (noise(rng, 8, 16) - 0.5) * 13
    )
    lace = 1 - smooth(1.0, 5.0, e)
    body = smooth(0.42, 0.68, noise(rng, 9, 18))
    alpha = np.clip(lace * 0.75 + body * 0.7, 0, 1)
    return np.ones((N, N, 3)) * np.array((240, 250, 250)), alpha * 235


def deck(rng):
    """ไม้กระดานขวางตามแกน x ของกริด ร่องมืด ลายไม้ หัวตะปู"""
    gx, gy = (X / 48 + Y / 24) / 2, (Y / 24 - X / 48) / 2
    per, rows = 512 / 96, 20
    v = gy / per * rows
    row = np.floor(v).astype(int)
    off, tone = rng.random(rows), rng.random((rows, 2))
    u = gx / (per / 2) + off[row % rows]
    # แถวเลื่อนไป 20 แถว = gx เลื่อนครบรอบพอดี จึงต่อกันได้
    part = np.floor(u).astype(int) % 2
    fv, fu = v - np.floor(v), (u - np.floor(u)) * (per / 2)
    grain = noise(rng, 6, 64, 3) * 0.5 + noise(rng, 16, 96, 2) * 0.5
    t = 0.3 + tone[row % rows, part] * 0.45 + (grain - 0.5) * 0.7
    rgb = ramp(t, (96, 66, 42), (150, 108, 68), (190, 146, 96))
    edge = np.minimum(fv, 1 - fv)
    end = np.minimum(fu, per / 2 - fu)
    dark = smooth(0.0, 0.13, edge) * smooth(0.0, 0.035, end)
    light = (1 - smooth(0.1, 0.24, fv)) * smooth(0.04, 0.1, fv)
    nail = np.hypot((end - 0.1) * 60, (edge - 0.3) * 13) < 1.5
    rgb = rgb * (0.34 + 0.66 * dark)[..., None] + light[..., None] * 16
    rgb[nail] *= 0.45
    return rgb, None


def cliff(rng):
    """ผาหินแดง: แท่งหินตั้งเหลื่อมกัน คั่นด้วยชั้นทับถม รอยแยกลึกบางแห่ง"""
    wx, wy = (noise(rng, 9, 5) - 0.5) * 40, (noise(rng, 5, 7) - 0.5) * 60
    big, tone = cells(rng, 14, 4, wx, wy)
    small, chip = cells(rng, 34, 9, wx * 0.8, wy * 0.8)
    band = (Y / N * 6 + (noise(rng, 3, 3) - 0.5) * 0.7 + tone * 0.35) % 1
    ledge = (1 - smooth(0.0, 0.1, band)) + smooth(0.97, 1.0, band)
    grain = noise(rng, 48, 16, 3)
    t = 0.2 + tone * 0.3 + chip * 0.12 + band * 0.16 + (grain - 0.5) * 0.5
    rgb = ramp(t, (104, 44, 26), (164, 78, 42), (212, 122, 70), (236, 168, 108))
    deep = smooth(0.35, 0.65, noise(rng, 7, 4))
    crack = 1 - (1 - smooth(0.0, 5.0, big)) * (0.3 + 0.4 * deep)
    crack *= 1 - (1 - smooth(0.0, 2.4, small)) * 0.2 * (1 - deep)
    rgb = rgb * crack[..., None] * (1 - 0.3 * np.clip(ledge, 0, 1))[..., None]
    lip = smooth(0.1, 0.16, band) * (1 - smooth(0.16, 0.3, band))
    return rgb + lip[..., None] * 20, None


def floor(rng):
    """ลานหินเมืองบาดาล: แผ่นหินสี่เหลี่ยมตามกริด คั่นด้วยร่องทราย ลายเกล็ดนาคสลับแผ่น"""
    gx, gy = (X / 48 + Y / 24) / 2, (Y / 24 - X / 48) / 2
    k = 6 / (512 / 96)
    # 6 แผ่นต่อหนึ่งรอบของภาพ: เลื่อนภาพหนึ่งรอบ = เลื่อนเลขแผ่นครบจำนวนเต็ม จึงต่อกันได้
    u, v = gx * k, gy * k
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - i, v - j
    # เลขแผ่นจริงต้องซ้ำทุก (6, 6) และ (6, −6) ในกริด
    a = (i + j) % 12
    b = (i - j) % 12
    tone = rng.random((12, 12))[a, b]
    edge = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv))
    gap = smooth(0.02, 0.06, edge + (noise(rng, 24, 48, 2) - 0.5) * 0.05)
    grain = noise(rng, 10, 20, 5)
    rgb = ramp(
        0.2 + tone * 0.35 + (grain - 0.5) * 0.9,
        (112, 158, 156),
        (152, 196, 188),
        (200, 226, 210),
    )
    ring = np.hypot(fu - 0.5, fv - 0.5)
    scale = np.abs(np.sin(ring * 42)) * (ring < 0.4) * ((i + j) % 2 == 0)
    rgb = rgb * (1 - 0.2 * smooth(0.75, 1.0, scale))[..., None]
    rgb += ((1 - smooth(0.06, 0.12, edge)) * smooth(0.03, 0.07, edge))[..., None] * 16
    sand = np.array((150, 150, 122)) * (0.7 + 0.3 * grain)[..., None]
    rgb = rgb * gap[..., None] + sand * (1 - gap)[..., None]
    moss = smooth(0.6, 0.78, noise(rng, 7, 14))[..., None] * 0.5
    return rgb * (1 - moss) + np.array((70, 128, 110)) * moss, None


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", default="assets/rpg/env")
    ap.add_argument("--quality", type=int, default=84)
    a = ap.parse_args()
    for k, draw in enumerate((water, foam, deck, cliff, floor)):
        rgb, alpha = draw(np.random.default_rng(2027 + k))
        px = np.clip(rgb, 0, 255).astype(np.uint8)
        im = (
            Image.fromarray(px)
            if alpha is None
            else Image.fromarray(
                np.dstack([px, np.clip(alpha, 0, 255).astype(np.uint8)])
            )
        )
        path = Path(a.out) / f"sea_{draw.__name__}.webp"
        im.save(path, quality=a.quality, alpha_quality=40, method=6)
        print(path, round(path.stat().st_size / 1024), "KB")


if __name__ == "__main__":
    main()
