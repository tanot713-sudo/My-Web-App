"""แคร่รถไฟสองเพลากับรางขนาด 1 เมตร

หน่วยตอนปั้นเป็นเซนติเมตร เพลาล้ออยู่ตามแกน Y รางยาวตามแกน X รถวิ่งไปทาง -X
ความลาดของหน้าล้อทำให้ชันกว่าของจริง (1:10 แทน 1:20-1:40) เพื่อให้มองเห็น
"""

import math

from kit import (
    boolean,
    box,
    export,
    extrude,
    join,
    lathe,
    paint,
    polar,
    reset,
    rod,
    solid,
    spring,
    twin,
)

BASE, WHEEL_R, CONTACT, CONE = 220, 42, 53.5, 0.1
GAUGE = 100
FLANGE = 49.2  # ระยะหน้าบังใบจากกลางเพลา
BOX_Y = (70, 84)

# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (ซม. แกนตอนปั้น)
EXPLODE = {
    "rail_l": (0, 0, -45),
    "rail_r": (0, 0, -45),
    "wheelset_1": (0, 0, 0),
    "wheelset_2": (0, 0, 0),
    "spring_1": (0, 0, 62),
    "spring_2": (0, 0, 62),
    "frame": (0, 0, 130),
}


def tread(y):
    return WHEEL_R - CONE * (y - CONTACT)


def wheelset(name, x):
    parts = [rod(7.5, -63, 63, (x, 0, 0), n=24), rod(5.5, -81, 81, (x, 0, 0), n=20)]
    prof = [(7, 46), (17, 46), (19, 51), (35.5, 51), (36, 45), (44.6, 45)]
    prof += [(45.6, 46.3), (45, 48), (43.2, FLANGE), (tread(49.5), 49.5)]
    prof += [(tread(62), 62), (36, 62), (35.5, 55), (19, 56), (17, 62), (7, 62)]
    for s in (-1, 1):
        wheel = lathe(
            [(r, s * y) for r, y in prof], (x, 0, 0), n=44, mat="forged", closed=True
        )
        holes = []
        for k in range(5):  # รูที่จานล้อ ให้เห็นว่าล้อหมุน
            hx, hz = polar(27, math.tau * k / 5)
            ys = sorted((s * 48, s * 59))
            holes.append(rod(4.5, *ys, (x + hx, 0, hz), n=14))
        boolean(wheel, holes)
        # หน้าสัมผัสรางขัดเงาจากการวิ่ง
        parts.append(
            paint(
                wheel,
                "machined",
                lambda pts, _: min(math.hypot(c.x - x, c.z) for c in pts) > 41,
            )
        )
    return join(name, parts, (x, 0, 0))


def suspension(name, x):
    """กล่องแบริ่งสองข้างของชุดล้อกับสปริงชั้นแรก"""
    parts = []
    for s in (-1, 1):
        ys = sorted((s * BOX_Y[0], s * BOX_Y[1]))
        body = box((x - 11, x + 11), ys, (-10, 11), "cast_iron")
        bore = sorted((s * (BOX_Y[0] - 5), s * (BOX_Y[1] - 2.5)))
        parts.append(boolean(body, rod(5.8, *bore, (x, 0, 0), n=20)))
        cover = sorted((s * (BOX_Y[1] - 0.1), s * (BOX_Y[1] + 2)))
        parts.append(rod(7, *cover, (x, 0, 0), n=20))
        at = (x, s * 77, 0)
        parts.append(
            spring(7.5, 1.5, 11.1, 30.8, 3.5, at, (0, 0, 1), 12, 8, "paint_yellow")
        )
    return join(name, parts, (x, 0, 0))


def frame():
    half = BASE / 2
    low = [(-half - 24, 31), (-half + 24, 31), (-half + 40, 10), (half - 40, 10)]
    low += [(half - 24, 31), (half + 24, 31), (half + 24, 44), (half - 20, 44)]
    low += [(half - 38, 30), (-half + 38, 30), (-half + 20, 44), (-half - 24, 44)]
    parts = []
    for s in (-1, 1):
        parts.append(extrude(low, *sorted((s * 71, s * 83)), "paint_grey"))
        for x in (-half, half):  # รางนำกล่องแบริ่งขึ้นลง
            for d in (-1, 1):
                xs = sorted((x + d * 12.5, x + d * 17))
                parts.append(box(xs, sorted((s * 72, s * 82)), (-7, 32), "paint_grey"))
        parts.append(rod(15, 29.9, 42, (0, s * 52, 0), (0, 0, 1), 24, "rubber", 2))
    parts.append(box((-26, 26), (-71.5, 71.5), (12, 28), "paint_grey"))
    parts.append(box((-19, 19), (-67, 67), (27.9, 30), "paint_grey"))
    parts.append(
        lathe(
            [(0, 29), (13, 29), (13, 36), (7, 36), (7, 46), (0, 46)],
            axis=(0, 0, 1),
            n=24,
            mat="forged",
        )
    )
    return join("frame", parts, (0, 0, 0))


def rail(name, s):
    side = GAUGE / 2
    prof = [(0, -43.8), (0.4, -42.9), (1.6, -42.3), (3.5, -42.13), (5.4, -42.3)]
    prof += [(6.6, -42.9), (7, -43.8), (7, -46), (4.3, -47.2), (4.3, -55), (10, -57)]
    prof += [(10, -58), (-3, -58), (-3, -57), (2.7, -55), (2.7, -47.2), (0, -46)]
    n = len(prof)
    verts = [(x, s * (side + y), z) for x in (-170, 170) for y, z in prof]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    body = solid(verts, faces, "rust")
    # หัวรางที่ล้อวิ่งทับเงา ส่วนอื่นเป็นสนิมผิว
    paint(body, "machined", lambda pts, n: n.z > 0.5 and pts[0].z > -43)
    parts = [body]
    for x in range(-150, 151, 60):  # แผ่นรองรางกับสลัก
        ys = sorted((s * (side - 9), s * (side + 16)))
        parts.append(box((x - 7, x + 7), ys, (-60, -57.9), "cast_iron"))
    return join(name, parts, (0, s * CONTACT, -WHEEL_R))


def build():
    reset()
    half = BASE / 2
    objs = [frame(), wheelset("wheelset_1", -half), suspension("spring_1", -half)]
    objs += [twin(objs[1], "wheelset_2", (half, 0, 0))]
    objs += [twin(objs[2], "spring_2", (half, 0, 0))]
    objs += [rail("rail_l", -1), rail("rail_r", 1)]
    scale = export("bogie.glb", objs)
    wave = math.tau * math.sqrt(WHEEL_R * CONTACT / CONE)
    return scale, {
        "wheel_radius": round(WHEEL_R * scale, 6),
        "wheelbase": round(BASE * scale, 6),
        "half_contact": round(CONTACT * scale, 6),
        "conicity": CONE,
        "conicity_note": "ชันกว่าของจริง (1:20 ถึง 1:40) เพื่อให้เห็นการส่าย",
        "flange_clearance": round((GAUGE / 2 - FLANGE) * scale, 6),
        "hunting_wavelength": round(wave * scale, 6),
        "motion": {
            "x": "ระยะทางที่วิ่งไปทาง -X (หน่วยใน .glb) ชุดล้อ 1 อยู่หน้า",
            "y": "A*sin(2*pi*x/hunting_wavelength) โดย A ไม่เกิน flange_clearance"
            " ชุดล้อ 2 ใช้ x - wheelbase",
            "wheelset.position.z": "ตำแหน่งเดิม + y (spring ของชุดล้อนั้นเลื่อน ส่ายหัว และเอียงตาม แต่ไม่กลิ้ง)",
            "wheelset.rotation": "ส่ายหัว rotation.y = dy/dx, เอียง rotation.x = -conicity*y/half_contact,"
            " กลิ้ง rotation.z = x/wheel_radius",
            "klingel": "hunting_wavelength = 2*pi*sqrt(wheel_radius*half_contact/conicity)",
        },
    }
