"""เครื่องกลึงยันศูนย์ แกนหมุนตามแกน Y หัวเครื่องอยู่ด้าน -Y (+Z ใน .glb) คนยืนด้าน +X

หน่วยตอนปั้นเป็นเซนติเมตร workpiece คือผิวเดิม turned คือผิวที่กลึงแล้ว ซ่อนอยู่ข้างใน
"""

import math

from kit import box, export, extrude, join, lathe, pipe, polar, reset, rod
from labkit import block, handwheel, knob, put

UP, RIGHT = (0, 0, 1), (1, 0, 0)
CZ = 64  # ความสูงศูนย์
RAW, CUT = 5, 4.3
VIEW = [68, 20]
EXPLODE = {
    "bed": (0, 0, -25),
    "chuck": (0, 0, 35),
    "workpiece": (0, 12, 45),
    "turned": (0, 12, 65),
    "carriage": (35, 0, -5),
    "cross_slide": (50, 0, 14),
    "tool": (40, 0, 32),
    "tailstock": (0, 35, 20),
}
MOVES = {
    "spindle": {n: ("turn", (0, 1, 0), 360) for n in ("chuck", "workpiece", "turned")},
    "feed": {"carriage": ("slide", (0, -32, 0))},
    "retract": {"cross_slide": ("slide", (7, 0, 0))},
}
HIDDEN = {"turned": "workpiece"}
FOLLOW = {"cross_slide": "carriage", "tool": "cross_slide"}
TIP = (RAW + 0.15, 36, CZ)


def bed():
    parts = [box((-15, 15), (-72, 104), (26, 34), "paint_green")]
    for x in (-10, 10):
        parts.append(box((x - 3.5, x + 3.5), (-26, 104), (33.9, 40), "machined"))
    for y0, y1 in ((-72, -30), (72, 102)):
        parts.append(box((-16, 16), (y0, y1), (0, 26.1), "paint_green"))
    parts.append(box((-18, 20), (-30.1, 72.1), (12, 15), "forged"))
    head = block(
        (-18, 18),
        (-72, -28),
        (39, 88),
        "paint_green",
        [rod(6.2, -34, -20, (0, 0, CZ), n=28)],
    )
    parts.append(head)
    parts.append(box((-18, 18), (-72, -28), (33.9, 39.1), "paint_green"))
    parts.append(pipe(9, 6.2, -28.1, -26, (0, 0, CZ), n=28, mat="forged"))
    levers = []
    for y, z in ((-60, 80), (-48, 80), (-36, 80)):
        levers += put(knob((0, 0, 0), 2.6, 2.6), (18, y, z), 90)
    parts += levers
    for y, mat in ((-62, "paint_red"), (-54, "paint_yellow")):
        parts.append(rod(2, 17.9, 19.6, (0, y, 46), RIGHT, 16, mat))
    parts.append(rod(1.2, -28.1, 100, (18.5, 0, 31), n=12))  # เพลานำ
    parts.append(box((15, 20), (98, 103), (28, 34), "forged"))
    return join("bed", parts, (0, 0, 0))


def chuck():
    o = (0, 0, CZ)
    body = [(5.3, -25.5), (15, -25.5), (16, -24.5), (16, -15), (15, -14), (5.3, -14)]
    parts = [lathe(body, o, n=40, mat="forged", closed=True)]
    parts.append(rod(5.6, -32, -25.4, o, n=24))
    for k in range(3):
        a = math.tau * k / 3 + math.pi / 2
        for r0, r1, y1 in ((RAW + 0.2, 9, -5), (8.9, 13, -9)):
            jaw = [polar(r0, a, -2), polar(r1, a, -2), polar(r1, a, 2), polar(r0, a, 2)]
            parts.append(extrude([(x, CZ + z) for x, z in jaw], -14.1, y1, "machined"))
        x, z = polar(16, a + math.pi / 3)
        parts.append(
            rod(
                1.3,
                -20.5,
                -18.5,
                (x * 0.96, 0, CZ + z * 0.96),
                (0, 1, 0),
                8,
                "blackened",
            )
        )
    return join("chuck", parts, (0, -14, CZ))


def bar(name, r, mat, gap):
    """มีรูยันศูนย์ที่ปลาย"""
    y0, y1 = -13.5 + gap, 50 - gap
    prof = [(0, y0), (r, y0), (r, y1 - 0.4), (r - 0.4, y1), (2.2, y1), (0, y1 - 2.2)]
    return join(name, [lathe(prof, (0, 0, CZ), n=36, mat=mat)], (0, y0, CZ))


def carriage():
    y0, y1 = 24, 48
    parts = [box((-15, 24), (y0, y1), (40.1, 45), "paint_green")]
    parts.append(box((20, 24), (y0 + 1, y1 - 1), (20, 40.2), "paint_green"))
    parts += handwheel((27, y0 + 7, 30), 5.5, RIGHT, "machined")
    parts.append(rod(1, 23.9, 28, (0, y0 + 7, 30), RIGHT, 10))
    parts.append(rod(0.8, 27, 31, (0, y0 + 11.5, 30), RIGHT, 10, "plastic"))
    parts.append(box((23.9, 26), (y1 - 9, y1 - 4), (25, 27), "paint_red"))
    parts.append(box((-13, 22), (33, 39), (44.9, 46), "machined"))
    return join("carriage", parts, (0, 36, 40))


def cross_slide():
    parts = [box((3, 27), (29, 43), (46.1, 51), "forged")]
    parts.append(box((8, 26), (31, 41), (50.9, 56), "machined"))
    parts.append(box((11, 21), (31, 41), (55.9, CZ - 2.1), "blackened"))
    parts.append(box((11, 21), (39, 41), (CZ - 2.2, CZ + 2), "blackened"))
    parts.append(box((11, 21), (31, 41), (CZ + 0.6, CZ + 5), "blackened"))
    parts.append(rod(2.4, CZ + 4.9, CZ + 8, (16, 36, 0), UP, 6, "forged"))
    parts.append(rod(0.7, 0, 9, (16, 36, CZ + 7), (0.5, -1, 0.35), 10))
    for y in (33, 36.5):
        parts.append(rod(0.7, CZ + 4.9, CZ + 6, (12.3, y, 0), UP, 6, "machined"))
    parts += handwheel((31, 36, 48.5), 3.8, RIGHT, "machined", 20)
    parts.append(rod(0.9, 26.9, 32, (0, 36, 48.5), RIGHT, 10))
    return join("cross_slide", parts, (16, 36, 46))


def tool():
    """มีดกลึงปาดหน้าปลายคาร์ไบด์สีทอง"""
    x, y, z = TIP
    shank = extrude(
        [(x + 2, z - 1.9), (20, z - 1.9), (20, z + 0.5), (x + 2, z + 0.5)],
        34,
        38.5,
        "forged",
    )
    tip = extrude(
        [(x + 0.5, z - 1.4), (x + 4, z - 1.4), (x + 4, z), (x, z)],
        y - 0.3,
        y + 1.9,
        "brass",
    )
    return join("tool", [shank, tip], TIP)


def tailstock():
    o = (0, 0, CZ)
    parts = [box((-14, 14), (66, 90), (40.1, 44), "forged")]
    parts.append(
        extrude([(-10, 43.9), (10, 43.9), (7, CZ), (-7, CZ)], 68, 88, "paint_green")
    )
    parts.append(rod(8, 66, 90, o, n=28, mat="paint_green", bevel=1))
    parts.append(rod(3.6, 56, 66.1, o, n=24))
    parts.append(
        lathe([(0, 48.2), (2.9, 51.6), (2.9, 56.1), (0, 56.1)], o, n=24, mat="machined")
    )
    parts += handwheel((0, 94, CZ), 7, (0, 1, 0), "machined")
    parts.append(rod(1.4, 89.9, 95, o, n=12))
    parts.append(rod(0.9, 0, 12, (6, 74, CZ + 5), (0.5, -0.2, 1), 10))
    return join("tailstock", parts, (0, 78, 40))


def build():
    reset()
    objs = [
        bed(),
        chuck(),
        bar("workpiece", RAW, "forged", 0),
        bar("turned", CUT, "machined", 0.1),
    ]
    objs += [carriage(), cross_slide(), tool(), tailstock()]
    scale = export("lab-lathe.glb", objs)
    return scale, {
        "raw_radius": round(RAW * scale, 6),
        "turned_radius": round(CUT * scale, 6),
        "motion": {
            "spindle": "ตามเข็มเมื่อมองจาก +Z (หัวเครื่อง) ผิวงานวิ่งลงหามีด 0-1 = หนึ่งรอบ",
            "feed": "มีดเดินเข้าหาหัวเครื่อง",
            "retract": "ถอยมีดออก; กินลึก = ค่าลบ ( -(raw_radius-turned_radius)/ระยะ slide )",
            "workpiece, turned": "แสดง turned แล้วลด scale.z ของ workpiece ให้ปลายอยู่ที่มีด"
            " (จุดหมุนอยู่ฝั่งหัวจับ)",
        },
    }
