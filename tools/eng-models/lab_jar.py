"""ชุดกวนตกตะกอน 6 บีกเกอร์ ชิ้นซ้ำใช้เมชร่วมกัน: beaker, beaker_2 ... beaker_6"""

from kit import box, export, join, lathe, reset, rod, twin
from labkit import knob, screen

UP = (0, 0, 1)
STEP, N = 30, 6
X0 = -STEP * (N - 1) / 2
VIEW = [14, 14]


def names(stem):
    return [stem] + [f"{stem}_{k}" for k in range(2, N + 1)]


EXPLODE = {
    "frame": (0, 50, 10),
    **{n: (0, 0, 22) for n in names("paddle")},
    **{n: (0, -45, 0) for n in names("beaker")},
    **{n: (0, -90, 0) for n in names("water")},
    **{n: (0, -90, -12) for n in names("floc")},
}
MOVES = {"stir": {n: ("turn", UP, 360) for n in names("paddle")}}
SCREENS = {"speed": ("frame", (0, -9.3, 68), 30, 8, 0)}


def frame():
    w = -X0 + 19
    parts = [box((-w, w), (-17, 17), (1.5, 5), "paint_grey")]
    parts.append(box((-w + 5, w - 5), (-15, 15), (4.9, 5.6), "paint_white"))
    for x in (-w + 6, w - 6):
        for y in (-12, 12):
            parts.append(rod(2.5, 0, 1.6, (x, y, 0), UP, 12, "rubber"))
    for x in (-w + 2, w - 2):
        parts.append(box((x - 2, x + 2), (4, 12), (4.9, 62), "aluminium"))
    parts.append(box((-w, w), (-9, 13), (60, 76), "paint_blue"))
    for k in range(N):
        parts.append(rod(3, 57.5, 60.1, (X0 + STEP * k, 0, 0), UP, 18, "blackened"))
    parts += screen((0, -9, 68), 30, 8)
    parts += knob((38, -9, 68), 4, 3.5) + knob((54, -9, 68), 4, 3.5)
    parts.append(rod(2.4, -10.5, -8.9, (-40, 0, 68), n=16, mat="paint_green"))
    parts.append(rod(2.4, -10.5, -8.9, (-50, 0, 68), n=16, mat="paint_red"))
    return join("frame", parts, (0, 0, 0))


def row(first):
    out = [first]
    for k in range(1, N):
        at = first.location.copy()
        at.x += STEP * k
        out.append(twin(first, f"{first.name}_{k + 1}", at))
    return out


def build():
    reset()
    at = (X0, 0, 0)
    glass = [
        (0, 5.8),
        (11, 5.8),
        (12, 7),
        (12, 36),
        (12.8, 37),
        (12, 37.2),
        (11.5, 36),
        (11.5, 7.2),
        (10.8, 6.4),
        (0, 6.4),
    ]
    beaker = [lathe(glass, at, UP, 36, "glass")]
    for k in range(5):
        z = 11 + 5 * k
        beaker.append(
            box(
                (X0 - 3, X0 + (3 if k % 2 else 0)),
                (-12.1, -11.9),
                (z - 0.15, z + 0.15),
                "paint_white",
            )
        )
    blade = [box((X0 - 7, X0 + 7), (-0.3, 0.3), (13, 19), "machined")]
    blade.append(rod(0.7, 12, 57.4, at, UP, 12))
    fluid = rod(11.3, 8.2, 31, at, UP, 32, "water")
    sludge = lathe(
        [(0, 6.6), (10.6, 6.6), (11.3, 7.4), (11.3, 8.1), (0, 8.1)], at, UP, 32, "floc"
    )
    objs = [frame()]
    objs += row(join("beaker", beaker, (X0, 0, 5.8)))
    objs += row(join("paddle", blade, (X0, 0, 16)))
    objs += row(join("water", [fluid], (X0, 0, 8.2)))
    objs += row(join("floc", [sludge], (X0, 0, 6.6)))
    return export("lab-jar.glb", objs), {
        "motion": {
            "stir": "ใบกวนหมุนรอบแกนตั้ง 0-1 = หนึ่งรอบ ทุกใบเท่ากัน",
            "water_n": "ความขุ่น: เปลี่ยน color/opacity ของวัสดุ (clone วัสดุแยกแต่ละใบก่อน)",
            "floc_n": "ชั้นตะกอน scale.y = ความหนา (จุดหมุนอยู่ก้น)",
        }
    }
