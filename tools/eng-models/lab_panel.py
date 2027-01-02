"""ตู้ไฟฝึกตัดไฟและล็อก: ตัดเบรกเกอร์ -> ล็อก -> แขวนป้าย -> วัดว่าไม่มีไฟ -> ต่อลงดิน

อุปกรณ์แขวนอยู่บนแผงขวา stations คือระยะเลื่อนไปยังจุดใช้งานในตู้
"""

import math

from kit import box, export, extrude, join, pipe, reset, rod, tube
from labkit import bend, block, screen, smooth_path
from mathutils import Matrix, Vector

UP, RIGHT = (0, 0, 1), (1, 0, 0)
PHASE = (-5, 0, 5)
BZ = 55  # กลางเบรกเกอร์
TEST_Z, EARTH_Z = 40, 8
VIEW = [14, 12]
# ตำแหน่งแขวนเทียบกับจุดใช้งาน
PARK = {
    "lock": (40, -0.5, 22),
    "tag": (44, 2.5, 12),
    "tester": (46.5, -5.2, 9),
    "earth_lead": (70, -5.2, 26),
}
EXPLODE = {
    "cabinet": (0, 0, 0),
    "door": (-20, -60, 0),
    "breaker": (0, -38, 10),
    "handle": (0, -52, 10),
    "lock": (0, -25, 0),
    "tag": (0, -45, 0),
    "tester": (0, -25, 0),
    "earth_lead": (0, -25, 0),
}
MOVES = {
    "door": {"door": ("turn", UP, -115)},
    "breaker": {"handle": ("turn", RIGHT, 50)},
}
STATIONS = {
    "lock": {"breaker": tuple(-v for v in PARK["lock"])},
    "tag": {"breaker": tuple(-v for v in PARK["tag"])},
    "tester": {
        "l1_l2": tuple(-v for v in PARK["tester"]),
        "l2_l3": (5 - PARK["tester"][0], -PARK["tester"][1], -PARK["tester"][2]),
    },
    "earth_lead": {"phases": tuple(-v for v in PARK["earth_lead"])},
}
NEEDS = {k: {"door": 1, "breaker": 1} for k in STATIONS}
SHOW = {"door": 1}
SCREENS = {"volts": ("tester", (PARK["tester"][0] - 2.5, -18.58, 43.5), 6.4, 4, 0)}


def cabinet():
    shell = block(
        (-30, 30),
        (-12, 12),
        (0, 90),
        "paint_grey",
        [box((-28.8, 28.8), (-20, 10.8), (1.2, 88.8))],
    )
    parts = [shell, box((-26, 26), (9.4, 10.9), (4, 86), "paint_white")]
    for z in (14, 76):  # บานพับ
        parts.append(rod(0.9, z - 3, z + 3, (-31, -13.2, 0), UP, 12, "blackened"))
        parts.append(box((-31.4, -29.9), (-12.4, -9), (z - 3, z + 3), "blackened"))
    for x in PHASE:
        parts.append(box((x - 1, x + 1), (5, 6), (66.2, 82), "copper"))  # บัสเข้า
        parts.append(box((x - 1, x + 1), (5, 6), (32, 43.8), "copper"))  # บัสออก
        parts.append(rod(0.8, 4.2, 5.1, (x, 0, 34), n=6))
        wire = [(x, 5.5, 32.2), (x, 5.5, 29.5), (2 * x, 5.5, 29.5), (2 * x, 5.5, 26.9)]
        if x:
            parts.append(tube(bend(wire, 1.1, 3), 0.55, 8, "rubber"))
        else:
            parts.append(rod(0.55, 26.9, 32.2, (0, 5.5, 0), UP, 8, "rubber"))
        gland = [(x, 5.5, 81.9), (x, 5.5, 88.9)]
        parts.append(tube(gland, 1.1, 10, "rubber"))
        parts.append(pipe(2, 1.15, 89.9, 92, (x, 5.5, 0), UP, 14, "plastic"))
    parts.append(box((-9, 9), (6, 9.5), (77, 80), "paint_red"))  # ฉนวนรองบัส
    parts.append(box((-9, 9), (6, 9.5), (36, 38), "paint_red"))
    for k in range(6):  # เบรกเกอร์ย่อย
        x = -12.5 + 5 * k
        parts.append(box((x - 2.3, x + 2.3), (3, 9.5), (17, 27), "paint_white"))
        parts.append(box((x - 0.9, x + 0.9), (1.4, 3.1), (22, 24), "paint_blue"))
    parts.append(
        box((-20, 20), (5, 6.4), (EARTH_Z - 1.5, EARTH_Z + 1.5), "copper")
    )  # บาร์ดิน
    for x in (-18, 18):
        parts.append(rod(1, 6.3, 9.5, (x, 0, EARTH_Z), n=10, mat="paint_green"))
    for k in range(5):
        x = -14 + 7 * k
        if x:
            parts.append(rod(0.9, 4.2, 5.1, (x, 0, EARTH_Z), n=6, mat="brass"))
    # แผงแขวนอุปกรณ์
    parts.append(box((29.9, 86), (0, 1.5), (26, 86), "paint_blue"))
    x, _, z = PARK["lock"]
    parts.append(
        box((x + 6.5, x + 12), (-8, 0.1), (BZ + z - 3.4, BZ + z - 2.6), "forged")
    )
    x, _, z = PARK["tag"]
    parts.append(
        box((x - 3, x + 3), (-5.5, 0.1), (44.4 + z - 0.9, 44.4 + z - 0.1), "forged")
    )
    x, _, z = PARK["tester"]
    parts.append(
        box((x - 3.7, x - 1.3), (-18, 0.1), (24 + z - 0.9, 24 + z - 0.1), "forged")
    )
    x, _, z = PARK["earth_lead"]
    parts.append(
        box((x - 7, x + 7), (-1.2, 0.1), (TEST_Z + z - 2.5, TEST_Z + z - 1.5), "forged")
    )
    return join("cabinet", parts, (0, 0, 0))


def door():
    y = -12.6
    parts = [box((-29.8, 30), (y - 1.4, y), (0.3, 89.7), "paint_grey")]
    parts.append(box((22, 25), (y - 2.4, y - 1.3), (40, 50), "blackened"))
    parts.append(rod(1, y - 3.2, y - 2.3, (23.5, 0, 45), n=14))
    tri = [(-7, 58), (7, 58), (0, 70)]
    parts.append(extrude(tri, y - 1.7, y - 1.3, "paint_yellow"))
    bolt = [(1.4, 67), (-2, 62.6), (-0.1, 62.6), (-1.2, 59.2), (2.2, 63.8), (0.3, 63.8)]
    parts.append(extrude(bolt[::-1], y - 1.9, y - 1.6, "rubber"))
    for x, mat in ((-8, "paint_red"), (0, "paint_yellow"), (8, "paint_blue")):
        parts.append(rod(1.9, y - 2.8, y - 1.3, (x, 0, 78), n=18, mat=mat, bevel=0.4))
    return join("door", parts, (-31, -13.2, 45))


def breaker():
    slot = box((-2.4, 2.4), (-3, 6), (BZ - 5.5, BZ + 5.5), "blackened")
    parts = [block((-9, 9), (0, 9.3), (BZ - 11, BZ + 11), "blackened", [slot])]
    for z, mat in ((BZ + 7.3, "paint_red"), (BZ - 7.3, "paint_green")):  # I / O
        parts.append(box((-1.6, 1.6), (-0.2, 0.1), (z - 0.5, z + 0.5), mat))
    parts.append(box((-8, -4.4), (-0.2, 0.1), (BZ + 2, BZ + 9), "paint_white"))
    for s in (-1, 1):  # หูคล้องกุญแจ
        ear = block(
            sorted((s * 3, s * 3.7)),
            (-3.4, 0.1),
            (BZ - 1.2, BZ + 2.2),
            "paint_yellow",
            [rod(0.75, -6, 6, (0, -2, BZ + 0.6), RIGHT, 14)],
        )
        parts.append(ear)
    return join("breaker", parts, (0, 0, BZ))


def handle():
    o = Vector((0, 4, BZ))
    parts = [box((-1.9, 1.9), (-5.2, 0.8), (-0.9, 0.9), "plastic")]
    parts.append(box((-1.9, 1.9), (-7.6, -5.1), (-1.1, 1.1), "paint_white"))
    for ob in parts:
        ob.data.transform(
            Matrix.Translation(o) @ Matrix.Rotation(math.radians(-25), 4, "X")
        )
    return join("handle", parts, o)


def lock():
    """กุญแจแดง ห่วงสอดหูเหนือคันที่สับลงแล้ว คันจึงดันขึ้นไม่ได้"""
    z = BZ + 0.6
    arc = [
        (-3.8 - 2.2 * math.sin(a), -4.2 + 2.2 * math.cos(a), z)
        for a in (math.pi * k / 8 for k in range(9))
    ]
    parts = [tube([(7, -2, z), *arc, (7, -6.4, z)], 0.5, 10, "machined")]
    parts.append(box((6.5, 12), (-7.8, -0.8), (z - 2.6, z + 2.6), "paint_red"))
    parts.append(rod(1, 11.9, 12.3, (0, -4.3, z), RIGHT, 14, "brass"))
    return join("lock", parts, (6.5, -4.2, z))


def tag():
    """ป้ายห้ามสับ คล้องขาหน้าของห่วงกุญแจ"""
    z = BZ + 0.6
    parts = [pipe(1, 0.62, 1.6, 2.4, (0, -6.4, z), RIGHT, 16, "paint_white")]
    parts.append(box((1.7, 2.3), (-7.3, -7), (53.9, z), "paint_white"))
    parts.append(box((-2.5, 3.5), (-7.5, -7.2), (44.4, 54.2), "paint_white"))
    parts.append(box((-2.5, 3.5), (-7.6, -7.4), (51, 53.6), "paint_red"))
    for k in range(3):
        parts.append(
            box((-1.7, 2.7), (-7.6, -7.4), (49 - 1.7 * k, 49.5 - 1.7 * k), "rubber")
        )
    return join("tag", parts, (2, -6.4, z))


def tester():
    """มัลติมิเตอร์กับปลายวัดสองเส้น แตะบัสขาออก"""
    parts = [box((-7, 2), (-13, -9.5), (24, 38), "paint_yellow")]
    parts += screen((-2.5, -13.2, 34.5), 6.4, 4, rim=0.6)
    parts.append(rod(2, -14, -12.9, (-2.5, 0, 28), n=20, mat="blackened"))
    parts.append(box((-2.7, -2.3), (-14.2, -13.9), (28, 29.8), "paint_white"))
    for x, mat in ((-5, "paint_red"), (0, "rubber")):
        o = (x, 4.9, TEST_Z)
        parts.append(rod(0.3, -3, 0, o, n=8))
        parts.append(rod(0.8, -11, -2.9, o, n=12, mat=mat))
        parts.append(rod(1.15, -4.4, -3.8, o, n=12, mat=mat))
        side = -1 if x < -2.5 else 1
        path = [
            (x, -6, TEST_Z),
            (x + side, -8.5, TEST_Z),
            (x + side * 3.5, -11, 36),
            (x + side * 3.2, -11.5, 27),
            (-2.5 + side * 2.5, -11.3, 22.5),
            (-2.5 + side * 2, -11.3, 24.2),
        ]
        parts.append(tube(smooth_path(path, 5), 0.35, 8, mat))
    return join("tester", parts, (-2.5, 4.9, TEST_Z))


def earth_lead():
    """สายดินชั่วคราวเขียว: หนีบสามเฟสรวมลงบาร์ดิน"""
    parts = []
    hub = (0, -2.5, 26)
    for x in PHASE:
        parts.append(
            box((x - 1.3, x + 1.3), (1.6, 4.9), (TEST_Z - 1.4, TEST_Z + 1.4), "brass")
        )
        parts.append(rod(0.6, -1.2, 1.7, (x, 0, TEST_Z), n=10, mat="machined"))
        parts.append(rod(1.1, -2, -1.1, (x, 0, TEST_Z), n=12, mat="plastic"))
        path = [(x, 2.6, TEST_Z - 1.2), (x, 1, TEST_Z - 4), (x * 0.8, -1.6, 32), hub]
        parts.append(tube(smooth_path(path, 4), 0.6, 8, "paint_green"))
    parts.append(rod(1.3, 24.5, 27.5, (0, -2.5, 0), UP, 14, "plastic"))
    path = [(0, -2.5, 25), (0.8, -2.8, 18), (0, -1, 12), (0, 2.6, EARTH_Z + 1)]
    parts.append(tube(smooth_path(path, 5), 0.8, 8, "paint_green"))
    parts.append(box((-1.5, 1.5), (1.6, 4.9), (EARTH_Z - 1.6, EARTH_Z + 1.6), "brass"))
    parts.append(rod(0.6, -1, 1.7, (0, 0, EARTH_Z), n=10, mat="machined"))
    parts.append(rod(1.1, -1.9, -0.9, (0, 0, EARTH_Z), n=12, mat="plastic"))
    return join("earth_lead", parts, (0, 4.9, TEST_Z))


def park(ob):
    """ปั้นที่จุดใช้งานแล้วย้ายไปแขวน"""
    ob.location += Vector(PARK[ob.name])
    return ob


def build():
    reset()
    objs = [cabinet(), door(), breaker(), handle()]
    objs += [park(ob) for ob in (lock(), tag(), tester(), earth_lead())]
    return export("lab-panel.glb", objs), {
        "motion": {
            "door": "0 = ปิด 1 = เปิด",
            "breaker": "คันเบรกเกอร์ 0 = ON (ขึ้น) 1 = OFF (ลง)",
            "stations": "เลื่อนจากแผงแขวนไปจุดใช้งาน ลำดับ lock, tag, tester, earth_lead;"
            " needs คือค่าที่ต้องเป็นก่อน",
        }
    }
