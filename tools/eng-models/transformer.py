"""หม้อแปลงสามเฟสแช่น้ำมัน แกนเหล็กสามขา ผ่าผนังหน้าและขดลวดเป็นชั้น

หน่วยตอนปั้นเป็นมิลลิเมตร (ย่อส่วน) ขาแกนเหล็กตั้งตามแกน Z ด้านผ่าหันไป -Y (+Z ใน .glb)
"""

import math

from kit import (
    boolean,
    box,
    cutaway,
    export,
    join,
    lathe,
    reset,
    rod,
)

LIMBS = {"a": -95, "b": 0, "c": 95}
LID = 118
LV, HV = (26, 33), (37, 46)  # รัศมีใน-นอกของขด
HALF = 62  # ครึ่งความสูงขดลวด
UP = (0, 0, 1)
LEADS = {"lv": math.radians(60), "hv": math.radians(112)}


# ระยะเลื่อนของแต่ละชิ้นเมื่อแยกประกอบ (มม. แกนตอนปั้น)
EXPLODE = {
    "tank": (0, 0, 0),
    "radiator": (0, 190, 0),
    "bushing": (0, 0, 160),
    "core": (0, -330, 0),
    **{f"lv_{p}": (0, -330, 190) for p in LIMBS},
    **{f"hv_{p}": (0, -330, 340) for p in LIMBS},
}


def core():
    """สองชั้นซ้อนกันให้หน้าตัดขาใกล้วงกลม"""
    parts = []
    for w, d in ((16, 16), (10, 21)):
        frame = box((-95 - w, 95 + w), (-d, d), (-86 - w, 86 + w), "lamination")
        cuts = [
            box((x + w, x + 95 - w), (-40, 40), (-86 + w, 86 - w), "lamination")
            for x in (-95, 0)
        ]
        parts.append(boolean(frame, cuts))
    for x in (-95, 95):  # ขารองแกนเหล็กบนพื้นถัง
        parts.append(box((x - 14, x + 14), (-26, 26), (-111.9, -101), "lamination"))
    return join("core", parts, (0, 0, 0))


def winding(name, x, radii, discs, groove, cut_z, mat):
    """ขดลวดเป็นชั้นๆ ผ่าหน้าเหนือระดับ cut_z ให้เห็นชั้นที่อยู่ข้างใน"""
    r0, r1 = radii
    step = 2 * HALF / discs
    prof = [(r0, -HALF)]
    for k in range(discs):
        z = -HALF + k * step
        prof += [(r1, z), (r1, z + step - groove)]
        if k < discs - 1:
            prof += [(r1 - 2.5, z + step - groove), (r1 - 2.5, z + step)]
    prof.append((r0, HALF - groove))
    coil = lathe(prof, (x, 0, 0), UP, 20, mat, closed=True)
    return join(name, [cutaway(coil, z0=cut_z, y1=0)], (x, 0, 0))


def lead_at(kind, x):
    r = sum(LV if kind == "lv" else HV) / 2
    return x + r * math.cos(LEADS[kind]), r * math.sin(LEADS[kind])


def tank():
    shell = boolean(
        box((-150, 150), (-57, 57), (-116, LID), "paint_grey"),
        box((-146, 146), (-53, 53), (-112, LID + 5)),
    )
    ports = [
        rod(3.5, 130, 170, (0, y, z), (s, 0, 0), 12)
        for s in (-1, 1)
        for z in (-70, 76)
        for y in (-33, 33)
    ]
    boolean(shell, ports)
    lid = box((-156, 156), (-63, 63), (LID, LID + 5), "paint_grey")
    holes = []
    for x in LIMBS.values():
        for kind, r in (("lv", 4), ("hv", 5)):
            px, py = lead_at(kind, x)
            holes.append(rod(r, LID - 5, LID + 10, (px, py, 0), UP, 16))
    boolean(lid, holes)
    parts = [cutaway(shell, z0=-84, y1=-30), cutaway(lid, y1=-30)]
    for y in (-40, 40):
        parts.append(box((-125, 125), (y - 7, y + 7), (-126, -115.9), "blackened"))
    # ถังพักน้ำมัน
    parts.append(rod(16, -42, 46, (-140, 0, 168), n=24, mat="paint_grey", bevel=3))
    for y in (-18, 30):
        parts.append(box((-146, -134), (y - 3, y + 3), (LID + 4.9, 158), "paint_grey"))
    parts.append(rod(3, LID + 4, 160, (-140, 8, 0), UP, 12, "paint_grey"))
    return join("tank", parts, (0, 0, 0))


def bushing():
    parts = []
    for x in LIMBS.values():
        for kind, r, sheds, top in (("lv", 6.5, 2, 24), ("hv", 9, 5, 62)):
            px, py = lead_at(kind, x)
            base, step = LID + 5.2, (top - 6) / sheds
            prof = [(0, 0), (r + 2, 0), (r + 2, 4), (r - 3, 6)]
            for k in range(sheds):
                z = 6 + k * step
                prof += [(r, z + step * 0.35), (r - 3, z + step)]
            prof.append((0, top))
            parts.append(lathe(prof, (px, py, base), UP, 14, "porcelain"))
            parts.append(rod(1.8, HALF + 0.3, base + 1, (px, py, 0), UP, 8, "copper"))
            parts.append(
                rod(2.4, base + top - 1, base + top + 8, (px, py, 0), UP, 10, "brass")
            )
    return join("bushing", parts, (0, 0, 0))


def radiator():
    parts = []
    for s in (-1, 1):
        for y in range(-44, 45, 22):
            xs = sorted((s * 172, s * 222))
            parts.append(box(xs, (y - 3, y + 3), (-82, 88), "paint_grey"))
        for z in (-70, 76):  # ท่อรวมบน-ล่าง
            parts.append(rod(6, -50, 50, (s * 180, 0, z), n=14, mat="paint_grey"))
            for y in (-33, 33):
                parts.append(
                    rod(4.5, 150.3, 178, (0, y, z), (s, 0, 0), 12, "paint_grey")
                )
    return join("radiator", parts, (0, 0, 0))


def build():
    reset()
    objs = [tank(), core()]
    objs += [winding(f"lv_{p}", x, LV, 5, 1.5, 34, "paper") for p, x in LIMBS.items()]
    objs += [winding(f"hv_{p}", x, HV, 8, 2.5, -6, "copper") for p, x in LIMBS.items()]
    objs += [bushing(), radiator()]
    scale = export("transformer.glb", objs)
    return scale, {
        "limb_spacing": round(95 * scale, 6),
        "lv_radius": [round(r * scale, 6) for r in LV],
        "hv_radius": [round(r * scale, 6) for r in HV],
        "winding_half_height": round(HALF * scale, 6),
        "motion": {
            "static": "ไม่มีชิ้นที่หมุน",
            "flux": "a: sin(360*f*t)  b: sin(360*f*t-120)  c: sin(360*f*t-240)"
            " ผลรวมสามขาเป็นศูนย์",
            "oil": "ร้อนลอยขึ้นตามขดลวด ออกท่อบนเข้า radiator เย็นลงแล้วไหลกลับท่อล่าง",
        },
    }
