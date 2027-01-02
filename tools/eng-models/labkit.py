"""ของที่เครื่องมือแล็บใช้ร่วมกัน: หน้าปัด เข็ม ลูกบิด ตู้เครื่องวัด และสาย

ทุกชิ้นปั้นหันหน้าไป -Y แล้วหมุนรอบแกนตั้งด้วย yaw (องศา) ก่อนวางที่ at
"""

import math

from kit import box, extrude, join, lathe, pipe, polar, rod
from mathutils import Matrix, Vector

START, SWEEP = 225, 270  # เข็มเริ่มซ้ายล่าง กวาดตามเข็มนาฬิกา


def put(parts, at, yaw=0):
    mat = Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(yaw), 4, "Z")
    for ob in parts:
        ob.data.transform(mat)
    return parts


def dial(at, r, yaw=0, n=28, ticks=10):
    """หน้าปัดกลม ผิวหน้าอยู่ที่ y = 0 ก่อนวาง"""
    t = r * 0.35
    case = [(0, t), (r, t), (r, -0.12 * r), (r * 0.9, -0.12 * r), (r * 0.9, 0), (0, 0)]
    parts = [lathe(case, n=n, mat="blackened")]
    parts.append(rod(r * 0.89, -0.03 * r, 0.02 * r, n=n, mat="paint_white"))
    for k in range(ticks + 1):
        a = math.radians(START - SWEEP * k / ticks)
        low = 0.62 if k % 5 == 0 else 0.7
        w = r * 0.018
        mark = [polar(r * low, a, -w), polar(r * 0.82, a, -w)]
        mark += [polar(r * 0.82, a, w), polar(r * low, a, w)]
        parts.append(extrude(mark, -0.045 * r, -0.02 * r, "rubber"))
    return put(parts, at, yaw)


def needle(name, at, r, yaw=0):
    """เข็มแดงชี้ค่าศูนย์ จุดหมุนกลางหน้าปัด หมุนรอบ needle_axis(yaw)"""
    a = math.radians(START)
    hand = [polar(-r * 0.2, a, -r * 0.03), polar(r * 0.74, a, -r * 0.008)]
    hand += [polar(r * 0.74, a, r * 0.008), polar(-r * 0.2, a, r * 0.03)]
    parts = [extrude(hand, -0.085 * r, -0.06 * r, "paint_red")]
    parts.append(rod(r * 0.08, -0.1 * r, -0.05 * r, n=12, mat="blackened"))
    return join(name, put(parts, at, yaw), at)


def needle_axis(yaw=0):
    a = math.radians(yaw)
    return (-math.sin(a), math.cos(a), 0)


def knob(at, r, h, yaw=0, mat="plastic", n=20):
    parts = [rod(r, -h, 0, n=n, mat=mat, bevel=min(r, h) * 0.15)]
    w = r * 0.1
    parts.append(
        box((-w, w), (-h - 0.06 * r, -h + 0.1), (r * 0.2, r * 0.85), "paint_white")
    )
    return put(parts, at, yaw)


def screen(at, w, h, yaw=0, rim=1.0):
    """จอฝังกรอบดำ ผิวจออยู่ที่ y = -0.3*rim"""
    d = rim
    parts = [
        box((-w / 2 - d, w / 2 + d), (-0.6 * d, 0.4 * d), (h / 2, h / 2 + d), "plastic")
    ]
    parts.append(
        box(
            (-w / 2 - d, w / 2 + d),
            (-0.6 * d, 0.4 * d),
            (-h / 2 - d, -h / 2),
            "plastic",
        )
    )
    for s in (-1, 1):
        xs = sorted((s * w / 2, s * (w / 2 + d)))
        parts.append(box(xs, (-0.6 * d, 0.4 * d), (-h / 2, h / 2), "plastic"))
    parts.append(box((-w / 2, w / 2), (-0.3 * d, 0.3 * d), (-h / 2, h / 2), "screen"))
    return put(parts, at, yaw)


def smooth_path(points, steps=6):
    """เส้นโค้ง Catmull-Rom ผ่านทุกจุด สำหรับสายไฟ"""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1 : i + 3]
        for k in range(steps):
            t = k / steps
            out.append(
                0.5
                * (
                    2 * b
                    + (c - a) * t
                    + (2 * a - 5 * b + 4 * c - d) * t * t
                    + (3 * b - a - 3 * c + d) * t**3
                )
            )
    return [*out, p[-2]]


def bend(points, r, seg=5):
    """แนวท่อหักมุมโค้งรัศมี r"""
    p = [Vector(q) for q in points]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:], strict=False):
        u, v = (a - b).normalized(), (c - b).normalized()
        s, e = b + u * r, b + v * r
        for k in range(seg + 1):
            t = k / seg
            out.append(s * (1 - t) ** 2 + 2 * b * t * (1 - t) + e * t * t)
    return [*out, p[-1]]


def handwheel(at, r, axis=(0, 0, 1), mat="paint_red", n=24):
    """พวงมาลัยสามก้าน"""
    rot = Vector(axis).to_track_quat("Z", "Y").to_matrix()
    t = r * 0.11
    parts = [
        pipe(r, r - 2 * t, -t, t, at, axis, n, mat),
        rod(r * 0.22, -t * 1.3, t * 1.3, at, axis, 14, mat),
    ]
    for k in range(3):
        a = math.tau * k / 3
        d = rot @ Vector((math.cos(a), math.sin(a), 0))
        parts.append(rod(t * 0.7, r * 0.15, r - t, at, d, 8, mat))
    return parts


def block(x, y, z, mat, holes=()):
    """กล่องเจาะรู"""
    from kit import boolean

    ob = box(x, y, z, mat)
    return boolean(ob, list(holes)) if holes else ob
