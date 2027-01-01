"""กล่องเฉือนตรงของดิน ผ่าครึ่งตามแนวดัน

หน่วยตอนปั้นเป็นมิลลิเมตร กล่องล่างถูกดันไปทาง +X กล่องบนถูกวงแหวนวัดแรงยันไว้
"""

from kit import box, export, join, pipe, reset, rod, section
from labkit import block, dial, handwheel, needle, needle_axis

UP, RIGHT = (0, 0, 1), (1, 0, 0)
SHIFT = 9
RING = (77, 14, 41)
VIEW = [18, 16]
EXPLODE = {
    "base": (0, 0, -45),
    "box_bottom": (0, -30, -10),
    "soil_bottom": (0, -75, -4),
    "soil_top": (0, -75, 22),
    "box_top": (0, -30, 34),
    "weight": (0, -30, 75),
    "ram": (-45, -30, -10),
    "ring": (40, -30, 20),
    "needle": (40, -50, 20),
}
MOVES = {
    "shear": {
        "box_bottom": ("slide", (SHIFT, 0, 0)),
        "soil_bottom": ("slide", (SHIFT, 0, 0)),
        "ram": ("slide", (SHIFT, 0, 0)),
    },
    "dial": {"needle": ("turn", needle_axis(), 270)},
}


def cut_box(z0, z1, floor):
    """กล่องโลหะหนา 14 ช่องดิน 60 x 60"""
    cave = box((-30, 30), (-30, 30), (floor, z1 + 5), "brass")
    return section(block((-44, 44), (-44, 44), (z0, z1), "brass", [cave]), 0)


def base():
    parts = [box((-130, 130), (-34, 60), (-34, -22), "paint_green")]
    for x in (-118, 118):
        for y in (-24, 50):
            parts.append(rod(7, -40, -33.9, (x, y, 0), UP, 14, "rubber"))
    for y in (16, 38):  # รางลูกกลิ้งใต้กล่อง
        parts.append(box((-56, 66), (y - 5, y + 5), (-22.1, -12), "forged"))
        for x in range(-40, 55, 16):
            parts.append(rod(4.9, y - 4, y + 4, (x, 0, -7.1), n=16))
    drive = block(
        (-126, -92),
        (-4, 46),
        (-22.1, 44),
        "paint_grey",
        [rod(6, -100, -80, (0, 14, 12), RIGHT, 20)],
    )
    parts.append(drive)
    parts += handwheel((-129, 14, 12), 15, RIGHT, "blackened")
    parts.append(rod(3, -130, -125, (0, 14, 12), RIGHT, 12))
    for x, mat in ((-117, "paint_red"), (-103, "paint_green")):
        parts.append(rod(4, -6, -3.9, (x, 0, 34), n=16, mat=mat))
    post = block(
        (102, 120),
        (0, 30),
        (-22.1, 62),
        "paint_grey",
        [rod(4.2, 90, 130, (0, 14, 41), RIGHT, 16)],
    )
    parts.append(post)
    return join("base", parts, (0, 0, -22))


def weight():
    """ฝากดกระจายแรง ลูกบอล และตุ้มน้ำหนักซ้อน (ปรับจำนวนได้ด้วย scale)"""
    cap = box((-29, 29), (0, 29), (50.3, 58), "aluminium")
    stone = box((-29, 29), (0, 29), (46.3, 50.2), "concrete")
    parts = [cap, stone, rod(5, 57.9, 90, (0, 14, 0), UP, 20)]
    parts.append(rod(13, 74, 78, (0, 14, 0), UP, 28, "forged"))
    for k in range(3):
        z = 78.1 + 9 * k
        parts.append(rod(27, z, z + 8.4, (0, 14, 0), UP, 36, "cast_iron", 1))
    parts.append(rod(5, 89, 112, (0, 14, 0), UP, 20))
    parts.append(rod(8, 111, 115, (0, 14, 0), UP, 20, "blackened", 1))
    return join("weight", parts, (0, 14, 46.3))


def soil(name, z0, z1):
    return join(
        name,
        [box((-29.9, 29.9), (0, 29.9), (z0, z1), "soil")],
        (0, 0, z0),
    )


def ram():
    return join(
        "ram",
        [
            rod(5, -98, -48, (0, 14, 12), RIGHT, 20),
            rod(9, -49, -44.1, (0, 14, 12), RIGHT, 24, "forged"),
        ],
        (-44, 14, 12),
    )


def ring():
    """วงแหวนวัดแรง ยุบตัวแล้วหน้าปัดในวงอ่านแรงเฉือน"""
    x, y, z = RING
    parts = [pipe(23, 20, y - 6, y + 6, (x, 0, z), n=44)]
    parts.append(rod(4, 44.1, x - 21, (0, y, z), RIGHT, 16, "forged"))
    parts.append(rod(3.8, x + 21, 126, (0, y, z), RIGHT, 16, "forged"))
    parts.append(rod(7, 120.2, 125, (0, y, z), RIGHT, 6, "blackened"))
    parts += dial((x, y - 5, z), 13)
    parts.append(rod(1.4, 12, 20.6, (x, y, z), (0, 0, 1), 10))
    return join("ring", parts, RING)


def build():
    reset()
    bottom = cut_box(-2, 21.9, 4)
    top = cut_box(22.3, 56, 15)
    top_ob = join(
        "box_top",
        [top, *(rod(3, 48, 58, (x, 36, 0), UP, 6, "blackened") for x in (-37, 37))],
        (0, 0, 22.3),
    )
    low = join("box_bottom", [bottom], (0, 0, -2))
    objs = [
        base(),
        low,
        top_ob,
        soil("soil_bottom", 4.1, 22),
        soil("soil_top", 22.2, 46.2),
    ]
    face = (RING[0], RING[1] - 5, RING[2])
    objs += [weight(), ram(), ring(), needle("needle", face, 13)]
    scale = export("lab-shear.glb", objs)
    return scale, {
        "soil_height": round(24 * scale, 6),
        "area": round((60 * scale) ** 2, 6),
        "motion": {
            "shear": "0-1 = เลื่อน 0-15% ของความกว้างดิน กล่องบนอยู่นิ่ง",
            "settle": "ดินยุบใต้แรงกดก่อนเฉือน: ลด scale.y ของ soil_top แล้วเลื่อน weight ลงเท่า"
            " soil_height คูณส่วนที่ลด",
            "dial": "เข็มแรงเฉือน 0-1 ของเต็มสเกล",
        },
    }
