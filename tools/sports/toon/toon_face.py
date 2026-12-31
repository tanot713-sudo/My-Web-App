"""Make a .blend whose face is adjusted with sliders (shape keys from -1 to 1).

blender --background toon-out/<athlete>.blend --python tools/sports/toon/toon_face.py -- toon-out/face_edit.blend
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import toon_shape as S

V = S.V


def ball(p, c, r):
    """1 at c, fading to 0 around distance r (both sides of the face)."""
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1)
    return np.exp(-np.sum(((q - c) / r) ** 2, axis=1))[:, None]


def side(p):
    return np.sign(p[:, :1]) * np.clip(np.abs(p[:, :1]) / 0.02, 0, 1)


def below(p, top, low):
    return S.smooth(top, low, p[:, 2])[:, None]


def about(p, c, r):
    """Offsets for growing the area round c."""
    m = np.stack([np.where(p[:, 0] < 0, -1.0, 1.0), np.ones(len(p)), np.ones(len(p))], axis=1)
    return (p - c * m) * ball(p, c, r)


X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
CHIN, MOUTH, NOSE = V(0, -0.130, 1.352), V(0, -0.150, 1.398), V(0, -0.172, 1.466)
BROW, CHEEK, EAR = V(0.064, -0.140, 1.560), V(0.090, -0.090, 1.455), V(0.150, 0.022, 1.474)

SLIDERS = {
    "หน้ากว้าง (face width)": lambda p: p * X * 0.12 * below(p, 1.62, 1.54),
    "หน้ายาว (face length)": lambda p: -Z * 0.022 * below(p, 1.49, 1.37),
    "แก้มอูม (cheeks)": lambda p: (side(p) * X * 0.014 - Y * 0.008) * ball(p, CHEEK, 0.050),
    "กรามกว้าง (jaw width)": lambda p: p * X * 0.20 * below(p, 1.46, 1.39),
    "คางกว้าง (chin width)": lambda p: p * X * 0.45 * ball(p, CHIN, 0.045),
    "คางยื่น (chin forward)": lambda p: -Y * 0.016 * ball(p, CHIN, 0.040),
    "ตาใหญ่ (eye size)": lambda p: about(p, S.EYE, 0.075) * 0.22,
    "ตาห่าง (eye spacing)": lambda p: side(p) * X * 0.010 * ball(p, S.EYE, 0.075),
    "ตาสูง (eye height)": lambda p: Z * 0.012 * ball(p, S.EYE, 0.075),
    "คิ้วสูง (brow height)": lambda p: Z * 0.014 * ball(p, BROW, V(0.075, 0.075, 0.022)),
    "คิ้วเฉียง (brow angle)": lambda p: Z * (np.abs(p[:, :1]) - 0.064) * 0.35 * ball(p, BROW, V(0.075, 0.075, 0.022)),
    "จมูกใหญ่ (nose size)": lambda p: about(p, NOSE, 0.036) * 0.35,
    "จมูกยื่น (nose forward)": lambda p: -Y * 0.014 * ball(p, NOSE, 0.030),
    "ปากกว้าง (mouth width)": lambda p: p * X * 0.25 * ball(p, MOUTH, V(0.075, 0.06, 0.035)),
    "ปากสูง (mouth height)": lambda p: Z * 0.010 * ball(p, MOUTH, V(0.075, 0.06, 0.038)),
    "หูใหญ่ (ear size)": lambda p: about(p, EAR, 0.050) * 0.30,
    "ผมสูง (hair height)": lambda p: Z * (p[:, 2:] - 1.63) * 0.35 * S.smooth(1.63, 1.66, p[:, 2])[:, None],
}


def head_vertices(body):
    """How much each vertex belongs to the head (0 below the neck)."""
    names = {g.index for g in body.vertex_groups if g.name in ("head", "band_tail", "eyelid.L", "eyelid.R")}
    return np.array([sum(g.weight for g in v.groups if g.group in names) for v in body.data.vertices])


def main(out):
    body = bpy.data.objects["Athlete"]
    keys = body.data.shape_keys
    base = np.array([v.co for v in body.data.vertices])
    w = head_vertices(body)[:, None]
    p = S.small(base)
    for name, warp in SLIDERS.items():
        moved = base + warp(p) * S.HEAD_BIG * w
        key = body.shape_key_add(name=name, from_mix=False)
        key.data.foreach_set("co", moved.ravel())
        key.slider_min, key.slider_max, key.value = -1, 1, 0
        print("SLIDER", name, round(float(np.abs(moved - base).max()) * 1000, 1), "mm")

    # still pose, open laugh, so that only the sliders move the face
    keys.animation_data_clear()
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.animation_data_clear()
            for b in o.pose.bones:
                b.matrix_basis.identity()
    for name in ("blink", "mouth_closed"):
        keys.key_blocks[name].value = 0
    for o in bpy.context.view_layer.objects:
        o.select_set(o == body)
    bpy.context.view_layer.objects.active = body
    body.active_shape_key_index = list(keys.key_blocks.keys()).index(next(iter(SLIDERS)))

    look = Quaternion(Z, math.radians(-26)) @ Quaternion(X, math.radians(88))
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "VIEW_3D":
                    space.shading.type = "MATERIAL"
                    space.overlay.show_overlays = False
                    r = space.region_3d
                    r.view_perspective = "PERSP"
                    r.view_location, r.view_distance, r.view_rotation = Vector((0, -0.02, 1.55)), 1.3, look
                elif space.type == "PROPERTIES":
                    space.context = "DATA"
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()))


main(sys.argv[sys.argv.index("--") + 1])
