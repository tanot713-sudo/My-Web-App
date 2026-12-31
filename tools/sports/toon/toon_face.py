"""Make a .blend whose face is adjusted with sliders (shape keys from -1 to 1).

blender --background toon-out/<athlete>.blend --python tools/sports/toon/toon_face.py -- toon-out/face_edit.blend

A second path after the output copies the slider values from that file.
Run on a file that already has sliders, it only adds the missing ones and keeps every value.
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
    m = np.stack(
        [np.where(p[:, 0] < 0, -1.0, 1.0), np.ones(len(p)), np.ones(len(p))], axis=1
    )
    return (p - c * m) * ball(p, c, r)


X, Y, Z = V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)
CHIN, MOUTH, NOSE = V(0, -0.130, 1.354), V(0, -0.150, 1.418), V(0, -0.172, 1.473)
BROW, CHEEK, EAR = (
    V(0.066, -0.140, 1.563),
    V(0.090, -0.090, 1.455),
    V(0.156, 0.016, 1.462),
)

SLIDERS = {
    "หน้ากว้าง (face width)": lambda p: p * X * 0.12 * below(p, 1.62, 1.54),
    "หน้ายาว (face length)": lambda p: -Z * 0.022 * below(p, 1.49, 1.37),
    "แก้มอูม (cheeks)": lambda p: (
        (side(p) * X * 0.014 - Y * 0.008) * ball(p, CHEEK, 0.050)
    ),
    "กรามกว้าง (jaw width)": lambda p: p * X * 0.20 * below(p, 1.46, 1.39),
    "คางกว้าง (chin width)": lambda p: p * X * 0.45 * ball(p, CHIN, 0.045),
    "คางยื่น (chin forward)": lambda p: -Y * 0.016 * ball(p, CHIN, 0.040),
    "ตาใหญ่ (eye size)": lambda p: about(p, S.EYE, 0.075) * 0.22,
    "ตาห่าง (eye spacing)": lambda p: side(p) * X * 0.010 * ball(p, S.EYE, 0.075),
    "ตาสูง (eye height)": lambda p: Z * 0.012 * ball(p, S.EYE, 0.075),
    "คิ้วสูง (brow height)": lambda p: Z * 0.014 * ball(p, BROW, V(0.075, 0.075, 0.022)),
    "คิ้วเฉียง (brow angle)": lambda p: (
        Z * (np.abs(p[:, :1]) - 0.064) * 0.35 * ball(p, BROW, V(0.075, 0.075, 0.022))
    ),
    "จมูกใหญ่ (nose size)": lambda p: about(p, NOSE, 0.036) * 0.35,
    "จมูกยื่น (nose forward)": lambda p: -Y * 0.014 * ball(p, NOSE, 0.030),
    "ปากกว้าง (mouth width)": lambda p: (
        p * X * 0.25 * ball(p, MOUTH, V(0.075, 0.06, 0.035))
    ),
    "ปากสูง (mouth height)": lambda p: Z * 0.010 * ball(p, MOUTH, V(0.075, 0.06, 0.038)),
    "หูใหญ่ (ear size)": lambda p: about(p, EAR, 0.050) * 0.30,
    "ผมสูง (hair height)": lambda p: (
        Z * (p[:, 2:] - 1.63) * 0.35 * S.smooth(1.63, 1.66, p[:, 2])[:, None]
    ),
}


UNDER_EYE = S.EYE + V(0, -0.050, -0.046)


def socket_ring(p):
    """Outwards from the eye axis, strongest at the edge of the opening."""
    d = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], axis=1) - S.EYE
    flat = d - np.outer(d @ S.EYE_FWD, S.EYE_FWD)
    r = np.linalg.norm(flat, axis=1)[:, None]
    out = (
        flat
        / np.maximum(r, 1e-6)
        * np.exp(-(((r - 0.038) / 0.016) ** 2))
        * (d @ S.EYE_FWD > 0)[:, None]
    )
    out[:, 0] *= np.where(p[:, 0] < 0, -1, 1)
    return out


# these move the skin only, not the eyeball or the lid
SKIN_SLIDERS = {
    "เบ้าตากว้าง (socket width)": lambda p: socket_ring(p) * 0.005,
    "เบ้าตาลึก (socket depth)": lambda p: (
        Y * 0.010 * ball(p, S.EYE + V(0, -0.055, 0), 0.052)
    ),
    "ใต้ตานูน (under-eye)": lambda p: (
        -Y * 0.009 * ball(p, UNDER_EYE, V(0.045, 0.05, 0.020))
    ),
}


def stretch(p, wide, tall, r):
    """Offsets that widen and heighten the area round the eye, along the tilt of the eye."""
    sg = np.where(p[:, :1] < 0, -1.0, 1.0)
    d = p * np.hstack([sg, np.ones((len(p), 2))]) - S.EYE
    across, up = S.EYE_AXIS, np.cross(S.EYE_AXIS, -S.EYE_FWD)
    move = np.outer(d @ across, across) * wide + np.outer(d @ up, up) * tall
    return move * np.hstack([sg, np.ones((len(p), 2))]) * ball(p, S.EYE, r)


def on_ball(p, wide, tall):
    """Stretch the iris over the eyeball: every point keeps its distance from the middle of the ball."""
    sg = np.where(p[:, :1] < 0, -1.0, 1.0)
    flip = np.hstack([sg, np.ones((len(p), 2))])
    out = np.zeros_like(p)
    for side_sign in (1, -1):
        here = sg[:, 0] == side_sign
        d = p[here] * flip[here] - S.EYE
        gaze = S.unit(V(0.21 * side_sign, -1, 0))  # both eyes look the same way
        x = S.unit(np.cross(gaze, Z))
        r = np.linalg.norm(d, axis=1)[:, None]
        e = d + np.outer(d @ x, x) * wide + np.outer(d @ Z, Z) * tall
        out[here] = (e / np.linalg.norm(e, axis=1)[:, None] * r - d) * flip[here]
    return out


# these move the coloured part of the eye only
IRIS_SLIDERS = {
    "ตาดำกว้าง (iris width)": lambda p: on_ball(p, 0.30, 0),
    "ตาดำสูง (iris height)": lambda p: on_ball(p, 0, 0.30),
}
SLIDERS |= {
    "ตากว้าง (eye width)": lambda p: stretch(p, 0.20, 0, 0.070),
    "ตายาวลง-ขึ้น (eye tallness)": lambda p: stretch(p, 0, 0.20, 0.070),
} | IRIS_SLIDERS
SLIDERS |= {
    "ลูกตาลึก (eyeball depth)": lambda p: Y * 0.010 * ball(p, S.EYE, 0.075)
} | SKIN_SLIDERS


# slider values the owner chose (face_edit_10); already part of the built athlete, where every slider starts at 0 again
FACE = {"ตาดำสูง (iris height)": 0.5, "ใต้ตานูน (under-eye)": 1.0}


def skin_vertices(body):
    """1 for face skin, 0 for eyeballs, lids, brows, hair and mouth."""
    mesh = body.data
    lids = {g.index for g in body.vertex_groups if g.name.startswith("eyelid")}
    skin = np.zeros(len(mesh.vertices))
    for f in mesh.polygons:
        if mesh.materials[f.material_index].name == "skin":
            skin[list(f.vertices)] = 1
    for v in mesh.vertices:
        if any(g.group in lids for g in v.groups):
            skin[v.index] = 0
    return skin


def iris_vertices(body, p):
    """1 for iris, pupil and highlights."""
    mesh, iris = body.data, np.zeros(len(body.data.vertices))
    for f in mesh.polygons:
        if mesh.materials[f.material_index].name in ("iris", "dark", "glint"):
            iris[list(f.vertices)] = 1
    d = np.linalg.norm(p * np.where(p[:, :1] < 0, V(-1, 1, 1), 1) - S.EYE, axis=1)
    lids = {g.index for g in body.vertex_groups if g.name.startswith("eyelid")}
    lid = np.array([any(g.group in lids for g in v.groups) for v in mesh.vertices])
    return iris * (d < S.EYE_R + 0.003) * ~lid


def head_vertices(body):
    """How much each vertex belongs to the head (0 below the neck)."""
    names = {
        g.index
        for g in body.vertex_groups
        if g.name in ("head", "band_tail", "eyelid.L", "eyelid.R")
    }
    return np.array(
        [
            sum(g.weight for g in v.groups if g.group in names)
            for v in body.data.vertices
        ]
    )


def offsets(body, names):
    """How far each vertex moves when a slider is at 1, for the given sliders."""
    keys = body.data.shape_keys
    base = np.array([v.co for v in body.data.vertices])
    w = head_vertices(body)[:, None]
    p = S.small(base)
    shut = np.array([v.co for v in keys.key_blocks["mouth_closed"].data])
    moves = np.abs(shut - base).max(axis=1) > 1e-6
    p[moves, 2] = S.small(shut[moves])[
        :, 2
    ]  # both lips take the same step, so the mouth still shuts
    skin = skin_vertices(body)[:, None]
    iris = iris_vertices(body, p)[:, None]
    for name in names:
        part = skin if name in SKIN_SLIDERS else iris if name in IRIS_SLIDERS else 1
        yield name, SLIDERS[name](p) * S.HEAD_BIG * w * part


def bake_face(body):
    """Build the owner's choice of face into the mesh and all its shape keys."""
    move = sum(by * FACE[name] for name, by in offsets(body, FACE))
    mesh = body.data
    for target in (mesh.vertices, *(k.data for k in mesh.shape_keys.key_blocks)):
        co = np.empty(len(mesh.vertices) * 3)
        target.foreach_get("co", co)
        target.foreach_set("co", co + move.ravel())
    mesh.update()


def main(out, values=None):
    body = bpy.data.objects["Athlete"]
    keys = body.data.shape_keys
    base = np.array([v.co for v in body.data.vertices])
    started = any(name in keys.key_blocks for name in SLIDERS)
    for name, move in list(
        offsets(body, [n for n in SLIDERS if n not in keys.key_blocks])
    ):
        key = body.shape_key_add(name=name, from_mix=False)
        key.data.foreach_set("co", (base + move).ravel())
        key.slider_min, key.slider_max, key.value = (
            (-0.5 if "socket" in name else -1),
            1,
            0,
        )  # tighter lets the eye poke through
        print("SLIDER", name, round(float(np.abs(move).max()) * 1000, 1), "mm")

    if values:  # carry over what was set in an earlier file
        with bpy.data.libraries.load(str(Path(values).resolve())) as (_, new):
            new.objects = ["Athlete"]
        for old in new.objects[0].data.shape_keys.key_blocks[1:]:
            key = keys.key_blocks.get(old.name)
            if key and old.name in SLIDERS:
                key.slider_min, key.slider_max = old.slider_min, old.slider_max
                key.value = old.value
        bpy.data.objects.remove(new.objects[0])
    if started:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()))
        return

    smooth = body.modifiers.new(
        "Smooth", "SUBSURF"
    )  # the same smooth skin as in the rendered scene
    smooth.levels = smooth.render_levels = 2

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
    body.active_shape_key_index = list(keys.key_blocks.keys()).index(
        next(iter(SLIDERS))
    )

    look = Quaternion(Z, math.radians(-26)) @ Quaternion(X, math.radians(88))
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type == "VIEW_3D":
                    space.shading.type = "MATERIAL"
                    space.overlay.show_overlays = False
                    r = space.region_3d
                    r.view_perspective = "PERSP"
                    r.view_location, r.view_distance, r.view_rotation = (
                        Vector((0, -0.02, 1.55)),
                        1.3,
                        look,
                    )
                elif space.type == "PROPERTIES":
                    space.context = "DATA"
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()))


if __name__ == "__main__":
    main(*sys.argv[sys.argv.index("--") + 1 :])
