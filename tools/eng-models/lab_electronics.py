"""โต๊ะวงจร RLC อนุกรม: ออสซิลโลสโคป เครื่องกำเนิดสัญญาณ แผงวงจร และโพรบสองเส้น

หน่วยตอนปั้นเป็นมิลลิเมตร กระแสวิ่ง เครื่องกำเนิดสัญญาณ -> L -> C -> R -> กราวด์
"""

import math

from kit import (
    box,
    export,
    extrude,
    join,
    lathe,
    pipe,
    reset,
    rod,
    rounded,
    spring,
    tube,
)
from labkit import knob, screen, smooth_path

UP, RIGHT = (0, 0, 1), (1, 0, 0)
VIEW = [16, 26]
KNOB = (78, 17, 31)
EXPLODE = {
    "bench": (0, 0, -40),
    "scope": (-30, 40, 30),
    "generator": (30, 40, 30),
    "knob_f": (30, 0, 30),
    "board": (0, -30, 0),
    "inductor": (0, -30, 34),
    "capacitor": (0, -30, 34),
    "resistor": (0, -30, 34),
    "probe_1": (-30, -55, 30),
    "probe_2": (-10, -75, 60),
    "lead": (40, -30, 40),
}
MOVES = {"frequency": {"knob_f": ("turn", (0, 1, 0), 270)}}
SCREENS = {
    "scope": ("scope", (-99, 19.1, 42), 66, 46, 0),
    "generator": ("generator", (29, 19.1, 34), 46, 16, 0),
}
TOP = 7.0  # ผิวบนแผงวงจร
PIN = {"in": (-50, -38), "lc": (-2, -38), "cr": (46, -38), "gnd": (94, -38)}


def bnc(at, n=14):
    x, y, z = at
    parts = [pipe(4.2, 2.6, y - 6, y + 0.1, (x, 0, z), n=n)]
    parts.append(rod(5.4, y - 1.2, y + 0.1, (x, 0, z), n=6, mat="brass"))
    return parts


def case(x0, x1, z0, z1, mat="paint_grey"):
    loop = rounded([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], 4, 3)
    parts = [extrude(loop, 20, 72, mat)]
    for x in (x0 + 12, x1 - 12):
        for y in (28, 64):
            parts.append(rod(4, 0.1, z0 + 0.1, (x, y, 0), UP, 12, "rubber"))
    return parts


def scope():
    parts = case(-140, -18, 5, 76)
    parts += screen((-99, 20, 42), 66, 46, rim=3)
    for z in (62, 46, 30):
        for x in (-50, -32):
            parts += knob((x, 20, z), 5.2 if z > 40 else 3.6, 7, n=16)
    for k in range(6):
        parts.append(
            box((-130 + 11 * k, -123 + 11 * k), (18, 20.1), (9, 12), "paint_white")
        )
    for x in (-54, -32):
        parts += bnc((x, 20, 14))
    return join("scope", parts, (0, 0, 0))


def generator():
    parts = case(0, 100, 5, 52)
    parts += screen((29, 20, 34), 46, 16, rim=2.5)
    for k in range(5):
        mat = "paint_blue" if k == 0 else "paint_white"
        parts.append(box((6 + 10 * k, 13 + 10 * k), (17.6, 20.1), (11, 16), mat))
    parts.append(pipe(13, 11, 18.6, 20.1, (KNOB[0], 0, KNOB[2]), n=24, mat="plastic"))
    parts += bnc((90, 20, 12))
    return join("generator", parts, (0, 0, 0))


def board():
    parts = [box((-62, 106), (-60, -12), (TOP - 1.8, TOP), "paint_green")]
    for x in (-57, 101):
        for y in (-55, -17):
            parts.append(rod(2.4, 0.1, TOP + 2, (x, y, 0), UP, 6, "brass"))
    tracks = [((-50, -36), -38), ((-16, 12), -38), ((32, 58), -38), ((82, 94), -38)]
    for (x0, x1), y in tracks:
        parts.append(
            box((x0, x1), (y - 1.5, y + 1.5), (TOP - 0.1, TOP + 0.3), "copper")
        )
    for x, y in PIN.values():  # ขาทดสอบ
        parts.append(rod(3.4, TOP - 0.1, TOP + 0.5, (x, y, 0), UP, 14, "copper"))
        parts.append(rod(1.1, TOP, TOP + 9, (x, y, 0), UP, 8, "brass"))
    for x in (78, 94):  # ขั้วสัญญาณเข้า
        parts.append(
            rod(
                4,
                TOP - 0.1,
                TOP + 8,
                (x, -20, 0),
                UP,
                16,
                "paint_red" if x == 78 else "plastic",
            )
        )
    parts.append(box((92.7, 95.3), (-38, -20), (TOP - 0.1, TOP + 0.3), "copper"))
    parts.append(box((76.7, 79.3), (-25, -20), (TOP - 0.1, TOP + 0.3), "copper"))
    parts.append(box((-51.3, 79.3), (-26.3, -23.7), (TOP - 0.1, TOP + 0.3), "copper"))
    parts.append(box((-51.3, -48.7), (-38, -24), (TOP - 0.1, TOP + 0.3), "copper"))
    return join("board", parts, (0, 0, TOP))


def legs(x0, x1, z, y=-38):
    """ขาลวดงอลงแผงทั้งสองข้าง"""
    out = []
    for a, b in ((x0, x0 + 6), (x1, x1 - 6)):
        out.append(
            tube(
                [(a, y, TOP + 0.4), (a, y, z - 1), (a + (b - a) / 6, y, z), (b, y, z)],
                0.7,
                6,
                "machined",
            )
        )
    return out


def inductor():
    z = TOP + 9
    parts = [rod(4.2, -38, -14, (0, -38, z), RIGHT, 18, "lamination")]
    parts.append(spring(5.3, 1, -36.5, -15.5, 9, (0, -38, z), RIGHT, 14, 6, "copper"))
    for x in (-40, -14):
        parts.append(rod(6.8, x, x + 2, (0, -38, z), RIGHT, 20, "plastic"))
    parts += [rod(0.7, TOP + 0.4, z - 5, (x, -38, 0), UP, 6) for x in (-39, -13)]
    return join("inductor", parts, (-26, -38, z))


def capacitor():
    at = (22, -38, 0)
    can = [
        (0, TOP + 2),
        (6.6, TOP + 2),
        (7, TOP + 3),
        (7, TOP + 4),
        (6.5, TOP + 4.8),
        (7, TOP + 5.6),
    ]
    can += [(7, TOP + 23), (6.4, TOP + 24), (0, TOP + 24)]
    parts = [lathe(can, at, UP, 24, "paint_blue")]
    parts.append(rod(5.9, TOP + 23.9, TOP + 24.3, at, UP, 20, "aluminium"))
    parts += [rod(0.7, TOP + 0.4, TOP + 2.1, (x, -38, 0), UP, 6) for x in (19, 25)]
    return join("capacitor", parts, (22, -38, TOP))


def resistor():
    z = TOP + 5
    prof = [
        (0, 59.5),
        (2.6, 59.5),
        (3.4, 60.5),
        (3.4, 63),
        (2.8, 64.2),
        (2.8, 74.8),
        (3.4, 76),
    ]
    prof += [(3.4, 78.5), (2.6, 79.5), (0, 79.5)]
    parts = [lathe(prof, (0, -38, z), RIGHT, 18, "paper"), *legs(56, 83, z)]
    for x, mat in (
        (65.5, "pitted"),
        (68.5, "rubber"),
        (71.5, "paint_red"),
        (77, "brass"),
    ):
        r = 3.5 if x > 76 else 2.95
        parts.append(rod(r, x - 0.6, x + 0.6, (0, -38, z), RIGHT, 18, mat))
    return join("resistor", parts, (69.5, -38, z))


def probe(name, pin, port, mat, bow):
    """ปลายโพรบแตะขาทดสอบ สายวิ่งกลับไปช่องของสโคป"""
    x, y = PIN[pin]
    tip = (x, y - 2.1, TOP + 7)
    d = (-0.34, -0.42, 0.84)
    n = math.sqrt(sum(c * c for c in d))
    d = tuple(c / n for c in d)
    parts = [rod(0.6, 0, 7, tip, d, 8)]
    body = [
        (0, 6),
        (1.6, 6),
        (2.4, 9),
        (2.4, 14),
        (3.8, 14.5),
        (3.8, 16),
        (2.6, 17),
        (2.6, 36),
        (1.5, 42),
        (0, 42),
    ]
    parts.append(lathe(body, tip, d, 14, "plastic"))
    parts.append(rod(2.75, 18, 21, tip, d, 14, mat))
    end = [t + c * 41 for t, c in zip(tip, d, strict=True)]
    px = port
    path = [
        end,
        [e + c * 14 for e, c in zip(end, d, strict=True)],
        bow,
        (px, -14, 15),
        (px, 2, 14),
    ]
    parts.append(tube(smooth_path(path, 6), 1.2, 8, "plastic"))
    parts.append(rod(5.6, 0, 13.4, (px, 0, 14), n=14, mat="machined"))
    parts.append(rod(5.9, 2, 5, (px, 0, 14), n=14, mat=mat))
    return join(name, parts, tip)


def lead():
    parts = []
    for x, mat, mx in ((78, "paint_red", 88.6), (94, "rubber", 91.4)):
        path = [
            (x, -20, TOP + 14),
            (x, -19, TOP + 20),
            (x + 1, -6, 24),
            (mx, 4, 13),
            (mx, 8, 12),
        ]
        parts.append(tube(smooth_path(path, 5), 1.1, 8, mat))
        parts.append(rod(2.4, TOP + 8.2, TOP + 15, (x, -20, 0), UP, 12, mat))
    parts.append(rod(5.6, 6, 13.4, (90, 0, 12), n=14, mat="machined"))
    return join("lead", parts, (90, 0, 12))


def build():
    reset()
    bench = join("bench", [box((-152, 116), (-82, 80), (-6, 0), "wood")], (0, 0, 0))
    dial = join("knob_f", knob(KNOB, 10, 12, n=28), KNOB)
    objs = [
        bench,
        scope(),
        generator(),
        dial,
        board(),
        inductor(),
        capacitor(),
        resistor(),
    ]
    objs.append(probe("probe_1", "in", -54, "paint_yellow", (-82, -52, 42)))
    objs.append(probe("probe_2", "cr", -32, "paint_blue", (4, -66, 50)))
    scale = export("lab-electronics.glb", [*objs, lead()])
    return scale, {
        "circuit": "เครื่องกำเนิดสัญญาณ - L - C - R - กราวด์ (อนุกรม)",
        "motion": {
            "frequency": "ลูกบิดความถี่ 0-1",
            "probe_1": "วัดแรงดันขาเข้า (ช่อง 1)",
            "probe_2": "วัดแรงดันคร่อม R (ช่อง 2) ซึ่งตามกระแส สูงสุดที่เรโซแนนซ์",
        },
    }
