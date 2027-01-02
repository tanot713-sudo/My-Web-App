"""โต๊ะทดลองน้ำวงจรปิด: ถัง ปั๊ม วาล์ว โรตามิเตอร์ ท่อเล็กกับท่อใหญ่ขนานกัน และมาโนมิเตอร์สองตัว

หน่วยตอนปั้นเป็นเซนติเมตร ระนาบท่อหลักอยู่ที่ y = -2 ท่อกลับอยู่ข้างหลังที่ y = 10
"""

from kit import box, export, extrude, join, lathe, pipe, polar, reset, rod, tube
from labkit import bend, dial, handwheel, needle, needle_axis

UP, RIGHT = (0, 0, 1), (1, 0, 0)
Y = -2
SMALL, LARGE = (1.5, 124), (3.2, 98)  # รัศมีท่อ, ความสูง
G1, G2 = (-64, -9, 146), (72, -9, 146)
VIEW = [20, 14]
EXPLODE = {
    "bench": (0, 40, 0),
    "piping": (0, 0, 0),
    "tank": (-30, -70, -10),
    "water": (-30, -70, 30),
    "pump": (20, -70, -10),
    "valve": (0, -45, 0),
    "valve_wheel": (0, -45, 16),
    "flowmeter": (-30, -40, 0),
    "float": (-50, -40, 0),
    "pipe_small": (0, -45, 12),
    "pipe_large": (0, -45, -12),
    "select_small": (0, -62, 12),
    "select_large": (0, -62, -12),
    "gauge_1": (0, -35, 25),
    "gauge_2": (0, -35, 25),
    "needle_1": (0, -50, 25),
    "needle_2": (0, -50, 25),
}
MOVES = {
    "valve": {"valve_wheel": ("turn", UP, -1080)},
    "flow": {"float": ("slide", (0, 0, 27))},
    "small": {"select_small": ("turn", (0, 1, 0), 90)},
    "large": {"select_large": ("turn", (0, 1, 0), 90)},
    "p1": {"needle_1": ("turn", needle_axis(), 270)},
    "p2": {"needle_2": ("turn", needle_axis(), 270)},
}


def bench():
    parts = []
    for x in (-112, 112):
        for y in (-24, 22):
            parts.append(
                box(
                    (x - 2, x + 2),
                    (y - 2, y + 2),
                    (0, 156 if y > 0 else 52),
                    "aluminium",
                )
            )
        parts.append(box((x - 2, x + 2), (-22.1, 20.1), (48, 52), "aluminium"))
    for y in (-24, 22):
        parts.append(box((-110.1, 110.1), (y - 2, y + 2), (4, 8), "aluminium"))
    parts.append(box((-110, 110), (-22, 20), (7.9, 9.5), "paint_grey"))
    parts.append(box((-110, 110), (20.2, 22), (56, 154), "paint_grey"))
    return join("bench", parts, (0, 0, 0))


def tank():
    x0, x1, y0, y1, z0, z1 = -106, -58, -20, 16, 9.7, 46
    t = 1.2
    parts = [box((x0, x1), (y0, y1), (z0, z0 + t), "glass")]
    for x in ((x0, x0 + t), (x1 - t, x1)):
        parts.append(box(x, (y0, y1), (z0 + t, z1), "glass"))
    for y in ((y0, y0 + t), (y1 - t, y1)):
        parts.append(box((x0 + t, x1 - t), y, (z0 + t, z1), "glass"))
    parts.append(
        pipe(4.2, 2.6, 57.8 - 2 - 60 + 2, 1.6, (x1, -12, 24), RIGHT, 20, "plastic")
    )
    for y in ((y0 - 0.5, y0), (y1, y1 + 0.5)):
        parts.append(box((x0 - 0.5, x1 + 0.5), y, (z1 - 2, z1 + 0.3), "aluminium"))
    for x in ((x0 - 0.5, x0), (x1, x1 + 0.5)):
        parts.append(box(x, (y0, y1), (z1 - 2, z1 + 0.3), "aluminium"))
    fill = box(
        (x0 + t + 0.1, x1 - t - 0.1),
        (y0 + t + 0.1, y1 - t - 0.1),
        (z0 + t + 0.1, 38),
        "water",
    )
    return [join("tank", parts, (0, 0, z0)), join("water", [fill], (-82, -2, z0 + t))]


def pump():
    """หอยโข่งหัวฉากกับมอเตอร์ข้างหลัง"""
    c = (-26, 0, 24)
    casing = [(10 + 0.5 * k / 6, k * 0.2618) for k in range(25)]
    loop = [polar(8.5 + 3 * a / 6.283, a) for _, a in casing[:-1]]
    parts = [extrude([(c[0] + x, c[2] + z) for x, z in loop], -7, 1, "paint_blue")]
    parts.append(
        lathe(
            [(0, -12), (4.4, -12), (4.4, -10.4), (3, -10.4), (3, -6.9), (0, -6.9)],
            c,
            n=20,
            mat="paint_blue",
        )
    )
    parts.append(rod(2.6, 2, 15, (c[0] + 8.4, -3, c[2]), UP, 20, "paint_blue"))
    parts.append(rod(4.2, 13.5, 15, (c[0] + 8.4, -3, c[2]), UP, 20, "paint_blue"))
    fins = []
    for k in range(20):
        for f, r in ((0.3, 7.6), (0.36, 8.8), (0.64, 8.8), (0.7, 7.6)):
            x, z = polar(r, 0.31416 * (k + f))
            fins.append((c[0] + x, c[2] + z))
    parts.append(extrude(fins, 2.5, 15, "paint_grey"))
    parts.append(rod(8.9, 0.9, 2.6, c, n=28, mat="paint_grey"))
    parts.append(rod(8.9, 14.9, 18.5, c, n=28, mat="plastic", bevel=1.5))
    parts.append(box((c[0] - 9, c[0] + 9), (-6, 16), (9.7, 12), "forged"))
    parts.append(box((c[0] - 5, c[0] + 5), (-4, 14), (11.9, 17), "forged"))
    return join("pump", parts, c)


def flange(at, axis, r, mat="brass"):
    return rod(r, -0.9, 0.9, at, axis, 18, mat)


def piping():
    """ท่อคงที่ ข้อต่อ และตัวเรือนบอลวาล์วของท่อสองขนาด"""
    r = 2.2
    runs = [
        [
            (-56, -12, 24),
            (-42, -12, 24),
            (-42, -16.5, 24),
            (-26, -16.5, 24),
            (-26, -12.2, 24),
        ],
        [(-17.6, -3, 39.3), (-17.6, -3, 66), (-43.8, Y, 66)],
        [(-58.2, Y, 66), (-94, Y, 66), (-94, Y, 75.8)],
        [(-94, Y, 118.2), (-94, Y, 134), (-64, Y, 134)],
        [(72, Y, 98), (72, Y, 58), (72, 10, 58), (-82, 10, 58), (-82, 10, 42)],
    ]
    parts = [tube(bend(p, 3.2, 4), r, 14, "copper") for p in runs]
    parts.append(rod(r, 92, 138, (-64, Y, 0), UP, 14, "copper"))
    parts.append(rod(r, 96, 138, (72, Y, 0), UP, 14, "copper"))
    for p, a in (
        ((-17.6, -3, 40.2), UP),
        ((-94, Y, 74.9), UP),
        ((-94, Y, 119.1), UP),
        ((-43.9, Y, 66), RIGHT),
        ((-58.1, Y, 66), RIGHT),
    ):
        parts.append(flange(p, a, 4))
    for rad, z in (SMALL, LARGE):
        b = rad + 1.3
        parts.append(rod(rad, -64, -44.2, (0, Y, z), RIGHT, 16, "copper"))
        parts.append(rod(rad, 62.2, 72, (0, Y, z), RIGHT, 16, "copper"))
        parts.append(rod(b + 0.6, -57, -48, (0, Y, z), RIGHT, 18, "brass", 0.8))
        parts.append(rod(0.9, Y - b - 2.4, Y, (-52.5, 0, z), n=12, mat="machined"))
        for x in (-45.1, 63.1):
            parts.append(flange((x, Y, z), RIGHT, b + 1.2))
    for x in (-64, 72):  # ก้านหน้าปัด
        parts.append(rod(1.1, 137, 141.5, (x, Y, 0), UP, 12, "brass"))
    for x, z in ((-94, 70), (-64, 110), (72, 110), (72, 74)):  # แคล้มป์ยึดแผงหลัง
        parts.append(box((x - 3, x + 3), (Y, 20.1), (z - 1, z + 1), "blackened"))
    return join("piping", parts, (0, 0, 0))


def test_pipe(name, rad, z):
    parts = [rod(rad, -44, 62, (0, Y, z), RIGHT, 20, "copper")]
    for x in (-43.1, 61.1):
        parts.append(flange((x, Y, z), RIGHT, rad + 2.5))
    return join(name, parts, (9, Y, z))


def selector(name, rad, z):
    """คันบอลวาล์ว ขนานท่อ = เปิด"""
    y = Y - rad - 3.9
    lever = box((-54.5, -41), (y - 0.5, y + 0.1), (z - 1, z + 1), "paint_red")
    return join(
        name,
        [lever, rod(1.5, y - 0.8, y + 0.1, (-52.5, 0, z), n=12, mat="blackened")],
        (-52.5, y, z),
    )


def valve():
    c = (-51, Y, 66)
    body = [
        (0, -6.1),
        (3.9, -6.1),
        (3.9, -4.6),
        (2.9, -4.4),
        (4, -2),
        (4, 2),
        (2.9, 4.4),
    ]
    body += [(3.9, 4.6), (3.9, 6.1), (0, 6.1)]
    parts = [lathe(body, c, RIGHT, 20, "bronze")]
    parts.append(
        lathe(
            [(0, 0), (3, 0), (3, 5), (3.8, 5), (3.8, 6.4), (1.8, 7), (1.8, 9), (0, 9)],
            c,
            UP,
            18,
            "bronze",
        )
    )
    top = (c[0], c[1], c[2] + 12)
    wheel = handwheel(top, 6)
    wheel.append(rod(0.8, -2.8, 1.5, top, UP, 10))
    return [join("valve", parts, c), join("valve_wheel", wheel, top)]


def flowmeter():
    at = (-94, Y, 0)
    glass = [(1.9, 79), (2.6, 79), (3.4, 115), (2.7, 115)]
    parts = [lathe(glass, at, UP, 24, "glass", closed=True)]
    for z0, z1 in ((76, 79.2), (114.8, 118)):
        parts.append(pipe(4.4, 1.7, z0, z1, at, UP, 20, "aluminium"))
    for x in (-98.6, -89.4):
        parts.append(rod(0.6, 78, 116, (x, Y, 0), UP, 8, "machined"))
        parts.append(
            box((x - 1.2, x + 1.2), (Y - 1.2, Y + 1.2), (76.4, 78.6), "aluminium")
        )
        parts.append(
            box((x - 1.2, x + 1.2), (Y - 1.2, Y + 1.2), (115.4, 117.6), "aluminium")
        )
    for k in range(11):
        z, w = 82 + 2.9 * k, 2.4 if k % 5 == 0 else 1.4
        parts.append(
            box((-89.2, -89.2 + w), (Y - 0.9, Y - 0.5), (z - 0.15, z + 0.15), "rubber")
        )
    parts.append(box((-89.3, -86), (Y - 0.5, Y - 0.1), (80, 113), "paint_white"))
    ball = [(0, 80), (0.9, 81), (1.5, 83), (1.5, 83.8), (0, 83.8)]
    return [
        join("flowmeter", parts, (-94, Y, 79)),
        join("float", [lathe(ball, at, UP, 16, "paint_red")], (-94, Y, 82)),
    ]


def gauge(name, at):
    parts = dial(at, 9)
    parts.append(
        rod(1.4, at[2] - 9.5, at[2] - 7, (at[0], at[1] + 1.5, 0), UP, 12, "brass")
    )
    return join(name, parts, at)


def build():
    reset()
    objs = [bench(), *tank(), pump(), piping(), *valve(), *flowmeter()]
    objs += [test_pipe("pipe_small", *SMALL), test_pipe("pipe_large", *LARGE)]
    objs += [selector("select_small", *SMALL), selector("select_large", *LARGE)]
    for k, at in (("1", G1), ("2", G2)):
        objs += [gauge(f"gauge_{k}", at), needle(f"needle_{k}", at, 9)]
    scale = export("lab-hydraulic.glb", objs)
    return scale, {
        "pipe_radius": {
            "small": round(SMALL[0] * scale, 6),
            "large": round(LARGE[0] * scale, 6),
        },
        "test_length": round(106 * scale, 6),
        "motion": {
            "valve": "0 = เปิดสุด 1 = ปิดสุด",
            "flow": "ลูกลอยโรตามิเตอร์ 0-1 ของอัตราไหลเต็มสเกล",
            "small, large": "คันเลือกท่อ 0 = เปิด (ขนานท่อ) 1 = ปิด",
            "p1, p2": "เข็มความดันก่อนและหลังท่อทดสอบ 0-1 ของเต็มสเกล",
        },
    }
