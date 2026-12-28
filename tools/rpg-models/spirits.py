"""วิญญาณสัตว์หิมพานต์ของท่าขุนศึก: เรนเดอร์โมเดลที่มีในเกม (ช้างศึก = kochasi, ราชสีห์ = boss_volcano) เป็นร่างทองเรืองแสงโปร่ง ท่อนหลังสลายเป็นฝุ่น

ใช้:  blender -b E:/rpg-build/models/kochasi.blend -P tools/rpg-models/spirits.py -- --name tusk --shots atk:3,atk:4,atk:5 --out <โฟลเดอร์>
ได้ <name>_<ทิศ>_<ลำดับ>.png ขนาด 256 (2 พิกเซลต่อหน่วยโลก จุดเท้าอยู่ที่ (0.5, FOOT)) แล้ว render_fx.py --spirits <โฟลเดอร์> รวมเข้าแผ่น knight
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_sprites as rs

FOOT = 0.7
SPAN = 256 / (2 * 64 * 0.472)  # เมตรต่อเฟรม: ขนาดเท่าตัวละครในเกมเมื่อวาดที่ scale 0.5


def gold_light(front, back):
    """ผิวทองแดงชาด ขอบทองสว่าง · โปร่งขึ้นจากหน้า (y = front) ไปหลัง (y = back)"""
    m = bpy.data.materials.new("spirit")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    add, ln = nt.nodes.new, nt.links.new

    def math_node(op, a, b):
        n = add("ShaderNodeMath")
        n.operation, n.use_clamp = op, True
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                ln(v, n.inputs[i])
        return n.outputs[0]

    lw = add("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42
    ramp = add("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    el[0].color, el[1].color = (0.32, 0.018, 0.012, 1), (1.0, 0.86, 0.5, 1)
    for pos, c in ((0.3, (0.75, 0.09, 0.02, 1)), (0.62, (1.0, 0.45, 0.08, 1))):
        el.new(pos).color = c
    ln(lw.outputs["Facing"], ramp.inputs[0])
    b = add("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (0.8, 0.26, 0.05, 1)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = 0.75, 0.3
    ln(ramp.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.2
    geo, sep = add("ShaderNodeNewGeometry"), add("ShaderNodeSeparateXYZ")
    ln(geo.outputs["Position"], sep.inputs[0])
    noise = add("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 5.0, 3.0
    ln(geo.outputs["Position"], noise.inputs["Vector"])
    fade = add("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHSTEP"
    for i, v in ((1, front), (2, back), (3, 1.0), (4, 0.0)):
        fade.inputs[i].default_value = v
    shift = add("ShaderNodeMath")
    shift.operation = "MULTIPLY_ADD"
    ln(noise.outputs[0], shift.inputs[0])
    shift.inputs[1].default_value = 0.9
    ln(sep.outputs[1], shift.inputs[2])
    ln(shift.outputs[0], fade.inputs[0])
    low = add("ShaderNodeMapRange")
    for i, v in ((1, 0.0), (2, 0.5), (3, 0.25), (4, 1.0)):
        low.inputs[i].default_value = v
    ln(sep.outputs[2], low.inputs[0])
    solid = math_node("ADD", 0.8, math_node("MULTIPLY", lw.outputs["Facing"], 0.4))
    ln(math_node("MULTIPLY", math_node("MULTIPLY", solid, fade.outputs[0]), low.outputs[0]), b.inputs["Alpha"])
    out = add("ShaderNodeOutputMaterial")
    ln(b.outputs[0], out.inputs[0])
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--shots", required=True, help="ท่า:เฟรม,… เฟรมนับแบบชีท (0 = เฟรมแรก)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--dirs", default="0,1,2,3,4,5,6,7")
    ap.add_argument("--front", type=float, default=-0.3)
    ap.add_argument("--back", type=float, default=0.75)
    ap.add_argument("--zoom", type=float, default=1.0, help="ใหญ่กว่าตัวจริงกี่เท่า")
    ap.add_argument("--samples", type=int, default=48)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    steps = {n: s for n, _, s in json.loads(rig["himavanta_anims"])}
    sc, cam = rs.setup("CYCLES", a.samples, (256, 256))
    sc.cycles.transparent_max_bounces = 96  # แผงคอซ้อนกันหลายสิบชั้น น้อยกว่านี้ดำ
    rs.studio()
    cam.data.type, cam.data.ortho_scale = "ORTHO", SPAN / a.zoom
    up = Vector((0, 0, (FOOT - 0.5) * SPAN / a.zoom / math.cos(rs.TILT)))
    rs.aim(cam, Vector((0, -math.cos(rs.TILT), math.sin(rs.TILT))) * 12 + up, up)
    pivot = bpy.data.objects.new("pivot", None)
    sc.collection.objects.link(pivot)
    for o in [cam, *(o for o in sc.objects if o.type == "LIGHT" and o.name in ("key", "fill", "rim_warm", "rim_cool"))]:
        o.parent = pivot
    rs.face(rig, 2)
    bpy.context.view_layer.material_override = gold_light(a.front, a.back)
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    for i, s in enumerate(a.shots.split(",")):
        act, f = s.split(":")
        rs.set_pose(rig, act, 1 + int(f) * steps[act])
        for d in map(int, a.dirs.split(",")):
            pivot.rotation_euler = (0, 0, math.radians((d - 2) * 45))
            sc.render.filepath = str(out / f"{a.name}_{d}_{i}.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
