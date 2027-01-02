"""เครื่องกดคอนกรีตสี่เสากับก้อนลูกบาศก์ รอยแตกเป็นทรงนาฬิกาทราย"""

import math

from kit import box, export, extrude, join, lathe, reset, rod
from labkit import block, dial, knob, needle, needle_axis, put
from mathutils import Vector

UP = (0, 0, 1)
SIDE, Z0 = 30, 46.1
GAP = 1.9
VIEW = [30, 14]
EXPLODE = {
    "frame": (0, 0, 0),
    "platen_top": (0, -80, 45),
    "cube": (0, -80, 0),
    "cracks": (0, -125, 0),
    "platen_bottom": (0, -80, -25),
    "needle": (0, -20, 0),
}
MOVES = {
    "load": {"platen_bottom": ("slide", (0, 0, GAP - 0.1))},
    "dial": {"needle": ("turn", needle_axis(), 270)},
}
HIDDEN = {"cracks": None}
FOLLOW = {"cube": "platen_bottom", "cracks": "platen_bottom"}
DIAL = (58, -14.5, 78)


def frame():
    base = block(
        (-36, 36), (-26, 26), (0, 22), "paint_green", [rod(12.6, 14, 30, axis=UP, n=32)]
    )
    parts = [base, box((-36, 36), (-25, 25), (96, 118), "paint_green")]
    for x in (-27, 27):
        for y in (-18, 18):
            parts.append(rod(3.8, 21.5, 97, (x, y, 0), UP, 20))
            parts.append(rod(6, 117.9, 123, (x, y, 0), UP, 6, "blackened"))
            parts.append(rod(6, 21.9, 25, (x, y, 0), UP, 6, "blackened"))
    parts.append(rod(11, 117.9, 121, axis=UP, n=28, mat="forged"))
    # ตู้ไฮดรอลิกกับหน้าปัดแรง
    parts.append(box((42, 74), (-14, 18), (0, 92), "paint_grey"))
    parts.append(box((35, 43), (2, 8), (8, 14), "blackened"))
    parts += dial(DIAL, 12, ticks=20)
    for x, mat in ((50, "paint_green"), (58, "paint_red")):
        parts += put([rod(2.6, -1.6, 0.1, n=18, mat=mat, bevel=0.4)], (x, -14, 54))
    parts += knob((67, -14, 54), 3.4, 3.5)
    for k in range(5):
        parts.append(
            box((48, 68), (-14.3, -13.5), (14 + 4 * k, 15.6 + 4 * k), "blackened")
        )
    return join("frame", parts, (0, 0, 0))


def platen_top():
    """แผ่นบนมีบ่าทรงกลม เอียงตามหน้าก้อนได้เล็กน้อย"""
    prof = [(0, 78), (20, 78), (20, 84), (14, 85)]
    prof += [(14 * math.cos(a), 85 + 7 * math.sin(a)) for a in (0.35, 0.7, 1.0)]
    prof += [(6, 91.2), (6, 95.9), (0, 95.9)]
    return join("platen_top", [lathe(prof, axis=UP, n=40)], (0, 0, 85))


def platen_bottom():
    prof = [(0, 15), (12, 15), (12, 38), (20, 40), (20, 46), (0, 46)]
    return join("platen_bottom", [lathe(prof, axis=UP, n=40)], (0, 0, 46))


def cracks():
    """รอยแตกบนสี่ด้าน จากมุมสอบเข้ากลาง"""
    lines = [
        [
            (-13, 29.5),
            (-10.5, 25),
            (-11, 22),
            (-7.5, 17),
            (-8, 14),
            (-9.5, 9),
            (-12.5, 1),
        ],
        [(12.5, 29.5), (11, 24), (8.5, 20.5), (8.8, 15), (7, 12), (10.5, 7), (12, 0.8)],
        [(-3, 29.5), (-2, 24), (-4, 19), (-1.5, 14), (-3, 8), (-1, 0.8)],
        [(-7.5, 17), (-4, 15.5), (-1.5, 14)],
        [(8.8, 15), (4.5, 16.8), (2, 21), (3, 27)],
    ]
    parts = []
    for yaw in (0, 90, 180, 270):
        flip = -1 if yaw % 180 else 1
        face = []
        for line in lines:
            pts = [Vector((flip * u, Z0 + v)) for u, v in line]
            left, right = [], []
            for i, p in enumerate(pts):
                d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
                w = 0.32 if 0 < i < len(pts) - 1 else 0.08
                left.append(tuple(p + Vector((-d.y, d.x)) * w))
                right.append(tuple(p - Vector((-d.y, d.x)) * w))
            face.append(
                extrude(
                    left + right[::-1], -SIDE / 2 - 0.12, -SIDE / 2 - 0.04, "rubber"
                )
            )
        parts += put(face, (0, 0, 0), yaw)
    return join("cracks", parts, (0, 0, Z0))


def build():
    reset()
    h = SIDE / 2
    cube = join(
        "cube", [box((-h, h), (-h, h), (Z0, Z0 + SIDE), "concrete")], (0, 0, Z0)
    )
    objs = [frame(), platen_top(), platen_bottom(), cube, cracks()]
    scale = export("lab-press.glb", [*objs, needle("needle", DIAL, 12)])
    return scale, {
        "cube_side": round(SIDE * scale, 6),
        "motion": {
            "load": "แผ่นล่างยกก้อนขึ้นจนชนแผ่นบน (1 = สัมผัส) แล้วแรงจึงขึ้น",
            "dial": "เข็มแรงกด 0-1 ของเต็มสเกล ค้างที่ค่าสูงสุดเมื่อก้อนแตก",
            "cracks": "ซ่อนไว้ก่อน แสดงเมื่อถึงกำลังอัด",
        },
    }
