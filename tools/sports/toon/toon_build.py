"""Blender side of the toon tennis player: mesh, materials, armature, actions.

blender --background --python toon_build.py -- <out dir>
writes toon_player.blend and toon_player.glb (actions idle, run, forehand).
"""

import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
import toon_face as F
import toon_motion as T
import toon_shape as S
import toon_texture as P


def picture(kind, layer):
    """The colour (layer 0) or normal (layer 1) picture of a surface, packed in the file."""
    name = f"{kind}-{'cn'[layer]}"
    if name in bpy.data.images:
        return bpy.data.images[name]
    img = bpy.data.images.new(name, P.SIZE, P.SIZE)
    if layer:
        img.colorspace_settings.name = "Non-Color"
    rgb = P.pictures(kind)[layer]
    img.pixels.foreach_set(
        np.dstack([rgb, np.ones(rgb.shape[:2])]).astype(np.float32).ravel()
    )
    img.pack()
    return img


UV_SCALE = {"skin": 5.0, "trim": 12.0}


def unwrap(me, M):
    """Hair follows its strands; everything else is projected along the nearest axis."""
    v, layer = np.array(M.v), me.uv_layers.new(name="UVMap")
    out = np.zeros((len(me.loops), 2))
    for poly in me.polygons:
        ids, loops = list(poly.vertices), list(poly.loop_indices)
        mat = me.materials[poly.material_index].name
        if mat == "hair":
            uv = np.array([M.uv[i] for i in ids])
            uv[:, 0] -= np.round(uv[:, 0] - uv[0, 0])  # across the join of the ring
        else:
            n = np.abs(poly.normal)
            uv = v[ids][
                :,
                [1, 2] if n[0] > max(n[1], n[2]) else [0, 2] if n[1] > n[2] else [0, 1],
            ] * UV_SCALE.get(mat, 9.0)
        out[loops] = uv
    layer.data.foreach_set("uv", out.ravel())


def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*S.MATS[name], 1)
    rough = {
        "eye": 0.35,
        "iris": 0.4,
        "dark": 0.6,
        "frame": 0.25,
        "hair": 0.66,
        "skin": 0.48,
    }.get(name, 0.66)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.18 if name == "hair" else 0.35
    if name in P.USED_BY:
        nt, kind = mat.node_tree, P.USED_BY[name]
        tex, mul = nt.nodes.new("ShaderNodeTexImage"), nt.nodes.new("ShaderNodeMix")
        mul.name, mul.data_type, mul.blend_type = "base", "RGBA", "MULTIPLY"
        mul.inputs[0].default_value = 1
        mul.inputs[7].default_value = b.inputs["Base Color"].default_value
        tex.image = picture(kind, 0)
        nt.links.new(tex.outputs[0], mul.inputs[6])
        nt.links.new(mul.outputs[2], b.inputs["Base Color"])
        bump, nor = (
            nt.nodes.new("ShaderNodeTexImage"),
            nt.nodes.new("ShaderNodeNormalMap"),
        )
        bump.image = picture(kind, 1)
        nt.links.new(bump.outputs[0], nor.inputs["Color"])
        nt.links.new(nor.outputs[0], b.inputs["Normal"])
    if name == "glint":
        b.inputs["Emission Color"].default_value = (1, 1, 1, 1)
        b.inputs["Emission Strength"].default_value = 1.0
    return mat


def dress(ob):
    """Render look: vertex colours, soft skin, a little fabric sheen (not in the glb)."""
    for mat in ob.data.materials:
        nt = mat.node_tree
        b = nt.nodes["Principled BSDF"]
        if "tint" not in nt.nodes:
            att, mul = (
                nt.nodes.new("ShaderNodeVertexColor"),
                nt.nodes.new("ShaderNodeMix"),
            )
            att.name, att.layer_name = "tint", "Color"
            mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
            mul.inputs[0].default_value = 1
            if b.inputs["Base Color"].is_linked:
                nt.links.new(b.inputs["Base Color"].links[0].from_socket, mul.inputs[6])
            else:
                mul.inputs[6].default_value = b.inputs["Base Color"].default_value
            nt.links.new(att.outputs[0], mul.inputs[7])
            nt.links.new(mul.outputs[2], b.inputs["Base Color"])
        if mat.name == "skin":
            b.inputs["Subsurface Weight"].default_value = 0.25
            b.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
            b.inputs["Subsurface Scale"].default_value = 0.02
        if mat.name in ("shirt", "shorts", "trim", "seam"):
            b.inputs["Sheen Weight"].default_value = 0.25
            b.inputs["Sheen Roughness"].default_value = 0.4


def mesh_object(name, M):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in M.v], [], M.f)
    for m in S.MATS:
        me.materials.append(material(m))
    me.polygons.foreach_set("material_index", M.m)
    me.polygons.foreach_set("use_smooth", [True] * len(M.f))
    unwrap(me, M)
    bm = bmesh.new()
    bm.from_mesh(me)
    side = {}  # face -> does it agree with the first face of its island
    for f in bm.faces:
        if f in side:
            continue
        side[f], island, stack, closed = True, [], [f], True
        while stack:
            g = stack.pop()
            island.append(g)
            for e in g.edges:
                closed &= len(e.link_faces) == 2
                for h in e.link_faces:
                    if h not in side:
                        side[h] = side[g] == e.is_contiguous
                        stack.append(h)
        if closed:
            bmesh.ops.recalc_face_normals(bm, faces=island)
        else:  # an open shell keeps the side most of it shows
            most = sum(side[g] for g in island) * 2 >= len(island)
            bmesh.ops.reverse_faces(bm, faces=[g for g in island if side[g] != most])
    bad = [e for e in bm.edges if len(e.link_faces) > 2]
    print(
        f"{name}: verts {len(bm.verts)}, tris {sum(len(f.verts) - 2 for f in bm.faces)}, non-manifold {len(bad)}"
    )
    bm.to_mesh(me)
    bm.free()
    for i in reversed(range(len(me.materials))):  # drop unused slots
        if i not in set(M.m):
            me.materials.pop(index=i)
    col = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    col.data.foreach_set(
        "color", [x for i in range(len(M.v)) for x in (*M.tint.get(i, (1, 1, 1)), 1)]
    )
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if M.shapes:
        ob.shape_key_add(name="Basis")
        for key, moved in M.shapes.items():
            k = ob.shape_key_add(name=key)
            k.value = 0
            for i, p in moved.items():
                k.data[i].co = p
    groups = {}
    for i, w in enumerate(M.w):
        top = sorted(((x, b) for b, x in w.items() if x > 1e-4), reverse=True)[
            :4
        ]  # glTF: 4 per vertex
        total = sum(x for x, _ in top)
        for x, b in top:
            g = groups.get(b) or groups.setdefault(b, ob.vertex_groups.new(name=b))
            g.add([i], x / total, "REPLACE")
    return ob


def armature():
    arm = bpy.data.armatures.new("ToonRig")
    rig = bpy.data.objects.new("ToonPlayer", arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (h, t, p) in T.BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail = h, t
        b.use_deform = True
        if p:
            b.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return rig


def apply_pose(rig, P):
    mats = {}
    for name, (_, _, parent) in T.BONES.items():
        bone = rig.data.bones[name]
        r, pos = P[name]
        m = (
            Matrix.Translation(pos)
            @ Matrix(r.tolist()).to_4x4()
            @ bone.matrix_local.to_3x3().to_4x4()
        )
        mats[name] = m
        if parent:
            local = rig.data.bones[parent].matrix_local.inverted() @ bone.matrix_local
            basis = local.inverted() @ mats[parent].inverted() @ m
        else:
            basis = bone.matrix_local.inverted() @ m
        loc, q, _ = basis.decompose()
        pb = rig.pose.bones[name]
        if q.dot(pb.rotation_quaternion) < 0:
            q.negate()
        pb.rotation_quaternion = q
        pb.location = loc if name == "hips" else (0, 0, 0)


def bake(rig, body, name):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    keys = body.data.shape_keys
    keys.animation_data_create()
    keys.animation_data.action = act
    smile = keys.key_blocks["mouth_closed"]
    frames = round(T.MOTIONS[name][1] * T.FPS)
    for f in range(frames + 1):
        apply_pose(rig, T.pose(name, f / T.FPS)[0])
        for pb in rig.pose.bones:
            pb.keyframe_insert("rotation_quaternion", frame=f)
            if pb.name == "hips":
                pb.keyframe_insert("location", frame=f)
        smile.value = T.mouth(name, f / T.FPS)
        smile.keyframe_insert("value", frame=f)
    return act


def build(actions=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = T.FPS
    body = mesh_object("Athlete", S.build_athlete())
    F.bake_face(body)
    R = S.build_racket()
    # racket space -> right hand rest pose
    y = T.MX @ S.GRIP_DIR
    z = T.MX @ S.PALM
    frame = np.stack([np.cross(y, z), y, z], axis=1)
    R.v = [T.MX @ S.GRIP_C + frame @ (v - S.V(0, S.GRIP_AT, 0)) for v in R.v]
    racket = mesh_object("Racket", R)
    rig = armature()
    for ob in (body, racket):
        ob.parent = rig
        ob.modifiers.new("Armature", "ARMATURE").object = rig
    if actions:
        for n in T.MOTIONS:
            bake(rig, body, n)
        for data in (rig, body.data.shape_keys):
            data.animation_data.action = bpy.data.actions["idle"]
        keys = body.data.shape_keys
        for n in (
            T.MOTIONS
        ):  # the glTF exporter only finds other shape key actions as NLA strips
            track = keys.animation_data.nla_tracks.new()
            track.name, track.mute = n, True
            strip = track.strips.new(n, 0, bpy.data.actions[n])
            strip.action_slot = next(
                s for s in strip.action.slots if s.target_id_type == "KEY"
            )
    return rig, body, racket


if __name__ == "__main__":
    out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    _, *meshes = build()
    bpy.ops.export_scene.gltf(
        filepath=str(out / "toon_player.glb"),
        export_animation_mode="ACTIONS",
        export_yup=True,
        export_vertex_color="ACTIVE",
    )
    for ob in meshes:
        dress(ob)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "toon_player.blend"))
