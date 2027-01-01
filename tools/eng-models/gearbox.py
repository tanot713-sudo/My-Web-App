"""เกียร์ธรรมดา 3 จังหวะแบบเฟืองขบตลอด กับคลัตช์แห้งแผ่นเดียว ผ่าเสื้อเกียร์ครึ่งขวา

หน่วยตอนปั้นเป็นมิลลิเมตร เพลาเข้าและเพลาออกอยู่แนวเดียวกันตามแกน Y เครื่องยนต์อยู่ด้าน -Y
เพลารองอยู่ข้างล่าง ระยะศูนย์กลางเท่ากันทุกคู่ (ผลรวมฟัน 45)
"""

import math

from gears import spur
from kit import (
    belt_loop,
    boolean,
    cutaway,
    export,
    extrude,
    extrude_ring,
    join,
    lathe,
    pipe,
    polar,
    reset,
    rod,
    solid,
    twin,
)

M, CENTER = 3, 67.5
DRIVE = (17, 28, -80, -64)  # ฟันเพลาเข้า, ฟันเพลารอง, y เริ่ม, y จบ
GEARS = {  # ฟันบนเพลาออก, ฟันบนเพลารอง, y เริ่ม, y จบ, ปลายเขี้ยว
    "gear_1": (29, 16, 48, 66, 40),
    "gear_2": (24, 21, -4, 12, 20),
    "gear_3": (17, 28, -50, -34, -26),
}
SLEEVES = {"sleeve": (23, 37), "sleeve_3": (-23, -9)}
SHIFT = 8
OUT_R, DOG = 11, 9
DOWN, UPWARD = -math.pi / 2, math.pi / 2


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "housing": (-170, 0, 0),
    "flywheel": (0, -175, 0),
    "clutch": (0, -130, 0),
    "pressure_plate": (0, -95, 0),
    "input": (0, -40, 0),
    "gear_3": (0, -20, 0),
    "sleeve_3": (0, 0, 0),
    "gear_2": (0, 20, 0),
    "sleeve": (0, 40, 0),
    "gear_1": (0, 65, 0),
    "output": (0, 0, 120),
    "counter": (0, 0, -90),
}


def dog(grow=0.0):
    """เขี้ยวของเฟือง ดุม และปลอก; grow = ระยะเผื่อของปลอกที่สวมทับ"""
    out, g = [], grow / 6
    for k in range(DOG):
        for f, r in (
            (-0.34 - g, 16.5),
            (-0.2 - g, 19),
            (0.2 + g, 19),
            (0.34 + g, 16.5),
        ):
            out.append(polar(r + grow, math.tau * (k + f) / DOG))
    return out


def housing():
    def loop(grow):
        return belt_loop((0, -CENTER), 50 + grow, (0, 0), 52 + grow, 12)

    case = extrude_ring(loop(6), loop(0), -92, 84, "aluminium")
    parts = [cutaway(case, x0=0)]
    for y0, y1 in ((-92, -86), (76, 84)):
        wall = boolean(
            extrude(loop(0), y0 + 0.1, y1 - 0.1, "aluminium"),
            [
                rod(18, y0 - 5, y1 + 5, n=20),
                rod(18, y0 - 5, y1 + 5, (0, 0, -CENTER), n=20),
            ],
        )
        parts.append(cutaway(wall, x0=0))
        for z in (0, -CENTER):
            race = pipe(17.95, 12.6, y0 - 1, y1 + 1, (0, 0, z), n=20, mat="machined")
            parts.append(cutaway(race, x0=0))
    bell = [(50, -92), (58, -92), (74, -116), (74, -150), (80, -150), (80, -156)]
    bell += [(69, -156), (69, -114)]
    parts.append(cutaway(lathe(bell, n=32, mat="aluminium", closed=True), x0=0))
    return join("housing", parts, (0, 0, 0))


def flywheel():
    prof = [(0, -176), (14, -176), (14, -153), (40, -153), (44, -156), (64, -156)]
    prof += [(64, -140), (0, -140)]
    parts = [lathe(prof, n=32, mat="cast_iron")]
    return join("flywheel", parts, (0, 0, 0))


def clutch():
    """แผ่นคลัตช์: ดุมสวมเพลาเข้า ผ้าคลัตช์อยู่ระหว่างล้อช่วยแรงกับแผ่นกด"""
    parts = [
        pipe(52, 32, -139.6, -134.4, n=32, mat="lining"),
        pipe(33, 12, -138, -136, n=24),
        pipe(16, 10.5, -139, -126, n=16),
    ]
    for k in range(4):
        x, z = polar(24, math.tau * k / 4)
        t = (-z, 0, x)
        parts.append(rod(2.3, -5, 5, (x, -137, z), t, 8, "copper"))
    return join("clutch", parts, (0, 0, 0))


def pressure_plate():
    parts = [pipe(54, 36, -134, -127, n=24, mat="cast_iron")]
    for k in range(8):  # นิ้วสปริงไดอะแฟรม
        a = math.tau * k / 8
        x, z = polar(1, a)
        side = [(-3.5, 48), (3.5, 48), (2, 18), (-2, 18)]
        verts = []
        for y in (0, 1.6):
            for w, r in side:
                lift = -127.2 + (48 - r) * 0.16 + y
                verts.append((r * x - w * z, lift, r * z + w * x))
        quad = [(0, 1, 2, 3), (4, 5, 6, 7)]
        quad += [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
        parts.append(solid(verts, quad, "machined"))
    return join("pressure_plate", parts, (0, 0, 0))


def input_shaft():
    z, _, y0, y1 = DRIVE
    gear = boolean(
        spur(z, M, 0, 0, y0, y1, DOWN, "machined", 2),
        rod(7.5, -72, -60, n=16),
    )
    parts = [gear, rod(10, -135, -79, n=24), pipe(12.2, 9.5, -93, -84, n=18)]
    return join("input", parts, (0, 0, 0))


def counter():
    c = (0, 0, -CENTER)
    pairs = [DRIVE[1:]] + [g[1:4] for g in GEARS.values()]
    parts = [
        spur(z, M, 0, -CENTER, y0, y1, UPWARD + math.pi / z, "forged", 2)
        for z, y0, y1 in pairs
    ]
    parts.append(rod(12, -91.5, 86, c, n=22, mat="forged"))
    return join("counter", parts, c)


def output():
    prof = [(0, -71), (7, -71), (7, -62), (OUT_R, -62), (OUT_R, 106), (30, 106)]
    prof += [(30, 114), (0, 114)]
    parts = [lathe(prof, n=22)]
    parts.append(pipe(12.2, 10.5, 74, 86, n=18))
    for y0, y1 in SLEEVES.values():
        parts.append(extrude(dog(), y0, y1, "forged"))
    for k in range(4):
        x, z = polar(22, math.tau * (k + 0.5) / 4)
        parts.append(rod(3.2, 112, 119, (x, 0, z), n=6, mat="blackened"))
    return join("output", parts, (0, 0, 0))


def free_gear(name):
    z, _, y0, y1, tip = GEARS[name]
    lo, hi = sorted((y0 if tip < y0 else y1, tip))
    hole = [rod(OUT_R + 0.4, -200, 200, n=20)]
    gear = boolean(spur(z, M, 0, 0, y0, y1, DOWN, "machined", 2), hole)
    hole = [rod(OUT_R + 0.4, -200, 200, n=20)]
    parts = [gear, boolean(extrude(dog(), lo, hi, "brass"), hole)]
    return join(name, parts, (0, 0, 0))


def sleeves():
    """ปลอกสองตัวรูปเดียวกัน ใช้เมชร่วมกันแต่อยู่คนละตำแหน่ง"""
    half = (SLEEVES["sleeve"][1] - SLEEVES["sleeve"][0]) / 2
    y0, y1 = -half, half
    inner = dog(0.4)
    outer = [polar(23, math.atan2(z, x)) for x, z in inner]
    parts = [extrude_ring(outer, inner, y0, y1, "forged")]
    for a, b in ((y0 + 0.2, y0 + 4), (y1 - 4, y1 - 0.2)):
        parts.append(pipe(26.5, 22.5, a, b, n=20, mat="forged"))
    first = join("sleeve", parts, (0, 0, 0))
    y1, y2 = (sum(SLEEVES[n]) / 2 for n in ("sleeve", "sleeve_3"))
    first.location.y = y1
    return [first, twin(first, "sleeve_3", (0, y2, 0))]


def build():
    reset()
    objs = [housing(), flywheel(), clutch(), pressure_plate(), input_shaft()]
    objs += [counter(), output(), *(free_gear(g) for g in GEARS)]
    objs += sleeves()
    scale = export("gearbox.glb", objs)
    first = DRIVE[1] / DRIVE[0]
    return scale, {
        "teeth": {
            "input": DRIVE[0],
            "counter_drive": DRIVE[1],
            **{g: v[0] for g, v in GEARS.items()},
            **{f"counter_{g[-1]}": v[1] for g, v in GEARS.items()},
        },
        "ratio": {g: round(first * v[0] / v[1], 4) for g, v in GEARS.items()},
        "center_distance": round(CENTER * scale, 6),
        "shift": {
            "gear_1": {"sleeve": "sleeve", "z": round(-SHIFT * scale, 6)},
            "gear_2": {"sleeve": "sleeve", "z": round(SHIFT * scale, 6)},
            "gear_3": {"sleeve": "sleeve_3", "z": round(SHIFT * scale, 6)},
        },
        "clutch_open": {
            "clutch.z": round(-2 * scale, 6),
            "pressure_plate.z": round(-4 * scale, 6),
        },
        "motion": {
            "a": "มุมเพลาเข้า องศา ตามเข็มเมื่อมองจาก +Z (ด้านเครื่องยนต์)",
            "flywheel, pressure_plate": "หมุนตามเครื่องยนต์เสมอ เท่ากับ -a เมื่อคลัตช์จับ",
            "input, clutch": "rotation.z = -a",
            "counter": "rotation.z = a*input/counter_drive",
            "gear_n": "rotation.z = -a/ratio[gear_n] หมุนตลอดแม้ไม่ได้เข้าเกียร์",
            "output, sleeve, sleeve_3": "rotation.z = -a/ratio ของเกียร์ที่เข้า"
            " เลื่อนปลอกตาม shift.z (เกียร์ว่าง = ไม่เลื่อน)",
            "align": "เข้าเกียร์เมื่อมุม output ตรงกับมุมเฟืองนั้น (หารด้วย 40 องศาลงตัว)",
        },
    }
