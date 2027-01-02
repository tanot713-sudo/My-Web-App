"""เฟืองท้ายแบบเปิด เฟืองดอกจอกทั้งชุดมียอดกรวยร่วมกันที่จุดกำเนิด

หน่วยตอนปั้นเป็นมิลลิเมตร เพลาล้ออยู่ตามแกน Y รถหันหน้าไป -X เพลาขับเข้าจากด้านหน้ารถ
ล้อซ้ายอยู่ -Y (+Z ใน .glb) ล้อขวาอยู่ +Y
"""

import math

from gears import bevel
from kit import box, export, join, lathe, pipe, polar, reset, rod

PINION, RING, SIDE, SPIDER = 13, 41, 16, 10
M_FINAL, M_SIDE = 3.6, 2.7
AXLE_R, PIN_R = 9, 5


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "carrier": (0, 0, 0),
    "ring": (0, 52, 0),
    "pinion": (-90, 0, 0),
    "spider_1": (0, 0, 60),
    "spider_2": (0, 0, -60),
    "side_l": (0, -75, 0),
    "side_r": (0, 95, 0),
    "axle_l": (0, -115, 0),
    "axle_r": (0, 135, 0),
}


def pinion():
    gear = bevel(
        PINION,
        RING,
        M_FINAL,
        24,
        (-1, 0, 0),
        (0, 1, 0),
        7,
        78,
        54,
        0.35,
        mat="forged",
        flank=4,
    )
    parts = [
        gear,
        rod(7.5, 55, 79, axis=(-1, 0, 0), n=20),
        rod(13, 77, 150, axis=(-1, 0, 0), n=28),
        rod(24, 142, 150, axis=(-1, 0, 0), n=28, mat="cast_iron"),
    ]
    for k in range(4):
        y, z = polar(18, math.tau * (k + 0.5) / 4)
        parts.append(rod(2.6, 149, 153, (0, y, z), (-1, 0, 0), 6, "blackened"))
    return join("pinion", parts, (0, 0, 0))


def ring():
    gear = bevel(
        RING,
        PINION,
        M_FINAL,
        24,
        (0, 1, 0),
        (-1, 0, 0),
        47,
        35,
        20,
        -0.35,
        True,
        mat="forged",
        flank=3,
    )
    return join("ring", [gear], (0, 0, 0))


def carrier():
    """โครงหมุนยึดเฟืองบายศรี มีสลักขวางให้เฟืองดอกจอกหมุนรอบตัวเอง"""
    flange = [(AXLE_R + 0.5, 30), (20, 30), (20, 35.3), (62, 35.3), (62, 41), (18, 41)]
    flange += [(18, 62), (AXLE_R + 0.5, 62)]
    front = [(AXLE_R + 0.5, -62), (18, -62), (18, -37), (22, -37), (22, -30)]
    parts = [
        lathe(flange, n=36, mat="cast_iron", closed=True),
        lathe([*front, (AXLE_R + 0.5, -30)], n=28, mat="cast_iron", closed=True),
        rod(PIN_R, -40.5, 40.5, axis=(0, 0, 1), n=20),
    ]
    for s in (-1, 1):
        zs = sorted((s * 33, s * 41))
        parts.append(box((-11, 11), (-36.8, 36), zs, "cast_iron"))
        zs = sorted((s * 20, s * 33.5))
        parts.append(box((-10.8, 10.8), (-36.6, -30.2), zs, "cast_iron"))
    for k in range(8):
        x, z = polar(55, math.tau * (k + 0.5) / 8)
        parts.append(rod(3, 40, 44, (x, 0, z), n=6, mat="machined"))
    return join("carrier", parts, (0, 0, 0))


def spider(name, s):
    gear = bevel(
        SPIDER,
        SIDE,
        M_SIDE,
        9,
        (0, 0, s),
        (0, 1, 0),
        PIN_R + 0.35,
        30,
        15,
        0.3,
        mat="brass",
    )
    return join(name, [gear], (0, 0, 0))


def side(name, s):
    gear = bevel(
        SIDE, SPIDER, M_SIDE, 9, (0, s, 0), (0, 0, 1), AXLE_R + 0.3, 20, 10, -0.3, True
    )
    hub = pipe(15, AXLE_R + 0.3, *sorted((s * 19, s * 29.5)), n=28)
    return join(name, [gear, hub], (0, 0, 0))


def axle(name, s):
    prof = [(0, 7), (AXLE_R, 7), (AXLE_R, 104), (16, 104), (16, 110), (36, 110)]
    prof += [(36, 117), (12, 117), (12, 122), (0, 122)]
    parts = [lathe([(r, s * y) for r, y in prof], n=24, mat="machined")]
    for k in range(5):
        x, z = polar(26, math.tau * k / 5 + math.pi / 2)
        ys = sorted((s * 116, s * 128))
        parts.append(
            rod(2.8, *ys, (x, 0, z), n=8, mat="paint_yellow" if k == 0 else "blackened")
        )
    return join(name, parts, (0, 0, 0))


def build():
    reset()
    objs = [pinion(), ring(), carrier(), spider("spider_1", 1), spider("spider_2", -1)]
    objs += [
        side("side_l", -1),
        side("side_r", 1),
        axle("axle_l", -1),
        axle("axle_r", 1),
    ]
    scale = export("differential.glb", objs)
    return scale, {
        "teeth": {"pinion": PINION, "ring": RING, "side": SIDE, "spider": SPIDER},
        "final_ratio": round(RING / PINION, 4),
        "motion": {
            "c": "มุมโครงหมุน องศา ทวนเข็มเมื่อมองจาก +Z; d = ล้อซ้ายหมุนเกินโครงไปกี่องศา",
            "ring, carrier": "rotation.z = c",
            "side_l, axle_l": "rotation.z = c+d",
            "side_r, axle_r": "rotation.z = c-d",
            "pinion": "rotation.x = -c*ring/pinion",
            "spider_1": "quaternion = Rz(c) * Ry(-d*side/spider)",
            "spider_2": "quaternion = Rz(c) * Ry(+d*side/spider)",
            "rule": "ล้อซ้าย + ล้อขวา = 2 x โครง เสมอ",
            "forward": "รถหันหน้าไป -X ล้อซ้าย = +Z เดินหน้าเมื่อ c เพิ่มขึ้น",
        },
    }
