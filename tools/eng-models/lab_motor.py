"""แท่นทดสอบมอเตอร์: มอเตอร์ คัปปลิง เบรกกระแสไหลวนที่แกว่งได้ และแขนแรงบิดกดโหลดเซลล์

หน่วยตอนปั้นเป็นเซนติเมตร เพลาตามแกน Y หน้าจอและแขนหันไป +X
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
    tube,
)
from labkit import knob, screen, smooth_path

UP, RIGHT, ALONG = (0, 0, 1), (1, 0, 0), (0, 1, 0)
CZ = 27
C = (0, 0, CZ)
VIEW = [58, 20]
EXPLODE = {
    "base": (0, 0, -25),
    "motor": (0, -25, 0),
    "coupling": (0, 0, 32),
    "shaft": (0, 12, 50),
    "brake": (0, 30, 12),
    "torque_arm": (28, 30, 12),
    "power_meter": (-20, -15, 20),
    "tachometer": (-20, 15, 20),
}
MOVES = {
    "spin": {n: ("turn", ALONG, 360) for n in ("coupling", "shaft")},
    "torque": {"brake": ("turn", ALONG, 2)},
}
FOLLOW = {"torque_arm": "brake"}
SCREENS = {
    "power": ("power_meter", (-21.7, -27, 62), 30, 13, 90),
    "speed": ("tachometer", (-21.7, 24, 62), 22, 13, 90),
}
ARM = 40


def base():
    parts = [box((-40, 50), (-62, 56), (2, 7), "paint_grey")]
    for x in (-34, 44):
        for y in (-55, 49):
            parts.append(rod(3.4, 0, 2.1, (x, y, 0), UP, 14, "rubber"))
    for x in (-10, 10):  # รางยึด
        parts.append(box((x - 2.5, x + 2.5), (-56, 52), (6.9, 9), "aluminium"))
    for y in (13, 47):  # ตุ๊กตารองเพลา
        body = [(-9, 8.9), (9, 8.9), (5.5, CZ), (-5.5, CZ)]
        hole = [rod(2.5, y - 5, y + 5, C, n=24)]
        ped = extrude(body, y - 2.2, y + 2.2, "paint_blue")
        cap = rod(5.5, y - 2.2, y + 2.2, C, n=28, mat="paint_blue")
        parts += [boolean(ped, hole), boolean(cap, [rod(2.5, y - 5, y + 5, C, n=24)])]
        parts.append(pipe(3.8, 2.3, y - 2.4, y + 2.4, C, n=24, mat="bronze"))
    # โหลดเซลล์ใต้ปลายแขน
    parts.append(box((ARM - 5, ARM + 5), (25, 35), (6.9, 9), "forged"))
    parts.append(box((ARM - 3, ARM + 3), (27.5, 32.5), (8.9, 21), "aluminium"))
    parts.append(rod(1.3, 20.9, 23.2, (ARM, 30, 0), UP, 16))
    # เสาจอ
    for y in (-44, -10, 12, 36):
        parts.append(box((-31, -28), (y - 1.5, y + 1.5), (6.9, 51.9), "aluminium"))
    return join("base", parts, (0, 0, 7))


def motor():
    fins = []
    for k in range(32):
        for f, r in ((0.3, 11.6), (0.36, 13.4), (0.64, 13.4), (0.7, 11.6)):
            x, z = polar(r, math.tau / 32 * (k + f))
            fins.append((x, CZ + z))
    parts = [extrude(fins, -46, -16, "paint_green")]
    bell = [
        (0, -16.1),
        (13.6, -16.1),
        (13.6, -13.5),
        (8, -11),
        (5, -10),
        (2.5, -10),
        (2.5, -9),
        (0, -9),
    ]
    parts.append(lathe(bell, C, n=36, mat="paint_green"))
    parts.append(rod(13.6, -48, -45.9, C, n=36, mat="paint_green"))
    parts.append(rod(13.9, -57, -47.9, C, n=36, mat="blackened", bevel=1.6))
    parts.append(rod(2, -9.1, -1.2, C, n=20))
    for x in (-9, 9):
        parts.append(box((x - 4, x + 4), (-44, -18), (9.1, 11.5), "paint_green"))
        parts.append(box((x - 1.2, x + 1.2), (-44, -18), (11.4, 19), "paint_green"))
        for y in (-41, -21):
            parts.append(
                rod(
                    1.2,
                    11.4,
                    12.8,
                    (x + 2.4 * (1 if x > 0 else -1), y, 0),
                    UP,
                    6,
                    "machined",
                )
            )
    parts.append(box((-6, 6), (-38, -24), (CZ + 11, CZ + 18), "paint_green"))
    parts.append(box((-6.5, 6.5), (-38.5, -23.5), (CZ + 17.9, CZ + 19), "forged"))
    parts.append(rod(1.5, -9, -5.9, (0, -31, CZ + 14.5), RIGHT, 12, "brass"))
    cable = [
        (-8.5, -31, CZ + 14.5),
        (-14, -31, CZ + 15),
        (-18, -31, CZ + 24),
        (-21, -31, CZ + 27),
    ]
    parts.append(tube(smooth_path(cable, 4), 0.8, 8, "rubber"))
    return join("motor", parts, C)


def coupling():
    """ดุมสองข้างกับยางกลาง ยึดติดเพลาที่ขับและเพลาเบรก"""
    parts = []
    for y0, y1 in ((-4, 0.9), (3.1, 8)):
        parts.append(pipe(5.6, 2.05, y0, y1, C, n=32, mat="aluminium"))
    parts.append(pipe(5.3, 2.05, 0.8, 3.2, C, n=32, mat="paint_red"))
    parts.append(box((-0.5, 0.5), (5, 6.6), (CZ + 5.45, CZ + 5.75), "paint_white"))
    for y in (-2.2, 6):
        parts.append(rod(0.6, 5.3, 5.9, (0, y, CZ), (1, 0, 0), 6, "blackened"))
    return join("coupling", parts, (0, 2, CZ))


def shaft():
    """เพลาเบรกกับจานทองแดงที่โผล่ให้เห็นข้างตัวเบรก"""
    parts = [rod(1.98, -0.6, 52, C, n=24)]
    parts.append(
        lathe(
            [(1.9, 20.4), (16.5, 20.4), (16.5, 21.6), (1.9, 21.6)],
            C,
            n=44,
            mat="copper",
            closed=True,
        )
    )
    parts.append(rod(3.2, 18.5, 20.5, C, n=24, mat="forged"))
    return join("shaft", parts, C)


def brake():
    """ตัวเรือนขดลวดแขวนบนแบริ่งของเพลา แกว่งอิสระ"""
    shell = [(2.3, 22.6), (11, 22.6), (12, 23.6), (12, 40), (11, 41), (2.3, 41)]
    parts = [lathe(shell, C, n=40, mat="paint_blue", closed=True)]
    for y0, y1 in ((21.9, 22.7), (40.9, 42.6)):
        parts.append(pipe(4, 2.3, y0, y1, C, n=24, mat="bronze"))
    for k in range(6):
        x, z = polar(8.2, math.tau * (k + 0.5) / 6)
        parts.append(rod(2.5, 40.9, 42.2, (x, 0, CZ + z), n=18, mat="copper"))
    parts.append(box((-4, 4), (27, 36), (CZ + 11.3, CZ + 15), "forged"))
    parts.append(box((11, 13.4), (27, 33), (CZ - 3, CZ + 3), "forged"))
    return join("brake", parts, C)


def torque_arm():
    parts = [box((13.5, ARM + 4), (28.6, 31.4), (CZ - 1.3, CZ + 1.3), "aluminium")]
    parts.append(box((13.5, 15), (27, 33), (CZ - 3, CZ + 3), "aluminium"))
    for z in (-2, 2):
        parts.append(rod(0.7, 14.9, 15.8, (0, 32.2, CZ + z), RIGHT, 6, "blackened"))
    parts.append(rod(1, CZ - 2, CZ - 1.2, (ARM, 30, 0), UP, 14, "forged"))
    for k in range(6):  # ขีดบอกระยะแขน
        parts.append(
            box(
                (20 + 4 * k, 20.3 + 4 * k),
                (28.45, 28.7),
                (CZ - 1.2, CZ + 0.4),
                "rubber",
            )
        )
    return join("torque_arm", parts, (ARM, 30, CZ))


def meter(name, y, w, sw, keys):
    parts = [box((-34, -22), (y - w / 2, y + w / 2), (52, 76), "paint_grey")]
    parts += screen((-22, y + (1 if w < 36 else 0), 62), sw, 13, 90)
    for k in range(keys):
        mat = "paint_red" if k == 0 else "plastic"
        parts += knob((-22, y - w / 2 + 5 + 6 * k, 73), 1.5, 1.4, 90, mat, 14)
    return parts


def build():
    reset()
    power = meter("power_meter", -27, 40, 30, 5)
    tach = meter("tachometer", 24, 32, 22, 3)
    # หัวอ่านแสงชี้ลงที่แถบขาวบนคัปปลิง
    lead = [(-23, 9.2, 56), (-14, 8, 54), (-4, 6.5, 48), (0, 5.8, 43)]
    tach.append(tube(smooth_path(lead, 4), 0.7, 8, "rubber"))
    tach.append(rod(1.6, CZ + 9, CZ + 16.5, (0, 5.8, 0), UP, 16, "blackened"))
    tach.append(rod(1, CZ + 8.6, CZ + 9.1, (0, 5.8, 0), UP, 14, "paint_red"))
    objs = [base(), motor(), coupling(), shaft(), brake(), torque_arm()]
    objs += [
        join("power_meter", power, (-28, -27, 52)),
        join("tachometer", tach, (-28, 24, 52)),
    ]
    scale = export("lab-motor.glb", objs)
    return scale, {
        "arm_length": round(ARM * scale, 6),
        "motion": {
            "spin": "เพลากับคัปปลิง 0-1 = หนึ่งรอบ",
            "torque": "เบรกถูกดึงตามทิศหมุน แขนกดโหลดเซลล์ 0-1 ของแรงบิดเต็มสเกล",
        },
    }
