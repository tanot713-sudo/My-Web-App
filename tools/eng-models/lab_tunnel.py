"""อุโมงค์ลมแบบดูดเปิด ลมวิ่งจาก -X ไป +X แพนอากาศ NACA 0012 หมุนรอบหนึ่งในสี่คอร์ด"""

import math

from kit import box, export, extrude, join, lathe, pipe, polar, reset, rod, solid
from labkit import block, dial, needle, needle_axis

UP, RIGHT = (0, 0, 1), (1, 0, 0)
CZ, H, T = 72, 17, 1.4  # แกนอุโมงค์, ครึ่งความสูงห้องทดสอบ, ผนัง
X0, X1 = -36, 34  # ห้องทดสอบ
CHORD, SPAN = 24, 9
PIVOT = (-6, 0, CZ)
LIFT, DRAG = (-15, -12.5, 38), (7, -12.5, 38)
VIEW = [18, 14]
EXPLODE = {
    "tunnel": (0, 0, 0),
    "window": (0, -45, 0),
    "airfoil": (0, -80, 6),
    "balance": (0, -35, -22),
    "needle_lift": (0, -48, -22),
    "needle_drag": (0, -48, -22),
    "fan": (45, 0, 0),
    "guard": (70, 0, 0),
}
MOVES = {
    "angle": {"airfoil": ("turn", (0, 1, 0), 20)},
    "fan": {"fan": ("turn", RIGHT, -360)},
    "lift": {"needle_lift": ("turn", needle_axis(), 270)},
    "drag": {"needle_drag": ("turn", needle_axis(), 270)},
}
SHOW = {"angle": 0.5}


def duct(stations, mat):
    """ท่อสี่เหลี่ยมจัตุรัสผนังบาง stations = (x, ครึ่งด้านใน)"""
    verts, faces = [], []
    for x, h in stations:
        for s in (h + T, h):
            verts += [(x, -s, CZ - s), (x, s, CZ - s), (x, s, CZ + s), (x, -s, CZ + s)]
    last = 8 * (len(stations) - 1)
    for i in range(4):
        j = (i + 1) % 4
        for a in range(0, last, 8):
            faces.append((a + i, a + j, a + 8 + j, a + 8 + i))
            faces.append((a + 4 + j, a + 4 + i, a + 12 + i, a + 12 + j))
        faces.append((i, 4 + i, 4 + j, j))
        faces.append((last + j, last + 4 + j, last + 4 + i, last + i))
    return solid(verts, faces, mat)


def tunnel():
    bell = []
    for k in range(9):
        t = k / 8
        bell.append((-100 + 64 * t, 38 - (38 - H) * t * t * (3 - 2 * t)))
    parts = [duct(bell, "paint_blue"), duct([(X1, H), (98, 23)], "paint_blue")]
    for k in range(1, 9):  # รังผึ้งปรับลม
        s = -37.9 + 75.8 * k / 9
        parts.append(
            box((-98, -93), (s - 0.3, s + 0.3), (CZ - 37.7, CZ + 37.7), "aluminium")
        )
        parts.append(
            box(
                (-97.6, -93.4), (-37.7, 37.7), (CZ + s - 0.3, CZ + s + 0.3), "aluminium"
            )
        )
    o = H + T
    slots = [rod(1, CZ - 30, CZ - 10, (PIVOT[0], y, 0), UP, 14) for y in (-11, 11)]
    parts.append(
        block((X0 - 0.1, X1 + 0.1), (-o, o), (CZ - o, CZ - H), "paint_white", slots)
    )
    parts.append(box((X0 - 0.1, X1 + 0.1), (-o, o), (CZ + H, CZ + o), "paint_white"))
    parts.append(
        box((X0 - 0.1, X1 + 0.1), (H, o), (CZ - H - 0.1, CZ + H + 0.1), "paint_white")
    )
    for x in (X0, X1):  # หน้าแปลน
        ring = block(
            (x - 1.2, x + 1.2),
            (-o - 2, o + 2),
            (CZ - o - 2, CZ + o + 2),
            "forged",
            [box((x - 3, x + 3), (-o + 0.1, o - 0.1), (CZ - o + 0.1, CZ + o - 0.1))],
        )
        parts.append(ring)
    shroud = block(
        (97.9, 116),
        (-27, 27),
        (CZ - 27, CZ + 27),
        "paint_grey",
        [rod(22.8, 90, 120, (0, 0, CZ), RIGHT, 40)],
    )
    parts.append(shroud)
    for x, h in ((-80, 34.5), (-32, 18), (30, 18), (106, 26)):  # ขาตั้ง
        for y in (-15, 15):
            parts.append(
                box((x - 1.6, x + 1.6), (y - 1.6, y + 1.6), (3, CZ - h), "aluminium")
            )
            parts.append(rod(2.6, 0, 3.1, (x, y, 0), UP, 14, "rubber"))
        parts.append(box((x - 1.5, x + 1.5), (-15, 15), (12, 15), "aluminium"))
    for y in (-15, 15):
        parts.append(box((-80, 106), (y - 1.4, y + 1.4), (12.1, 14.9), "aluminium"))
    return join("tunnel", parts, (0, 0, CZ))


def window():
    y = -H - T - 0.1
    pane = [box((X0 + 2.5, X1 - 2.5), (y - 1.2, y - 0.4), (CZ - H, CZ + H), "glass")]
    for z in (-1, 1):
        pane.append(
            box(
                (X0 + 1.4, X1 - 1.4),
                (y - 1.6, y),
                sorted((CZ + z * (H - 1), CZ + z * (H + 1.3))),
                "blackened",
            )
        )
    for x in (X0 + 1.4, X1 - 3.6):
        pane.append(
            box((x, x + 2.2), (y - 1.6, y), (CZ - H + 0.9, CZ + H - 0.9), "blackened")
        )
    for x in (X0 + 2.5, X1 - 2.5):
        for z in (-1, 1):
            pane.append(
                rod(1, y - 2.8, y - 1.5, (x, 0, CZ + z * (H + 0.2)), n=12, mat="brass")
            )
    return join("window", pane, (0, y, CZ))


def airfoil():
    def half(t):
        """ความหนาครึ่งหนึ่งของ NACA 0012"""
        poly = (
            0.2969 * math.sqrt(t)
            - 0.126 * t
            - 0.3516 * t**2
            + 0.2843 * t**3
            - 0.1036 * t**4
        )
        return 0.6 * poly * CHORD

    xs = [(1 - math.cos(math.pi * k / 18)) / 2 for k in range(19)]
    top = [(PIVOT[0] + CHORD * (t - 0.25), CZ + half(t)) for t in xs]
    low = [(x, 2 * CZ - z) for x, z in top[1:-1]]
    wing = extrude(top + low[::-1], -SPAN, SPAN, "paint_yellow")
    caps = [
        extrude(
            top + low[::-1],
            *sorted((s * (SPAN - 0.02), s * (SPAN + 0.35))),
            "blackened",
        )
        for s in (-1, 1)
    ]
    return join("airfoil", [wing, *caps], PIVOT)


def balance():
    """ตาชั่งแรงใต้ห้องทดสอบ เสาคู่จับปลายปีกที่จุดหมุน"""
    parts = [box((-29, 21), (-10, 10), (27, 49), "paint_grey")]
    parts.append(box((-31, 23), (-12, 12), (23, 27.1), "forged"))
    for x in (-27, 19):
        for y in (-13.7, 13.7):
            parts.append(
                box((x - 2, x + 2), sorted((y, y * 0.8)), (23.5, 26.5), "forged")
            )
    for y in (-11, 11):
        parts.append(rod(0.65, 50, CZ, (PIVOT[0], y, 0), UP, 12))
        parts.append(rod(1.5, *sorted((y * 0.87, y * 1.06)), PIVOT, n=18, mat="brass"))
    parts.append(
        box((PIVOT[0] - 3, PIVOT[0] + 3), (-12.5, 12.5), (48.9, 51), "aluminium")
    )
    for at in (LIFT, DRAG):
        parts += dial((at[0], at[1], at[2]), 8.5)
    return join("balance", parts, (PIVOT[0], 0, 27))


def fan():
    o = (107, 0, CZ)
    parts = [
        lathe(
            [(0, -8), (3, -6.5), (5, -3), (5, 3.5), (0, 3.5)], o, RIGHT, 28, "aluminium"
        )
    ]
    for k in range(8):
        verts = []
        for r, twist, w in ((4.6, 0.9, 3.2), (13, 0.55, 3.6), (22, 0.35, 3.0)):
            a = math.tau * k / 8
            for s, n in ((-1, -0.25), (1, -0.25), (1, 0.25), (-1, 0.25)):
                dx = s * w * math.sin(twist) + n * math.cos(twist)
                dt = s * w * math.cos(twist) - n * math.sin(twist)
                y, z = polar(r, a, dt)
                verts.append((o[0] + dx, y, CZ + z))
        faces = [(0, 1, 2, 3), (8, 9, 10, 11)]
        for b in (0, 4):
            faces += [
                (b + i, b + (i + 1) % 4, b + 4 + (i + 1) % 4, b + 4 + i)
                for i in range(4)
            ]
        parts.append(solid(verts, faces, "blackened"))
    return join("fan", parts, o)


def guard():
    """มอเตอร์พัดลมกับตะแกรง"""
    o = (0, 0, CZ)
    parts = [rod(6, 111, 126, o, RIGHT, 28, "paint_green", 1)]
    for r in (11, 16.5, 23.5):
        parts.append(pipe(r + 0.5, r - 0.5, 116.2, 117.2, o, RIGHT, 36))
    for k in range(6):
        x, z = polar(1, math.tau * k / 6 + 0.3)
        parts.append(rod(0.6, 5.5, 24, (116.7, 0, CZ), (0, x, z), 8))
    return join("guard", parts, (116, 0, CZ))


def build():
    reset()
    objs = [tunnel(), window(), airfoil(), balance(), fan(), guard()]
    objs += [needle("needle_lift", LIFT, 8.5), needle("needle_drag", DRAG, 8.5)]
    scale = export("lab-tunnel.glb", objs)
    return scale, {
        "chord": round(CHORD * scale, 6),
        "span": round(2 * SPAN * scale, 6),
        "motion": {
            "angle": "มุมปะทะ 0-1 = 0-20 องศา ชายหน้าเชิดขึ้น",
            "fan": "ใบพัด 0-1 = หนึ่งรอบ ดูดลมไปทาง +X",
            "lift, drag": "เข็มแรงยก (ซ้าย) กับแรงต้าน (ขวา) 0-1 ของเต็มสเกล",
        },
    }
