"""อบชุบ: เตาไฟฟ้า ถังน้ำ ถังน้ำมัน คีม และเครื่องวัดความแข็งแบบรอกเวลล์"""

from kit import box, export, extrude, join, lathe, pipe, reset, rod, tube
from labkit import block, dial, handwheel, knob, needle, needle_axis, screen

UP = (0, 0, 1)
WATER, OIL, TEST = (-36, 4), (3, 4), (62, -8)
HOT = (-95, 0, 16.2)
ANVIL = 34.1
VIEW = [18, 24]
DIAL = (62, -20.5, 82)
EXPLODE = {
    "bench": (0, 0, -25),
    "furnace": (-25, 0, 0),
    "furnace_door": (-25, -50, 0),
    "specimen": (-25, -115, 0),
    "tongs": (0, -45, 0),
    "tank_water": (0, 0, 22),
    "tank_oil": (0, 0, 22),
    "water": (0, 0, 50),
    "oil": (0, 0, 50),
    "hardness_tester": (25, 0, 0),
    "indenter": (25, -45, -6),
    "needle": (25, -25, 0),
}
MOVES = {
    "door": {"furnace_door": ("turn", UP, -105)},
    "press": {"indenter": ("slide", (0, 0, -5.2))},
    "dial": {"needle": ("turn", needle_axis(), 270)},
}
STATIONS = {
    "specimen": {
        "furnace": (0, 0, 0),
        "water": (WATER[0] - HOT[0], WATER[1], 6 - HOT[2]),
        "oil": (OIL[0] - HOT[0], OIL[1], 6 - HOT[2]),
        "tester": (TEST[0] - HOT[0], TEST[1], ANVIL - HOT[2]),
    }
}
NEEDS = {"specimen": {"door": 1}}
SHOW = {"door": 1}
SCREENS = {"temperature": ("furnace", (-18, -21.3, 44.5), 20, 6, 0)}


def furnace():
    cave = box((-112, -78), (-30, 20), (16, 42), "firebrick")
    parts = [block((-125, -65), (-20, 34), (3, 68), "paint_blue", [cave])]
    for x in (-119, -71):
        for y in (-14, 28):
            parts.append(rod(3, 0.1, 3.1, (x, y, 0), UP, 12, "rubber"))
    for s in (-1, 1):  # ลวดความร้อนในร่องข้าง
        x = -95 + s * 15.4
        path = []
        for k in range(5):
            z = 20 + 4.5 * k
            ends = (-15, 16) if k % 2 == 0 else (16, -15)
            path += [(x, y, z) for y in ends]
        parts.append(tube(path, 0.7, 6, "superalloy"))
    parts += screen((-103, -20, 59), 20, 6)
    parts += knob((-80, -20, 59), 3.4, 3)
    parts.append(rod(1.6, -21.2, -19.9, (-72, 0, 59), n=14, mat="paint_red"))
    for z in (18, 40):  # บานพับ
        parts.append(rod(1.3, z - 2.4, z + 2.4, (-118, -22.6, 0), UP, 12, "blackened"))
        parts.append(box((-122, -118), (-22.4, -19.9), (z - 2, z + 2), "blackened"))
    return join("furnace", parts, (-85, 0, 15))


def door():
    parts = [box((-116.4, -74), (-25, -21.3), (11, 47), "paint_blue")]
    parts.append(box((-113, -77), (-21.4, -20.3), (15, 43), "firebrick"))
    for z in (16, 42):
        parts.append(rod(0.9, -32, -24.9, (-79, 0, z), n=10))
    parts.append(rod(1.2, 14, 44, (-79, -32, 0), UP, 14, "plastic"))
    return join("furnace_door", parts, (-118, -22.6, 29))


def tongs():
    parts = []
    for s in (-1, 1):
        z = 1.4 if s > 0 else 3.2
        path = [(-70, -36 - s * 5, z), (-30, -36 - s * 1.5, z), (-26, -36, z)]
        path += [
            (-20, -36 + s * 3.5, z),
            (-10, -36 + s * 4.5, z),
            (-5, -36 + s * 2.5, z),
        ]
        parts.append(tube(path, 0.9, 8, "forged"))
        parts.append(rod(1.35, 0, 18, path[0], (1, -(-3.5 * s) / 40, 0), 10, "rubber"))
        parts.append(
            box((-6, -3.6), sorted((-36 + s * 1.4, -36 + s * 3.4)), (0.6, 4), "forged")
        )
    parts.append(rod(1.7, 0.2, 4.6, (-26, -36, 0), UP, 14))
    return join("tongs", parts, (-26, -36, 2.3))


def tank(name, at, mat, fluid):
    wall = [
        (0, 0.1),
        (14, 0.1),
        (14, 26),
        (15, 26),
        (15, 27),
        (13.2, 27),
        (13.2, 1.2),
        (0, 1.2),
    ]
    parts = [lathe(wall, (*at, 0), UP, 32, mat)]
    bath = rod(13.1, 1.3, 21, (*at, 0), UP, 32, fluid)
    for s in (-1, 1):
        x = at[0] + s * 14.6
        path = [
            (x - s * 0.8, at[1] - 4, 20),
            (x + s * 2.5, at[1] - 4, 20),
            (x + s * 2.5, at[1] + 4, 20),
            (x - s * 0.8, at[1] + 4, 20),
        ]
        parts.append(tube(path, 0.6, 6, "machined"))
    return [join(name, parts, (*at, 0)), join(fluid, [bath], (*at, 1.3))]


def tester():
    x, y = TEST
    side = [
        (-22, 0.1),
        (28, 0.1),
        (28, 92),
        (-12, 92),
        (-12, 64),
        (10, 60),
        (10, 16),
        (-22, 12),
    ]
    c_frame = extrude([(p, z) for p, z in side], -12, 12, "paint_green")
    for v in c_frame.data.vertices:  # หันปากตัวซีมาด้านหน้า
        v.co = (x + v.co.y, v.co.x, v.co.z)
    c_frame.data.flip_normals()
    parts = [c_frame]
    parts.append(rod(3, 12, 30, (x, y, 0), UP, 18))
    parts.append(
        lathe([(0, 30), (4, 30), (7, 32), (7, 34), (0, 34)], (x, y, 0), UP, 28)
    )
    parts += handwheel((x, y, 19), 9, UP, "blackened")
    parts.append(rod(5, 12, 15, (x, y, 0), UP, 24, "forged"))
    parts.append(pipe(4, 2.6, 56, 66, (x, y, 0), UP, 20, "forged"))
    parts += dial((DIAL[0], DIAL[1] + 5, DIAL[2]), 9.5, ticks=20)
    parts.append(tube([(x + 11, 6, 50), (x + 15, 2, 50), (x + 19, -16, 46)], 0.9, 8))
    parts.append(rod(1.8, 0, 6, (x + 18.7, -14, 46.4), (0.3, -1, -0.2), 12, "plastic"))
    return join("hardness_tester", parts, (x, 10, 0))


def indenter():
    x, y = TEST
    prof = [(0, 43.6), (0.9, 45), (1.6, 46.2), (1.6, 48), (2.3, 49), (2.3, 62), (0, 62)]
    return join("indenter", [lathe(prof, (x, y, 0), UP, 18)], (x, y, 43.6))


def build():
    reset()
    bench = [box((-130, 100), (-46, 42), (-5, 0), "wood")]
    piece = rod(4, HOT[2], HOT[2] + 4, (HOT[0], HOT[1], 0), UP, 28, "forged", 0.3)
    objs = [
        join("bench", bench, (0, 0, 0)),
        furnace(),
        door(),
        tongs(),
        tester(),
        indenter(),
    ]
    objs += tank("tank_water", WATER, "aluminium", "water")
    objs += tank("tank_oil", OIL, "blackened", "oil")
    objs.append(join("specimen", [piece], HOT))
    face = (DIAL[0], DIAL[1] + 5, DIAL[2])
    objs.append(needle("needle", face, 9.5))
    return export("lab-heat.glb", objs), {
        "motion": {
            "door": "0 = ปิด 1 = เปิด",
            "press": "หัวกดลงแตะชิ้นงานเมื่อ specimen อยู่ที่ stations.tester (1 = แตะผิว)",
            "dial": "เข็มความแข็ง 0-1 ของเต็มสเกล",
            "specimen": "stations = ระยะเลื่อนจากตำแหน่งเดิมไปแต่ละจุด ยกขึ้นเหนือขอบถังก่อนย้าย;"
            " สีแดงร้อนให้หน้าเว็บใส่ emissive",
        }
    }
