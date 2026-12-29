"""แผ่นเอฟเฟกต์ของมอนธรรมดา 5 ชนิด ชุดเดียว (render_fx.py เรียกใช้): แต่ละชนิดมี
<ชนิด>_t<ทิศ>_<ภาพ> ทางเขี้ยว/กระบอง/มือ/งาตอนฟาด · <ชนิด>_p รอยบนพื้นของตีปกติ (30 หน่วย) · <ชนิด>_s ลายในวงทุบของตัวแรร์ (80 หน่วย)
<ชนิด>_u ของที่ผุดในวงทุบ · เล็กและเรียบกว่าบอส ไม่มีร่างหิน ขอบแดงเข้มไล่เข้าดำเหมือนกัน"""

import math
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from fx_bosses import CHAD, EDGE, GHOUL, KABANG, NAGA, blob, both, girdle, half, hem, hoop, inlay, limb, lotus, palm, smoke, tubes
from render_fx import BLOOD, around, black, blaze, blur, curl, flame, grid, haul, noise, over, paint, rim_of, shapes

# เหรามีสามสี เกมย้อมทับ (tint) จึงวาดเป็นสีขาวหม่น
FIN = [*EDGE, (0.5, (128, 112, 112)), (0.78, (198, 188, 182)), (1.0, (250, 246, 238))]
IVORY = [*EDGE, (0.5, (134, 78, 42)), (0.76, (206, 164, 108)), (1.0, (244, 228, 190))]
CLAY = [*EDGE, (0.5, (104, 56, 34)), (0.78, (162, 104, 66)), (1.0, (222, 182, 134))]

# ทางอาวุธตั้งแต่ภาพง้างสุดถึงฟาด วัดจาก <ชนิด>.blend: ms, โคน (ไปหน้า ขวามือ สูงบนจอ), ปลาย
PATH = {
    "naga": [[(-67, -3.1, -0.9, 24.8, 5.8, -0.9, 21.8), (0, -0.6, -0.8, 23.3, 8, -0.8, 20), (33, 12, -0.4, 16.5, 19.6, -0.4, 11.6), (67, 22.9, 0, 10.7, 29.3, 0, 4.9)]],
    "hera": [[(-67, 7.2, 0, 29.2, 21.1, 0, 25.3), (0, 11.1, 0, 28.7, 24.7, 0, 23.9), (33, 30.8, 0, 20.7, 41.8, 0, 12.3), (67, 41.4, 0, 8.9, 49.2, 0, -1.7)]],
    "pret": [[(-67, 0.3, s * 11.2, 56.6, 0, s * 12.9, 68.6), (0, 4.3, s * 10.5, 53.1, 5.6, s * 12.2, 65), (33, 28.7, s * 9.1, 39.3, 42.3, s * 9.6, 41.4), (67, 34.7, s * 6.2, 16.6, 41, s * 5.9, 6.3)] for s in (-1, 1)],
    "kumbhan": [[(-67, -1.8, 7.5, 38.3, -22.3, 4.3, 52.6), (0, 2.7, 6.7, 35.8, -17.4, -0.6, 49.2), (33, 17, 6, 21.5, 33.3, 4.2, 39.4), (67, 19.2, 3.1, 14, 43.4, -3.8, 7)]],
    "kochasi": [[(-67, 10.1, s * 2.8, 50.9, 21.5, s * 5, 58.6), (0, 14.4, s * 2.8, 48.9, 26.3, s * 5, 56), (33, 30.8, s * 2.8, 34.6, 44.8, s * 5, 37.7), (67, 37.3, s * 2.8, 19.2, 51.7, s * 5, 18.5)] for s in (-1, 1)],
}
FAT = {"naga": 4.6, "hera": 5.2, "pret": 4.6, "kumbhan": 7, "kochasi": 4.2}


def swings(kind):
    out = {}
    for d in range(8):
        for i, now in enumerate((26, 52, 74, 104)):
            im = None
            for k, p in enumerate(PATH[kind]):
                q = haul(p, d, now, 78, BLOOD, size=(150, 170), seed=811 + 9 * k, fat=FAT[kind])
                im = q if im is None else over(im, q)
            out[f"{kind}_t{d}_{i}"] = half(im)
    return out


def scale(polys, k, dx=0.0, dy=0.0):
    return [[(x * k + dx, y * k + dy) for x, y in p] for p in polys]


def stand(w, h, parts, stops, seed, foot=0.8):
    """ของแข็งตั้งบนพื้น (ท่อเรียว) โคนจมดิน"""
    H, lit, edge = tubes(w, h, parts)
    X, Y = grid(w, h)
    grain = noise(H.shape, (5, 14), seed)
    al = blur(H, 0.3) * np.clip((h * (foot - 0.5) - 5 * (X / w * 2) ** 2 - Y) / 3, 0, 1)
    heat = np.clip(0.2 + 0.72 * lit + 0.14 * (grain - 0.5) - 0.12 * edge, 0, 1)
    return over(black(blur(al, 1.6) * 0.8), paint(heat, al, stops))


def fangs(k):
    """รอยเขี้ยวคู่"""
    return both([flame(11 * k, -14 * k, 1.75, 29 * k, 0.9, fat=0.15)])


def naga():
    """ฉก: รอยเขี้ยวคู่ในวงน้ำ · ทุบ: คลื่นลายไทยวน น้ำผุดรอบวง"""
    waves = [curl(math.cos(q) * 44, math.sin(q) * 44, q + 1.5, 40, -4.0, 3.4) for k in range(10) for q in [k / 10 * math.tau]]
    small = [curl(math.cos(q) * 15, math.sin(q) * 15, q + 1.5, 19, -4.0, 1.9) for k in range(7) for q in [k / 7 * math.tau]]
    out = inlay("naga_p", 68, 31, [(small, NAGA, 0.7), (hoop(68, 0, 13), CHAD, 0.3), (fangs(0.72), KABANG, 0.84)], 821)
    out |= inlay("naga_s", 176, 79, [*hem(79, NAGA, 22, 0.6), (waves, NAGA, 0.72), *girdle(176, 34, NAGA, 24), (hoop(176, 0, 30), CHAD, 0.28), (fangs(1.5), KABANG, 0.82)], 823)
    jet = [flame(x, rim_of(x, 9) - 1, q, ln, bd, fat=ft) for x, q, ln, bd, ft in ((-6, -2.0, 18, -1.2, 0.2), (6, -1.14, 20, 1.2, 0.2), (-2, -1.72, 30, -1.0, 0.17), (3, -1.42, 34, 1.0, 0.16))]
    return out | blaze("naga_u", 825, 42, 44, jet, 9, 6, NAGA)


def kumbhan():
    """กระบอง: ดินแตกเป็นกลีบ · ทุบ: ดอกบัวดินแตก หินผุดเป็นซี่"""
    crack = around(7, 7, 23, 0.5, 0.2, 0.2), around(7, 6, 15, -0.5, 0.24, 0, 0.5)
    out = inlay("kumbhan_p", 68, 31, [(crack[1], KABANG, 0.6), (crack[0], CLAY, 0.7), (hoop(68, 0, 8), CHAD, 0.34)], 831)
    petals = around(9, 26, 36, 0.6, 0.3, 0.1), around(9, 24, 28, -0.6, 0.3, -0.1, 0.5)
    out |= inlay("kumbhan_s", 176, 79, [*hem(79, CLAY, 20, 0.4), (petals[1], KABANG, 0.6), (petals[0], CLAY, 0.72), *girdle(176, 24, CLAY, 18), *lotus(CLAY, 0.56)], 833)
    for i, (lean, ht) in enumerate(((0.12, 34), (0.4, 27))):
        rock = [limb([(6 * lean * s + dx, 13, r), (dx + s * lean * 14, 13 - ht * k * 0.55, r * 0.8), (dx + s * lean * 26, 13 - ht * k, 0.6)], 60) for dx, s, k, r in ((-7, -1.4, 0.62, 4.2), (8, 1.5, 0.72, 4.6), (0, 0.6, 1, 6.2))]
        out[f"kumbhan_u_{i}"] = stand(48, 54, rock, CLAY, 835 + i)
    return out


def pret():
    """ตะปบ: รอยฝ่ามือยาวจมดิน · ทุบ: วงควันล้อมรอยมือ มือควันผุดคว้า"""
    swirl = around(12, 46, 28, 0.9, 0.26, 0.3), around(12, 44, 20, -0.9, 0.26, -0.2, 0.5)
    prints = [t for s in (-1, 1) for t in palm(s * 11, 10, -math.pi / 2 + 0.16 * s, 0.68, 1.3)]
    out = inlay("pret_p", 68, 31, [(blob(68, prints), GHOUL, 0.66)], 841)
    out |= inlay("pret_s", 176, 79, [*hem(79, GHOUL, 20, -0.5), (swirl[1], CHAD, 0.62), (swirl[0], GHOUL, 0.7), (hoop(176, 0, 40), CHAD, 0.24), (blob(176, palm(-2, 17, -math.pi / 2, 1.15, 1.5)), KABANG, 0.72)], 843)
    for i, (k, lean, c) in enumerate(((0.74, 0.2, 0.3), (0.62, 0.4, 0.45))):
        arm = limb([(-2, 3, 6 * k), (lean * 8, -13 * k, 4.2 * k), (lean * 14, -26 * k, 3.6 * k)], 80)
        im = smoke(60, 104, [arm, *palm(lean * 14, -26 * k, -math.pi / 2 + lean, k, 1.3, c)], 845 + i, 0.14)
        im[:, :, 3] *= np.clip((3 - grid(60, 104)[1]) / 7, 0, 1)
        out[f"pret_u_{i}"] = im
    return out


def tusk(x, y, s, ln, r):
    return limb([(x, y, r), (x + s * ln * 0.3, y - ln * 0.36, r * 0.86), (x + s * ln * 0.28, y - ln * 0.74, r * 0.58), (x + s * ln * 0.02, y - ln, 0.5)], 90)


def kochasi():
    """งาเสย: ร่องงาคู่โค้งเข้าหากัน · ทุบ: วงงาซ้อนแผงคอเปลว งาผุดเป็นคู่"""
    gash = both([flame(9, 20, -1.1, 46, -1.7, fat=0.17)])
    ruff = around(14, 14, 17, 0.9, 0.22, 0.3)
    out = inlay("kochasi_p", 68, 31, [(ruff, CHAD, 0.5), (gash, IVORY, 0.82)], 851)
    tusks = [p for k in range(6) for q in [k / 6 * math.tau] for s in (1, -1) for p in [flame(math.cos(q + 0.3 * s) * 37, math.sin(q + 0.3 * s) * 37, q + 0.7 * s, 36, -1.5 * s, fat=0.15)]]
    out |= inlay("kochasi_s", 176, 79, [*hem(79, IVORY, 22, 0.7), (around(16, 26, 34, 0.9, 0.24, 0.3), CHAD, 0.62), (tusks, IVORY, 0.78), *girdle(176, 24, IVORY, 18), *lotus(IVORY, 0.56)], 853)
    for i, (a, b) in enumerate(((38, 34), (30, 22))):
        out[f"kochasi_u_{i}"] = stand(56, 60, [tusk(-9, 17, -1, b, 4.4), tusk(9, 17, 1, a, 4.8)], IVORY, 855 + i)
    return out


def hera():
    """งับ: แนวเขี้ยวสองแถว · ทุบ: ครีบเหราคลี่เป็นพัด ครีบผุดรอบวง (สีขาวหม่น เกมย้อมตามสีเหรา)"""
    jaw = [flame(math.cos(q) * 25, math.sin(q) * 19, q + math.pi, 13, 0, fat=0.24) for s in (1, -1) for v in np.linspace(0.5, math.pi - 0.5, 6) for q in [s * v]]
    out = inlay("hera_p", 68, 31, [(around(14, 12, 18, 0.9, 0.2, 0.3), FIN, 0.4), (jaw, FIN, 0.82)], 861)
    fan = around(18, 28, 50, 0.5, 0.11, 0.2), around(18, 26, 38, 0.5, 0.13, 0.2, 0.5)
    out |= inlay("hera_s", 176, 79, [(fan[1], FIN, 0.46), (fan[0], FIN, 0.74), *girdle(176, 27, FIN, 20), (hoop(176, 0, 23), FIN, 0.32), (scale(fangs(1), 0.95), FIN, 0.86)], 863)
    for i, (n, ln) in enumerate(((5, 36), (4, 28))):
        w, h = 60, 56
        rays = [flame(0, 17, -math.pi / 2 + 0.42 * (k - (n - 1) / 2), ln * (1 - 0.09 * abs(k - (n - 1) / 2)), 0.5 if k >= n / 2 else -0.5, fat=0.15) for k in range(n)]
        m, core, (_, Y) = flat(w, h, rays), flat(w, h, [[(x * 0.5, 17 + (y - 17) * 0.86) for x, y in p] for p in rays]), grid(w, h)
        al = m * np.clip((17 - Y) / 5, 0, 1)
        rim = np.clip(m - blur(m, 0.9), 0, 1)
        out[f"hera_u_{i}"] = over(black(blur(al, 1.6) * 0.8), paint(np.clip(0.42 + 0.3 * np.clip((17 - Y) / ln, 0, 1) + 0.2 * core - 0.6 * rim, 0, 1), al, FIN))
    return out


def flat(w, h, polys):
    return blur(shapes(w, h, polys), 0.3)


def kind(f):
    return {**f(), **swings(f.__name__)}


def mob(_):
    with ProcessPoolExecutor(5) as pool:
        return {k: im for part in pool.map(kind, (naga, kumbhan, pret, kochasi, hera)) for k, im in part.items()}


SETS = {"mob": mob}
