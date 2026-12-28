"""ร่างเงาของท่าจารชน จากโมเดลที่มีในเกม: naga = พญานาคฉก (เขี้ยวนาคา) · yama = พญายมกระแทกคทา (พญายมพิพากษา จาก boss_badlands)
· maya = ร่างเงาของจารชนเอง (เงาพิฆาต มายาเลือนเงา) ใช้ผิวและชุดจริง เพิ่มไฟขอบ

ใช้:  blender -b E:/rpg-build/models/naga.blend -P tools/rpg-models/phantoms.py -- --name naga --out <โฟลเดอร์ relics>
      blender -b E:/rpg-build/models/anim33_game_f.blend -P tools/rpg-models/phantoms.py -- --name maya --out <โฟลเดอร์ relics>
      blender -b E:/rpg-build/models/boss_badlands.blend -P tools/rpg-models/phantoms.py -- --name yama --out <โฟลเดอร์ relics>
ได้ ph_<ชื่อ>_<ทิศ>_<ลำดับ>.png 4 พิกเซลต่อหน่วยโลก จุดบนพื้นอยู่กลางภาพ แล้ว render_fx.py --relics ไล่สีรวมเข้าแผ่น rogue (ทิศ 3, 4 = พลิกทิศ 1, 0)
พิมพ์ตำแหน่งดวงตาไว้ใส่ GAZE ใน rpg-fx.js
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import garuda
import render_sprites as rs
import spirits

U = 1 / (64 * 0.472)
# ชื่อ: (ใหญ่กว่าตัวจริง, ผืนภาพหน่วยโลก, ทิศ, ท่า:เฟรม, สีตา)
CAST = {
    "naga": (1.95, 176, (0, 1, 2), (("atk", 2), ("atk", 4), ("atk", 6)), (0.55, 0.9, 1.0)),
    "yama": (1.8, 300, (1, 2), (("idle", 0), ("atk", 5), ("atk", 8)), (0.75, 0.9, 1.0)),
    "maya": (1.0, 150, (0, 1, 2, 6, 7), (("r_dash", 3), ("r_smoke", 4), ("r_dash", 0)), None),
}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--name", required=True, choices=CAST)
    ap.add_argument("--out", required=True)
    ap.add_argument("--samples", type=int, default=48)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    zoom, size, dirs, shots, eye_color = CAST[a.name]
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    steps = {n: s for n, _, s in json.loads(rig["himavanta_anims"]) + json.loads(rig.get("himavanta_more", "[]"))}
    if a.name == "maya":
        rs.dress(["body", "hair", "cloth", "sandals", "dagger"], [])
    sc, cam = rs.setup("CYCLES", a.samples, (size * 4, size * 4))
    sc.cycles.transparent_max_bounces = 96
    rs.studio()
    cam.data.type, cam.data.ortho_scale = "ORTHO", size * U / zoom
    rs.aim(cam, Vector((0, -math.cos(rs.TILT), math.sin(rs.TILT))) * 12, Vector())
    pivot = bpy.data.objects.new("pivot", None)
    sc.collection.objects.link(pivot)
    for o in [cam, *(o for o in sc.objects if o.type == "LIGHT" and o.name in ("key", "fill", "rim_warm", "rim_cool"))]:
        o.parent = pivot
    rs.face(rig, 2)
    if a.name == "maya":  # แสงจากหลังแรงขึ้น หน้า ผม และชายผ้าจึงมีเส้นขอบ
        for n, k in (("rim_warm", 5), ("rim_cool", 7)):
            bpy.data.objects[n].data.energy *= k
    else:
        skin, eye = spirits.gold_light(3, 9), garuda.glow(eye_color, 2.6)
    for o in bpy.data.objects:
        if o.type == "MESH" and a.name != "maya":
            for s in o.material_slots:
                s.material = eye if o.name == "eyes" else skin
    for i, (act, f) in enumerate(shots):
        rs.set_pose(rig, act, 1 + f * steps[act])
        for d in dirs:
            pivot.rotation_euler = (0, 0, math.radians((d - 2) * 45))
            sc.render.filepath = str(Path(a.out).resolve() / f"ph_{a.name}_{d}_{i}.png")
            bpy.ops.render.render(write_still=True)
            if a.name == "maya":
                continue
            e = bpy.data.objects["eyes"].evaluated_get(bpy.context.evaluated_depsgraph_get())
            pts = [e.matrix_world @ v.co for v in e.to_mesh().vertices]
            mid = sum((p.x for p in pts), 0.0) / len(pts)
            for side in (1, -1):
                q = [p for p in pts if (p.x - mid) * side > 0]
                c = world_to_camera_view(sc, cam, sum(q, Vector()) / len(q))
                print("GAZE", a.name, d, i, round((c.x - 0.5) * size, 1), round((0.5 - c.y) * size, 1))


if __name__ == "__main__":
    main()
