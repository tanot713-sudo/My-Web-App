"""ฟันเฟืองอินโวลูต (มุมกด 20 องศา) ทั้งเฟืองตรงและเฟืองดอกจอก"""

import math

from kit import extrude, solid
from mathutils import Vector

ALPHA = math.radians(20)


def tooth(z, m, shift=0.0, backlash=0.1, flank=3):
    """จุดของฟันซี่เดียวเป็น (รัศมี, มุมจากกลางฟัน) ไล่จากโคนซ้ายไปโคนขวา; z ไม่ต้องเป็นจำนวนเต็ม"""
    r = m * z / 2
    base = r * math.cos(ALPHA)
    root, tip = r - m * (1.25 - shift), r + m * (1 + shift)
    half = math.pi / (2 * z) + 2 * shift * math.tan(ALPHA) / z
    half += math.tan(ALPHA) - ALPHA - backlash * m / (2 * r)
    low = max(root, base)
    radii = [low + (tip - low) * i / (flank - 1) for i in range(flank)]
    side = []
    for q in radii:
        a = math.acos(min(1, base / q))
        side.append((q, half - (math.tan(a) - a)))
    if root < base:  # ใต้วงฐานเป็นเส้นตรงเข้าหาแกน
        side[0] = (root, half)
    return [(q, -h) for q, h in side] + [(q, h) for q, h in reversed(side)]


def spur(z, m, x, zc, y0, y1, at, mat="steel", flank=3):
    """เฟืองตรง ศูนย์กลาง (x, zc) มีฟันซี่หนึ่งชี้ไปที่มุม at (เรเดียน)"""
    one, pts = tooth(z, m, flank=flank), []
    for k in range(z):
        for q, a in one:
            t = at + math.tau * k / z + a
            pts.append((x + q * math.cos(t), zc + q * math.sin(t)))
    return extrude(pts, y0, y1, mat)


def bevel(
    z,
    mate,
    m,
    face,
    axis,
    toward,
    bore,
    back,
    front,
    shift=0.0,
    gap=False,
    mat="steel",
    flank=3,
):
    """เฟืองดอกจอกยอดกรวยอยู่ที่จุดกำเนิด

    axis = แกนเฟืองชี้จากยอดกรวยไปหลังเฟือง, toward = ทิศที่ฟันซี่แรก (หรือร่องเมื่อ gap) ชี้ไป
    face = ความกว้างหน้าฟัน, bore = รัศมีรู, back/front = ระยะตามแกนของขอบรูด้านหลัง/หน้า
    """
    ax = Vector(axis).normalized()
    ex = Vector(toward).normalized()
    ey = ax.cross(ex)
    delta = math.atan2(z, mate)
    r = m * z / 2
    apex = r / math.tan(delta) + r * math.tan(delta)  # ยอดกรวยหลัง
    inner = 1 - face * math.sin(delta) / r
    one = tooth(z / math.cos(delta), m, shift, flank=flank)
    loops = [[], [], [], []]
    for k in range(z):
        for q, a in one:
            t = math.tau * (k + (0.5 if gap else 0)) / z + a / math.cos(delta)
            d = ex * math.cos(t) + ey * math.sin(t)
            p = d * q * math.cos(delta) + ax * (apex - q * math.sin(delta))
            loops[0].append(p)
            loops[1].append(p * inner)
            loops[2].append(d * bore + ax * front)
            loops[3].append(d * bore + ax * back)
    n = len(loops[0])
    faces = []
    for j in range(4):
        p, q = j * n, (j + 1) % 4 * n
        faces += [(p + i, p + (i + 1) % n, q + (i + 1) % n, q + i) for i in range(n)]
    return solid([v for loop in loops for v in loop], faces, mat)
