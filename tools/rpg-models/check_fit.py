"""ตรวจของสวมในไฟล์ .blend ทุกเฟรมของทุกท่าโดยไม่เรนเดอร์: อาวุธจมในตัว และของชั้นในโผล่ทะลุของชั้นนอก (Blender 5.x)

ใช้:  blender -b E:/rpg-build/models/vanguard_m.blend -P tools/rpg-models/check_fit.py -- --wear body,hair,cloth,body_ev,axe

จุดของอาวุธลึกเกิน --deep ในชิ้นอื่น (ยกเว้นมือที่ถือ) = จม · จุดชั้นในที่ท่าพักถูกคลุมแต่ในท่านั้นไปอยู่นอกของที่คลุม = ทะลุ
"""

import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hands

ARMS = ("sword", "axe", "staff", "bow", "dagger", "royal_arms")
HANDS = ("hand", "glove", "gauntlet", "iron_glove", "iron_hand")  # ชิ้นที่กำอาวุธอยู่ ไม่นับว่าจม


def outward(me):
    """+1 ถ้าผิวหันออก, -1 ถ้าหันเข้า (ตาข่ายจาก OpenVDB หันเข้า) ดูจากปริมาตรมีเครื่องหมาย"""
    me.calc_loop_triangles()
    v, t = np.empty(len(me.vertices) * 3), np.empty(len(me.loop_triangles) * 3, np.int32)
    me.vertices.foreach_get("co", v)
    me.loop_triangles.foreach_get("vertices", t)
    a, b, c = (v.reshape(-1, 3)[t.reshape(-1, 3)[:, k]] for k in range(3))
    return 1 if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() > 0 else -1


def points(o, most, way):
    me = o.data
    v, n = np.empty(len(me.vertices) * 3, np.float32), np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    me.vertices.foreach_get("normal", n)
    step = max(1, len(me.vertices) // most)
    return v.reshape(-1, 3)[::step], n.reshape(-1, 3)[::step] * way


def near(v, box, pad):
    return np.nonzero(((v > box[0] - pad) & (v < box[1] + pad)).all(axis=1))[0]


def sunk(v, o, box, deep, way):
    """จำนวนจุดที่อยู่ใต้ผิวของ o เกิน deep และความลึกสุด"""
    count, worst = 0, 0.0
    for i in near(v, box, 0):
        p = Vector(v[i])
        ok, co, n, _ = o.closest_point_on_mesh(p, distance=0.08)
        d = (co - p).dot(n) * way if ok else 0
        if d > deep and d > 0.7 * (co - p).length:
            count, worst = count + 1, max(worst, d)
    return count, worst


def with_quiver(names, wear):
    """หญิง: กระบอกลูกธนูเป็นชุดแยก เลือกแบบแนบเสื้อหรือแบบทับเกราะตามชุดที่สวม"""
    if "bow" not in names or "quiver_light" not in bpy.data.collections:
        return names
    return [*names, "quiver_over" if any(x.startswith(("body_", "royal")) for x in wear) else "quiver_light"]


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--wear", required=True, help="ชุดที่สวม คั่นด้วยจุลภาค")
    ap.add_argument("--deep", type=float, default=0.006, help="ลึกเกินนี้ (เมตร) จึงนับ")
    ap.add_argument("--points", type=int, default=1500, help="จำนวนจุดที่สุ่มต่อชิ้น")
    ap.add_argument("--min", type=int, default=3, help="จุดขั้นต่ำต่อเฟรมจึงรายงาน")
    a = ap.parse_args(argv)
    wear = a.wear.split(",")
    if any(x.startswith("helm_") or x == "royal" for x in wear):  # เหมือน render_sprites.py
        wear = ["hair_under" if x == "hair" else x for x in wear]
    wear = with_quiver(wear, wear)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    parts = [(g, o) for g in wear for o in bpy.data.collections[g].objects]
    for c in bpy.data.collections:  # ปิดชุดอื่นให้คำนวณเร็ว
        c.hide_viewport = c.name not in wear and bool(c.objects) and all(o.type == "MESH" for o in c.objects)
    arms = [(g, o) for g, o in parts if g in ARMS]
    worn = [(g, o) for g, o in parts if g not in ARMS]
    way = {o.name: outward(o.data) for _, o in parts}
    # ชั้นใน → ชั้นนอกที่คลุมอยู่ในท่าพัก (ชุดที่มาทีหลังใน --wear อยู่นอก)
    pairs = []
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    for i, (gi, inner) in enumerate(worn):
        v, n = points(inner, a.points, way[inner.name])
        under = {g.index for g in inner.vertex_groups if g.name.startswith("under:") and g.name[6:] in wear}  # จุดที่ render_sprites.py ซ่อน
        step = max(1, len(inner.data.vertices) // a.points)
        shown = [not any(g.group in under and g.weight > 0.5 for g in x.groups) for x in inner.data.vertices[:][::step]]
        for go, outer in worn[i + 1 :]:
            if go == gi:
                continue
            box = [np.min(np.array(outer.bound_box), 0), np.max(np.array(outer.bound_box), 0)]
            hit = [k for k in near(v, box, 0.01) if outer.ray_cast(Vector(v[k]), Vector(n[k]), distance=0.03)[0] and shown[k]]
            if len(hit) >= a.min:
                pairs.append((inner, outer, np.array(hit)))
    rig.data.pose_position = "POSE"
    swap = json.loads(rig.get("himavanta_atk", "{}"))
    atk = next((swap[g] for g in wear if g in swap), "atk")
    bad = {}
    for anim, count, step in json.loads(rig["himavanta_anims"]):
        if anim.startswith("atk") and anim != atk and (arms or anim != "atk"):
            continue
        rig.animation_data.action = bpy.data.actions[anim]
        for i in range(count):
            bpy.context.scene.frame_set(1 + i * step)
            hands.pose(rig, wear, anim, i)
            bpy.context.view_layer.update()
            dg = bpy.context.evaluated_depsgraph_get()
            ev = {o.name: o.evaluated_get(dg) for _, o in parts}
            pts = {k: points(o, a.points, way[k]) for k, o in ev.items()}
            box = {k: (v.min(0), v.max(0)) for k, (v, _) in pts.items()}
            for g, w in arms:
                for _, o in worn:
                    if o.name.split(".")[0] in HANDS and (g == "bow" or o.name.endswith(".R")):
                        continue
                    c, d = sunk(pts[w.name][0], ev[o.name], box[o.name], a.deep, way[o.name])
                    if c >= a.min:
                        bad.setdefault(("จม", w.name, o.name), []).append((anim, i, c, d))
            for inner, outer, idx in pairs:
                v, n = pts[inner.name]
                c, worst, o = 0, 0.0, ev[outer.name]
                for k in idx:
                    p, m = Vector(v[k]), Vector(n[k])
                    if o.ray_cast(p, m, distance=0.07)[0]:
                        continue
                    ok, co, *_ = o.ray_cast(p, -m, distance=0.04)
                    if ok and (p - co).length > a.deep * 0.5:
                        c, worst = c + 1, max(worst, (p - co).length)
                if c >= a.min:
                    bad.setdefault(("ทะลุ", inner.name, outer.name), []).append((anim, i, c, worst))
    for (kind, x, y), at in sorted(bad.items(), key=lambda q: -max(r[3] for r in q[1])):
        w = max(at, key=lambda r: r[3])
        print(f"{kind}: {x} / {y} · {len(at)} เฟรม · ลึกสุด {w[3] * 1000:.0f} mm ที่ {w[0]}:{w[1]} ({w[2]} จุด) · {' '.join(sorted({r[0] for r in at}))}")
    print(f"ตรวจแล้ว: {a.wear} · พบ {len(bad)} คู่")


main()
