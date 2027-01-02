"""เครื่องยนต์ลูกสูบ 1 สูบ 4 จังหวะ ผ่าครึ่ง เพลาลูกเบี้ยวเดี่ยวเหนือฝาสูบ

หน่วยตอนปั้นเป็นมิลลิเมตร กลางเพลาข้อเหวี่ยงอยู่ที่ (0, 0, 0)
มุมข้อเหวี่ยง 0 = ศูนย์ตายบนที่จุดระเบิด หมุนตามเข็มเมื่อมองจากด้านผ่า
"""

import math

from kit import (
    belt_loop,
    boolean,
    export,
    extrude,
    extrude_ring,
    join,
    lathe,
    pipe,
    pulley,
    reset,
    rod,
    rounded,
    section,
    spring,
    tube,
)
from mathutils import Vector

CRANK_R, ROD_L, BORE_R = 43, 140, 43
CROWN = 32  # รูสลักลูกสูบถึงหัวลูกสูบ
DECK = 212  # ระนาบหน้าเสื้อสูบ
HEAD_TOP, COVER_TOP = 276, 357
DEPTH = 64  # ความลึกของเสื้อสูบหลังระนาบผ่า

TILT = math.radians(20)  # วาล์วเอียง
VALVE_X, ROOF = 23, 233
VALVE_Z = ROOF - VALVE_X * math.tan(TILT)
STEM, PAD_R = 95, 5
ARM_OUT, ROLLER_R, CAM_BASE = 28, 7, 14
CAM_DROP = 15.6  # กลางเพลาลูกเบี้ยวต่ำกว่าจุดหมุนกระเดื่อง
LIFT = 9
GAP = 0.08  # ช่องว่างที่จุดสัมผัส กันผิวซ้อนกัน
SWING = math.asin(LIFT / ARM_OUT)
EVENTS = {"in": (350, 585), "ex": (135, 370)}  # มุมข้อเหวี่ยงที่วาล์วเปิด-ปิด
TEETH = (12, 24)
PITCH = 2  # รัศมีพูลเลย์ต่อฟัน

TIP = STEM + PAD_R + GAP
PIVOT_X = VALVE_X + TIP * math.sin(TILT) - ARM_OUT * math.cos(TILT)
PIVOT_Z = VALVE_Z + TIP * math.cos(TILT) + ARM_OUT * math.sin(TILT)
CAM_Z = PIVOT_Z - CAM_DROP


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "housing": (0, 150, 0),
    "crank": (0, -190, -130),
    "rod": (0, -190, -30),
    "piston": (0, -190, 70),
    "valve_in": (-90, -190, 130),
    "valve_out": (90, -190, 130),
    "spark": (0, -190, 170),
    "rocker_in": (-110, -190, 190),
    "rocker_out": (110, -190, 190),
    "cam": (0, -190, 270),
}


def swing(which, crank_deg):
    """มุมกระเดื่อง (เรเดียน) ที่มุมข้อเหวี่ยงนั้น; ระยะยกวาล์ว = ARM_OUT * sin(มุม)"""
    start, end = EVENTS[which]
    x = ((crank_deg - start) % 720) / (end - start)
    return SWING * math.sin(math.pi * x) ** 2 if x < 1 else 0.0


def roller(side):
    """จุดกลางปลายกระเดื่องด้านลูกเบี้ยวตอนวาล์วปิด; side = -1 ไอดี, +1 ไอเสีย"""
    reach = CAM_BASE + ROLLER_R + GAP
    a = math.atan2(CAM_DROP, PIVOT_X) + math.acos(reach / math.hypot(PIVOT_X, CAM_DROP))
    return Vector((side * reach * math.cos(a), CAM_Z + reach * math.sin(a)))


def lobe(which, side, n=44):
    """เส้นลูกเบี้ยว = เส้นทางของปลายกระเดื่องในกรอบเพลาลูกเบี้ยว ร่นเข้าด้วยรัศมีปลาย"""
    pivot, home = Vector((side * PIVOT_X, PIVOT_Z)), roller(side)
    track = []
    for k in range(n):
        phi = swing(which, 720 * k / n)
        arm, ang = home - pivot, -side * phi
        c, s = math.cos(ang), math.sin(ang)
        p = pivot + Vector((c * arm.x - s * arm.y, s * arm.x + c * arm.y))
        p -= Vector((0, CAM_Z))
        g = math.tau * k / n
        c, s = math.cos(g), math.sin(g)
        track.append(Vector((c * p.x - s * p.y, s * p.x + c * p.y)))
    out = []
    for k, p in enumerate(track):
        d = (track[(k + 1) % n] - track[k - 1]).normalized()
        inward = Vector((-d.y, d.x))
        q = p + inward * (ROLLER_R + GAP)
        out.append((q.x, CAM_Z + q.y))
    return out


def valve_axis(side):
    return Vector((side * math.sin(TILT), 0, math.cos(TILT)))


def along(side, t):
    return Vector((side * VALVE_X, 0, VALVE_Z)) + valve_axis(side) * t


def port_path(side):
    a, b = along(side, 2), along(side, 15)
    c, d = Vector((side * 37, 0, 247)), Vector((side * 54, 0, 247))
    curve = [
        b * (1 - t) ** 3
        + 3 * (b + (b - a) * 0.45) * t * (1 - t) ** 2
        + 3 * c * t**2 * (1 - t)
        + d * t**3
        for t in (k / 7 for k in range(8))
    ]
    return [a, *curve, Vector((side * 74, 0, 247))]


def block():
    outer = [(-63, DECK), (-63, 104), (-92, 62), (-92, -58), (-72, -112)]
    inner = [(-56, 85), (-82, 54), (-82, -55), (-65, -103)]
    outer += [(-x, z) for x, z in reversed(outer)]
    inner += [(-x, z) for x, z in reversed(inner)]
    body = extrude(
        rounded(outer, [0, 14, 20, 24, 16] + [16, 24, 20, 14, 0]),
        -10,
        DEPTH,
        "cast_iron",
    )
    boolean(
        body,
        [
            extrude(rounded(inner, [6, 14, 20, 12] + [12, 20, 14, 6]), -15, 50),
            rod(BORE_R, 60, DECK + 5, axis=(0, 0, 1), n=32, mat="machined"),
            pipe(57, 49, 112, 204, axis=(0, 0, 1), n=20),
            rod(24.4, 40, 80, n=32),
        ],
    )
    return section(body, 0)


def head():
    body = extrude(
        [(-72, DECK), (72, DECK), (72, HEAD_TOP), (-72, HEAD_TOP)],
        -10,
        DEPTH,
        "aluminium",
    )
    eave = ROOF - BORE_R * math.tan(TILT)
    roof = [(-50, DECK - 5), (50, DECK - 5), (50, eave - 7 * math.tan(TILT))]
    roof += [(0, ROOF), (-50, eave - 7 * math.tan(TILT))]
    chamber = boolean(
        extrude(roof, -50, 50),
        rod(BORE_R, DECK - 3, DECK + 40, axis=(0, 0, 1), n=32),
        "INTERSECT",
    )
    cuts = [chamber]
    for side in (-1, 1):
        org, ax = along(side, 0), valve_axis(side)
        seat = [(0, -2), (16.4, -2), (16.4, 1.8), (12.2, 5.2), (12.2, 12), (0, 12)]
        cuts += [
            lathe(seat, org, ax, 20),
            tube(port_path(side), 12, 16),
            rod(3.6, 10, 55, org, ax, 12),
            rod(14, 50, 90, org, ax, 20),
        ]
    cuts += [
        rod(6.2, 225, 255, axis=(0, 0, 1), n=24),
        rod(11.5, 249, 300, axis=(0, 0, 1), n=32),
    ]
    boolean(body, cuts)
    return section(body, 0)


def cover():
    def shape(w, top, r):
        return rounded([(-w, HEAD_TOP), (w, HEAD_TOP), (w, top), (-w, top)], r, 5)

    body = extrude(shape(72, COVER_TOP, [0, 0, 20, 20]), -10, DEPTH, "aluminium")
    inner = rounded(
        [(-67.5, 270), (67.5, 270), (67.5, COVER_TOP - 4.5), (-67.5, COVER_TOP - 4.5)],
        [0, 0, 15.5, 15.5],
        5,
    )
    boolean(body, [extrude(inner, -15, 57), rod(9.4, 50, 80, (0, 0, CAM_Z), n=32)])
    return section(body, 0)


def housing():
    parts = [block(), head(), cover()]
    for side in (-1, 1):
        end, ax = (side * 72, 0, 247), (side, 0, 0)
        mat = "aluminium" if side < 0 else "cast_iron"
        flange = [(12, 0), (19, 0), (19, 4), (15, 4), (15, 24), (12, 24)]
        parts.append(section(lathe(flange, end, ax, 16, mat, closed=True), 0))
        parts.append(
            rod(5, -15, 60, (side * PIVOT_X, 0, PIVOT_Z), n=16, mat="machined")
        )
        parts.append(
            spring(
                8.6, 1.3, 50.2, 79, 5, (side * VALVE_X, 0, VALVE_Z), valve_axis(side)
            )
        )
    r1, r2 = (TEETH[0] * PITCH, TEETH[1] * PITCH)
    c1, c2 = (0, 0), (0, CAM_Z)
    loops = [belt_loop(c1, r1 + g, c2, r2 + g) for g in (3.4, 0.4)]
    parts.append(extrude_ring(*loops, 70.5, 79.5, "rubber"))
    return join("housing", parts, (0, 0, 0))


def crank():
    def web_radius(a):
        """ระยะขอบแก้มข้อเหวี่ยง; a = มุมจากด้านสลัก"""
        best = 32.0
        for k in range(41):  # เปลือกนูนของวงกลางกับวงสลัก
            f = k / 40
            z, r = CRANK_R * f, 32 + (27 - 32) * f
            s = z * math.sin(a)
            if abs(s) < r:
                best = max(best, z * math.cos(a) + math.sqrt(r * r - s * s))
        return best

    web = []
    for k in range(36):
        a = math.tau * k / 36
        r = 62 if abs(a - math.pi) < math.radians(62) else web_radius(a)
        web.append((r * math.sin(a), r * math.cos(a)))
    parts = [
        extrude(web, -31, -15.2, "forged"),
        extrude(web, 15.2, 31, "forged"),
        rod(20, -20, 20, (0, 0, CRANK_R), n=26, mat="machined"),
        rod(24, -56, -28, n=26, mat="machined", bevel=1.5),
        rod(24, 28, 67, n=26, mat="machined"),
        rod(12, 60, 84, n=20, mat="machined", bevel=1.5),
        extrude(pulley(0, 0, TEETH[0] * PITCH, 20.8, TEETH[0]), 70, 80, "blackened"),
    ]
    return join("crank", parts, (0, 0, 0))


def conrod():
    z0, z1 = CRANK_R, CRANK_R + ROD_L
    beam = [(-13, z0 + 25), (13, z0 + 25), (8, z1 - 11), (-8, z1 - 11)]
    web = [(-9, z0 + 25), (9, z0 + 25), (5, z1 - 11), (-5, z1 - 11)]
    sides = [
        extrude([beam[i], web[i], web[3 - i], beam[3 - i]], -7, 7, "forged")
        for i in (0, 1)
    ]
    parts = [
        *sides,
        extrude(web, -3, 3, "forged"),
        pipe(30, 20.4, -13, 13, (0, 0, z0), n=28, mat="forged"),
        pipe(14, 9.4, -11, 11, (0, 0, z1), n=20, mat="forged"),
    ]
    for x in (-27, 27):  # ประกับก้านสูบ
        box = [(x - 5, z0 - 11), (x + 5, z0 - 11), (x + 5, z0 + 11), (x - 5, z0 + 11)]
        parts.append(extrude(rounded(box, 1.5, 2), -8, 8, "forged"))
        parts.append(rod(3.6, -14.5, -10, (x, 0, z0), (0, 0, 1), 6, "blackened"))
    return join("rod", parts, (0, 0, z0))


def piston():
    z = CRANK_R + ROD_L
    r, g = 42.6, 40.2
    prof = [(0, CROWN), (r, CROWN)]
    for top in (26, 20, 14):  # ร่องแหวน
        prof += [(r, top), (g, top), (g, top - 2.6), (r, top - 2.6)]
    prof += [(r, -28), (36, -28), (36, 15), (30, 21), (0, 21)]
    body = lathe(prof, (0, 0, z), (0, 0, 1), 32, "aluminium")
    parts = [section(body, -12)]
    for top in (26, 20, 14):
        ring = pipe(
            42.7, 39, top - 2.3, top - 0.3, (0, 0, z), (0, 0, 1), 32, "cast_iron"
        )
        parts.append(section(ring, -12))
    parts.append(pipe(14, 9, 12.4, 37, (0, 0, z), n=24, mat="aluminium"))
    parts.append(section(rod(9, -20, 36.5, (0, 0, z), n=24, mat="machined"), -12))
    return join("piston", parts, (0, 0, z))


def valve(name, side, mat):
    prof = [(0, 0), (16, 0), (16, 1.6), (10.5, 4.8), (5, 9), (3.2, 15), (3.2, 88)]
    prof += [(11, 88), (11, 75), (12.5, 75), (12.5, 89), (11.5, 90), (3.2, 90)]
    prof += [(3.2, STEM), (0, STEM)]
    org = along(side, 0)
    return join(name, [lathe(prof, org, valve_axis(side), 20, mat)], org)


def rocker(name, side):
    pivot, home = Vector((side * PIVOT_X, PIVOT_Z)), roller(side)
    tip = along(side, TIP)
    tip = Vector((tip.x, tip.z))
    y = 9 * side

    def bar(a, b, up, low, high0, high1):
        """แขนจาก a ไป b หนาไปทาง up เป็นหลัก"""
        return [a + up * low, b + up * low, b + up * high1, a + up * high0]

    arm_in, arm_out = (home - pivot).normalized(), (tip - pivot).normalized()
    up_in = Vector((-arm_in.y, arm_in.x)) * -side
    up_out = Vector((-arm_out.y, arm_out.x)) * side
    parts = [
        pipe(9, 5.3, -14, 14, (pivot.x, 0, pivot.y), n=22, mat="forged"),
        extrude(
            bar(pivot + arm_in * 6, home, up_in, -1, 8, 6.9), y - 4.5, y + 4.5, "forged"
        ),
        rod(ROLLER_R, y - 5, y + 5, (home.x, 0, home.y), n=20),
        extrude(bar(pivot + arm_out * 6, tip, up_out, -2, 7, 4.9), -4.5, 4.5, "forged"),
        rod(PAD_R, -5, 5, (tip.x, 0, tip.y), n=18),
    ]
    return join(name, parts, (pivot.x, 0, pivot.y))


def cam():
    c = (0, 0, CAM_Z)
    parts = [
        rod(9, -22, 82, c, n=32, mat="forged", bevel=1),
        extrude(lobe("in", -1), -14, -4, "machined"),
        extrude(lobe("ex", 1), 4, 14, "machined"),
        extrude(
            pulley(0, CAM_Z, TEETH[1] * PITCH, 44.8, TEETH[1]), 70, 80, "blackened"
        ),
    ]
    return join("cam", parts, c)


def spark():
    shell = [(0, 229), (2.4, 229), (2.4, 231), (5.8, 232.5), (5.8, 249.3)]
    shell += [(9.5, 249.3), (9.5, 259), (0, 259)]
    parts = [
        lathe(shell, axis=(0, 0, 1), n=14, mat="machined"),
        lathe(
            [(0, 258), (6, 258), (4.6, 262), (4.2, 275), (0, 275)],
            axis=(0, 0, 1),
            n=20,
            mat="ceramic",
        ),
        rod(2, 274, 281, axis=(0, 0, 1), n=12, mat="machined"),
        rod(1, 226.6, 230, axis=(0, 0, 1), n=10, mat="machined"),
        tube([(0, 4.6, 233), (0, 4.6, 225.6), (0, 3.6, 224.6), (0, -1, 224.6)], 0.9, 6),
    ]
    return join("spark", parts, (0, 0, ROOF))


def build():
    reset()
    objs = [
        housing(),
        crank(),
        conrod(),
        piston(),
        valve("valve_in", -1, "machined"),
        valve("valve_out", 1, "superalloy"),
        cam(),
        spark(),
        rocker("rocker_in", -1),
        rocker("rocker_out", 1),
    ]
    scale = export("engine.glb", objs)
    deg = round(math.degrees(SWING), 4)
    return scale, {
        "crank_radius": round(CRANK_R * scale, 6),
        "rod_length": round(ROD_L * scale, 6),
        "bore_radius": round(BORE_R * scale, 6),
        "crank_zero": "ศูนย์ตายบนที่จุดระเบิด วาล์วปิดทั้งคู่ (ท่าในไฟล์)",
        "strokes": {
            "power": [0, 180],
            "exhaust": [180, 360],
            "intake": [360, 540],
            "compression": [540, 720],
        },
        "valves": {
            "valve_in": {
                "rocker": "rocker_in",
                "open": EVENTS["in"][0],
                "close": EVENTS["in"][1],
                "down": [round(math.sin(TILT), 6), round(-math.cos(TILT), 6), 0],
                "rocker_sign": 1,
            },
            "valve_out": {
                "rocker": "rocker_out",
                "open": EVENTS["ex"][0],
                "close": EVENTS["ex"][1],
                "down": [round(-math.sin(TILT), 6), round(-math.cos(TILT), 6), 0],
                "rocker_sign": -1,
            },
        },
        "rocker_max_deg": deg,
        "rocker_arm": round(ARM_OUT * scale, 6),
        "belt_teeth": {"crank": TEETH[0], "cam": TEETH[1]},
        "motion": {
            "a": "มุมข้อเหวี่ยง 0-720 องศา หมุนตามเข็มเมื่อมองจาก +Z",
            "crank.rotation.z": "-a",
            "cam.rotation.z": "-a/2",
            "rod.position": "crank.position + crank_radius*(sin a, cos a, 0)",
            "rod.rotation.z": "asin(crank_radius*sin(a)/rod_length)",
            "piston.position.y": "crank.position.y + crank_radius*cos(a)"
            " + sqrt(rod_length^2 - (crank_radius*sin a)^2)",
            "s": "rocker_max_deg*sin^2(180*(a-open)/(close-open)) ในช่วง open-close"
            " (valve_in และ valve_out) นอกช่วง = 0",
            "rocker.rotation.z": "rocker_sign*s",
            "valve.position": "ตำแหน่งเดิม + down*rocker_arm*sin(s)",
        },
    }
