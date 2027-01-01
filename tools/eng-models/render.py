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
OTHER = {"front": (14, 14), "angle": (48, 28), "back": (140, 24)}

name, out, *rest = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB / f"{name}.glb"))
if rest:
    sys.path.insert(0, str(HERE))
    sys.dont_write_bytecode = True
    from check import POSES

    bpy.context.view_layer.update()
    home = {o.name: o.matrix_world.copy() for o in bpy.data.objects}
    for key, mat in POSES[name][0](float(rest[0]), home).items():
        bpy.data.objects[key].matrix_world = mat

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
world.node_tree.nodes["Background"].inputs[0].default_value = (0.93, 0.94, 0.96, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.9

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
    cam.location = d * {"engine": 4.9, "motor": 5.7}.get(name, 6.2)
    cam.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    light = (d + Vector((-0.5 * math.cos(a), -0.5 * math.sin(a), 0.6))).normalized()
    sun.rotation_euler = light.to_track_quat("Z", "Y").to_euler()
    tag = f"-{rest[0]}" if rest else ""
    scene.render.filepath = str(Path(out) / f"{name}-{view}{tag}.png")
    bpy.ops.render.render(write_still=True)
