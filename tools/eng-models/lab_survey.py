"""กล้องสำรวจแบบอิเล็กทรอนิกส์บนขาตั้ง กับปริซึมบนเสาเป้า

หน่วยตอนปั้นเป็นเซนติเมตร ตัวกล้องขยาย 1.7 เท่าเทียบกับขาตั้งให้เห็นชิ้นส่วน
ราบ = หมุนรอบแกนตั้ง ดิ่ง = หมุนรอบแกนนอน (X)
"""

import math

from kit import (
    boolean,
    box,
    export,
    extrude,
    join,
    lathe,
    pipe,
    polar,
    reset,
    rod,
    rounded,
    solid,
)
from labkit import block, screen

UP, RIGHT = (0, 0, 1), (1, 0, 0)
HEAD, AXIS = 100, 142  # หน้าขาตั้ง, แกนดิ่งของกล้อง
POLE_X = 78
VIEW = [26, 10]
EXPLODE = {
    "tripod": (0, 0, -20),
    "base": (0, 0, 8),
    "bubble": (0, -30, 16),
    "alidade": (0, 0, 40),
    "telescope": (0, -45, 40),
    "pole": (20, 0, -20),
    "prism": (20, 0, 20),
}
MOVES = {
    "horizontal": {"alidade": ("turn", UP, -360)},
    "vertical": {"telescope": ("turn", RIGHT, 25)},
    "level_x": {"bubble": ("slide", (0.75, 0, 0))},
    "level_y": {"bubble": ("slide", (0, 0.75, 0))},
}
FOLLOW = {"telescope": "alidade"}
SCREENS = {"reading": ("alidade", (0, -8.9, 7.5), 11, 5, 0)}


def tripod():
    parts = [
        lathe(
            [(4, HEAD - 5), (13, HEAD - 5), (14, HEAD - 3), (14, HEAD), (4, HEAD)],
            axis=UP,
            n=30,
            mat="paint_yellow",
            closed=True,
        )
    ]
    parts.append(rod(2.6, HEAD - 14, HEAD - 0.3, axis=UP, n=16, mat="brass"))
    parts.append(rod(4.2, HEAD - 15, HEAD - 10, axis=UP, n=8, mat="plastic"))
    for k in range(3):
        a = math.radians(90 + 120 * k)
        top, foot = (11, HEAD - 5), (46, 0)
        d = (foot[0] - top[0], foot[1] - top[1])
        length = math.hypot(*d)
        u = (d[0] / length, d[1] / length)

        def at(t, side, a=a, top=top, u=u):
            r, z = top[0] + u[0] * t, top[1] + u[1] * t
            x, y = polar(r, a, side)
            return (x, y, z)

        def bar(t0, t1, side, w, th, mat, a=a, at=at):
            """ไม้สี่เหลี่ยมตามแนวขา"""
            verts = []
            for t in (t0, t1):
                for s, n in ((-w, -th), (w, -th), (w, th), (-w, th)):
                    x, y, z = at(t, side + s)
                    verts.append(
                        (x + n * math.cos(a), y + n * math.sin(a), z + n * 0.35)
                    )
            quads = [(0, 1, 2, 3), (4, 5, 6, 7)]
            quads += [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
            return solid(verts, quads, mat)

        parts += [bar(0, 62, s * 3.6, 1.1, 1.1, "wood") for s in (-1, 1)]
        parts.append(bar(42, length - 6, 0, 1.9, 1.0, "wood"))
        parts.append(bar(57, 63, 0, 5.4, 1.7, "blackened"))
        parts.append(bar(-2, 5, 0, 5.2, 1.6, "blackened"))
        x0, x1 = at(length - 9, 0), at(length, 0)
        axis = tuple(q - p for p, q in zip(x0, x1, strict=True))
        parts.append(
            lathe([(0, 0), (2.5, 0), (2.5, 5), (0, 9)], x0, axis, 12, "forged")
        )
    return join("tripod", parts, (0, 0, HEAD))


def base():
    """ฐานสามสกรูปรับระดับ กับหลอดระดับกลม"""
    z = HEAD + 0.1
    tri = rounded([polar(15, math.radians(d)) for d in (90, 210, 330)], 3.5, 4)
    plate = []
    for z0, z1, mat in ((z, z + 1.6, "forged"), (z + 9, z + 12.5, "paint_green")):
        ob = extrude(tri, z0, z1, mat)
        for v in ob.data.vertices:  # วางแผ่นนอน
            v.co = (v.co.x, v.co.z, v.co.y)
        ob.data.flip_normals()
        plate.append(ob)
    parts = plate
    for d in (90, 210, 330):
        x, y = polar(8.8, math.radians(d))
        parts.append(rod(1, z + 1.5, z + 9.1, (x, y, 0), UP, 12))
        parts.append(rod(2.9, z + 3.5, z + 6.5, (x, y, 0), UP, 16, "blackened"))
    parts.append(rod(6.5, z + 12.4, z + 15, axis=UP, n=28, mat="forged"))
    # หลอดระดับด้านหน้า
    parts.append(box((-2, 2), (-10, -5), (z + 10, z + 12), "paint_green"))
    parts.append(pipe(3.1, 2.3, z + 10, z + 14, (0, -11, 0), UP, 24, "aluminium"))
    parts.append(rod(2.35, z + 10, z + 13, (0, -11, 0), UP, 24, "paint_yellow"))
    parts.append(pipe(1.35, 1.2, z + 12.9, z + 13.05, (0, -11, 0), UP, 24, "rubber"))
    return join("base", parts, (0, 0, z))


def bubble():
    z = HEAD + 13.3
    dome = [(0, z), (0.85, z), (0.7, z + 0.35), (0, z + 0.5)]
    return join(
        "bubble", [lathe(dome, (0, -11, 0), UP, 16, "paint_white")], (0, -11, z)
    )


def alidade():
    z = HEAD + 15.2
    parts = [
        lathe(
            [(0, z), (9, z), (10, z + 1.5), (10, z + 4), (0, z + 4)],
            axis=UP,
            n=32,
            mat="paint_grey",
        )
    ]
    parts.append(box((-13, 13), (-8, 8), (z + 3.9, z + 12), "paint_grey"))
    yoke = rounded(
        [(-7, z + 11.9), (7, z + 11.9), (5, AXIS + 9), (-5, AXIS + 9)], [0, 0, 4, 4], 4
    )
    for s in (-1, 1):
        arm = extrude(yoke, *sorted((s * 7.6, s * 13)), "paint_grey")
        for v in arm.data.vertices:  # แผ่นตั้งขวางแกน X
            v.co = (v.co.y, -v.co.x, v.co.z)
        arm.data.update()
        boolean(
            arm,
            rod(2.1, 7, 14 if s > 0 else -7, (0, 0, AXIS), RIGHT, 20)
            if s > 0
            else rod(2.1, -14, -7, (0, 0, AXIS), RIGHT, 20),
        )
        parts.append(arm)
        parts.append(
            rod(4, *sorted((s * 12.9, s * 14.4)), (0, 0, AXIS), RIGHT, 24, "blackened")
        )
    for d, lift in ((1, 5), (-1, 9)):  # ปุ่มหมุนละเอียด
        parts.append(rod(2, 13.9, 17.5, (0, d * 3, z + lift), RIGHT, 16, "blackened"))
    parts += [box((-5, 5), (-3, 3), (z + 11.9, z + 12.3), "plastic")]
    parts += screen((0, -8, z + 8.5), 11, 5, rim=1)
    top = (-10.3, 0)
    parts.append(
        box((top[0] - 1, top[0] + 1), (-3, 3), (AXIS + 8.8, AXIS + 11), "blackened")
    )
    return join("alidade", parts, (0, 0, z + 1))


def telescope():
    o = (0, 0, AXIS)
    body = [
        (0, 15),
        (3, 15),
        (3, 9),
        (5.2, 7),
        (5.6, -6),
        (5.6, -12),
        (6.1, -12),
        (6.1, -18),
        (5, -18),
        (5, -16.5),
        (0, -16.5),
    ]
    parts = [lathe([(r, -t) for r, t in body], o, n=28, mat="paint_grey")]
    parts.append(rod(4.9, 15.5, 16.7, o, n=24, mat="screen"))
    parts.append(rod(3.5, -14, -9, o, n=20, mat="blackened"))
    parts.append(rod(2.4, -15.2, -14, o, n=16, mat="screen"))
    parts.append(rod(1.9, -12.5, 12.5, o, RIGHT, 20))
    parts.append(rod(6, -3.5, 3.5, o, RIGHT, 24, "paint_grey"))
    parts.append(box((-0.8, 0.8), (-6, 6), (AXIS + 5.5, AXIS + 7), "blackened"))
    return join("telescope", parts, o)


def pole():
    parts = [
        lathe([(0, 0), (1.5, 6), (1.5, 8), (0, 8)], (POLE_X, 0, 0), UP, 16, "forged")
    ]
    for k in range(6):
        mat = "paint_red" if k % 2 else "paint_white"
        parts.append(rod(1.5, 7.9 + 20 * k, 27.9 + 20 * k, (POLE_X, 0, 0), UP, 16, mat))
    parts.append(rod(1, 127, 131.4, (POLE_X, 0, 0), UP, 14))
    parts.append(
        box((POLE_X - 3.5, POLE_X + 3.5), (-3.5, 3.5), (104, 106), "blackened")
    )
    parts.append(rod(2.4, 105.9, 107, (POLE_X + 5, 0, 0), UP, 18, "paint_yellow"))
    parts.append(box((POLE_X + 1, POLE_X + 6), (-1.5, 1.5), (104, 106), "blackened"))
    return join("pole", parts, (POLE_X, 0, 0))


def prism():
    """ปริซึมสะท้อนกลับหันเข้าหากล้อง (-X)"""
    o = (POLE_X, 0, AXIS)
    parts = [
        lathe(
            [(0, 4), (3.5, 3), (5.6, -2), (5.6, -4), (4.8, -4), (4.6, -2.6), (0, -2.6)],
            o,
            RIGHT,
            28,
            "blackened",
        )
    ]
    parts.append(rod(4.6, -3.4, -2.5, o, RIGHT, 6, "machined"))
    for s in (-1, 1):  # แผ่นเป้าสี่ช่องสลับสี
        for t in (-1, 1):
            quad = block(
                (POLE_X - 1, POLE_X - 0.2),
                sorted((0, s * 10)),
                sorted((AXIS, AXIS + t * 9)),
                "paint_yellow" if s * t > 0 else "rubber",
                [rod(5.4, -3, 3, o, RIGHT, 28)],
            )
            parts.append(quad)
    for s in (-1, 1):
        parts.append(rod(0.8, *sorted((s * 5.3, s * 9)), o, (0, 1, 0), 10))
    parts.append(
        box(
            (POLE_X - 1, POLE_X + 0.5),
            (-9.5, 9.5),
            (AXIS - 10.5, AXIS - 8.9),
            "blackened",
        )
    )
    parts.append(rod(1.4, 131.5, AXIS - 8.9, (POLE_X, 0, 0), UP, 14, "blackened"))
    return join("prism", parts, o)


def build():
    reset()
    objs = [tripod(), base(), bubble(), alidade(), telescope(), pole(), prism()]
    return export("lab-survey.glb", objs), {
        "motion": {
            "horizontal": "มุมราบ 0-1 = 0-360 องศา ตามเข็มเมื่อมองจากข้างบน; 0.25 = เล็งเป้า",
            "vertical": "มุมเงย 0-1 = 0-25 องศา (ค่าลบ = ก้ม)",
            "level_x, level_y": "ฟองระดับเลื่อนจากกลาง -1 ถึง 1; ได้ระดับเมื่อเป็น 0",
        }
    }
