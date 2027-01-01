"""เครื่องยนต์เทอร์โบแฟนสองแกนหมุน ผ่าครึ่งตามยาว

หน่วยตอนปั้นเป็นเซนติเมตร เพลาอยู่ตามแกน Y ลมเข้าจาก -Y (+Z ใน .glb)
แกนช้า: fan + shaft + turbine_lp   แกนเร็ว: compressor (รวมเพลากลวง) + turbine_hp
"""

import math
from itertools import pairwise

from kit import cutaway, export, join, lathe, polar, reset, rod, solid

FAN_R, FAN_HUB = 86.8, 24
SPOOL = 2.5
STAGES = [  # ชุดอัด: y, รัศมีโคน, รัศมีปลาย
    (-38 + 11 * i, 26.3 + 0.65 * i, 43.1 - 1.45 * i) for i in range(6)
]

# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (ซม. แกนตอนปั้น)
EXPLODE = {
    "housing": (-190, 0, 0),
    "fan": (0, -90, 0),
    "compressor": (0, -10, 0),
    "combustor": (0, 130, 0),
    "turbine_hp": (0, 165, 0),
    "turbine_lp": (0, 200, 0),
    "nozzle": (0, 240, 0),
    "shaft": (0, 0, -120),
}


def blades(count, y, r0, r1, chord, thick, root, tip, mat, rows=2, left_only=False):
    """ใบแผ่นบางบิดจากมุมโคนไปมุมปลาย (องศาจากแนวแกน)

    ใบหมุนใช้มุมลบ ใบนิ่งใช้มุมบวก ตรงกับการหมุนทวนเข็มเมื่อมองจากด้านลมเข้า
    """
    parts = []
    for k in range(count):
        a = math.tau * (k + 0.5) / count
        if left_only and math.cos(a) > -0.12:
            continue
        verts = []
        for j in range(rows):
            f = j / (rows - 1)
            r, b = r0 + (r1 - r0) * f, math.radians(root + (tip - root) * f)
            for u, v in (
                (-chord / 2, 0),
                (0, -thick / 2),
                (chord / 2, 0),
                (0, thick / 2),
            ):
                side = u * math.sin(b) + v * math.cos(b)
                x, z = polar(r, a, side)
                shrink = r / math.hypot(r, side)  # ให้ปลายใบอยู่บนวงกลมพอดี
                verts.append(
                    (x * shrink, y + u * math.cos(b) - v * math.sin(b), z * shrink)
                )
        faces = [(0, 1, 2, 3), tuple(range(4 * rows - 4, 4 * rows))]
        for j in range(rows - 1):
            p = 4 * j
            faces += [
                (p + i, p + (i + 1) % 4, p + 4 + (i + 1) % 4, p + 4 + i)
                for i in range(4)
            ]
        parts.append(solid(verts, faces, mat))
    return parts


def half(prof, n=40, mat="titanium"):
    return cutaway(lathe(prof, n=n, mat=mat, closed=True), x0=0)


def housing():
    nacelle = [(82, -126), (86, -130), (92, -124), (101, -80), (102, -40), (97, 40)]
    nacelle += [(79, 112), (77, 112), (84, 50), (88, -30), (88, -100)]
    core = [(46, -63), (53, -48), (58, 0), (59, 70), (53, 131.5), (49.5, 131.5)]
    core += [
        (44, 97),
        (42.6, 82),
        (45, 76),
        (45, 34),
        (36.5, 22),
        (44.5, -44),
        (45, -56),
    ]
    hub = [(11, -66), (25, -66), (25.5, -46), (11, -46)]
    parts = [half(nacelle, 44, "paint_white"), half(core), half(hub, 24, "aluminium")]
    parts += blades(14, -42, 52, 88.5, 12, 1.6, 12, 6, "aluminium", left_only=True)
    parts += blades(8, -55, 24.5, 46, 9, 1.6, 0, 0, "aluminium", left_only=True)
    for (y, r0, r1), after in pairwise(STAGES):
        mid, tip = (y + after[0]) / 2, (r1 + after[2]) / 2
        parts += blades(
            20, mid, r0 + 1.3, tip + 1.5, 3.4, 0.6, 22, 22, "forged", left_only=True
        )
    for y, r0, r1 in (
        (79.5, 31, 43.2),
        (99.5, 27.5, 45.2),
        (109.5, 27.5, 46.6),
        (119.5, 27.5, 48),
    ):
        parts += blades(18, y, r0, r1, 3.2, 0.7, 32, 32, "superalloy", left_only=True)
    return join("housing", parts, (0, 0, 0))


def fan():
    spinner = [(0, -122), (7, -117), (15, -106), (22, -94), (FAN_HUB, -84)]
    spinner += [(FAN_HUB, -70), (10.3, -70), (10.3, -89), (0, -89)]
    parts = [lathe(spinner, n=28, mat="blackened")]
    parts += blades(
        18, -82, FAN_HUB - 0.8, FAN_R, 17, 1.5, -24, -58, "titanium", rows=5
    )
    return join("fan", parts, (0, 0, 0))


def compressor():
    drum = [(13.5, -43), (26, -43), (30, 22), (30, 24), (17, 27), (17, 95), (13.5, 95)]
    parts = [lathe(drum, n=32, mat="forged", closed=True)]
    for y, r0, r1 in STAGES:
        parts += blades(18, y, r0 - 0.3, r1, 5, 0.8, -40, -50, "machined")
    return join("compressor", parts, (0, 0, 0))


def combustor():
    """ห้องเผาไหม้วงแหวน เปิดท้ายเข้ากังหัน มีหัวฉีดเชื้อเพลิงรอบวง"""
    wall = [(22, 75), (22, 37), (26, 31), (38, 31), (43, 37), (43, 75), (41.6, 75)]
    wall += [(41.6, 38), (37, 32.6), (27, 32.6), (23.4, 38), (23.4, 75)]
    parts = [half(wall, 40, "superalloy")]
    for k in range(12):
        a = math.tau * (k + 0.5) / 12
        if math.cos(a) < -0.1:
            x, z = polar(32, a)
            parts.append(rod(1.8, 26, 37, (x, 0, z), n=10, mat="machined"))
    return join("combustor", parts, (0, 0, 0))


def turbine_hp():
    disc = [
        (17.3, 84),
        (22, 84),
        (24, 86),
        (30, 85),
        (30, 93),
        (24, 92),
        (22, 94),
        (17.3, 94),
    ]
    parts = [lathe(disc, n=32, mat="forged", closed=True)]
    parts += blades(26, 89, 29.6, 41.8, 6.5, 1.3, -38, -48, "superalloy")
    return join("turbine_hp", parts, (0, 0, 0))


def turbine_lp():
    drum = [(10.3, 101), (26, 101), (26.5, 128), (22, 130), (10.3, 130)]
    parts = [lathe(drum, n=32, mat="forged", closed=True)]
    for y, tip in ((104.5, 44.4), (114.5, 45.9), (124.5, 47.4)):
        parts += blades(20, y, 25.6, tip, 5, 1, -36, -48, "superalloy")
    return join("turbine_lp", parts, (0, 0, 0))


def shaft():
    return join("shaft", [rod(10, -88.5, 129, n=24, bevel=1)], (0, 0, 0))


def nozzle():
    shell = [(53, 131.8), (41, 168), (39.8, 168), (49.5, 131.8)]
    plug = [(0, 131.5), (25, 131.5), (24, 145), (14, 168), (4, 186), (0, 188)]
    parts = [half(shell, 40, "superalloy"), lathe(plug, n=28, mat="superalloy")]
    parts += blades(8, 139, 24, 49, 10, 1.4, 0, 0, "superalloy", left_only=True)
    return join("nozzle", parts, (0, 0, 0))


def build():
    reset()
    objs = [housing(), fan(), compressor(), combustor(), turbine_hp(), turbine_lp()]
    scale = export("turbofan.glb", [*objs, shaft(), nozzle()])
    return scale, {
        "fan_radius": round(FAN_R * scale, 6),
        "stages": {"compressor": len(STAGES), "turbine_hp": 1, "turbine_lp": 3},
        "spool_ratio": SPOOL,
        "motion": {
            "a": "มุมแกนช้า องศา ทวนเข็มเมื่อมองจาก +Z (ด้านลมเข้า)",
            "fan, shaft, turbine_lp": "rotation.z = a",
            "compressor, turbine_hp": "rotation.z = a*spool_ratio (ตัวอย่าง ปรับได้)",
            "bypass": "ลมนอกแกน: ผ่าน fan แล้วไหลระหว่างเสื้อนอกกับเสื้อแกน",
            "core": "ลมแกน: fan, compressor, combustor, turbine_hp, turbine_lp, nozzle",
        },
    }
