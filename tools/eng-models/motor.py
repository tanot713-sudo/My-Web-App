"""มอเตอร์เหนี่ยวนำสามเฟสแบบกรงกระรอก ผ่าเปิดหนึ่งในสี่

หน่วยตอนปั้นเป็นมิลลิเมตร เพลาอยู่ตามแกน Y ปลายขับหันไป -Y (+Z ใน .glb)
สเตเตอร์ 24 ร่อง 4 ขั้ว เฟสละ 2 กลุ่ม กลุ่มละ 2 ขดซ้อนกัน
"""

import math

import bpy
from kit import (
    NAMES,
    export,
    extrude,
    extrude_ring,
    join,
    lathe,
    pipe,
    polar,
    quarter,
    reset,
    rounded,
    solid,
    tube,
)

SLOTS, POLES, BARS = 24, 4, 22
BORE, STATOR_R, ROTOR_R = 50, 84, 49
HALF = 55  # ครึ่งความยาวแกนเหล็ก
PITCH = math.tau / SLOTS
WIRE = 3.2
SLOT_MID = 61
FIRST = {"coil_a": 0, "coil_b": 4, "coil_c": 8}  # ร่องแรกของแต่ละเฟส ห่างกัน 120 องศาไฟฟ้า
# (ระยะยื่นจากแกนเหล็ก, รัศมี) ของหัวขดนอกกับขดใน แยกชั้นกันไม่ให้สามเฟสชนกัน
ENDS = {
    "coil_a": ((8, 75.5), (8, 68.5)),
    "coil_b": ((16, 75.5), (16, 68.5)),
    "coil_c": ((32, SLOT_MID), (25, SLOT_MID)),
}


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "housing": (0, 0, 0),
    "fan": (0, 130, 0),
    "stator": (0, -240, 0),
    "coil_a": (-240, -240, 60),
    "coil_b": (0, -240, 270),
    "coil_c": (240, -240, 60),
    "rotor": (0, -420, 0),
    "shaft": (0, -640, 0),
}


def slot_angle(k):
    return (k + 0.5) * PITCH


def stator():
    """ต่อจากชิ้นเท่ากัน 24 ชิ้น ชิ้นละฟันหนึ่งซี่ ไม่มีผิวคั่นระหว่างชิ้น"""
    verts, faces = [], []
    for k in range(SLOTS):
        a, b = slot_angle(k), slot_angle(k + 1)
        loop = [polar(68.5, a), polar(68.5, a, 5.6), polar(53, a, 4.2)]
        loop += [polar(BORE, a, 1.6), polar(BORE, (a + b) / 2), polar(BORE, b, -1.6)]
        loop += [polar(53, b, -4.2), polar(68.5, b, -5.6), polar(68.5, b)]
        loop += [polar(STATOR_R, a + (b - a) * f) for f in (1, 0.5, 0)]
        n, base = len(loop), len(verts)
        verts += [(x, y, z) for y in (-HALF, HALF) for x, z in loop]
        faces += [[base + i for i in range(n)], [base + n + i for i in range(n)]]
        for i in range(n - 1):
            if i != 8:  # รอยต่อกับชิ้นถัดไป
                p = base + i
                faces.append([p, p + 1, p + n + 1, p + n])
    return join("stator", [quarter(solid(verts, faces, "lamination"))], (0, 0, 0))


def coil(name):
    parts = []
    for group in (0, SLOTS // 2):
        for nest in (0, 1):
            k0 = FIRST[name] + group + nest
            k1 = FIRST[name] + group + 7 - nest
            for k in (k0, k1):
                a = slot_angle(k)
                side = [polar(54.5, a, -3.7), polar(67.5, a, -4.9)]
                side += [polar(67.5, a, 4.9), polar(54.5, a, 3.7)]
                parts.append(extrude(side, -HALF - 1, HALF + 1, "copper"))
            rise, r = ENDS[name][nest]
            a0, a1 = slot_angle(k0), slot_angle(k1)
            arc = [(SLOT_MID, a0, 0), (SLOT_MID, a0, rise - 3)]
            arc.append(((SLOT_MID + r) / 2, a0, rise - 0.5))
            steps = k1 - k0
            arc += [(r, a0 + (a1 - a0) * i / steps, rise) for i in range(1, steps)]
            arc.append(((SLOT_MID + r) / 2, a1, rise - 0.5))
            arc += [(SLOT_MID, a1, rise - 3), (SLOT_MID, a1, 0)]
            for end in (-1, 1):
                path = []
                for rad, a, h in arc:
                    x, z = polar(rad, a)
                    path.append((x, end * (HALF + h), z))
                parts.append(tube(path, WIRE, 6, "copper"))
    kept = []
    for ob in parts:
        pts = [v.co for v in ob.data.vertices]
        inside = [p.x > 0 and p.z > 0 for p in pts]
        if all(inside):
            bpy.data.objects.remove(ob)
            continue
        kept.append(quarter(ob) if any(inside) else ob)
    return join(name, kept, (0, 0, 0))


def rotor():
    """แกนเหล็กผิวเรียบกับแท่งตัวนำเอียง ปิดหัวท้ายด้วยวงแหวนลัดวงจร"""
    rows, n, half_bar = 5, 2 * BARS, 0.27
    verts, faces = [], []
    for j in range(rows + 2):  # สองแถวท้ายคือรูกลาง
        y = (2 * j / (rows - 1) - 1) if j < rows else (1 if j == rows else -1)
        r = ROTOR_R if j < rows else 14.2
        for i in range(n):
            a = math.tau * (i // 2 + (half_bar if i % 2 else -half_bar)) / BARS
            x, z = polar(r, a + PITCH * y / 2)
            verts.append((x, y * HALF, z))
    for j in range(rows + 2):
        p, q = j * n, (j + 1) % (rows + 2) * n
        faces += [(p + i, p + (i + 1) % n, q + (i + 1) % n, q + i) for i in range(n)]
    core = solid(verts, faces, "aluminium")
    for p in core.data.polygons[: (rows - 1) * n]:
        if p.index % 2 == 0:
            p.material_index = NAMES.index("lamination")
    parts = [core]
    for s in (-1, 1):
        ring = [(37, s * HALF), (48, s * HALF), (48, s * (HALF + 10))]
        ring.append((37, s * (HALF + 10)))
        parts.append(lathe(ring, n=32, mat="aluminium", closed=True))
        for k in range(8):  # ครีบกวนลมบนวงแหวน
            a = math.tau * k / 8
            fin = [polar(38.5, a, -1.5), polar(46.5, a, -1.5)]
            fin += [polar(46.5, a, 1.5), polar(38.5, a, 1.5)]
            ys = sorted((s * (HALF + 9), s * (HALF + 19)))
            parts.append(extrude(fin, *ys, "aluminium"))
    return join("rotor", parts, (0, 0, 0))


def shaft():
    prof = [(0, -165), (11, -165), (12, -164), (12, -90), (13.9, -90), (13.9, 90)]
    prof += [(12, 90), (12, 134), (11, 135), (0, 135)]
    parts = [lathe(prof, n=32)]
    for y in (-106, 94):  # วงในตลับลูกปืนหมุนไปกับเพลา
        parts.append(pipe(17, 11.5, y, y + 12, n=32, mat="machined"))
    key = rounded([(-3, 8), (3, 8), (3, 15), (-3, 15)], 0)
    parts.append(extrude(key, -160, -125, "forged"))
    return join("shaft", parts, (0, 0, 0))


def fan():
    hub = [(12.2, 114), (20, 114), (20, 117), (72, 117), (72, 119.5), (20, 119.5)]
    hub += [(20, 130), (12.2, 130)]
    parts = [lathe(hub, n=32, mat="plastic", closed=True)]
    for k in range(8):
        a = math.tau * k / 8
        blade = [polar(19, a, -1.4), polar(71, a, -1.4)]
        blade += [polar(71, a, 1.4), polar(19, a, 1.4)]
        parts.append(extrude(blade, 119, 132, "plastic"))
    return join("fan", parts, (0, 0, 0))


def housing():
    fins, outer, inner = 24, [], []
    for k in range(fins):
        for f, r in ((0.3, 91), (0.38, 101), (0.62, 101), (0.7, 91)):
            a = math.tau * (k + f) / fins
            outer.append(polar(r, a))
            inner.append(polar(84.6, a))
    parts = [quarter(extrude_ring(outer, inner, -92, 92, "paint_blue"))]
    for s in (-1, 1):  # ฝาปิดหัวท้ายกับเบ้าตลับลูกปืน
        shield = [(84, 92), (95, 92), (95, 97), (90, 100), (34, 100), (30, 110)]
        shield += [
            (14, 110),
            (14, 107),
            (24, 107),
            (24, 92),
            (32, 92),
            (36, 94),
            (84, 94),
        ]
        prof = [(r, s * y) for r, y in shield]
        parts.append(
            quarter(lathe(prof, n=40, mat="paint_blue", closed=True), half=s < 0)
        )
        race = [(18, 94), (24.2, 94), (24.2, 106), (18, 106)]
        parts.append(quarter(pipe_of(race, s), half=s < 0))
    cowl = [(89, 99), (92, 99), (92, 139), (88, 143), (46, 143), (46, 140)]
    cowl += [(87, 140), (89, 138)]
    parts.append(quarter(lathe(cowl, n=40, mat="paint_blue", closed=True)))
    for deg, start in ((135, -48), (225, 2)):  # ตะแกรงช่องลมเข้า
        a = math.radians(deg)
        rib = [polar(start, a, -2), polar(48, a, -2), polar(48, a, 2)]
        parts.append(extrude([*rib, polar(start, a, 2)], 140.3, 142.7, "paint_blue"))
    for y0 in (-78, 48):  # ขาตั้ง
        foot = [(-78, -116), (78, -116), (78, -107), (58, -107), (46, -74)]
        foot += [(30, -86), (-30, -86), (-46, -74), (-58, -107), (-78, -107)]
        parts.append(extrude(foot, y0, y0 + 30, "paint_blue"))
    box = rounded([(-136, -26), (-90, -26), (-90, 26), (-136, 26)], [4, 0, 0, 4], 3)
    parts.append(extrude(box, -38, 38, "paint_blue"))
    lid = rounded([(-141, -29), (-136, -29), (-136, 29), (-141, 29)], 0)
    parts.append(extrude(lid, -41, 41, "paint_blue"))
    return join("housing", parts, (0, 0, 0))


def pipe_of(ring, s):
    return lathe([(r, s * y) for r, y in ring], n=32, mat="machined", closed=True)


def build():
    reset()
    objs = [housing(), stator(), *(coil(c) for c in FIRST), rotor(), shaft(), fan()]
    scale = export("motor.glb", objs)
    return scale, {
        "poles": POLES,
        "stator_slots": SLOTS,
        "rotor_bars": BARS,
        "rotor_radius": round(ROTOR_R * scale, 6),
        "stator_bore": round(BORE * scale, 6),
        "phase_axis_deg": {
            c: [round(math.degrees(slot_angle(k + 3.5))) % 360 + g for g in (0, 180)]
            for c, k in FIRST.items()
        },
        "motion": {
            "phase_axis_deg": "มุมกลางกลุ่มขด วัดจาก +X ทวนเข็มเมื่อมองจาก +Z"
            " ขั้วตรงข้ามอยู่ถัดไป 90 องศา",
            "t": "เวลา f = ความถี่ไฟ s = สลิป (0-1)",
            "current": "a: cos(360*f*t)  b: cos(360*f*t-120)  c: cos(360*f*t-240)",
            "field_deg": "360*f*t/(poles/2) ทวนเข็มเมื่อมองจาก +Z เริ่มที่แกนเฟส a",
            "rotor.rotation.z": "(1-s)*360*f*t/(poles/2)",
            "shaft.rotation.z": "เท่ากับ rotor",
            "fan.rotation.z": "เท่ากับ rotor",
        },
    }
