"""พญาครุฑร่างทองของท่าเนตรครุฑ: ท่อนบนกับปีกจากโมเดลในเกม (boss_wastes) จัดท่ายืนกางปีก เนตรมรกตเรือง ท่อนล่างจมหายลงพื้น

ใช้:  blender -b E:/rpg-build/models/boss_wastes.blend -P tools/rpg-models/garuda.py -- --out <โฟลเดอร์ relics>
ได้ khrut_<ทิศ 1,2>_<0 หุบปีก 1 ชูปีก 2 กางปีก>.png 4 พิกเซลต่อหน่วยโลก จุดบนพื้นอยู่กลางภาพ แล้ว render_fx.py --relics รวมเข้าแผ่น archer (ทิศ 3 = พลิกทิศ 1)
พิมพ์ตำแหน่งดวงตาไว้ใส่ EYES ใน rpg-fx.js
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_sprites as rs
import spirits

U = 1 / (64 * 0.472)
ZOOM, WAIST = 2.3, 1.28  # ใหญ่กว่าตัวจริง, ระดับเอวที่ผุดจากพื้น (เมตรของโมเดล)
W, H = 290, 290
TORSO = ("hips", "chest", "neck", "head", "hair", "crest")
SHOTS = (("idle", 0, 0.0), ("atk", 3, 0.0), ("atk", 0, 8.0))  # ปีกจากท่า:เฟรม, เงยหน้าลง (องศา)


def glow(color, k):
    m = bpy.data.materials.new("glow")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = k
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=48)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    out = Path(a.out).resolve()
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    steps = {n: s for n, _, s in json.loads(rig["himavanta_anims"])}
    sc, cam = rs.setup("CYCLES", a.samples, (W * 4, H * 4))
    sc.cycles.transparent_max_bounces = 96
    rs.studio()
    cam.data.type, cam.data.ortho_scale = "ORTHO", max(W, H) * U / ZOOM
    at = Vector((0, 0, WAIST))
    rs.aim(cam, at + Vector((0, -math.cos(rs.TILT), math.sin(rs.TILT))) * 12, at)
    pivot = bpy.data.objects.new("pivot", None)
    sc.collection.objects.link(pivot)
    for o in [cam, *(o for o in sc.objects if o.type == "LIGHT" and o.name in ("key", "fill", "rim_warm", "rim_cool"))]:
        o.parent = pivot
    rs.face(rig, 2)
    skin, eye = spirits.gold_light(3, 9), glow((0.02, 1.0, 0.42), 2.4)
    for o in bpy.data.objects:
        if o.type == "MESH":
            for s in o.material_slots:
                s.material = eye if o.name == "eyes" else skin
    wings = [b.name for b in rig.pose.bones if b.name.startswith(("wing", "plume"))]
    for i, (act, f, nod) in enumerate(SHOTS):
        rs.set_pose(rig, act, 1 + f * steps[act])
        keep = {n: rig.pose.bones[n].matrix_basis.copy() for n in wings}
        rs.set_pose(rig, "atk", 1 + 3 * steps["atk"])  # ลำตัวยืดตรงตอนชูปีก
        keep |= {n: rig.pose.bones[n].matrix_basis.copy() for n in TORSO}
        rs.set_pose(rig, "idle", 1)
        rig.animation_data.action = None  # ปลดคีย์ จะได้จัดปีกเอง
        for n, m in keep.items():
            rig.pose.bones[n].matrix_basis = m
        head = rig.pose.bones["head"]
        head.matrix_basis = head.matrix_basis @ Matrix.Rotation(math.radians(nod), 4, "X")
        bpy.context.view_layer.update()
        for d in (1, 2):
            pivot.rotation_euler = (0, 0, math.radians((d - 2) * 45))
            sc.render.filepath = str(out / f"khrut_{d}_{i}.png")
            bpy.ops.render.render(write_still=True)
            e = bpy.data.objects["eyes"].evaluated_get(bpy.context.evaluated_depsgraph_get())
            pts = [e.matrix_world @ v.co for v in e.to_mesh().vertices]
            for side in (1, -1):
                q = [p for p in pts if p.x * side > 0]
                c = world_to_camera_view(sc, cam, sum(q, Vector()) / len(q))
                print("EYE", d, i, round((c.x - 0.5) * W, 1), round((0.5 - c.y) * H, 1))


if __name__ == "__main__":
    main()
