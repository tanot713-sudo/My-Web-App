"""เครื่องดึงโลหะสองเสากับชิ้นทดสอบกลม ดึงจนคอดและขาด

ชิ้นทดสอบแบ่งเป็น specimen (ปลายล่าง) gauge (ช่วงวัด) specimen_top (ปลายบน)
neck กับ neck_top คือช่วงวัดตอนคอด ซ่อนอยู่ใน gauge พอดี หน้าเว็บซ่อน gauge เมื่อเริ่มคอด
"""

from kit import box, export, join, lathe, pipe, reset, rod
from labkit import block, knob, put, screen

UP = (0, 0, 1)
MID, R_END, R_GAUGE = 69, 3.2, 1.9
STROKE = 14
VIEW = [28, 12]
EXPLODE = {
    "frame": (0, 0, 0),
    "crosshead": (0, -45, 22),
    "grip_top": (0, -70, 14),
    "grip_bottom": (0, -70, -12),
    "specimen": (0, -100, -6),
    "gauge": (0, -100, 0),
    "neck": (18, -100, -2),
    "neck_top": (18, -100, 2),
    "specimen_top": (0, -100, 6),
}
MOVES = {"pull": {"crosshead": ("slide", (0, 0, STROKE))}}
HIDDEN = {"neck": "gauge", "neck_top": "gauge"}
FOLLOW = {k: "crosshead" for k in ("grip_top", "specimen_top", "neck_top")}
SCREENS = {"force": ("frame", (62, -7.3, 104), 22, 15, 0)}


def frame():
    parts = [box((-40, 40), (-22, 22), (4, 24), "paint_grey")]
    parts.append(box((-41, 41), (-23, 23), (23.9, 25.5), "forged"))
    for x in (-33, 33):
        for y in (-16, 16):
            parts.append(rod(4, 0, 4.1, (x, y, 0), UP, 16, "rubber"))
    for x in (-30, 30):
        parts.append(rod(3, 25, 162, (x, 0, 0), UP, 24))
        parts.append(rod(5.5, 25.4, 28, (x, 0, 0), UP, 6, "blackened"))
        parts.append(rod(5.5, 172.9, 176, (x, 0, 0), UP, 6, "blackened"))
    parts.append(box((-38, 38), (-11, 11), (161, 173), "paint_grey"))
    parts.append(box((-10, 2), (-22.6, -21), (8, 20), "paint_yellow"))
    parts.append(rod(4.4, -26, -22.5, (-4, 0, 14), n=20, mat="paint_red", bevel=0.8))
    for x in (12, 22, 32):
        parts += knob((x, -22, 14), 2.6, 2, 0, "blackened", 14)
    # จออยู่บนแขนข้างเสาขวา
    parts.append(box((32, 50), (-2, 2), (101, 105), "forged"))
    parts.append(box((48, 76), (-7, 3), (88, 118), "paint_grey"))
    parts += screen((62, -7, 104), 22, 15)
    for x in (54, 62, 70):
        parts += knob((x, -7, 92), 1.8, 1, 0, "plastic", 12)
    return join("frame", parts, (0, 0, 0))


def crosshead():
    holes = [rod(3.4, 110, 145, (x, 0, 0), UP, 24) for x in (-30, 30)]
    parts = [block((-38, 38), (-9, 9), (120, 134), "paint_blue", holes)]
    for x in (-30, 30):
        parts.append(pipe(5.2, 3.4, 133.9, 137, (x, 0, 0), UP, 24, "bronze"))
    parts.append(rod(7, 114, 120.1, (0, 0, 0), UP, 24, "forged", 0.6))
    return join("crosshead", parts, (0, 0, 120))


def grip(name, s):
    """ปากจับเปิดด้านหน้า s = 1 ตัวบน, -1 ตัวล่าง"""

    def z(a, b):
        return sorted((MID + s * a, MID + s * b))

    parts = [rod(4, *z(38, 44.9 if s > 0 else 43.4), (0, 0, 0), UP, 20)]
    parts.append(box((-11, 11), (-7, 7), z(33, 39), "forged"))
    for d in (-1, 1):
        parts.append(box(sorted((d * 5.4, d * 11)), (-7, 7), z(16, 33.1), "forged"))
        parts.append(box(sorted((d * 3.3, d * 5.5)), (-5, 5), z(17.5, 32)))
        parts += put(
            [rod(1.5, -1, 0.1, n=6, mat="blackened")], (d * 8.2, -7, MID + s * 24)
        )
    return join(name, parts, (0, 0, MID + s * 33))


def end(name, s):
    prof = [(0, 32.5), (R_END, 32.5), (R_END, 17), (2.5, 15), (R_GAUGE, 13.5)]
    prof += [(R_GAUGE, 9.03), (0, 9.03)]
    bar = lathe([(r, MID + s * t) for r, t in prof], axis=UP, n=28)
    return join(name, [bar], (0, 0, MID + s * 9))


def gauge():
    return join(
        "gauge", [rod(R_GAUGE, MID - 9, MID + 9, axis=UP, n=28)], (0, 0, MID - 9)
    )


def neck():
    """รอยขาดแบบถ้วยกับกรวย"""
    low = [
        (0, -8.9),
        (1.85, -8.9),
        (1.85, -5),
        (1.72, -3.2),
        (1.4, -1.5),
        (0.95, -0.03),
    ]
    low += [(0.5, -0.8), (0, -0.8)]
    top = [(0, 8.9), (1.85, 8.9), (1.85, 5), (1.72, 3.2), (1.4, 1.5), (0.92, 0.03)]
    top += [(0.44, -0.66), (0, -0.66)]
    out = []
    for name, prof, pivot in (("neck", low, -9), ("neck_top", top, 9)):
        bar = lathe([(r, MID + t) for r, t in prof], axis=UP, n=24)
        out.append(join(name, [bar], (0, 0, MID + pivot)))
    return out


def build():
    reset()
    objs = [frame(), crosshead(), grip("grip_top", 1), grip("grip_bottom", -1)]
    objs += [end("specimen", -1), end("specimen_top", 1), gauge(), *neck()]
    scale = export("lab-tensile.glb", objs)
    return scale, {
        "gauge_length": round(18 * scale, 6),
        "gauge_radius": round(R_GAUGE * scale, 6),
        "motion": {
            "pull": "ระยะคานเลื่อนขึ้น; ปากจับบนและปลายบนตามไปด้วย",
            "gauge": "ก่อนคอด scale.y = 1 + pull*slide/gauge_length (จุดหมุนอยู่ปลายล่าง)"
            " scale.x = scale.z = 1/sqrt(scale.y)",
            "neck, neck_top": "ซ่อนใน gauge; เริ่มคอดให้ซ่อน gauge แล้วยืด neck กับ neck_top"
            " ด้วย scale.y = 1 + (ระยะยืดตอนคอด)/gauge_length จนขาด แล้วหยุดยืด",
        },
    }
