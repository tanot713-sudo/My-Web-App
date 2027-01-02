"""ชุดไทเทรต: บิวเรตบนขาตั้ง ขวดรูปชมพู่บนเครื่องกวน และเครื่องวัดพีเอช"""

from kit import box, export, extrude, join, lathe, pipe, reset, rod, rounded, tube
from labkit import knob, screen, smooth_path

UP = (0, 0, 1)
X = 6  # แนวบิวเรตกับขวด
TAP = 42
VIEW = [18, 14]
EXPLODE = {
    "stand": (-20, 25, 0),
    "burette": (0, -25, 22),
    "titrant": (16, -25, 22),
    "tap": (0, -48, 10),
    "drop": (0, -25, 0),
    "flask": (0, -35, -6),
    "solution": (0, -62, -6),
    "stir_bar": (0, -62, -14),
    "ph_meter": (35, 0, 0),
}
MOVES = {
    "tap": {"tap": ("turn", (0, 1, 0), 90)},
    "drip": {"drop": ("slide", (0, 0, -13))},
    "stir": {"stir_bar": ("turn", UP, 360)},
}
SCREENS = {"ph": ("ph_meter", (1, -9.3, 15), 20, 10, 0)}


def stand():
    parts = [box((-20, 19), (-13, 13), (0.8, 2.6), "paint_white")]
    parts += [
        rod(1.6, 0, 0.9, (x, y, 0), UP, 10, "rubber")
        for x in (-17, 16)
        for y in (-10, 10)
    ]
    parts.append(rod(1, 2.5, 96, (-13, 6, 0), UP, 14))
    # เครื่องกวนแม่เหล็ก
    parts.append(
        extrude(
            rounded([(X - 11, 2.5), (X + 11, 2.5), (X + 11, 7.5), (X - 11, 7.5)], 1, 2),
            -11,
            11,
            "paint_blue",
        )
    )
    parts.append(rod(9.5, 7.4, 8, (X, 0, 0), UP, 32, "ceramic"))
    parts += knob((X + 6, -11, 5), 1.7, 1.5)
    for z in (62, 82):  # ก้านหนีบบิวเรต
        parts.append(box((-15.2, -10.8), (3.8, 8.2), (z - 2, z + 2), "blackened"))
        parts.append(tube([(-13, 6, z), (-4, 4, z), (X - 3, 1, z)], 0.7, 8))
        parts.append(pipe(2.6, 1.75, z - 1.2, z + 1.2, (X, 0, 0), UP, 20, "rubber"))
        parts.append(rod(1.2, 0, 3, (-13, 8, z), (0, 1, 0), 8, "brass"))
    return join("stand", parts, (0, 0, 0))


def burette():
    at = (X, 0, 0)
    tube_ = [
        (1.3, TAP + 5),
        (1.6, TAP + 5),
        (1.6, 99),
        (2.2, 100),
        (1.9, 100.2),
        (1.3, 99),
    ]
    parts = [lathe(tube_, at, UP, 24, "glass", closed=True)]
    parts.append(
        lathe(
            [(0.5, TAP + 1.5), (0.9, TAP + 1.5), (1.6, TAP + 5), (1.3, TAP + 5)],
            at,
            UP,
            20,
            "glass",
            closed=True,
        )
    )
    parts.append(
        lathe(
            [(0.25, 29), (0.4, 29), (0.8, 34), (0.8, TAP - 1.5), (0.5, TAP - 1.5)],
            at,
            UP,
            16,
            "glass",
            closed=True,
        )
    )
    parts.append(pipe(1.6, 0.95, -2.2, 2.2, (X, 0, TAP), (0, 1, 0), 20, "ceramic"))
    for k in range(26):
        z = 50 + 1.9 * k
        if min(abs(z - 62), abs(z - 82)) < 1.5:  # ใต้ปากหนีบ
            continue
        w = 1.5 if k % 5 == 0 else 0.8
        parts.append(
            box((X - w / 2, X + w / 2), (-1.72, -1.55), (z - 0.09, z + 0.09), "rubber")
        )
    return join("burette", parts, (X, 0, TAP))


def tap():
    o = (X, 0, TAP)
    parts = [rod(0.85, -3.4, 3, o, n=16, mat="paint_white")]
    handle = rounded(
        [
            (X - 0.8, TAP - 3.6),
            (X + 0.8, TAP - 3.6),
            (X + 0.8, TAP + 3.6),
            (X - 0.8, TAP + 3.6),
        ],
        0.7,
        3,
    )
    parts.append(extrude(handle, -4.4, -3.3, "paint_red"))
    return join("tap", parts, o)


def flask():
    at = (X, 0, 0)
    out = [
        (0, 8.1),
        (8.2, 8.1),
        (9, 9),
        (8.6, 10.8),
        (3.4, 22),
        (3.1, 24),
        (3.1, 27.5),
        (3.7, 28.2),
    ]
    wall = [
        (3.3, 28.4),
        (2.8, 27.5),
        (2.8, 24),
        (3.1, 21.9),
        (8.2, 10.8),
        (8.5, 9.2),
        (8, 8.5),
        (0, 8.5),
    ]
    parts = [lathe(out + wall, at, UP, 36, "glass")]
    for k in range(3):
        z = 12 + 2.5 * k
        r = 8.6 - (z - 10.8) * 5.2 / 11.2
        parts.append(
            box(
                (X - 1.2, X + 1.2),
                (-r - 0.12, -r + 0.1),
                (z - 0.12, z + 0.12),
                "paint_white",
            )
        )
    return join("flask", parts, (X, 0, 8.1))


def ph_meter():
    o = (43, 0)
    body = rounded(
        [(o[0] - 14, 0), (o[0] + 14, 0), (o[0] + 14, 24), (o[0] - 14, 24)], 2, 3
    )
    parts = [extrude(body, -9, 9, "paint_grey")]
    parts += screen((o[0] + 1, -9, 15), 20, 10)
    for k in range(4):
        parts.append(
            box(
                (o[0] - 10 + 5.5 * k, o[0] - 6.5 + 5.5 * k),
                (-9.8, -8.9),
                (3, 5.5),
                "paint_blue" if k == 0 else "paint_white",
            )
        )
    # หัววัดหย่อนเข้าคอขวด เฉียงเล็กน้อย
    tip, d = (X - 0.2, 1.1, 10.6), (0.11, 0.0, 1)
    parts.append(rod(0.55, 0, 22, tip, d, 14, "glass"))
    parts.append(
        lathe([(0, -0.5), (0.5, -0.1), (0.6, 0.5), (0, 0.6)], tip, d, 14, "glass")
    )
    parts.append(rod(0.3, 0.6, 21, tip, d, 8, "machined"))
    parts.append(rod(0.9, 20, 27, tip, d, 14, "plastic"))
    top = (tip[0] + 2.9, 1.1, tip[2] + 26.6)
    path = [
        top,
        (top[0] + 1, 1.8, 42),
        (17, 9, 45),
        (30, 15, 38),
        (40, 13, 20),
        (43, 8.9, 15),
    ]
    parts.append(tube(smooth_path(path, 5), 0.45, 8, "plastic"))
    return join("ph_meter", parts, (o[0], 0, 0))


def build():
    reset()
    at = (X, 0, 0)
    fill = [(0, TAP + 2), (0.45, TAP + 2), (1.2, TAP + 5.1), (1.2, 96), (0, 96)]
    titrant = join("titrant", [lathe(fill, at, UP, 20, "water")], (X, 0, TAP + 2))
    drop = lathe(
        [(0, 26.9), (0.5, 27.3), (0.55, 27.7), (0.3, 28.2), (0, 28.7)],
        at,
        UP,
        14,
        "water",
    )
    pool = [(0, 8.6), (7.9, 8.6), (8.4, 9.3), (8.1, 10.8), (6.2, 15), (0, 15)]
    solution = join("solution", [lathe(pool, at, UP, 36, "water")], (X, 0, 8.6))
    stir = join(
        "stir_bar",
        [rod(0.45, X - 2.2, X + 2.2, (0, 0, 9.1), (1, 0, 0), 12, "paint_white", 0.2)],
        (X, 0, 9.1),
    )
    objs = [
        stand(),
        burette(),
        tap(),
        titrant,
        join("drop", [drop], (X, 0, 28)),
        flask(),
        solution,
        stir,
        ph_meter(),
    ]
    scale = export("lab-titration.glb", objs)
    return scale, {
        "motion": {
            "tap": "0 = เปิด (มือจับขนานบิวเรต) 1 = ปิด",
            "drip": "หยดหนึ่งหยดตกจากปลายถึงผิวน้ำ",
            "stir": "แท่งแม่เหล็ก 0-1 = หนึ่งรอบ",
            "titrant": "scale.y = สัดส่วนที่เหลือ (จุดหมุนอยู่ก้น)",
            "solution": "scale.y เพิ่มตามปริมาตร เปลี่ยนสีเป็นชมพูเมื่อเลยจุดสมมูล"
            " (clone วัสดุ water แยกจาก titrant ก่อน)",
        },
    }
