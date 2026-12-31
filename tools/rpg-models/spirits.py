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


# สีของร่างหินทวารบาลฝ่ายศัตรู: ร่องลึก เนื้อ สัน (สีฝุ่นไทย ไม่มีทองสว่าง)
STONE = {
    "badlands": ((0.05, 0.006, 0.005), (0.34, 0.05, 0.026), (0.72, 0.3, 0.17)),
    "snow": ((0.012, 0.02, 0.05), (0.09, 0.17, 0.3), (0.62, 0.72, 0.78)),
    "desert": ((0.06, 0.012, 0.004), (0.42, 0.13, 0.03), (0.82, 0.5, 0.2)),
    "north": ((0.008, 0.024, 0.02), (0.06, 0.2, 0.15), (0.5, 0.66, 0.52)),
    "swamp": ((0.004, 0.026, 0.03), (0.02, 0.2, 0.19), (0.4, 0.66, 0.5)),
    "volcano": ((0.06, 0.004, 0.002), (0.46, 0.045, 0.012), (0.95, 0.36, 0.1)),
    "frost": ((0.005, 0.02, 0.06), (0.025, 0.15, 0.32), (0.5, 0.72, 0.76)),
    "wastes": ((0.02, 0.008, 0.035), (0.16, 0.08, 0.24), (0.6, 0.5, 0.64)),
    "abyss": ((0.026, 0.002, 0.02), (0.22, 0.022, 0.085), (0.74, 0.36, 0.3)),
}


def stone(tone, waist):
    """รูปหินทวารบาลลงสี: ร่องลึกเข้ม สันสว่าง ผิวกะเทาะ · ตัดใต้ waist (เมตร) เหมือนผุดจากดิน โคนอมแดง"""
    deep, body, ridge = tone
    m = bpy.data.materials.new("stone")
    m.use_nodes = True
    nt = m.node_tree
    b, add, ln = nt.nodes["Principled BSDF"], nt.nodes.new, nt.links.new
    geo, sep = add("ShaderNodeNewGeometry"), add("ShaderNodeSeparateXYZ")
    ln(geo.outputs["Position"], sep.inputs[0])
    grit = add("ShaderNodeTexNoise")
    grit.inputs["Scale"].default_value, grit.inputs["Detail"].default_value = 9.0, 6.0
    ln(geo.outputs["Position"], grit.inputs["Vector"])
    ao = add("ShaderNodeAmbientOcclusion")
    ao.inputs["Distance"].default_value = 0.16
    k = add("ShaderNodeMath")
    k.operation = "MULTIPLY_ADD"
    ln(grit.outputs[0], k.inputs[0])
    k.inputs[1].default_value = 0.5
    ln(ao.outputs["AO"], k.inputs[2])
    ramp = add("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.46, (*deep, 1)
    el[1].position, el[1].color = 1.0, (*[v * 0.7 for v in ridge], 1)
    el.new(0.8).color = (*[v * 0.62 for v in body], 1)
    span = add("ShaderNodeMath")
    span.operation = "MULTIPLY"
    span.inputs[1].default_value = 0.69
    ln(k.outputs[0], span.inputs[0])
    ln(span.outputs[0], ramp.inputs[0])
    low = add("ShaderNodeMapRange")
    low.interpolation_type = "SMOOTHSTEP"
    for i, v in ((1, waist), (2, waist + 0.34), (3, 1.0), (4, 0.0)):
        low.inputs[i].default_value = v
    ln(sep.outputs[2], low.inputs[0])
    mix = add("ShaderNodeMixRGB")
    ln(low.outputs[0], mix.inputs[0])
    ln(ramp.outputs[0], mix.inputs[1])
    mix.inputs[2].default_value = (0.1, 0.008, 0.008, 1)
    ln(mix.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.62
    bump = add("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.5, 0.02
    ln(grit.outputs[0], bump.inputs["Height"])
    ln(bump.outputs[0], b.inputs["Normal"])
    cut = add("ShaderNodeMath")
    cut.operation = "MULTIPLY_ADD"
    ln(grit.outputs[0], cut.inputs[0])
    cut.inputs[1].default_value = 0.3
    ln(sep.outputs[2], cut.inputs[2])
    edge = add("ShaderNodeMapRange")
    for i, v in ((1, waist + 0.12), (2, waist + 0.2), (3, 0.0), (4, 1.0)):
        edge.inputs[i].default_value = v
    ln(cut.outputs[0], edge.inputs[0])
    ln(edge.outputs[0], b.inputs["Alpha"])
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
    ap.add_argument("--stone", choices=STONE, help="ร่างหินทวารบาลของบอส แทนร่างทองโปร่ง")
    ap.add_argument("--waist", type=float, default=0.0, help="ตัดใต้ความสูงนี้ (เมตร) จุดบนพื้นของภาพย้ายมาที่นี่")
    ap.add_argument("--samples", type=int, default=48)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    steps = {n: s for n, _, s in json.loads(rig["himavanta_anims"])}
    sc, cam = rs.setup("CYCLES", a.samples, (256, 256))
    sc.cycles.transparent_max_bounces = 96  # แผงคอซ้อนกันหลายสิบชั้น น้อยกว่านี้ดำ
    rs.studio()
    cam.data.type, cam.data.ortho_scale = "ORTHO", SPAN / a.zoom
    up = Vector((0, 0, a.waist + (FOOT - 0.5) * SPAN / a.zoom / math.cos(rs.TILT)))
    rs.aim(cam, Vector((0, -math.cos(rs.TILT), math.sin(rs.TILT))) * 12 + up, up)
    pivot = bpy.data.objects.new("pivot", None)
    sc.collection.objects.link(pivot)
    for o in [cam, *(o for o in sc.objects if o.type == "LIGHT" and o.name in ("key", "fill", "rim_warm", "rim_cool"))]:
        o.parent = pivot
    rs.face(rig, 2)
    bpy.context.view_layer.material_override = stone(STONE[a.stone], a.waist) if a.stone else gold_light(a.front, a.back)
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
