"""ปั๊มหอยโข่งดูดทางเดียว ใบพัดกึ่งเปิด ผ่าฝาหน้าครึ่งบนกับเสื้อแบริ่งหนึ่งในสี่

หน่วยตอนปั้นเป็นมิลลิเมตร เพลาอยู่ตามแกน Y ทางดูดหันไป -Y (+Z ใน .glb)
ใบพัดหมุนทวนเข็มเมื่อมองจากทางดูด ห้องหอยโข่งกว้างขึ้นตามทางหมุนแล้วออกทางขวาบน
"""

import math

from kit import (
    boolean,
    box,
    cutaway,
    export,
    extrude,
    join,
    lathe,
    paint,
    pipe,
    polar,
    quarter,
    reset,
    rod,
)

IMPELLER_R, EYE_R, BLADES = 58, 24, 6
BLADE_IN, BLADE_TIP = 20, 57
BETA = math.radians(25)  # มุมใบเทียบแนวเส้นรอบวง
SHAFT_R = 10


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "housing": (0, 0, 0),
    "impeller": (0, -170, 0),
    "seal": (0, 160, 0),
    "shaft": (0, 260, 0),
}


def volute(deg, extra=0.0):
    return polar(64 + 36 * deg / 360 + extra, math.radians(deg))


def housing():
    cavity = [volute(d) for d in range(30, 361, 6)] + [(100, 140), (66, 140)]
    outside = [volute(d, 8) for d in range(48, 361, 6)] + [(108, 130), (58, 130)]
    casing = boolean(
        extrude(outside, -20, 18, "paint_green"),
        [
            extrude(cavity, -12, 9, "cast_iron"),
            rod(EYE_R, -30, -11, n=32, mat="cast_iron"),
            rod(12, 8, 30, n=24),
        ],
    )
    suction = [(EYE_R, -70), (44, -70), (44, -62), (31, -62), (31, -28), (38, -20)]
    flange = boolean(
        box((50, 116), (-28, 26), (130, 138), "paint_green"),
        box((66, 100), (-12, 9), (120, 150), "cast_iron"),
    )
    parts = [cutaway(casing, z0=0, y1=0), cutaway(flange, z0=0, y1=0)]
    inlet = lathe([*suction, (EYE_R, -20)], n=32, mat="paint_green", closed=True)
    # ผิวที่โดนน้ำเป็นเหล็กหล่อเปลือย
    paint(
        inlet,
        "cast_iron",
        lambda pts, _: max(math.hypot(c.x, c.z) for c in pts) < EYE_R + 0.1,
    )
    parts.append(quarter(inlet, half=True))

    stuffing = [(18, 18), (30, 18), (30, 50), (18, 50)]
    gland = [(10.5, 45), (17.6, 45), (17.6, 50.5), (28, 50.5), (28, 56), (10.5, 56)]
    frame = [(60, 18), (67, 18), (40, 80), (40, 150), (36, 156), (11, 156), (11, 150)]
    frame += [(30, 150), (30, 86), (11, 86), (11, 80), (34, 80)]
    parts.append(quarter(lathe(stuffing, n=28, mat="paint_green", closed=True)))
    parts.append(quarter(lathe(gland, n=28, mat="bronze", closed=True)))
    parts.append(quarter(lathe(frame, n=32, mat="paint_green", closed=True)))
    for y in (90, 132):
        parts.append(quarter(pipe(30, 17.5, y, y + 14, n=32, mat="machined")))

    foot = [(-52, -125), (52, -125), (52, -117), (22, -96), (-22, -96), (-52, -117)]
    parts.append(extrude(foot, -12, 12, "paint_green"))
    leg = [(-46, -125), (46, -125), (46, -117), (14, -80), (14, -38), (-14, -38)]
    parts.append(extrude([*leg, (-14, -80), (-46, -117)], 112, 134, "paint_green"))
    return join("housing", parts, (0, 0, 0))


def impeller():
    """ใบโค้งไปข้างหลังแบบเกลียวลอการิทึม; ปลายใบด้านในเป็นวัสดุ pitted = จุดที่โพรงไอเกิดก่อน"""

    def blade(r0, r1, steps, a0):
        line = [r0 + (r1 - r0) * i / steps for i in range(steps + 1)]
        pts = [(r, a0 - math.log(r / BLADE_IN) / math.tan(BETA)) for r in line]
        # ความหนาวัดตามแนวเส้นรอบวง ให้ความหนาจริงของใบราว 3 มม.
        out = [polar(r, a + 1.5 / math.sin(BETA) / r) for r, a in pts]
        return out + [polar(r, a - 1.5 / math.sin(BETA) / r) for r, a in reversed(pts)]

    disc = [(SHAFT_R + 0.3, -6), (16, -6), (18, 4), (IMPELLER_R, 4), (IMPELLER_R, 7)]
    parts = [lathe([*disc, (SHAFT_R + 0.3, 7)], n=40, mat="bronze", closed=True)]
    for k in range(BLADES):
        a = math.tau * k / BLADES
        parts.append(extrude(blade(BLADE_IN, 27, 3, a), -10, 4.2, "pitted"))
        parts.append(extrude(blade(27, BLADE_TIP, 9, a), -10, 4.2, "bronze"))
    return join("impeller", parts, (0, 0, 0))


def shaft():
    nose = [(0, -19), (4, -18), (7.5, -14), (8.5, -9), (15, -9), (15, -6.3)]
    prof = [*nose, (SHAFT_R, -6.3), (SHAFT_R, 189), (SHAFT_R - 1, 190), (0, 190)]
    parts = [lathe(prof, n=28)]
    for y in (90, 132):
        parts.append(pipe(17, 9.5, y, y + 14, n=28))
    parts.append(box((-2.5, 2.5), (164, 184), (7, 12.5), "forged"))
    return join("shaft", parts, (0, 0, 0))


def seal():
    rings = [pipe(17.7, 10.5, y, y + 7.4, n=28, mat="lining") for y in (20, 28, 36)]
    return join("seal", [quarter(r) for r in rings], (0, 0, 0))


def build():
    reset()
    scale = export("pump.glb", [housing(), impeller(), shaft(), seal()])
    return scale, {
        "blades": BLADES,
        "impeller_radius": round(IMPELLER_R * scale, 6),
        "eye_radius": round(EYE_R * scale, 6),
        "blade_inlet_radius": round(BLADE_IN * scale, 6),
        "blade_outlet_angle_deg": round(math.degrees(BETA)),
        "volute_tongue_deg": 30,
        "motion": {
            "a": "มุมหมุน องศา ทวนเข็มเมื่อมองจาก +Z (ทางดูด)",
            "impeller.rotation.z": "a",
            "shaft.rotation.z": "a",
            "seal": "อยู่นิ่ง (ปะเก็นเชือกรอบเพลา)",
            "flow": "เข้าตามแกน Z จาก +Z ที่กลางใบ ออกทางรอบนอก แล้วขึ้น +Y ทางขวา",
            "cavitation": "เริ่มที่ขอบใบด้านใน (วัสดุ pitted ของ impeller)",
        },
    }
