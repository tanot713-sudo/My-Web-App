"""เรนเดอร์ .glb ให้เจ้าของดู (ภาพไม่ commit)

blender -b -P tools/eng-models/render.py -- engine <โฟลเดอร์ปลายทาง> [มุมข้อเหวี่ยง]
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
GLB = HERE.parents[1] / "assets" / "eng" / "glb"
VIEWS = {
    "engine": {"front": (0, 4), "angle": (38, 20), "back": (205, 18)},
    "motor": {"angle": (52, 30), "front": (16, 22), "back": (140, 24)},
    "transformer": {"front": (0, 10), "angle": (32, 24), "back": (150, 24)},
}
VIEWS["gearbox"] = {"side": (78, 14), "angle": (48, 24), "back": (128, 22)}
VIEWS["turbofan"] = {"side": (62, 16), "angle": (38, 20), "back": (118, 20)}
VIEWS["bogie"] = {"angle": (34, 24), "axle": (82, 12), "front": (8, 12)}
OTHER = {"front": (14, 14), "angle": (48, 28), "back": (140, 24)}

name, out, *rest = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB / f"{name}.glb"))
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from check import POSES, explode

bpy.context.view_layer.update()
parts = [o for o in bpy.data.objects if o.type == "MESH"]
home = {o.name: o.matrix_world.copy() for o in parts}
if rest:
    far = rest[0] == "explode"
    moved = explode(name, home) if far else POSES[name][0](float(rest[0]), home)
    for key, mat in moved.items():
        bpy.data.objects[key].matrix_world = mat
    bpy.context.view_layer.update()
corners = [o.matrix_world @ Vector(c) for o in parts for c in o.bound_box]
lo = Vector(min(c[i] for c in corners) for i in range(3))
hi = Vector(max(c[i] for c in corners) for i in range(3))
mid = (lo + hi) / 2

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = True
scene.render.resolution_x = 1000 if name == "engine" else 1250
scene.render.resolution_y = 1250 if name == "engine" else 1000
scene.view_settings.view_transform = "Standard"
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
nodes, link = world.node_tree.nodes, world.node_tree.links.new
# ฉากหลังเรียบ แต่โลหะสะท้อนท้องฟ้าไล่จากพื้นมืดไปเพดานสว่าง
geo, sep = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeSeparateXYZ")
ramp, path = nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeLightPath")
half, mix = nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMixRGB")
half.inputs["From Min"].default_value = -1
steps = ((0.0, 0.25), (0.47, 0.4), (0.55, 0.85), (0.72, 0.6), (1.0, 1.0))
for at, v in steps[1:-1]:
    ramp.color_ramp.elements.new(at).color = (v, v, v, 1)
for el, v in ((ramp.color_ramp.elements[0], 0.25), (ramp.color_ramp.elements[-1], 1)):
    el.color = (v, v, v * 1.02, 1)
mix.inputs[2].default_value = (0.84, 0.86, 0.89, 1)
link(geo.outputs["Generated"], sep.inputs[0])
link(sep.outputs["Z"], half.inputs["Value"])
link(half.outputs[0], ramp.inputs[0])
link(ramp.outputs[0], mix.inputs[1])
link(path.outputs["Is Camera Ray"], mix.inputs[0])
link(mix.outputs[0], nodes["Background"].inputs[0])

cam = bpy.data.objects.new("cam_view", bpy.data.cameras.new("c"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 70
sun = bpy.data.objects.new("sun", bpy.data.lights.new("s", "SUN"))
scene.collection.objects.link(sun)
sun.data.energy, sun.data.angle = 2.6, 0.2

for view, (az, el) in VIEWS.get(name, OTHER).items():
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    # ถอยกล้องจนเห็นครบทุกมุมกล่อง
    turn = cam.rotation_euler.to_matrix().transposed()
    wide = math.tan(cam.data.angle / 2) * 0.92
    tall = wide * min(1, scene.render.resolution_y / scene.render.resolution_x)
    wide *= min(1, scene.render.resolution_x / scene.render.resolution_y)
    seen = [turn @ (c - mid) for c in corners]
    cam.location = mid + d * max(
        p.z + max(abs(p.x) / wide, abs(p.y) / tall) for p in seen
    )
    light = (d + Vector((-0.5 * math.cos(a), -0.5 * math.sin(a), 0.6))).normalized()
    sun.rotation_euler = light.to_track_quat("Z", "Y").to_euler()
    tag = f"-{rest[0]}" if rest else ""
    scene.render.filepath = str(Path(out) / f"{name}-{view}{tag}.png")
    bpy.ops.render.render(write_still=True)
