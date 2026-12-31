"""The toon tennis player as the sports page loads it: assets/sports/glb/toon-m.glb.

blender --background --python toon_game.py -- <assets/sports/glb folder>
Same body as toon_build.py without its motions: the page poses the bones itself (sport-toon.js),
the fingers are set once (right hand round the handle, left hand relaxed) and carried by the hands.
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import toon_build as B
import toon_face as F
import toon_motion as T
import toon_shape as S

TILT = math.radians(
    45
)  # of the handle across the palm; the page bends the wrist back 24 degrees
YUP = np.array([(1, 0, 0), (0, 0, 1), (0, -1, 0)], float)  # Blender axes -> glTF axes


def finger(name):
    return name.split("_")[0] in {"thumb", *S.FINGERS}


def set_fingers(M):
    """Bend the fingers in the mesh and give their weight to the hand."""
    poses = {"L": S.relaxed_pose(), "R": S.grip_pose()}
    P = {}
    for side, pose in poses.items():
        m = np.eye(3) if side == "L" else T.MX
        for f in ("thumb", *S.FINGERS):
            pos = T.rest(f"{f}_1.{side}")
            for k in (1, 2, 3):
                r = m @ pose[f"{f}_{k}"] @ m
                P[f"{f}_{k}.{side}"] = (r, pos)
                if k < 3:
                    pos = pos + r @ T.off(f"{f}_{k + 1}.{side}", f"{f}_{k}.{side}")
    for i, w in enumerate(M.w):
        if not any(b in P for b in w):
            continue
        p, new, out = M.v[i], np.zeros(3), {}
        for b, x in w.items():
            if b in P:
                r, pos = P[b]
                new += x * (pos + r @ (p - T.rest(b)))
                b = f"hand.{b[-1]}"
            else:
                new += x * p
            out[b] = out.get(b, 0) + x
        M.v[i], M.w[i] = new, out


def main(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S.GRIP_TILT, S.GRIP_DIR = (
        TILT,
        S.unit(S.W_AX * math.cos(TILT) + S.ARM * math.sin(TILT)),
    )
    M = S.build_athlete()
    set_fingers(M)
    body = B.mesh_object("toon", M)
    F.bake_face(body)
    # racket in its own frame: x = string normal, -y = towards the tip, origin in the fist
    R = S.build_racket()
    R.v = [YUP.T @ np.array([v[2], S.GRIP_AT - v[1], v[0]]) for v in R.v]
    racket = B.mesh_object("racket", R)
    T.BONES = {n: b for n, b in T.BONES.items() if n != "racket" and not finger(n)}
    rig = B.armature()
    body.parent = rig
    body.modifiers.new("Armature", "ARMATURE").object = rig
    racket.vertex_groups.clear()
    x = YUP @ T.MX @ S.PALM
    y = -(YUP @ T.MX @ S.GRIP_DIR)
    racket["frame"] = [float(q) for q in np.concatenate([x, y, np.cross(x, y)])]
    racket["at"] = [float(q) for q in YUP @ T.GRIP_OFF]
    racket["sweet"] = S.SWEET - S.GRIP_AT
    axis = {s: YUP @ (S.EYE_AXIS * S.V(1, m, m)) for s, m in (("L", 1), ("R", -1))}
    body["lid"] = [float(q) for q in np.concatenate([axis["L"], axis["R"]])]
    bpy.ops.export_scene.gltf(
        filepath=str(out / "toon-m.glb"),
        export_animations=False,
        export_yup=True,
        export_vertex_color="ACTIVE",
        export_morph_normal=True,
        export_extras=True,
        export_image_format="WEBP",
        export_image_quality=82,
    )


if __name__ == "__main__":
    main(Path(sys.argv[sys.argv.index("--") + 1]).resolve())
