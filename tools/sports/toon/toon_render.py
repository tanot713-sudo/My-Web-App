"""Renders of the toon tennis player (EEVEE).

blender --background --python toon_render.py -- <mode> <out dir> [options]
  sheet  name:view:zoom:time ...   quick stills, e.g. forehand:front34:body:1.1
  video  width samples k n         every n-th PNG frame of the reel, from k
  stills                           the review pictures
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import toon_build as B
import toon_motion as T
import toon_shape as S

VIEWS = {
    "front": 0,
    "front34": -38,
    "left34": 40,
    "right": -90,
    "left": 90,
    "back34": -145,
    "back": 180,
    "backl": 150,
}


def flat(name, rgb, rough=0.9):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.1
    return m


def box(name, size, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name, ob.scale = name, size
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


class Stage:
    def __init__(self, width=1280, height=720, samples=48):
        self.rig, self.body, self.racket = B.build(actions=False)
        for ob, lv in ((self.body, 2), (self.racket, 1)):
            B.dress(ob)
            m = ob.modifiers.new("Smooth", "SUBSURF")
            m.levels = m.render_levels = lv
        sc = self.scene = bpy.context.scene
        sc.render.engine = "BLENDER_EEVEE"
        sc.eevee.taa_render_samples = samples
        sc.eevee.use_raytracing = True
        sc.render.resolution_x, sc.render.resolution_y = width, height
        sc.render.image_settings.file_format = "PNG"
        sc.view_settings.view_transform = "Standard"
        sc.render.film_transparent = False
        self.court()
        self.lights()
        cam = bpy.data.cameras.new("Camera")
        self.cam = bpy.data.objects.new("Camera", cam)
        sc.collection.objects.link(self.cam)
        sc.camera = self.cam
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.04)
        self.ball = bpy.context.object
        self.ball.data.materials.append(flat("ball", (0.72, 0.95, 0.06), 0.7))
        bpy.ops.object.shade_smooth()

    def court(self):
        clay, line = (
            flat("clay", (0.60, 0.215, 0.095)),
            flat("line", (0.88, 0.86, 0.82)),
        )
        n = clay.node_tree
        tex, ramp = n.nodes.new("ShaderNodeTexNoise"), n.nodes.new("ShaderNodeValToRGB")
        geo = n.nodes.new("ShaderNodeNewGeometry")
        tex.inputs["Scale"].default_value = 3.2
        tex.inputs["Detail"].default_value = 7
        ramp.color_ramp.elements[0].color = (0.52, 0.175, 0.075, 1)
        ramp.color_ramp.elements[1].color = (0.68, 0.262, 0.120, 1)
        n.links.new(geo.outputs["Position"], tex.inputs["Vector"])
        n.links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
        n.links.new(
            ramp.outputs["Color"], n.nodes["Principled BSDF"].inputs["Base Color"]
        )
        self.world = bpy.data.objects.new("Court", None)
        self.scene.collection.objects.link(self.world)
        box("Ground", (60, 60, 0.1), (0, 0, -0.05), clay, self.world)
        box("Baseline", (11, 0.09, 0.004), (0, -0.75, 0.0), line, self.world)
        box("Side", (0.06, 24, 0.004), (4.1, -12.7, 0.0), line, self.world)
        box("Side2", (0.06, 24, 0.004), (-4.1, -12.7, 0.0), line, self.world)
        wall, rail = flat("wall", (0.035, 0.24, 0.20)), flat("rail", (0.80, 0.84, 0.82))
        for k, (sx, sy, x, y) in enumerate(
            ((30, 0.2, 0, 9), (30, 0.2, 0, -26), (0.2, 36, 11, -8), (0.2, 36, -11, -8))
        ):
            box(f"Wall{k}", (sx, sy, 2.2), (x, y, 1.1), wall, self.world)
            box(f"Rail{k}", (sx + 0.02, sy + 0.05, 0.09), (x, y, 2.2), rail, self.world)

    def lights(self):
        w = bpy.data.worlds.new("Sky")
        self.scene.world = w
        w.use_nodes = True
        bg = w.node_tree.nodes["Background"]
        bg.inputs[0].default_value = (0.80, 0.76, 0.78, 1)
        bg.inputs[1].default_value = 0.34
        nt = w.node_tree  # the camera sees a clear sky, the scene gets softer light
        sky, mix = (
            nt.nodes.new("ShaderNodeBackground"),
            nt.nodes.new("ShaderNodeMixShader"),
        )
        sky.inputs[0].default_value = (0.30, 0.62, 0.92, 1)
        path = nt.nodes.new("ShaderNodeLightPath")
        nt.links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
        nt.links.new(bg.outputs[0], mix.inputs[1])
        nt.links.new(sky.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], nt.nodes["World Output"].inputs[0])
        self.lamps = bpy.data.objects.new("Lamps", None)
        self.scene.collection.objects.link(self.lamps)
        for name, energy, size, rot, col in (
            ("Key", 2.5, 0.10, (46, 0, -30), (1.0, 0.92, 0.80)),
            ("Fill", 0.7, 1.2, (66, 0, 50), (1.0, 0.88, 0.80)),
            ("Rim", 2.6, 0.20, (-62, 0, 38), (0.62, 0.80, 1.0)),
            ("Rim2", 1.6, 0.20, (-62, 0, -48), (0.70, 0.85, 1.0)),
        ):
            d = bpy.data.lights.new(name, "SUN")
            d.energy, d.angle, d.color = energy, size, col
            d.use_shadow = name == "Key"
            ob = bpy.data.objects.new(name, d)
            ob.rotation_euler = [math.radians(a) for a in rot]
            ob.parent = self.lamps
            self.scene.collection.objects.link(ob)

    def look(self, target, yaw, dist, height, lens=50):
        """yaw 0 = in front of the player, + = towards its left side."""
        a = math.radians(yaw)
        self.lamps.rotation_euler[2] = a  # light stays with the camera
        pos = Vector(target) + Vector((math.sin(a) * dist, -math.cos(a) * dist, height))
        self.cam.location = pos
        self.cam.rotation_euler = (
            (Vector(target) - pos).to_track_quat("-Z", "Y").to_euler()
        )
        self.cam.data.lens = lens

    def shot(self, path):
        self.scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)

    def set(self, name, t, travel=0.0):
        P = (
            {n: (T.np.eye(3), v[0]) for n, v in T.BONES.items()}
            if name == "rest"
            else T.pose(name, t)[0]
        )
        B.apply_pose(self.rig, P)
        self.body.data.shape_keys.key_blocks["mouth_closed"].value = T.mouth(name, t)
        self.rig.location = (0, -travel, 0)
        show = name == "forehand"
        self.ball.hide_render = not show
        if show:
            self.ball.location = T.ball_at(t)
        return P


def zoomed(stage, P, zoom, yaw):
    head = Vector(P["head"][1] + P["head"][0] @ S.V(0, -0.03, 0.17))
    spots = {
        "body": (Vector((P["hips"][1][0], P["hips"][1][1], 0.86)), 3.9, 0.35),
        "face": (head, 1.45, 0.03),
        "eyes": (head, 0.55, 0.0),
        "head": (head + Vector((0, 0, 0.03)), 1.0, -0.02),
        "torso": (Vector(P["chest"][1]) + Vector((0, 0, 0.17)), 2.35, 0.25),
        "handR": (Vector(P["racket"][1]), 0.8, 0.1),
        "handL": (Vector(P["hand.L"][1]), 0.8, 0.1),
        "feet": (Vector((P["hips"][1][0], P["hips"][1][1], 0.15)), 2.0, 0.25),
        "low": (Vector((0.04, 0, 0.93)), 3.15, 0.05),
        "wide": (Vector((P["hips"][1][0], P["hips"][1][1], 0.95)), 5.6, 0.55),
    }
    c, d, h = spots[zoom]
    stage.look(c, yaw, d, h)


# (motion, view from, view to, first time, speed, frames, distance)
REEL = [
    ("idle", -34, -34, 0.0, 1.0, 60, 4.9),
    ("idle", -90, -90, 0.0, 1.0, 45, 4.9),
    ("run", -36, -36, 0.0, 1.0, 60, 5.0),
    ("run", -90, -90, 0.0, 1.0, 60, 5.0),
    ("forehand", -30, -30, 0.0, 1.0, 76, 5.3),
    ("forehand", -148, -148, 0.0, 1.0, 76, 5.3),
    ("forehand", -42, 28, 0.72, 0.30, 100, 4.7),
    ("turn", 0, 360, 0.0, 1.0, 105, 4.7),
]
STILLS = {
    "1_face": ("idle", "front34", "face", 0.4),
    "2_front": ("idle", "front", "body", 0.0),
    "3_back": ("idle", "back34", "body", 0.0),
    "4_racket_back": ("forehand", "back34", "torso", 0.86),
    "5_contact": ("forehand", "front34", "body", T.HIT),
    "6_follow_through": ("forehand", "left34", "torso", 1.5),
    "7_reference_pose": ("reach", "front", "low", 0.0),
}


def reel(stage, out, start, step):
    n = 0
    for name, view, end, t0, speed, frames, dist in REEL:
        for i in range(frames):
            n += 1
            if (n - 1) % step != start:
                continue
            t = t0 + i / T.FPS * speed
            travel = T.RUN_SPEED * t if name == "run" else 0
            stage.set("idle" if name == "turn" else name, t, travel)
            k = i / frames
            yaw = view + (end - view) * (k if name == "turn" else k * k * (3 - 2 * k))
            stage.look(
                (0, (-0.12 if name == "forehand" else 0) - travel, 0.86),
                yaw,
                dist,
                0.38,
                43,
            )
            stage.shot(out / f"{n:04d}.png")


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    mode, out = args[0], Path(args[1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    if mode == "sheet":
        st = Stage(640, 640, 16)
        for i, spec in enumerate(args[2:]):
            name, view, zoom, t = spec.split(":")
            P = st.set(name, float(t))
            zoomed(st, P, zoom, VIEWS[view] if view in VIEWS else float(view))
            st.shot(out / f"{i:02d}.png")
    elif (
        mode == "video"
    ):  # width, samples, share k of n (several Blenders can split the work)
        width, samples, k, n = map(int, args[2:6])
        reel(Stage(width, width * 9 // 16, samples), out, k, n)
    elif mode == "stills":
        st = Stage(1280, 1280, 64)
        for file, (name, view, zoom, t) in STILLS.items():
            P = st.set(name, t)
            zoomed(st, P, zoom, VIEWS[view])
            st.shot(out / f"{file}.png")


if __name__ == "__main__":
    main()
