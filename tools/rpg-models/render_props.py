"""ปั้นและเรนเดอร์ของในฉาก Himavanta (ต้นไม้ หิน พุ่ม ดอกไม้ บ่อน้ำ เรือน พื้น) เป็นแผ่นภาพต่อไบโอม (Blender 5.x)

ใช้:  blender -b --factory-startup -P tools/rpg-models/render_props.py -- --set start --out assets/rpg/env --cache <โฟลเดอร์นอก repo>
      … --only tree_large,house1        เรนเดอร์เฉพาะบางชิ้น (ชิ้นอื่นอ่านจาก --cache) แล้วรวมแผ่นใหม่ทั้งชุด
      … --only tree_large --stills <โฟลเดอร์>   ภาพใหญ่ชิ้นเดียวไว้ตรวจแบบ ไม่รวมแผ่น
      … --save <โฟลเดอร์>               เก็บ .blend ของแต่ละชิ้น

ผล:  <set>.webp + <set>.json (Phaser atlas) ชื่อเฟรม = ชื่อชิ้น, "<ชื่อ>_s" = เงาบนพื้น (ดำ + alpha ครึ่งความละเอียด)
      json มี "origin" = จุดโคนของแต่ละเฟรม (สัดส่วน) และ "px" = พิกเซลต่อเมตร · พื้นต่อลาย (ground) แยกไฟล์ <set>_<ชื่อ>.webp

เพิ่มชิ้นใหม่: เขียนฟังก์ชันที่วางโมเดลรอบจุด (0,0,0) หน่วยเมตร หันหากล้องที่ -Y แล้วลงใน SETS · แสง กล้อง เงา ขนาดเฟรม ทำให้เอง
กล้อง แสง สเกล ใช้ชุดเดียวกับตัวละคร (render_sprites.py) — กฎภาพอยู่ใน docs/rules/rpg.md
"""

import argparse
import json
import math
import random
import sys
from functools import partial
from itertools import pairwise
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_sprites as rs

PX = 64  # พิกเซลต่อเมตร เท่าตัวผู้เล่น
SS = 2  # เรนเดอร์ใหญ่กว่าแล้วย่อ ขอบใบไม้จึงคม
TILT = rs.TILT
R = random.Random(1)


# ---------- วัสดุ ----------
def srgb(h):
    h = h.lstrip("#")
    return np.array([((int(h[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)])


def mat(name, color=None, rough=0.7, bump=0.0, scale=8.0, vary=0.25, stretch=(1, 1, 1), trans=0.0, metal=0.0, emit=0.0):
    """วัสดุหลัก: สีจาก color หรือจากสีรายจุด ("col") คูณลายด่าง + นูนตามลายเดียวกัน · trans = แสงลอดใบ"""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bs = N["Principled BSDF"]
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Specular IOR Level"].default_value = 0.3
    if color is None:
        src = N.new("ShaderNodeVertexColor")
        src.layer_name = "col"
        base = src.outputs[0]
    else:
        src = N.new("ShaderNodeRGB")
        src.outputs[0].default_value = (*srgb(color), 1)
        base = src.outputs[0]
    tc, mp, nz = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeMapping"), N.new("ShaderNodeTexNoise")
    mp.inputs["Scale"].default_value = stretch
    nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value = scale, 6
    L.new(tc.outputs["Object"], mp.inputs[0])
    L.new(mp.outputs[0], nz.inputs["Vector"])
    if vary:
        rng, mul = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
        rng.inputs[1].default_value, rng.inputs[2].default_value = 0.3, 0.7
        rng.inputs[3].default_value, rng.inputs[4].default_value = 1 - vary, 1 + vary
        mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
        mul.inputs[0].default_value = 1
        L.new(nz.outputs[0], rng.inputs[0])
        L.new(base, mul.inputs[6])
        L.new(rng.outputs[0], mul.inputs[7])
        base = mul.outputs[2]
    L.new(base, bs.inputs["Base Color"])
    if bump:
        b = N.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = min(1, bump), 0.05
        L.new(nz.outputs[0], b.inputs["Height"])
        L.new(b.outputs[0], bs.inputs["Normal"])
    if emit:
        L.new(base, bs.inputs["Emission Color"])
        bs.inputs["Emission Strength"].default_value = emit
    if trans:
        t, mx = N.new("ShaderNodeBsdfTranslucent"), N.new("ShaderNodeMixShader")
        mx.inputs[0].default_value = trans
        L.new(base, t.inputs[0])
        L.new(bs.outputs[0], mx.inputs[1])
        L.new(t.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], N["Material Output"].inputs[0])
    return m


def mesh(name, verts, faces, material, col=None, smooth=False, normals=None):
    me = bpy.data.meshes.new(name)
    verts, faces = np.asarray(verts, np.float32), np.array(faces, np.int32)
    k = faces.shape[1]
    if normals is not None:  # แผ่นบาง (ใบ หญ้า): หันด้านหน้าเข้ากล้องทุกแผ่น ไม่งั้นแผ่นที่เห็นด้านหลังดำ
        a, b, c = (verts[faces[:, i]] for i in range(3))
        back = np.cross(b - a, c - a) @ np.array([0, -math.cos(TILT), math.sin(TILT)]) < 0
        faces[back] = faces[back][:, ::-1]
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, k, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    if smooth:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if col is not None:
        a = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[np.asarray(col, np.float32), np.ones(len(verts), np.float32)].ravel())
    if normals is not None:
        me.normals_split_custom_set_from_vertices(normals.tolist())
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)


def rng():
    return np.random.default_rng(R.randrange(1 << 30))


# ---------- ใบไม้ หญ้า กิ่ง ----------
def leaves(name, at, out, size, cols, trans=0.35, droop=0.35, width=0.55, soft=0.65, curl=0.12):
    """ใบจริงทีละใบ (พับกลาง ปลายแหลม): at = โคนใบ, out = ทิศออกจากพุ่ม · soft = ใช้แสงของพุ่มแทนของใบ ให้พุ่มดูฟูไม่เป็นเม็ด"""
    g, n = rng(), len(at)
    side = unit(np.cross(out, unit(g.normal(size=(n, 3)))))
    along = unit(np.cross(side, out) + out * g.uniform(-0.1, 0.7, (n, 1)) + np.array([0, 0, -droop]))
    side = unit(np.cross(along, unit(out + g.normal(size=(n, 3)) * 0.35)))
    up = unit(np.cross(side, along))
    s = (size * g.uniform(0.65, 1.25, n))[:, None]
    p = [at, at + (along * 0.45 - side * width / 2 + up * curl) * s, at + along * 0.5 * s, at + (along * 0.45 + side * width / 2 + up * curl) * s, at + (along - up * curl) * s]
    v = np.stack(p, 1).reshape(-1, 3)
    i = np.arange(n)[:, None] * 5
    f = np.concatenate([i + [0, 2, 1], i + [1, 2, 4], i + [0, 3, 2], i + [2, 3, 4]])
    nn = unit(up * (1 - soft) + out * soft)
    return mesh(name, v, f, mat("leaf", None, 0.5, vary=0.0, trans=trans), np.repeat(cols, 5, 0), True, np.repeat(nn, 5, 0))


def ramp(t, colors):
    """สีไล่ตาม t (0–1) จากรายการสี"""
    c, t = np.array([srgb(x) for x in colors]), np.clip(t, 0, 1) * (len(colors) - 1)
    i = np.minimum(t.astype(int), len(colors) - 2)
    return c[i] * (1 - (t - i))[:, None] + c[i + 1] * (t - i)[:, None]


def puff(name, blobs, per, size, colors, flowers=None, flat=0.0, **kw):
    """พุ่มใบจากก้อนรี [(ศูนย์กลาง, รัศมี xyz)] · per = ใบต่อตารางเมตร · flowers = (สี, สัดส่วน, ขนาด)"""
    g, A, O, T = rng(), [], [], []
    zs = [c[2] + r[2] for c, r in blobs] + [c[2] - r[2] for c, r in blobs]
    lo, hi = min(zs), max(zs)
    for c, r in blobs:
        c, r = np.array(c, float), np.array(r, float)
        n = int(1.4 * per * 4 * math.pi * (r[0] * r[1] * r[2]) ** (2 / 3))
        d = unit(g.normal(size=(n, 3)))
        d = d[(d[:, 2] > -0.75) | (g.random(n) < 0.4)]
        lump = np.array([noise.noise(Vector(q * 2.1) + Vector(c)) for q in d]) * 0.34
        rad = (1 + lump) * (1 - np.abs(g.normal(size=len(d))) * 0.16)
        p = c + d * r * rad[:, None]
        deep = np.zeros(len(p))  # จุดที่จมในก้อนอื่น = ในร่ม ตัดทิ้งถ้าลึกมาก
        for c2, r2 in blobs:
            q = np.linalg.norm((p - np.array(c2)) / np.array(r2), axis=1)
            deep = np.maximum(deep, 1 - q)
        ok = deep < 0.42
        p, d, rad, lump = p[ok], d[ok], rad[ok], lump[ok]
        out = unit(d / r)
        A.append(p)
        O.append(out)
        T.append(0.36 * (p[:, 2] - lo) / (hi - lo) + 0.3 * (d[:, 2] * 0.5 + 0.5) + 0.5 * lump / 0.34 * 0.5 + 0.2 * (rad - 0.8) / 0.4 + g.normal(size=len(p)) * 0.09 + 0.06)
        ico(name + "_in", c, r * 0.8, mat("leaf_in_" + colors[0], colors[0], 0.9, vary=0.1), 3, 0.2)
    A, O, T = np.concatenate(A), np.concatenate(O), np.concatenate(T)
    leaves(name, A, O, size, ramp(T, colors), **kw)
    if flowers:
        for hexes, part, fs in flowers:
            pick = np.nonzero((T > 0.42) & (g.random(len(T)) < part))[0]
            blossoms(name + "_f", A[pick] + O[pick] * size * 0.5, O[pick], fs, hexes)


def blossoms(name, at, out, size, hexes, petals=5):
    """ดอกห้ากลีบเกสรเหลือง หันออกจากพุ่ม"""
    if not len(at):
        return
    g, V, F, C = rng(), [], [], []
    for p, o in zip(at, out):
        o = unit(o + g.normal(size=3) * 0.35 + np.array([0, -0.25, 0.3]))
        a = unit(np.cross(o, g.normal(size=3)))
        b, s, c = np.cross(o, a), size * g.uniform(0.75, 1.2), srgb(hexes[g.integers(len(hexes))]) * g.uniform(0.85, 1.1)
        for k in range(petals):
            t = 2 * math.pi * k / petals
            u, w = a * math.cos(t) + b * math.sin(t), -a * math.sin(t) + b * math.cos(t)
            i = len(V)
            V += [p, p + (u * 0.6 - w * 0.36 + o * 0.16) * s, p + (u + o * 0.2) * s, p + (u * 0.6 + w * 0.36 + o * 0.16) * s]
            F.append([i, i + 1, i + 2, i + 3])
            C += [c * 0.75, c, c * 1.05, c]
        i, y = len(V), srgb("#f2b830")
        V += [p + (a * math.cos(t) + b * math.sin(t)) * s * 0.2 + o * s * 0.14 for t in (0, math.pi / 2, math.pi, math.pi * 1.5)]
        F.append([i, i + 1, i + 2, i + 3])
        C += [y] * 4
    mesh(name, V, F, mat("petal", None, 0.5, vary=0, trans=0.3), C)


def blades(name, at, height, width, colors, lean=0.5, seg=3, dirs=None):
    """ใบหญ้าโค้งปลายแหลม"""
    g, n = rng(), len(at)
    a = g.uniform(0, 2 * math.pi, n) if dirs is None else dirs + g.normal(size=n) * 0.5
    d, w = np.c_[np.cos(a), np.sin(a), np.zeros(n)], np.c_[-np.sin(a), np.cos(a), np.zeros(n)]
    h = height * g.uniform(0.55, 1.25, n)
    le, wi = lean * g.uniform(0.3, 1.3, n), width * g.uniform(0.7, 1.3, n)
    V, C, t0 = [], [], g.random(n) * 0.45
    for k in range(seg + 1):
        t = k / seg
        c = at + d * (h * le * t * t)[:, None] + np.c_[np.zeros((n, 2)), h * (t - 0.25 * le * t * t)]
        ww = (wi * (1 - t) ** 0.7 * 0.5)[:, None] + 0.0008
        V += [c - w * ww, c + w * ww]
        C += [ramp(t0 + t * 0.55, colors)] * 2
    V, C = np.stack(V, 1).reshape(-1, 3), np.stack(C, 1).reshape(-1, 3)
    i = np.arange(n)[:, None] * (2 * seg + 2)
    F = np.concatenate([i + [2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2] for k in range(seg)])
    up = unit(np.repeat(d, 2 * seg + 2, 0) * 0.25 + np.array([0, 0, 1.0]))
    return mesh(name, V, F, mat("grass", None, 0.6, vary=0.0, trans=0.3), C, True, up)


def tube(name, pts, radii, material, sides=14, ribs=0.0, nrib=5, rough=0.06, cap=False, fade=12):
    """ท่อตามเส้น: ลำต้น กิ่ง ราก · ribs = สันพูพอนรอบโคน (จางตามความสูง)"""
    pts = [Vector(p) for p in pts]
    fine, rad = [], []
    for i in range(len(pts) - 1):  # Catmull-Rom ให้โค้งลื่น
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(8):
            t = k / 8
            fine.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
            rad.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    fine.append(pts[-1])
    rad.append(radii[-1])
    V, F, a = [], [], Vector((1.0, 0.12, 0.1))
    ph = R.random() * 9
    for i, (p, r) in enumerate(zip(fine, rad)):
        d = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized()
        a = a - d * a.dot(d)  # พาแกนเดิมไปตามเส้น ลายเปลือกจึงไม่บิด
        a = a.normalized() if a.length > 1e-3 else d.orthogonal().normalized()
        b = d.cross(a)
        low = max(0.0, 1 - i / fade)
        for k in range(sides):
            t = 2 * math.pi * k / sides
            q = 1 + ribs * low * max(0, math.cos(nrib * t + ph)) ** 2 + rough * 2 * noise.noise(Vector((math.cos(t) * 1.5 + ph, math.sin(t) * 1.5, i * 0.35)))
            V.append(p + (a * math.cos(t) + b * math.sin(t)) * r * q)
    for i in range(len(fine) - 1):
        for k in range(sides):
            j = (k + 1) % sides
            F.append([i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k])
    o = mesh(name, V, F, material, smooth=True)
    if cap:
        ico(name + "_c", fine[-1], (rad[-1],) * 3, material, 2, 0.05)
    return o


def ico(name, at, r, material, sub=4, lump=0.25, freq=1.4, flat=None, col=None):
    """ก้อนมนผิวเป็นลอน: หิน แกนพุ่ม · flat = ตัดให้แบนใต้ความสูงนี้"""
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    v, off = v.reshape(-1, 3), Vector((R.random() * 50, R.random() * 50, 0))
    k = np.array([1 + lump * (noise.noise(Vector(q) * freq + off) + 0.4 * noise.noise(Vector(q) * freq * 2.7 + off)) for q in v])
    v = np.array(at) + v * k[:, None] * np.array(r)
    if flat is not None:
        v[:, 2] = np.maximum(v[:, 2], flat)
    me.vertices.foreach_set("co", v.astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    if col is not None:
        a = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[np.tile(col, (len(v), 1)), np.ones(len(v))].astype(np.float32).ravel())
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


GRASS = ["#1c3a16", "#3d6a26", "#6c9a3a", "#a9c65a"]


def tuft(at, r, n, h=0.22, colors=GRASS, w=0.022, lean=0.6):
    g = rng()
    a, d = g.uniform(0, 2 * math.pi, n), r * np.sqrt(g.random(n))
    p = np.c_[at[0] + np.cos(a) * d, at[1] + np.sin(a) * d, np.full(n, at[2] if len(at) > 2 else 0.0)]
    blades("tuft", p, h, w, colors, lean, dirs=a)


# ---------- ต้นไม้ ----------
def bark(kind="brown"):
    c = {"brown": "#5e4530", "grey": "#7a6a58", "pale": "#94836c", "dead": "#6f6254"}[kind]
    return mat("bark_" + kind, c, 0.9, bump=1.0, scale=9, vary=0.45, stretch=(2.2, 2.2, 0.55))


def tree(trunk, r0, blobs, leaf, size, colors, wood="brown", ribs=0.6, roots=5, flowers=None, per=150, branch=0.32, grass=True, **kw):
    """ต้นไม้หนึ่งต้น: ลำต้นตามจุด trunk แล้วแตกกิ่งไปหาทุกก้อนใบ"""
    m, n = bark(wood), len(trunk)
    tube("trunk", trunk, [r0 * (1.5 if i == 0 else 1 - 0.62 * i / (n - 1)) for i in range(n)], m, 28, ribs)
    top = Vector(trunk[-1])
    for c, r in blobs:
        c = Vector(c)
        k = min(n - 1, max(1, int(n * 0.45 + R.random() * n * 0.45)))
        a = Vector(trunk[k])
        if a.z > c.z - 0.15:
            a = Vector(trunk[max(1, k - 1)])
        mid = a.lerp(c, 0.5) + Vector((R.uniform(-0.12, 0.12), R.uniform(-0.12, 0.12), -0.12 * (c - a).length))
        tube("branch", [a, mid, c, c + Vector((0, 0, r[2] * 0.4))], [r0 * branch * 1.5, r0 * branch, r0 * branch * 0.6, 0.02], m, 10)
    for i in range(roots):
        t = 2 * math.pi * (i + R.uniform(-0.25, 0.25)) / max(1, roots) + 0.4
        d, ln = Vector((math.cos(t), math.sin(t), 0)), r0 * R.uniform(2.4, 3.8)
        s = Vector((-d.y, d.x, 0)) * R.uniform(-0.3, 0.3) * ln
        tube(
            "root",
            [d * r0 * 0.5 + Vector((0, 0, r0 * 1.1)), d * r0 * 1.35 + Vector((0, 0, r0 * 0.3)), d * ln * 0.75 + s * 0.5, d * ln + s + Vector((0, 0, -0.06))],
            [r0 * 0.4, r0 * 0.36, r0 * 0.2, 0.02],
            m,
            10,
        )
    if colors:
        puff("crown", blobs, per, size, colors, flowers, **kw)
    if grass:
        for i in range(9):
            t = 2 * math.pi * i / 9 + R.random()
            tuft((math.cos(t) * r0 * 2.1, math.sin(t) * r0 * 2.1), r0 * 0.8, 26, 0.2)
    return top


def crown(center, spread, height, n, r, squash=0.72, seed_ring=0.55):
    """จัดก้อนใบเป็นทรงพุ่ม: ชั้นล่างกว้าง ชั้นบนแคบ มีช่องเงาระหว่างก้อน"""
    out, cx = [], Vector(center)
    for i in range(n):
        t = i / max(1, n - 1)
        a = i * 2.39996 + R.uniform(-0.3, 0.3)
        d = spread * math.sqrt(1 - t) * (seed_ring + 0.45 * R.random())
        q = r * R.uniform(0.82, 1.18) * (1 - 0.18 * t)
        out.append((tuple(cx + Vector((math.cos(a) * d, math.sin(a) * d, height * (t - 0.4) + R.uniform(-0.1, 0.1)))), (q, q, q * squash)))
    return out


LEAF = ["#12290f", "#27501c", "#4b7f2b", "#83ad3c", "#c2d563"]


def tree_small():  # ลั่นทมป่า: กิ่งแตกต่ำ ดอกขาวชมพูแกนเหลือง
    b = crown((0, 0, 2.55), 0.95, 1.1, 7, 0.68)
    tree(
        [(0, 0, -0.05), (0.05, 0, 0.5), (-0.06, 0, 1.1), (0.04, 0, 1.75), (0, 0, 2.3)],
        0.15,
        b,
        None,
        0.2,
        ["#17330f", "#2f5f22", "#5a8e34", "#93b84a", "#cddb78"],
        "pale",
        roots=4,
        flowers=[(["#ffd9e2", "#fff3e4", "#ffb7c9"], 0.055, 0.17)],
        per=210,
        width=0.42,
    )


def tree_medium():  # ตะเคียนพุ่มเป็นชั้น
    b = crown((0, 0, 3.9), 1.5, 2.7, 13, 0.74, 0.62)
    tree([(0, 0, -0.05), (-0.06, 0, 0.8), (0.08, 0, 1.7), (0, 0, 2.7), (0.05, 0, 3.8), (0, 0, 4.6)], 0.24, b, None, 0.19, LEAF, "brown", per=150)


def tree_large():  # ไทรใหญ่: รากอากาศห้อย พูพอน เถาดอกม่วงทอง
    b = crown((0, 0, 4.5), 2.15, 2.5, 19, 0.88, 0.66)
    tree(
        [(0, 0, -0.05), (0.1, 0, 0.8), (-0.12, 0, 1.7), (0.06, 0, 2.7), (0, 0, 3.8), (0, 0, 4.8)],
        0.4,
        b,
        None,
        0.2,
        ["#0f2712", "#1f4a22", "#3b7230", "#6d9c3a", "#b4c95a"],
        "grey",
        ribs=1.0,
        roots=8,
        per=150,
    )
    m = bark("grey")
    for i in range(15):  # รากอากาศ
        a = 2.4 * i
        d = 0.5 + 1.25 * R.random()
        x, y, z = math.cos(a) * d, math.sin(a) * d * 0.8, R.uniform(3.1, 3.7)
        end = R.uniform(0.0, 1.6) if i % 3 else -0.05
        tube("air", [(x * 0.8, y * 0.8, z), (x * 0.95, y, (z + end) / 2 + 0.3), (x, y, end)], [0.045, 0.028, 0.02 if end > 0 else 0.05], m, 7)


def tree_round():  # ปาริชาต: พุ่มกลมแน่น ดอกแดงส้ม
    b = crown((0, 0, 2.95), 1.35, 1.5, 11, 0.95, 0.76)
    tree(
        [(0, 0, -0.05), (0.06, 0, 0.6), (-0.05, 0, 1.3), (0, 0, 2.1), (0, 0, 3.0)],
        0.24,
        b,
        None,
        0.18,
        ["#1b3312", "#3a6420", "#688f2f", "#a0b344", "#d8cf62"],
        "brown",
        flowers=[(["#ff6a2b", "#e8431f", "#ff9440"], 0.10, 0.15)],
        per=150,
    )


def tree_dead():  # ไม้ยืนต้นตาย กิ่งบิด มีมอสกับเห็ด
    m = bark("dead")
    t = [(0, 0, -0.05), (0.12, 0, 0.8), (-0.1, 0, 1.7), (0.1, 0, 2.6), (-0.06, 0, 3.4)]
    tree(t, 0.26, [], None, 0, None, "dead", ribs=0.9, roots=6)
    for k, (x, y, z, s) in enumerate([(-1.35, -0.1, 3.5, 0.13), (1.4, 0.1, 3.9, 0.13), (-0.8, 0.3, 4.7, 0.11), (0.65, -0.2, 5.0, 0.11), (1.2, -0.3, 2.6, 0.09), (-1.1, 0.2, 2.35, 0.08)]):
        a = Vector(t[(2, 3, 4, 4, 2, 2)[k]])
        e = Vector((x, y, z))
        mid = a.lerp(e, 0.5) + Vector((0.1 * (-1) ** k, 0, -0.22))
        tube("limb", [a, mid, e.lerp(mid, 0.25), e], [s, s * 0.75, s * 0.45, 0.015], m, 10)
        for j in range(3):
            q = mid.lerp(e, 0.25 + 0.28 * j)
            tube("twig", [q, q + Vector((R.uniform(-0.3, 0.3), 0, 0.22)), q + Vector((R.uniform(-0.55, 0.55), R.uniform(-0.2, 0.2), R.uniform(0.35, 0.7)))], [s * 0.35, s * 0.22, 0.008], m, 7)
    for i in range(6):
        a = -1.6 + i * 0.5
        moss = np.array([[math.cos(a) * 0.27, math.sin(a) * 0.27, 0.25 + 0.2 * (i % 3)]])
        puff("moss", [(tuple(moss[0]), (0.14, 0.14, 0.2))], 900, 0.05, ["#22380f", "#4c6b22", "#8a9c3c"])


# ---------- หิน พุ่ม ดอกไม้ ----------
def stone_mat(name="stone", top="#56682f", lo=1.3, hi=1.62):
    """หิน + ของที่เกาะหน้าบน (ตะไคร่ หิมะ)"""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = mat(name, "#847c70", 0.9, bump=1.0, scale=3.2, vary=0.4)
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bs = N["Principled BSDF"]
    base = bs.inputs["Base Color"].links[0].from_socket
    geo, sep, rg, mx, nz, ad = (N.new("ShaderNode" + x) for x in ("NewGeometry", "SeparateXYZ", "MapRange", "Mix", "TexNoise", "Math"))
    mx.data_type = "RGBA"
    nz.inputs["Scale"].default_value = 5
    L.new(geo.outputs["Normal"], sep.inputs[0])
    L.new(sep.outputs[2], ad.inputs[0])
    L.new(nz.outputs[0], ad.inputs[1])
    L.new(ad.outputs[0], rg.inputs[0])
    rg.inputs[1].default_value, rg.inputs[2].default_value = lo, hi
    L.new(rg.outputs[0], mx.inputs[0])
    L.new(base, mx.inputs[6])
    mx.inputs[7].default_value = (*srgb(top), 1)
    L.new(mx.outputs[2], bs.inputs["Base Color"])
    return m


def settle(h=0.1):
    """โคนจางหายลงพื้นแทนขอบแข็ง: ทุกวัสดุโปร่งขึ้นเมื่อเข้าใกล้พื้น (ขอบขาดตามนอยส์) เห็นพื้นจริงของเกมลอดขึ้นมา · เรียกท้ายฟังก์ชันของชิ้นที่มีฐาน"""
    for m in bpy.data.materials:
        if not m.node_tree or "Material Output" not in m.node_tree.nodes:
            continue
        N, L = m.node_tree.nodes, m.node_tree.links
        surf = N["Material Output"].inputs[0]
        if not surf.links:
            continue
        old = surf.links[0].from_socket
        geo, sep, nz, ad, rg, tr, mx = (N.new("ShaderNode" + x) for x in ("NewGeometry", "SeparateXYZ", "TexNoise", "Math", "MapRange", "BsdfTransparent", "MixShader"))
        nz.inputs["Scale"].default_value = 0.9 / h
        ad.operation, ad.inputs[2].default_value = "MULTIPLY_ADD", 0
        L.new(geo.outputs["Position"], sep.inputs[0])
        L.new(geo.outputs["Position"], nz.inputs["Vector"])
        L.new(nz.outputs[0], ad.inputs[0])
        ad.inputs[1].default_value = -1.6 * h
        L.new(sep.outputs[2], ad.inputs[2])
        L.new(ad.outputs[0], rg.inputs[0])
        rg.interpolation_type = "SMOOTHSTEP"
        rg.inputs[1].default_value, rg.inputs[2].default_value = -0.8 * h, 0.4 * h
        L.new(rg.outputs[0], mx.inputs[0])
        L.new(tr.outputs[0], mx.inputs[1])
        L.new(old, mx.inputs[2])
        L.new(mx.outputs[0], surf)


def rock(x, y, r, h, m=None):
    o = ico("rock", (x, y, h * 0.35), (r, r * 0.85, h), m or stone_mat(), 5, 0.38, 1.25)
    d = o.modifiers.new("facet", "DECIMATE")  # ผิวเป็นเหลี่ยมใหญ่แบบหินแตก
    d.ratio = 0.035
    o.data.polygons.foreach_set("use_smooth", np.zeros(len(o.data.polygons), bool))
    b = o.modifiers.new("edge", "BEVEL")
    b.width, b.segments, b.limit_method = r * 0.07, 3, "NONE"
    s = o.modifiers.new("ws", "WEIGHTED_NORMAL")
    s.keep_sharp = False
    return o


def rock_a():
    rock(0, 0, 0.42, 0.42)
    rock(0.46, -0.12, 0.2, 0.18)
    tuft((-0.36, -0.2), 0.16, 34)
    tuft((0.2, -0.36), 0.14, 26, 0.16)


def rock_b():
    rock(0, 0, 0.26, 0.2)
    rock(-0.3, 0.1, 0.17, 0.13)
    rock(0.24, -0.16, 0.12, 0.1)
    tuft((0.1, 0.18), 0.14, 22, 0.18)


def rock_c():
    rock(0.05, 0.1, 0.5, 0.75)
    rock(-0.48, -0.08, 0.3, 0.32)
    rock(0.5, -0.2, 0.22, 0.2)
    tuft((-0.1, -0.36), 0.2, 40, 0.24)
    tuft((0.62, 0.02), 0.14, 24)


def bush_a():
    puff("bush", [((0, 0.05, 0.36), (0.5, 0.42, 0.4)), ((-0.42, -0.02, 0.24), (0.34, 0.3, 0.28)), ((0.42, -0.05, 0.26), (0.36, 0.3, 0.3))], 330, 0.12, LEAF)
    tuft((0, -0.3), 0.42, 40, 0.16)


def bush_b():  # เข็มป่า ดอกแดง
    puff(
        "bush",
        [((0, 0, 0.4), (0.46, 0.4, 0.42)), ((0.38, -0.08, 0.26), (0.3, 0.28, 0.28)), ((-0.36, -0.1, 0.24), (0.28, 0.26, 0.25))],
        330,
        0.11,
        ["#152b10", "#2e5a20", "#578a30", "#91b246"],
        flowers=[(["#ff5a4a", "#ff8a5c", "#f23d55"], 0.09, 0.085)],
    )
    tuft((0, -0.28), 0.4, 36, 0.16)


def fern():
    g = rng()
    for i in range(13):
        a, ln = 2 * math.pi * i / 13 + g.normal() * 0.12, g.uniform(0.5, 0.75)
        d, w = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        t = np.repeat(np.linspace(0.12, 1, 22), 2)
        sg = np.tile([-1.0, 1.0], 22)
        spine = d * (ln * t)[:, None] + np.c_[np.zeros((44, 2)), 0.5 * ln * np.sin(t * 2.5)]
        size, out = 0.2 * np.sin(np.pi * np.clip(t * 0.93 + 0.05, 0, 1)) + 0.015, unit(w * sg[:, None] + d * 0.45)
        tip = spine + out * size[:, None] + np.array([0, 0, -0.03])
        V = np.stack([spine - d * 0.014, tip, spine + d * 0.022], 1).reshape(-1, 3)
        C = np.repeat(ramp(t * 0.6 + g.random() * 0.4, ["#1d4a1a", "#3f7a2a", "#7cab3e", "#b5d160"]), 3, 0)
        mesh("fern", V, np.arange(132).reshape(-1, 3), mat("leaf", None, 0.5, vary=0.0, trans=0.35), C)


def flower(hexes, n, r, h, size):
    g = rng()
    a, d = g.uniform(0, 2 * math.pi, n), r * np.sqrt(g.random(n))
    p = np.c_[np.cos(a) * d, np.sin(a) * d, np.zeros(n)]
    hh = h * g.uniform(0.7, 1.2, n)
    top = p + np.c_[np.cos(a) * d * 0.3, np.sin(a) * d * 0.3, hh]
    for q, t in zip(p, top):
        tube("stem", [q, (q + t) / 2, t], [0.009, 0.007, 0.006], mat("stem", "#4b7a2a", 0.6, vary=0), 5, rough=0)
    blossoms("bloom", top, np.tile([0, -0.35, 1.0], (n, 1)), size, hexes)
    tuft((0, 0), r * 1.1, 46, h * 0.75)
    m = g.integers(0, n, 30)
    leaves("fl", p[m] + np.c_[np.zeros((30, 2)), g.uniform(0, h * 0.4, 30)], unit(g.normal(size=(30, 3)) + [0, 0, 0.6]), 0.1, ramp(g.random(30), ["#2c5a1e", "#6c9a38"]))


def flower_a():
    flower(["#ffcf3d", "#ffe27a", "#ffb52e"], 10, 0.26, 0.24, 0.07)


def flower_b():
    flower(["#ff8fb8", "#ffc2d6", "#f0609a"], 9, 0.24, 0.27, 0.075)


def flower_c():
    flower(["#a98bff", "#d3c2ff", "#7d63e8"], 11, 0.26, 0.26, 0.065)


def grass_a():
    tuft((0, 0), 0.24, 90, 0.3)


def grass_b():
    tuft((0, 0), 0.34, 80, 0.2)
    tuft((0.2, 0.05), 0.12, 34, 0.36, ["#3a5a20", "#7d9a3c", "#c9c069", "#e6d58a"])


# ---------- บ่อน้ำ ----------
def pond():
    """บ่อกลางป่า: ขอบดินลาดลงน้ำ หินรอบขอบ บัว กก · วงน้ำกว้าง ~5.2 x 4.9 ม."""
    ax, ay, seg = 2.75, 2.55, 96

    def edge(t):
        v = Vector((math.cos(t) * 1.3, math.sin(t) * 1.3, 3.3))
        return 1 + 0.16 * noise.noise(v) + 0.07 * noise.noise(v * 2.4)

    rings = [(1.24, 0.0), (1.13, 0.05), (1.05, 0.03), (0.99, -0.09), (0.9, -0.24), (0.6, -0.6), (0.0, -0.85)]
    cols = ["#3f5a24", "#4a5a28", "#6b5433", "#5a4329", "#3f3420", "#1b2a22", "#101c1a"]
    V, F, C = [], [], []
    for (q, z), c in zip(rings, cols):
        for k in range(seg):
            t = 2 * math.pi * k / seg
            e = edge(t) * q
            V.append((math.cos(t) * ax * e, math.sin(t) * ay * e, z + 0.03 * noise.noise(Vector((math.cos(t) * 5, math.sin(t) * 5, q * 9)))))
            C.append(srgb(c))
    for i in range(len(rings) - 1):
        for k in range(seg):
            j = (k + 1) % seg
            F.append([i * seg + k, i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k])
    bank = mesh("bank", V, F, mat("mud", None, 0.8, bump=0.7, scale=7, vary=0.35), C, True)
    bank.data.flip_normals()
    w = bpy.data.materials.new("water")
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes, nt.links
    bs = N["Principled BSDF"]
    bs.inputs["Roughness"].default_value = 0.06
    bs.inputs["IOR"].default_value = 1.33
    tc, ln, rp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeVectorMath"), N.new("ShaderNodeValToRGB")
    ln.operation = "LENGTH"
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / ax, 1 / ay, 0)
    L.new(tc.outputs["Object"], mp.inputs[0])
    L.new(mp.outputs[0], ln.inputs[0])
    L.new(ln.outputs["Value"], rp.inputs[0])
    el = rp.color_ramp.elements
    el[0].position, el[0].color = 0.15, (*srgb("#0f4c55"), 1)
    el[1].position, el[1].color = 1.0, (*srgb("#4f8f78"), 1)
    el.new(0.72).color = (*srgb("#1f6f72"), 1)
    L.new(rp.outputs[0], bs.inputs["Base Color"])
    nz, bp = N.new("ShaderNodeTexNoise"), N.new("ShaderNodeBump")
    nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value = 3.2, 3
    bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = 0.22, 0.06
    L.new(nz.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs[0], bs.inputs["Normal"])
    tr, mx, lp = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader"), N.new("ShaderNodeMapRange")
    lp.inputs[1].default_value, lp.inputs[2].default_value, lp.inputs[3].default_value, lp.inputs[4].default_value = 0.82, 1.02, 0.97, 0.45
    L.new(ln.outputs["Value"], lp.inputs[0])
    L.new(lp.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(bs.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N["Material Output"].inputs[0])
    VV = [(math.cos(2 * math.pi * k / seg) * ax * 1.04 * edge(2 * math.pi * k / seg), math.sin(2 * math.pi * k / seg) * ay * 1.04 * edge(2 * math.pi * k / seg), -0.07) for k in range(seg)]
    mesh("water", VV, [list(range(seg))], w)
    for i in range(30):  # หินรอบขอบ เว้นช่องหน้าบ่อ
        t = 2 * math.pi * (i + R.uniform(-0.3, 0.3)) / 30
        if R.random() < 0.3:
            continue
        e, r = edge(t) * R.uniform(1.0, 1.09), R.uniform(0.1, 0.3)
        rock(math.cos(t) * ax * e, math.sin(t) * ay * e, r, r * R.uniform(0.5, 0.8))
    for i in range(110):  # หญ้าขอบบ่อ กลืนกับพื้น
        t = 2 * math.pi * i / 110 + R.random() * 0.05
        e = edge(t) * R.uniform(1.08, 1.27)
        tuft((math.cos(t) * ax * e, math.sin(t) * ay * e), 0.17, 30, R.uniform(0.12, 0.24))
    for x, y, n in ((-2.1, 1.35, 34), (1.75, 1.75, 40), (2.5, 0.5, 18), (-2.6, 0.3, 14)):  # กกหลังบ่อ
        g = rng()
        p = np.c_[x + g.normal(size=n) * 0.2, y + g.normal(size=n) * 0.14, np.full(n, -0.1)]
        blades("reed", p, 0.85, 0.035, ["#24451c", "#4b7428", "#8aa644", "#c0c468"], 0.22, 4)
        for q in p[:: max(1, n // 6)]:
            tube("cat", [q, q + [0.02, 0, 0.5], q + [0.04, 0, 0.8]], [0.008, 0.008, 0.007], mat("stem", "#4b7a2a", 0.6, vary=0), 5, rough=0)
            tube("cat", [q + [0.04, 0, 0.78], q + [0.045, 0, 0.98]], [0.026, 0.024], mat("cattail", "#5b3a1e", 0.9), 7, rough=0, cap=True)
    for x, y, r in ((-1.2, 0.55, 0.3), (-0.75, 0.2, 0.24), (-1.5, 0.05, 0.22), (1.0, -0.75, 0.3), (1.45, -0.4, 0.24), (0.6, -1.05, 0.2), (0.35, 1.1, 0.22), (-0.2, -1.2, 0.17), (1.6, 0.35, 0.18)):
        a0, V, C = R.random() * 6, [(x, y, -0.05)], [srgb("#6fa04a")]
        for k in range(19):
            a = a0 + 0.25 + k / 18 * (2 * math.pi - 0.5)
            V.append((x + math.cos(a) * r, y + math.sin(a) * r, -0.045 + 0.012 * math.sin(k * 2.1)))
            C.append(srgb("#3c7434") * R.uniform(0.85, 1.25))
        mesh("pad", V, [[0, k, k + 1] for k in range(1, 19)], mat("pad", None, 0.35, vary=0.12), C, True)
    for x, y, s in ((-1.02, 0.42, 0.2), (1.22, -0.62, 0.22), (0.42, 1.0, 0.16)):  # ดอกบัวชมพู สองชั้น
        for tilt, sc in ((0.45, 1.0), (0.95, 0.75)):
            o = unit(np.array([[0, 0, 1.0]]))
            V, F, C = [], [], []
            for k in range(8):
                a = 2 * math.pi * k / 8 + tilt
                u, w2 = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
                p, q, i = np.array([x, y, -0.02]), s * sc, len(V)
                V += [p, p + (u * 0.55 - w2 * 0.24 + o[0] * tilt * 0.55) * q, p + (u + o[0] * tilt * 1.2) * q, p + (u * 0.55 + w2 * 0.24 + o[0] * tilt * 0.55) * q]
                F.append([i, i + 1, i + 2, i + 3])
                C += [srgb("#fff0f2"), srgb("#ffb9cf"), srgb("#f2689a"), srgb("#ffb9cf")]
            mesh("lotus", V, F, mat("petal", None, 0.5, vary=0, trans=0.3), C)
        ico("lotus_c", (x, y, 0.03), (0.035, 0.035, 0.03), mat("lotus_c", "#f2c13a", 0.6), 2, 0)


# ---------- เรือนไทย ----------
def bx(name, c, s, material, rot=None, bevel=0.012):
    """กล่องไม้ลบมุม: ศูนย์กลาง ขนาดเต็ม"""
    V = [(x * s[0] / 2, y * s[1] / 2, z * s[2] / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    F = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    o = mesh(name, V, F, material)
    o.matrix_world = Matrix.Translation(c) @ (rot.to_matrix().to_4x4() if hasattr(rot, "to_matrix") else rot or Matrix())
    if bevel:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments = min(bevel, min(s) * 0.3), 2
    return o


def beam(a, b, w, material, h=None):
    a, b = Vector(a), Vector(b)
    return bx("beam", (a + b) / 2, (w, h or w, (b - a).length), material, (b - a).to_track_quat("Z", "Y"))


def wood(kind):
    c = {"teak": "#8a5130", "dark": "#5a3420", "panel": "#a5683c", "old": "#7a5a40", "gold": "#c8912f"}[kind]
    return mat("wood_" + kind, c, 0.65, bump=0.5, scale=5, vary=0.32, stretch=(3, 3, 0.7), metal=0.35 if kind == "gold" else 0)


def house(ln=3.3, dp=2.5, stilt=1.15, wall=1.55, roof=1.95, tiles=("#7c2f1c", "#a8472a", "#c8683c"), porch=1.0, stairs=0.55, jar=True, flip=False, walls=True):
    """เรือนไทยหลังเดียวใต้ถุนสูง: ฝาปะกนสอบเข้า หลังคาจั่วโค้ง ป้านลมตัวเหงา ชานหน้ากับบันได · ln = ยาวตามสันหลังคา · walls=False = โถงโล่ง"""
    teak, dark, panel, old, gold = (wood(k) for k in ("teak", "dark", "panel", "old", "gold"))
    hx, hy, z0, z1 = ln / 2, dp / 2, stilt, stilt + wall
    ta = 0.06  # ฝาสอบ

    def at(x, y, z):
        k = 1 - ta * max(0, z - z0) / wall
        return Vector((x * k, y * k, z))

    for x in (-hx, 0, hx):  # เสาเรือนบนตีนหิน
        for y in (-hy, hy):
            beam((x * 1.03, y * 1.03, 0), at(x, y, z1), 0.15, dark)
            ico("foot", (x * 1.03, y * 1.03, 0.04), (0.17, 0.17, 0.1), stone_mat(), 3, 0.15)
    for y in (-hy, hy):
        beam((-hx - 0.2, y, z0 - 0.12), (hx + 0.2, y, z0 - 0.12), 0.12, dark, 0.18)
    for x in (-hx, 0, hx):
        beam((x, -hy - 0.2, z0 - 0.26), (x, hy + 0.2, z0 - 0.26), 0.1, dark, 0.14)
    bx("floor", (0, 0, z0 - 0.02), (ln + 0.26, dp + 0.26, 0.08), teak)
    V = [at(x, y, z) for z in (z0, z1) for x, y in ((-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy))]
    if walls:
        mesh("wall", V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], panel)

    def frame(p, q, cols, rows, holes=()):
        """ฝาปะกน: ไม้ตั้งไม้นอนนูนจากฝา · holes = (ช่องเริ่ม, ช่องจบ, แถวเริ่ม, แถวจบ, ชนิด)"""
        n = Vector((q[1] - p[1], p[0] - q[0], 0)).normalized() * 0.025
        P = lambda u, v: at(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, z0 + wall * v) + n
        inside = lambda u, v: any(a / cols < u < b / cols and c / rows < v < d / rows for a, b, c, d, _ in holes)
        for i in range(cols + 1):
            for j in range(rows):
                if not inside(i / cols, (j + 0.5) / rows):
                    beam(P(i / cols, j / rows), P(i / cols, (j + 1) / rows), 0.055, teak)
        for j in range(rows + 1):
            for i in range(cols):
                if not inside((i + 0.5) / cols, j / rows):
                    beam(P(i / cols, j / rows), P((i + 1) / cols, j / rows), 0.05, teak)
        for a, b, c, d, kind in holes:
            u0, u1, v0, v1 = a / cols, b / cols, c / rows, d / rows
            mesh(
                "dark",
                [P(u0, v0) - n * 0.5, P(u1, v0) - n * 0.5, P(u1, v1) - n * 0.5, P(u0, v1) - n * 0.5],
                [[0, 1, 2, 3]],
                mat("room", "#2a160c", 0.9, vary=0) if kind == "door" else mat("glow", "#ffb457", 0.9, vary=0.3, emit=0.9),
            )
            for s, e in (((u0, v0), (u0, v1)), ((u1, v0), (u1, v1)), ((u0, v0), (u1, v0)), ((u0, v1), (u1, v1))):
                beam(P(*s) + n * 0.8, P(*e) + n * 0.8, 0.085, dark)
            if kind == "win":  # บานเปิดออกสองข้าง + ลูกกรงเตี้ย
                for u, sg in ((u0, -1), (u1, 1)):
                    k = P(u, v0)
                    t, w = P(u, v1), (P(u1, v0) - P(u0, v0)) * 0.42
                    out = w * 0.75 * sg + n.normalized() * w.length * 0.62
                    mesh("shut", [k + n, k + n + out, t + n + out, t + n], [[0, 1, 2, 3]], teak).modifiers.new("s", "SOLIDIFY").thickness = 0.04
                for i in range(1, 6):
                    u = u0 + (u1 - u0) * i / 6
                    beam(P(u, v0), P(u, v0 + (v1 - v0) * 0.4), 0.03, gold)
                beam(P(u0, v0 + (v1 - v0) * 0.4), P(u1, v0 + (v1 - v0) * 0.4), 0.04, gold)

    if walls:
        frame((-hx, -hy), (hx, -hy), 10, 4, [(4, 6, 0, 3.4, "door"), (1, 3, 1, 3, "win"), (7, 9, 1, 3, "win")])
        frame((-hx, hy), (-hx, -hy), 7, 4, [(2.5, 4.5, 1, 3, "win")])
        frame((hx, -hy), (hx, hy), 7, 4)

    # หลังคา: ชันที่สัน อ่อนที่ชาย
    ov, ey = 0.42, hy + 0.5

    def slope(t):  # t 0 = สัน 1 = ชายคา → (ระยะจากสัน, สูง)
        return ey * (0.72 * t + 0.28 * t * t), z1 + roof - 0.1 - (roof + 0.28) * (1.22 * t - 0.22 * t * t)

    g, rows, V, F, C = rng(), 17, [], [], []
    cols = [srgb(c) for c in tiles]
    for sg in (-1, 1):
        for i in range(rows):
            (ya, za), (yb, zb) = slope(i / rows), slope(min(1.02, (i + 1.35) / rows))
            n = int((ln + 2 * ov) / 0.15)
            for k in range(n):
                x = -hx - ov + (k + 0.5 + 0.5 * (i % 2)) * (ln + 2 * ov) / (n + 0.5)
                w, j, e = 0.069, len(V), g.uniform(0, 0.014)
                c = cols[g.integers(len(cols))] * g.uniform(0.8, 1.15) * (0.8 + 0.25 * i / rows)
                if g.random() < 0.05:
                    c = c * 0.55 + srgb("#5c6b2c") * 0.45
                V += [
                    (x - w, sg * ya, za),
                    (x + w, sg * ya, za),
                    (x + w, sg * yb, zb + 0.045 + e),
                    (x, sg * (yb + 0.035), zb + 0.02 + e),
                    (x - w, sg * yb, zb + 0.045 + e),
                    (x - w, sg * yb, zb),
                    (x, sg * (yb + 0.035), zb - 0.025),
                    (x + w, sg * yb, zb),
                ]
                F += [[j, j + 1, j + 2], [j, j + 2, j + 3], [j, j + 3, j + 4], [j + 4, j + 3, j + 6], [j + 4, j + 6, j + 5], [j + 3, j + 2, j + 7], [j + 3, j + 7, j + 6]]
                C += [c] * 8
    mesh("tiles", V, F, mat("tile", None, 0.75, bump=0.3, scale=14, vary=0.2), C)
    st = [slope(t) for t in np.linspace(0, 1.0, 9)]
    for sg in (-1, 1):  # แผ่นรองใต้กระเบื้อง
        V = [(x, sg * y, z - 0.03) for y, z in st for x in (-hx - ov, hx + ov)]
        mesh("deck", V, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(8)], dark)
    bx("ridge", (0, 0, z1 + roof - 0.06), (ln + 2 * ov + 0.05, 0.16, 0.12), mat("ridge", tiles[0], 0.8, vary=0.2))
    for ex in (-1, 1):
        x = ex * (hx + ov + 0.04)
        for sg in (-1, 1):  # ป้านลมโค้งจบด้วยตัวเหงา
            pts = [Vector((x, sg * y, z + 0.05)) for y, z in st]
            for a, b in pairwise(pts):
                beam(a, b + (b - a) * 0.1, 0.07, teak, 0.2)
            e = pts[-1]
            for (a, za, wa), (b, zb, wb) in zip(
                ((0, 0, 0.2), (0.16, -0.05, 0.18), (0.3, 0.04, 0.14), (0.37, 0.2, 0.09)), ((0.16, -0.05, 0.18), (0.3, 0.04, 0.14), (0.37, 0.2, 0.09), (0.36, 0.36, 0.03))
            ):
                beam((x, e.y + sg * a, e.z + za), (x, e.y + sg * b, e.z + zb), 0.07, teak, wa)
        beam((x, 0, z1 + roof - 0.12), (x, 0, z1 + roof + 0.42), 0.06, gold, 0.07)
        gx, inner = ex * (hx * (1 - ta) + 0.02), [slope(t) for t in (0.04, 0.35, 0.7, 0.92)]
        top = [(gx, -y * 0.93, z - 0.05) for y, z in inner[::-1]] + [(gx, y * 0.93, z - 0.05) for y, z in inner]
        o = mesh("gable", top, [list(range(len(top)))], panel)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.03
        zb = z1 + 0.08
        for k in range(9):  # หน้าจั่วรูปพระอาทิตย์
            a = math.pi * (k + 0.5) / 9
            ln2 = 0.95 if 2 < k < 6 else 0.8
            beam((gx + ex * 0.03, 0, zb), (gx + ex * 0.03, math.cos(a) * ln2 * 1.05, zb + math.sin(a) * ln2), 0.04, teak)
        ico("sun", (gx + ex * 0.03, 0, zb), (0.05, 0.2, 0.2), gold, 3, 0)
        beam((gx + ex * 0.02, -hy - 0.1, z1 + 0.03), (gx + ex * 0.02, hy + 0.1, z1 + 0.03), 0.09, dark, 0.14)

    # ชานหน้า ราว บันได
    if porch:
        y0, y1, pz = -hy - 0.13, -hy - 0.13 - porch, z0 - 0.12
        n = 9
        for i in range(n):
            bx("plank", (0, y0 + (y1 - y0) * (i + 0.5) / n, pz), (ln + 0.2, porch / n - 0.012, 0.05), old)
        for x in (-hx, -0.42, 0.42, hx):
            beam((x, y1 + 0.06, 0), (x, y1 + 0.06, pz + 0.55), 0.09, dark)
            ico("knob", (x, y1 + 0.06, pz + 0.6), (0.06, 0.06, 0.08), gold, 2, 0)
        for a, b in ((-hx, -0.42), (0.42, hx)):
            for z in (0.48, 0.12):
                beam((a, y1 + 0.06, pz + z), (b, y1 + 0.06, pz + z), 0.05, teak)
            for i in range(1, 9):
                x = a + (b - a) * i / 9
                beam((x, y1 + 0.06, pz + 0.12), (x, y1 + 0.06, pz + 0.48), 0.03, teak)
        for x in (-hx, hx):
            for z in (0.48, 0.12):
                beam((x, y1 + 0.06, pz + z), (x, y0, pz + z), 0.05, teak)
            for i in range(1, 5):
                y = y1 + 0.06 + (y0 - y1) * i / 5
                beam((x, y, pz + 0.12), (x, y, pz + 0.48), 0.03, teak)
        st_n = 5
        for i in range(st_n):
            t = (i + 0.5) / st_n
            bx("step", (0, y1 - stairs * (1 - t), pz * t), (0.72, 0.17, 0.045), old)
        for x in (-0.37, 0.37):
            beam((x, y1 - stairs, 0), (x, y1, pz), 0.06, dark, 0.12)
        for x in (-0.9, 0.9):  # โคมแขวนชายคา
            y, z = -ey + 0.1, slope(0.97)[1] - 0.1
            beam((x, y, z), (x, y, z - 0.18), 0.012, dark)
            ico("lamp", (x, y, z - 0.29), (0.085, 0.085, 0.12), mat("lamp", "#ffb347", 0.6, vary=0, emit=2.2), 3, 0)
            for q in (-0.41, -0.18):
                bx("cap", (x, y, z + q), (0.1, 0.1, 0.03), gold)
    if jar:
        clay = mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25)
        for x, y, s in ((hx + 0.15, -hy - 0.45, 1.0), (hx + 0.52, -hy - 0.15, 0.75)):
            tube("jar", [(x, y, 0), (x, y, 0.16 * s), (x, y, 0.36 * s), (x, y, 0.5 * s), (x, y, 0.56 * s)], [0.15 * s, 0.25 * s, 0.27 * s, 0.16 * s, 0.19 * s], clay, 24, rough=0)
            ico("jar_w", (x, y, 0.55 * s), (0.15 * s, 0.15 * s, 0.01), mat("jar_w", "#27434a", 0.1, vary=0), 3, 0)
        for x, y in ((-hx - 0.25, -hy - 0.5), (-hx - 0.1, -hy - 0.85)):
            tube("pot", [(x, y, 0), (x, y, 0.2)], [0.1, 0.15], clay, 16, rough=0)
            puff("pot_l", [((x, y, 0.38), (0.2, 0.2, 0.2))], 500, 0.09, LEAF, [(["#ff7fb0", "#ffd0de"], 0.12, 0.07)])
    for i in range(26):
        a = R.random() * 6.283
        tuft((math.cos(a) * (hx + 0.25), math.sin(a) * (hy + 0.25)), 0.14, 22, 0.2)
    turn = Matrix.Rotation(math.radians(45), 4, "Z")
    if flip:
        turn = Matrix.Rotation(math.radians(-45), 4, "Z")
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.matrix_world = turn @ o.matrix_world


def house1():
    house()


def home1():  # เรือนใหญ่หันอีกด้าน กระเบื้องเขียวหม่น
    house(ln=3.7, dp=2.6, roof=2.05, tiles=("#34452c", "#4c6138", "#6b7c46"), flip=True)


def home5():  # เรือนหลังเล็ก ไม่มีชาน
    house(ln=2.9, dp=2.3, stilt=0.7, wall=1.5, roof=1.75, tiles=("#6b3a1c", "#91552a", "#b57a3f"), porch=0)


def blacksmith():  # โรงตีเหล็ก: เรือนเตี้ยหลังคาเข้ม ทั่ง เตา ชั้นวางดาบ
    house(ln=3.5, dp=2.5, stilt=0.35, wall=1.6, roof=1.8, tiles=("#3a3431", "#544a44", "#71635a"), porch=0, jar=False, flip=True)
    iron = mat("iron", "#4a4d52", 0.35, vary=0.2, metal=0.8)
    q = Matrix.Rotation(math.radians(-45), 4, "Z")
    p = lambda x, y, z: q @ Vector((x, y, z))
    ico("block", p(-0.4, -2.0, 0.18), (0.2, 0.2, 0.22), wood("dark"), 3, 0.05)
    bx("anvil", p(-0.4, -2.0, 0.47), (0.46, 0.17, 0.12), iron, q)
    bx("anvil", p(-0.4, -2.0, 0.39), (0.2, 0.13, 0.12), iron, q)
    for i in range(12):
        a = 2 * math.pi * i / 12
        rock(*p(0.65 + 0.36 * math.cos(a), -1.95 + 0.36 * math.sin(a), 0)[:2], 0.13, 0.22)
    ico("ember", p(0.65, -1.95, 0.1), (0.3, 0.3, 0.12), mat("ember", "#ff8a14", 0.9, vary=0.5, scale=14, emit=1.0), 4, 0.4, 4)
    for x in (-1.5, -0.95):
        beam(p(x, -1.55, 0), p(x, -1.55, 0.95), 0.06, wood("dark"))
    for z in (0.35, 0.85):
        beam(p(-1.55, -1.55, z), p(-0.9, -1.55, z), 0.05, wood("teak"))
    for i in range(4):
        x = -1.45 + i * 0.15
        beam(p(x, -1.68, 0.1), p(x, -1.6, 0.98), 0.02, iron, 0.055)
        beam(p(x, -1.6, 0.98), p(x, -1.58, 1.16), 0.035, wood("gold"))


def masonry(kind):
    c = {"laterite": "#a06a48", "sand": "#b39a78", "cap": "#7d8a86"}[kind]
    return mat("stone_" + kind, c, 0.9, bump=0.8, scale=4, vary=0.35)


def courses(hw, z, h, k, m, taper=0.0, notch=0.14):
    """ผนังก่อหินย่อมุมไม้สิบสอง: k ชั้น แต่ละชั้นเหลื่อมกันเล็กน้อย"""
    for i in range(k):
        w = hw * (1 - taper * i / max(1, k)) + R.uniform(-0.012, 0.012)
        zz, hh = z + h * (i + 0.5) / k, h / k - 0.012
        bx("course", (0, 0, zz), (2 * w, 2 * w * (1 - 2 * notch), hh), m, bevel=0.03)
        bx("course", (0, 0, zz), (2 * w * (1 - 2 * notch), 2 * w, hh), m, bevel=0.03)
        bx("course", (0, 0, zz), (2 * w * (1 - notch), 2 * w * (1 - notch), hh), m, bevel=0.03)


def castle():
    """ปราสาทหินศิลาแลง ยอดปรางค์ ประตูด้านซ้ายล่าง (จุดโคน = จุดยึดเดิมของเกม ตัวปราสาทอยู่ลึกเข้าไป)"""
    lat, sand, cap, gold = masonry("laterite"), masonry("sand"), masonry("cap"), wood("gold")
    courses(2.75, 0, 0.5, 2, lat)
    courses(2.5, 0.5, 0.3, 1, sand)
    courses(2.1, 0.8, 2.3, 7, lat)
    courses(2.3, 3.1, 0.32, 2, sand)
    z, w = 3.42, 1.75
    for i in range(6):  # ชั้นเชิงบาตรของปรางค์
        h = 0.72 - i * 0.055
        courses(w, z, h * 0.68, 2, lat if i % 2 == 0 else sand, 0.03)
        courses(w * 1.08, z + h * 0.68, h * 0.3, 1, sand)
        for sx in (-1, 1):  # กลีบขนุนมุมและกลางด้าน
            for sy in (-1, 0, 1):
                for x, y in ((sx * w * 0.93, sy * w * 0.8), (sy * w * 0.8, sx * w * 0.93)):
                    tube("petal", [(x, y, z + h * 0.9), (x * 1.0, y * 1.0, z + h * 1.2), (x * 0.92, y * 0.92, z + h * 1.55)], [0.15 * w / 1.75 + 0.03, 0.13 * w / 1.75 + 0.02, 0.01], sand, 8, rough=0)
        z, w = z + h, w * (0.86 - i * 0.03)
    ico("bud", (0, 0, z + 0.3), (w * 0.9, w * 0.9, 0.55), cap, 4, 0.04)
    tube("spire", [(0, 0, z + 0.7), (0, 0, z + 1.2), (0, 0, z + 1.9)], [0.12, 0.07, 0.012], gold, 10, rough=0)
    for x, y in ((-1, 0), (0, -1)):  # มุข: ประตูจริงทางซ้าย ประตูหลอกทางขวา
        q = Matrix.Rotation(0 if x else math.pi / 2, 4, "Z")
        f = lambda a, b, c, q=q: q @ Vector((a, b, c))
        bx("porch", f(-2.25, 0, 1.75), (0.9, 1.75, 1.95), sand, q, 0.03)
        for sy in (-1, 1):
            bx("pillar", f(-2.72, sy * 0.68, 1.65), (0.24, 0.26, 1.7), lat, q, 0.03)
            bx("pillar_c", f(-2.72, sy * 0.68, 2.54), (0.32, 0.34, 0.12), gold, q, 0.02)
        bx("hole", f(-2.71, 0, 1.55), (0.03, 0.95, 1.55), mat("room", "#2a160c", 0.9, vary=0) if x else lat, q)
        for i in range(5):  # หน้าบันซ้อน ปลายแหลม
            t = i / 5
            bx("ped", f(-2.6, 0, 2.68 + i * 0.17), (0.36, 1.9 * (1 - t) ** 0.8 + 0.1, 0.16), sand if i % 2 else lat, q, 0.03)
        tube("ped_t", [f(-2.6, 0, 3.5), f(-2.6, 0, 3.75), f(-2.6, 0, 4.0)], [0.1, 0.06, 0.01], gold, 8, rough=0)
        for i in range(4):
            bx("stair", f(-2.85 - i * 0.2, 0, 0.7 - i * 0.2), (0.24, 1.5, 0.2), sand, q, 0.02)
        if x:
            for sy in (-1, 1):  # คบไฟขนาบประตู
                tube("brazier", [f(-3.0, sy * 1.15, 0), f(-3.0, sy * 1.15, 0.7), f(-3.0, sy * 1.15, 0.95)], [0.07, 0.06, 0.17], wood("dark"), 10, rough=0)
                ico("fire", f(-3.0, sy * 1.15, 1.1), (0.12, 0.12, 0.2), mat("ember", "#ff8a14", 0.9, vary=0.5, scale=14, emit=1.0), 3, 0.3)
    for i in range(26):  # ตะไคร่และเฟิร์นตามชั้นหิน
        a, zz = R.choice((-1, 1)) * R.uniform(0.2, 2.2), R.choice((0.5, 0.8, 3.42))
        e = {0.5: 2.68, 0.8: 2.3, 3.42: 2.2}[zz]
        tuft((-e, a, zz) if i % 2 else (a, -e, zz), 0.12, 18, 0.22)
    for i in range(20):
        t = 6.283 * i / 20
        tuft((3.0 * max(-1, min(1, 1.35 * math.cos(t))), 3.0 * max(-1, min(1, 1.35 * math.sin(t)))), 0.18, 22, 0.24)
    turn = Matrix.Translation((0, 2.9, 0)) @ Matrix.Rotation(math.radians(45), 4, "Z")
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.matrix_world = turn @ o.matrix_world


def watchtower():
    """หอสังเกตการณ์ไม้ หลังคาทรงมณฑปสองชั้น"""
    teak, dark, old, gold = (wood(k) for k in ("teak", "dark", "old", "gold"))
    H, b, t = 3.3, 1.15, 0.85
    at = lambda sx, sy, z: Vector((sx * (b + (t - b) * z / H), sy * (b + (t - b) * z / H), z))
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam(at(sx, sy, 0), at(sx, sy, H + 1.5), 0.17, dark)
            ico("foot", (sx * b, sy * b, 0.06), (0.26, 0.26, 0.16), stone_mat(), 3, 0.2)
    for z0, z1 in ((0.15, 1.65), (1.65, H - 0.1)):
        for p, q in (((-1, -1), (1, -1)), ((-1, -1), (-1, 1)), ((1, -1), (1, 1)), ((-1, 1), (1, 1))):
            beam(at(*p, z0), at(*q, z1), 0.08, teak)
            beam(at(*q, z0), at(*p, z1), 0.08, teak)
            beam(at(*p, z1), at(*q, z1), 0.1, dark)
    for i in range(10):
        bx("plank", (0, -1.2 + 0.267 * i, H), (2.66, 0.25, 0.07), old)
    for a, c in (((-1.28, -1.28), (1.28, -1.28)), ((-1.28, -1.28), (-1.28, 1.28)), ((1.28, -1.28), (1.28, 1.28)), ((-1.28, 1.28), (1.28, 1.28))):
        for z in (0.28, 0.62):
            beam((*a, H + z), (*c, H + z), 0.06, teak)
        for i in range(9):
            q = Vector((*a, H)).lerp(Vector((*c, H)), i / 8)
            beam(q, q + Vector((0, 0, 0.66)), 0.07 if i in (0, 8) else 0.035, dark if i in (0, 8) else teak)
    cols, g = [srgb(c) for c in ("#7c2f1c", "#a8472a", "#c8683c")], rng()
    for zb, e0, e1, hh in ((H + 1.45, 1.55, 0.75, 0.75), (H + 2.2, 0.95, 0.06, 1.15)):  # หลังคาปั้นหยาซ้อนสองชั้น
        V, F, C, n = [], [], [], 9
        for k in range(4):
            q = Matrix.Rotation(k * math.pi / 2, 3, "Z")
            for i in range(n):
                f = lambda u, e0=e0, e1=e1, zb=zb, hh=hh: (e1 + (e0 - e1) * (0.65 * u + 0.35 * u * u), zb + hh * (1 - (1.2 * u - 0.2 * u * u)))
                (ya, za), (yb, z2) = f(i / n), f(min(1.03, (i + 1.35) / n))
                m = max(1, round(2 * yb / 0.16))
                for j in range(m):
                    x0, x1, s0, v = -1 + 2 * j / m, -1 + 2 * (j + 1) / m, ya / yb, len(V)
                    lift = 0.12 * (max(abs(x0), abs(x1)) ** 6) * i / n
                    V += [
                        q @ Vector(w)
                        for w in (
                            (x0 * yb * s0, -ya, za),
                            (x1 * yb * s0, -ya, za),
                            (x1 * yb * 0.995, -yb, z2 + 0.05 + lift),
                            ((x0 + x1) / 2 * yb, -yb - 0.03, z2 + 0.02 + lift),
                            (x0 * yb, -yb, z2 + 0.05 + lift),
                        )
                    ]
                    F += [[v, v + 1, v + 2], [v, v + 2, v + 3], [v, v + 3, v + 4]]
                    C += [cols[g.integers(3)] * g.uniform(0.75, 1.15)] * 5
            c = q @ Vector((e0, -e0, zb + 0.14))
            tube("hip", [q @ Vector((e1, -e1, zb + hh)), q @ Vector((e0 * 0.62, -e0 * 0.62, zb + hh * 0.42)), c, c + q @ Vector((0.14, -0.14, 0.2))], [0.05, 0.05, 0.05, 0.015], gold, 8, rough=0)
        mesh("roof", V, F, mat("tile", None, 0.75, bump=0.3, scale=14, vary=0.2), C)
    tube("spire", [(0, 0, H + 3.3), (0, 0, H + 3.6), (0, 0, H + 4.15)], [0.1, 0.06, 0.01], gold, 10, rough=0)
    for i in range(8):  # บันไดลิง
        z = 0.3 + i * 0.4
        y = at(0, -1, z).y - 0.1
        beam((-0.25, y, z), (0.25, y, z), 0.05, old)
    for x in (-0.27, 0.27):
        beam((x, -b - 0.12, 0), (x, at(0, -1, H).y - 0.1, H), 0.06, dark)
    ico("lamp", (-1.2, -1.2, H + 1.05), (0.1, 0.1, 0.14), mat("lamp", "#ffb347", 0.6, vary=0, emit=2.2), 3, 0)
    for i in range(18):
        tuft((R.uniform(-1.4, 1.4), R.choice((-1.3, 1.3))), 0.16, 22, 0.24)
    q = Matrix.Rotation(math.radians(45), 4, "Z")
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.matrix_world = q @ o.matrix_world


# ---------- พื้นต่อลาย ----------
def spread(w, d, n):
    """จุดสุ่มบนพื้น w x d ที่วนซ้ำข้ามขอบ (ลายจึงต่อกันสนิท)"""
    g = rng()
    return np.c_[g.uniform(-w / 2, w / 2, n), g.uniform(-d / 2, d / 2, n)]


def wrap(p, w, d, pad):
    """คัดลอกของใกล้ขอบไปอีกฝั่ง → (จุด, ลำดับเดิม)"""
    P, I = [], []
    for ox in (-w, 0, w):
        for oy in (-d, 0, d):
            q = p + [ox, oy]
            ok = (np.abs(q[:, 0]) < w / 2 + pad) & (np.abs(q[:, 1]) < d / 2 + pad)
            P.append(q[ok])
            I.append(np.nonzero(ok)[0])
    return np.concatenate(P), np.concatenate(I)


def loop_noise(p, w, d, cell, seed=0):
    """นอยส์ต่อลาย −1…1 · cell = ขนาดลอนเป็นเมตร"""
    nx, ny = max(2, round(w / cell)), max(2, round(d / cell))
    v = np.random.default_rng(seed).uniform(-1, 1, (ny, nx))
    x, y = (p[:, 0] / w + 0.5) * nx, (p[:, 1] / d + 0.5) * ny
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, t = x - i, y - j
    u, t = u * u * (3 - 2 * u), t * t * (3 - 2 * t)
    q = lambda a, b: v[(j + b) % ny, (i + a) % nx]
    return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - t) + (q(0, 1) * (1 - u) + q(1, 1) * u) * t


def lawn(w, d):
    base = mat("soil", "#4d6a2a", 0.95, vary=0.2)
    mesh("base", [(-w, -d, 0), (w, -d, 0), (w, d, 0), (-w, d, 0)], [[0, 1, 2, 3]], base)
    n = int(w * d * 420)
    p = spread(w, d, n)
    t = 0.6 * loop_noise(p, w, d, 2.2, 1) + 0.4 * loop_noise(p, w, d, 0.8, 2)
    q, i = wrap(p, w, d, 0.5)
    g = rng()
    h, col, a = g.uniform(0.6, 1.2, n) * (1 + 0.35 * t), np.clip(0.46 + 0.22 * t + g.normal(size=n) * 0.12, 0, 1), g.uniform(0, 6.283, n) * 0.55 + t * 5
    L = 0.12 * h[i]
    dv, wv = np.c_[np.cos(a[i]), np.sin(a[i]), 0 * L], np.c_[-np.sin(a[i]), np.cos(a[i]), 0 * L]
    b = np.c_[q, np.zeros(len(q))]
    V = np.stack(
        [
            b - wv * 0.017,
            b + wv * 0.017,
            b + dv * (L * 0.35)[:, None] + wv * 0.013 + np.c_[0 * L, 0 * L, L * 0.62],
            b + dv * (L * 0.35)[:, None] - wv * 0.013 + np.c_[0 * L, 0 * L, L * 0.62],
            b + dv * L[:, None] + np.c_[0 * L, 0 * L, L * 0.85],
        ],
        1,
    )
    c0, c1 = ramp(col[i] * 0.7, ["#3a5a24", "#4f7a2e", "#6c9438"]), ramp(col[i], ["#5a8433", "#7ba53f", "#a3bf55"])
    C = np.stack([c0, c0, c1 * 0.95, c1 * 0.9, c1 * 1.08], 1).reshape(-1, 3)
    k = np.arange(len(q))[:, None] * 5
    F = np.concatenate([k + [0, 1, 2], k + [0, 2, 3], k + [3, 2, 4]])
    up = unit(np.repeat(dv, 5, 0) * 0.3 + np.array([0, 0, 1.0]))
    mesh("lawn", V.reshape(-1, 3), F, mat("grass", None, 0.7, vary=0.0, trans=0.25), C, True, up)
    m = int(w * d * 5)  # ใบไม้ร่วงประปราย
    p2 = spread(w, d, m)
    q2, i2 = wrap(p2, w, d, 0.4)
    st = R.randrange(1 << 30)
    c = ramp(rng().random(m), ["#7a6a2c", "#a88a3a", "#6f8a34"])[i2]
    R.seed(st)
    leaves("fallen", np.c_[q2, np.full(len(q2), 0.12)], np.tile([0, 0, 1.0], (len(q2), 1)), 0.09, c, droop=0.0, soft=0.9)


def pebbles(w, d, per, hexa="#9a8a72", big=0.05):
    """กรวดประปราย (ต่อลาย)"""
    n = int(w * d * per)
    p2 = spread(w, d, n)
    q, j = wrap(p2, w, d, 0.2)
    g = rng()
    s, tone = 0.016 + big * g.random(n) ** 3, g.uniform(0.7, 1.25, n)
    import bmesh

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    v0, f0 = np.array([v.co[:] for v in bm.verts]), np.array([[v.index for v in f.verts] for f in bm.faces])
    bm.free()
    V = (np.c_[q, s[j] * 0.35][:, None] + v0[None] * s[j][:, None, None] * [1.2, 1, 0.7]).reshape(-1, 3)
    F = (f0[None] + np.arange(len(q))[:, None, None] * len(v0)).reshape(-1, 3)
    mesh("pebble", V, F, mat("pebble", None, 0.85, vary=0.1), np.repeat(srgb(hexa)[None] * tone[j][:, None], len(v0), 0), True)


def dirt(w, d):
    nx, ny = 360, int(360 * d / w)
    gx, gy = np.meshgrid(np.linspace(-w * 0.54, w * 0.54, nx + 1), np.linspace(-d * 0.54, d * 0.54, ny + 1))
    p = np.c_[gx.ravel(), gy.ravel()]
    a, b, c = loop_noise(p, w, d, 1.9, 3), loop_noise(p, w, d, 0.6, 5), loop_noise(p, w, d, 0.17, 9)
    z = 0.05 * a + 0.035 * b + 0.014 * c
    i = np.arange((nx + 1) * ny).reshape(ny, nx + 1)[:, :-1].ravel()
    F = np.c_[i, i + 1, i + nx + 2, i + nx + 1]
    col = ramp(0.5 + 0.16 * a + 0.26 * b + 0.2 * c, ["#5f4528", "#86653c", "#a5824f", "#bd9c66"])
    mesh("dirt", np.c_[p, z], F, mat("dirtm", None, 0.95, vary=0), col, True)
    pebbles(w, d, 9)


# ชุดต่อไบโอม: ชื่อชิ้น → (ฟังก์ชัน, มีเงาบนพื้นไหม) · GROUND = พื้นต่อลาย → (ฟังก์ชัน, สีเฉลี่ยที่ต้องได้)
def yard(deg):
    """พิกัดหน้าอาคารหลังหมุน: (ตามแนวอาคาร, ออกหน้า, สูง) → โลก"""
    q = Matrix.Rotation(math.radians(deg), 4, "Z")
    return q, lambda x, y, z: q @ Vector((x, y, z))


def rack(p, x0, x1, y, tip):
    """ราวตั้งหอก"""
    for x in (x0, x1):
        beam(p(x, y, 0), p(x, y, 1.0), 0.07, wood("dark"))
    beam(p(x0 - 0.08, y, 0.9), p(x1 + 0.08, y, 0.9), 0.06, wood("teak"))
    for i in range(5):
        x = x0 + (x1 - x0) * (i + 0.5) / 5
        beam(p(x, y - 0.22, 0), p(x, y - 0.02, 1.6), 0.035, wood("old"))
        beam(p(x, y - 0.02, 1.6), p(x, y + 0.02, 1.9), 0.02, tip, 0.075)


def banner(at, h, hexa):
    """ธงหางยาวบนเสาไม้"""
    at = Vector(at)
    beam(at, at + Vector((0, 0, h)), 0.07, wood("dark"))
    ico("knob", at + Vector((0, 0, h + 0.05)), (0.07, 0.07, 0.1), wood("gold"), 2, 0)
    n, V = 12, []
    for i in range(n + 1):
        t = i / n
        for s in (0, 1):
            V.append(at + Vector((0.05 + s * 0.42 * (1 - t * 0.55), -0.03 - 0.07 * math.sin(t * 7 + s), h - 0.1 - t * h * 0.62)))
    mesh("flag", V, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(n)], mat("cloth" + hexa, hexa, 0.8, vary=0.15), smooth=True).modifiers.new("s", "SOLIDIFY").thickness = 0.015


def barracks():  # ค่ายทหาร: เรือนยาวหลังคาแดงเข้ม ราวหอก โล่ ธง
    house(ln=4.7, dp=2.7, stilt=0.4, wall=1.7, roof=1.9, tiles=("#5a1f18", "#7f2f22", "#9c4430"), porch=0, jar=False)
    iron = mat("iron", "#4a4d52", 0.35, vary=0.2, metal=0.8)
    q, p = yard(45)
    rack(p, -2.2, -1.1, -2.05, iron)
    for x in (1.0, 1.75):
        ico("shield", p(x, -1.95, 0.5), (0.36, 0.36, 0.36), wood("teak"), 4, 0).matrix_world = (
            Matrix.Translation(p(x, -1.95, 0.5)) @ q @ Matrix.Rotation(-0.25, 4, "X") @ Matrix.Diagonal((1, 0.22, 1, 1)) @ Matrix.Translation(-p(x, -1.95, 0.5))
        )
        ico("boss", p(x, -2.06, 0.52), (0.1, 0.1, 0.1), wood("gold"), 3, 0)
    for x in (-2.75, 2.75):
        banner(p(x, -1.75, 0), 3.1, "#a3261e")


def archery():  # ลานธนู: ศาลาโล่ง เป้าฟาง ถังลูกธนู
    house(ln=3.6, dp=2.2, stilt=0.25, wall=1.75, roof=1.6, tiles=("#4a4a26", "#66662f", "#857f42"), porch=0, jar=False, flip=True, walls=False)
    q, p = yard(-45)
    straw = mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35)
    for x, y, s in ((-1.35, -2.2, 1.0), (0.05, -2.45, 1.0), (1.4, -2.2, 0.85)):
        c = Vector((x, y, 0.95 * s))
        for r, d, m in (
            (0.52, 0, straw),
            (0.4, 0.05, mat("ring_w", "#e8dcc0", 0.9, vary=0.15)),
            (0.26, 0.075, mat("ring_r", "#b03024", 0.9, vary=0.15)),
            (0.1, 0.1, mat("ring_g", "#e0a62c", 0.9, vary=0.1)),
        ):
            a, b = p(c.x, c.y + 0.1 - d, c.z), p(c.x, c.y - 0.06 - d, c.z - 0.02)
            tube("ring", [a, b], [r * s, r * s], m, 28, rough=0)
            V = [b + (q @ Vector((math.cos(t) * r * s, 0, math.sin(t) * r * s))) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]
            mesh("face", V, [list(range(28))], m)
        for sx in (-1, 1):
            beam(p(x + sx * 0.5 * s, y - 0.1, 0), p(x + sx * 0.12, y + 0.16, 1.55 * s), 0.06, wood("dark"))
        beam(p(x, y + 0.7, 0), p(x, y + 0.16, 1.45 * s), 0.06, wood("dark"))
        for _ in range(2):
            u, v = R.uniform(-0.2, 0.2), R.uniform(-0.2, 0.2)
            beam(p(x + u, y - 0.1, c.z + v), p(x + u + 0.03, y - 0.62, c.z + v + 0.12), 0.018, wood("old"))
            beam(p(x + u + 0.025, y - 0.5, c.z + v + 0.09), p(x + u + 0.03, y - 0.62, c.z + v + 0.12), 0.05, mat("fletch", "#e6e0d2", 0.8, vary=0.1))
    for x in (-0.7, 0.8):
        tube("barrel", [p(x, -0.2, 0.28), p(x, -0.2, 0.55), p(x, -0.2, 0.85)], [0.2, 0.25, 0.21], wood("teak"), 16, rough=0)
        for _ in range(9):
            u, v = R.uniform(-0.13, 0.13), R.uniform(-0.13, 0.13)
            beam(p(x + u, -0.2 + v, 0.6), p(x + u * 1.5, -0.2 + v * 1.5, 1.3), 0.02, wood("old"))
            beam(p(x + u * 1.42, -0.2 + v * 1.42, 1.18), p(x + u * 1.5, -0.2 + v * 1.5, 1.32), 0.05, mat("fletch", "#e6e0d2", 0.8, vary=0.1))


def stables():  # คอกสัตว์: โรงโล่งพื้นติดดิน กองฟาง รางน้ำ รั้วไม้
    house(ln=4.3, dp=2.5, stilt=0.12, wall=1.8, roof=1.6, tiles=("#6a4a24", "#8d6733", "#ad8648"), porch=0, jar=False, walls=False)
    _, p = yard(45)
    straw = mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35)
    hay = ["#7a5c22", "#b8923f", "#dcbc68"]
    for x, y, r in ((-1.5, -0.1, 0.55), (0.55, 0.2, 0.62), (1.6, -0.3, 0.42)):
        c = p(x, y, 0.3)
        ico("hay", c, (r, r, r * 0.75), straw, 4, 0.2)
        tuft(c + Vector((0, 0, r * 0.2)), r * 0.95, 260, 0.34, hay, 0.02, 1.5)
    for x in (-2.15, 0, 2.15):  # คอกกั้น
        for z in (0.45, 0.85):
            beam(p(x, -1.25, z), p(x, 1.2, z), 0.07, wood("old"))
    for a, b in ((-2.15, -0.75), (0.75, 2.15)):
        for z in (0.4, 0.75):
            beam(p(a, -1.32, z), p(b, -1.32, z), 0.06, wood("old"))
    bx("trough", p(-1.0, -2.0, 0.26), (1.3, 0.46, 0.34), wood("dark"), yard(45)[0], 0.03)
    bx("water", p(-1.0, -2.0, 0.425), (1.16, 0.34, 0.03), mat("jar_w", "#27434a", 0.1, vary=0), yard(45)[0], 0)
    for x, y, z in ((1.3, -2.0, 0.24), (2.0, -1.95, 0.24), (1.62, -1.98, 0.7)):
        bx("bale", p(x, y, z), (0.66, 0.46, 0.44), straw, yard(45 + R.uniform(-6, 6))[0], 0.05)
        for s in (-0.17, 0.17):
            bx("rope", p(x + s, y, z), (0.035, 0.48, 0.46), wood("dark"), yard(45)[0], 0.01)


# ---------- ภูเขา ----------
def crag(x, y, r, h, m):
    """แท่งหินผา: ก้อนยืดสูง แตกเป็นเหลี่ยมตั้ง"""
    o = ico("crag", (x, y, h * 0.28), (r, r * 0.9, h * 0.72), m, 6, 0.42, 1.7, -0.3)
    d = o.modifiers.new("facet", "DECIMATE")
    d.ratio = 0.02
    o.data.polygons.foreach_set("use_smooth", np.zeros(len(o.data.polygons), bool))
    b = o.modifiers.new("edge", "BEVEL")
    b.width, b.segments, b.limit_method = 0.05, 2, "NONE"
    o.modifiers.new("ws", "WEIGHTED_NORMAL").keep_sharp = False
    return o


def ledges(n, span, zmin, steep=0.45):
    """จุดบนชะง่อนหินที่ปลูกของได้"""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for _ in range(n * 40):
        ok, at, nr, *_ = bpy.context.scene.ray_cast(dg, Vector((R.uniform(-span, span), R.uniform(-span, span * 0.4), 30)), Vector((0, 0, -1)))
        if ok and at.z > zmin and nr.z > steep:
            out.append(at)
            if len(out) == n:
                break
    return out


def karst(peaks, plants):
    """เขาหินปูนตะไคร่จับ มีไม้พุ่มตามชะง่อน"""
    for q in peaks:
        crag(*q, stone_mat())
    span = max(abs(x) + r for x, _, r, _ in peaks)
    for at in ledges(plants, span, 0.6):
        s = R.uniform(0.22, 0.42)
        puff("ledge", [(at + Vector((0, 0, s * 0.4)), (s, s, s * 0.75))], 170, 0.16, LEAF)
    for i in range(26):
        a = math.pi * (1 + i / 25)
        x, y = span * 0.95 * math.cos(a), span * 0.62 * math.sin(a)
        if i % 3 == 0:
            s = R.uniform(0.25, 0.45)
            puff("foot", [((x, y, s * 0.6), (s, s, s * 0.8))], 170, 0.16, LEAF)
        else:
            tuft((x, y), 0.22, 30, 0.3)


def mtn_a():  # ยอดเดี่ยวสูง
    karst([(0, 0.3, 1.45, 6.2), (-1.35, 0.1, 1.05, 3.7), (1.3, 0, 1.1, 3.1), (0.45, -0.75, 0.85, 1.9), (-0.7, -0.8, 0.7, 1.3)], 13)


def mtn_b():  # สันสองยอด
    karst([(-0.95, 0.3, 1.3, 4.5), (1.05, 0.35, 1.25, 5.2), (0.05, -0.3, 1.0, 2.6), (2.05, -0.2, 0.8, 2.0), (-2.0, -0.1, 0.8, 1.7)], 14)


def mtn_c():  # เนินผาเตี้ย
    karst([(0, 0.2, 1.4, 2.7), (-1.4, 0, 0.95, 1.8), (1.35, -0.05, 1.0, 2.1), (0.3, -0.8, 0.6, 0.9)], 10)


def mtn_dry():  # ผาหินทรายแห้ง (ขอบทะเลทราย)
    m = mat("dry", "#86684a", 0.95, bump=1.0, scale=2.6, vary=0.45, stretch=(0.6, 0.6, 3.0))
    for q in ((0, 0.3, 1.4, 5.2), (-1.3, 0.1, 1.05, 3.3), (1.35, 0, 1.0, 2.7), (0.4, -0.75, 0.8, 1.6), (-0.8, -0.75, 0.6, 1.0)):
        crag(*q, m)
    for x in (-1.7, -0.3, 1.3):
        tuft((x, -1.15), 0.2, 26, 0.26, ["#6d5a2c", "#a68d4a", "#cdb674"])


# ---------- หิมะ ----------
def snow_mat():
    return mat("snow", "#eef3fa", 0.55, bump=0.35, scale=9, vary=0.05)


def snow_stone():
    return stone_mat("stone_snow", "#eef3fa", 0.95, 1.12)


def pine(h, r, tiers, load):
    """สนเขา: กิ่งเป็นชั้น เข็มทีละเส้น หิมะค้างบนกิ่ง · load = ปริมาณหิมะ"""
    g = rng()
    tube("trunk", [(0, 0, -0.05), (0.03, 0, h * 0.35), (-0.02, 0, h * 0.7), (0, 0, h)], [0.15, 0.11, 0.06, 0.012], bark("brown"), 14, rough=0.08)
    A, O, T = [], [], []
    for i in range(tiers):
        t = i / (tiers - 1)
        z, reach = h * (0.17 + 0.78 * t), r * (1 - t) ** 0.85 + 0.1
        n = max(4, round(11 * (1 - t) + 4))
        for k in range(n):
            a = 2 * math.pi * (k + 0.5 * (i % 2) + g.uniform(-0.2, 0.2)) / n
            ln = reach * g.uniform(0.82, 1.12)
            d = np.array([math.cos(a), math.sin(a), 0])
            side = np.array([-d[1], d[0], 0])
            m = int(210 * ln + 40)
            u = g.random(m) ** 0.75
            sag = -0.34 * ln * u + 0.16 * ln * u**3
            v = g.normal(size=m) * 0.17 * ln * np.sin(np.clip(u, 0, 1) * 2.6 + 0.25)
            q = d * (ln * u)[:, None] + side * v[:, None] + np.c_[0 * u, 0 * u, z + sag - np.abs(v) * 0.35]
            A.append(q)
            O.append(unit(d * 0.75 + np.array([0, 0, 0.7]) + side * (v / (0.2 * ln))[:, None] * 0.5))
            T.append(0.12 + 0.55 * u + 0.12 * t + g.normal(size=m) * 0.1)
            if g.random() < load:  # หิมะบนกิ่ง
                for u0, s in ((0.45, 0.2), (0.72, 0.17), (0.92, 0.1)):
                    c = d * ln * u0 + np.array([0, 0, z - 0.34 * ln * u0 + 0.16 * ln * u0**3 + 0.035])
                    w = max(0.06, s * ln)
                    ico("snow", c, (w * g.uniform(0.9, 1.25), w * g.uniform(0.9, 1.25), w * 0.42), snow_mat(), 3, 0.35, 1.8)
    leaves("needle", np.concatenate(A), np.concatenate(O), 0.17, ramp(np.concatenate(T), ["#0d2219", "#1a3f2c", "#2f6141", "#4f8455"]), width=0.2, droop=0.25, soft=0.6, curl=0.05, trans=0.15)
    ico("snow", (0, 0, h * 0.985), (0.07, 0.07, 0.13), snow_mat(), 3, 0.2)
    for i in range(9):
        a = 6.283 * i / 9
        ico("drift", (0.3 * math.cos(a), 0.26 * math.sin(a), 0), (0.2, 0.17, 0.07), snow_mat(), 3, 0.3)


def pine_a():
    pine(3.5, 1.0, 11, 0.62)


def pine_b():
    pine(2.7, 0.92, 9, 0.85)


def snow_rock():
    m = snow_stone()
    rock(0, 0, 0.36, 0.34, m)
    rock(0.38, -0.1, 0.18, 0.16, m)
    for x, y, r in ((-0.2, -0.26, 0.24), (0.25, -0.24, 0.2), (0.5, 0.05, 0.16), (-0.42, 0, 0.18)):
        ico("drift", (x, y, 0), (r, r * 0.8, 0.07), snow_mat(), 3, 0.3)


def snow_grass():  # หญ้าแห้งโผล่พ้นหิมะ
    tuft((0, 0), 0.13, 42, 0.3, ["#5f5638", "#9a8a5a", "#cfc393"], 0.02, 0.7)
    ico("drift", (0, -0.05, 0), (0.2, 0.15, 0.05), snow_mat(), 3, 0.3)


def mtn_snow():
    m = snow_stone()
    for q in ((0, 0.3, 1.45, 5.6), (-1.35, 0.1, 1.05, 3.4), (1.3, 0, 1.1, 3.0), (0.45, -0.75, 0.85, 1.8), (-0.7, -0.8, 0.7, 1.3)):
        crag(*q, m)
    span = 2.4
    for at in ledges(16, span, 0.5, 0.35):
        s = R.uniform(0.2, 0.36)
        ico("cap", at, (s, s, s * 0.3), snow_mat(), 3, 0.35)
    for i in range(15):
        a = math.pi * (1 + i / 14)
        s = R.uniform(0.3, 0.55)
        ico("drift", (span * 0.95 * math.cos(a), span * 0.62 * math.sin(a), 0), (s, s * 0.8, s * 0.3), snow_mat(), 3, 0.3)


# ---------- ทะเลทราย ----------
def cactus_skin():
    return mat("cactus", None, 0.55, bump=0.25, scale=10, vary=0.18)


def rib_arm(pts, radii, nrib=6, flower=0.0):
    """ลำกระบองเพชรมีสันกับหนามตามสัน"""
    o = tube("cactus", pts, radii, cactus_skin(), nrib * 10, ribs=0.24, nrib=nrib, rough=0.01, fade=1e9)
    n, k = len(o.data.vertices), nrib * 10
    v = np.empty(n * 3, np.float32)
    o.data.vertices.foreach_get("co", v)
    v = v.reshape(-1, k, 3)
    c = v.mean(1, keepdims=True)
    d = np.linalg.norm(v - c, axis=2)
    t = np.clip((d / np.maximum(d.max(1, keepdims=True), 1e-5) - 0.8) / 0.2, 0, 1)
    a = o.data.color_attributes.new("col", "FLOAT_COLOR", "POINT")
    dust = (np.clip(1 - v[:, :, 2] / 0.55, 0, 1) ** 1.5 * 0.6).ravel()[:, None]  # ฝุ่นทรายจับโคน
    skin = ramp(t.ravel(), ["#34472c", "#5c7443", "#94a468"]) * (1 - dust) + srgb("#b2935f") * dust
    a.data.foreach_set("color", np.c_[skin, np.ones(n)].astype(np.float32).ravel())
    ridge = (t > 0.93) & (np.arange(len(v))[:, None] % 2 == 0)
    at, out = v[ridge], unit((v - c)[ridge])
    at, out = np.repeat(at, 4, 0), np.repeat(out, 4, 0)
    dr = unit(out + rng().normal(size=out.shape) * 0.55)
    s = unit(np.cross(dr, [0.3, 0.8, 0.2])) * 0.004
    V = np.stack([at - s, at + s, at + dr * 0.065], 1).reshape(-1, 3)
    mesh("spine", V, np.arange(len(V)).reshape(-1, 3), mat("spine", "#eadfb8", 0.6, vary=0), None, False, np.repeat(out, 3, 0))
    if flower and R.random() < flower:
        e = np.array(pts[-1])
        blossoms("cflower", np.array([e, e + [0.05, -0.04, -0.01], e + [-0.05, -0.03, -0.01]]), np.tile([0, -0.3, 1.0], (3, 1)), 0.12, ["#ff5d8f", "#ff9ab8", "#ffd0dc"])


def cap_radii(r, n):
    return [r * 0.86, *[r] * (n - 3), r * 0.72, r * 0.12]


def sand_foot(r):
    """กรวดกับหญ้าแห้งรอบโคน ไม่มีแผ่นทรายรอง (สีไม่มีทางเท่าพื้นในเกม) โคนจางลงพื้นด้วย settle"""
    m = mat("dry", "#86684a", 0.95, bump=1.0, scale=2.6, vary=0.45, stretch=(0.6, 0.6, 3.0))
    for i in range(5):
        a = 1.26 * i + R.uniform(-0.4, 0.4)
        q = r * R.uniform(1.1, 1.7)
        rock(q * math.cos(a), q * 0.8 * math.sin(a), R.uniform(0.03, 0.065), R.uniform(0.02, 0.045), m)
    tuft((r * 1.1, -r * 0.6), 0.1, 16, 0.18, DRY)
    tuft((-r * 0.9, r * 0.3), 0.08, 12, 0.14, DRY)
    settle(0.09)


DRY = ["#6d5a2c", "#a68d4a", "#cdb674"]


def cactus_a():  # เสาสองแขน
    rib_arm([(0, 0, -0.05), (0.02, 0, 0.6), (0, 0, 1.3), (0, 0, 1.8), (0, 0, 1.95), (0, 0, 2.02)], cap_radii(0.19, 6), 7, 1)
    rib_arm([(0.1, 0, 0.75), (0.38, -0.03, 0.8), (0.5, -0.04, 1.02), (0.5, -0.04, 1.35), (0.5, -0.04, 1.46), (0.5, -0.04, 1.52)], cap_radii(0.115, 6), 6, 1)
    rib_arm([(-0.1, 0, 0.5), (-0.36, -0.04, 0.55), (-0.46, -0.05, 0.75), (-0.46, -0.05, 1.0), (-0.46, -0.05, 1.1), (-0.46, -0.05, 1.15)], cap_radii(0.105, 6), 6)
    sand_foot(0.24)


def cactus_b():  # กอถังกลม มีดอก
    for x, y, q in ((0, 0.06, 0.34), (0.42, -0.08, 0.23), (-0.36, -0.12, 0.2)):
        rib_arm([(x, y, -0.05), (x, y, q * 0.5), (x, y, q * 1.1), (x, y, q * 1.7), (x, y, q * 1.95)], [q * 0.7, q, q * 1.02, q * 0.62, q * 0.1], 9, 1)
    sand_foot(0.42)


def cactus_c():  # กอใหญ่หลายลำ
    for x, y, h, q in ((0, 0.1, 1.75, 0.17), (0.34, 0, 1.2, 0.14), (-0.32, 0.02, 1.4, 0.15), (0.14, -0.26, 0.75, 0.13), (-0.2, -0.28, 0.5, 0.12)):
        rib_arm([(x * 0.6, y * 0.6, -0.05), (x, y, h * 0.35), (x * 1.08, y * 1.08, h * 0.7), (x * 1.1, y * 1.1, h * 0.9), (x * 1.1, y * 1.1, h * 0.97), (x * 1.1, y * 1.1, h)], cap_radii(q, 6), 6, 0.6)
    sand_foot(0.4)


def sand_rock():
    m = mat("dry", "#86684a", 0.95, bump=1.0, scale=2.6, vary=0.45, stretch=(0.6, 0.6, 3.0))
    rock(0, 0, 0.34, 0.26, m)
    rock(0.38, -0.1, 0.17, 0.13, m)
    rock(-0.3, -0.16, 0.11, 0.09, m)
    tuft((-0.2, 0.2), 0.12, 20, 0.2, DRY)
    settle(0.07)


def dry_grass():
    tuft((0, 0), 0.15, 60, 0.32, DRY, 0.018, 0.9)


def field(w, d, z, col, material, n=420):
    """ผืนพื้นนูนต่อลาย: z(p), col(p) เป็นฟังก์ชันของจุด"""
    ny = int(n * d / w)
    gx, gy = np.meshgrid(np.linspace(-w * 0.54, w * 0.54, n + 1), np.linspace(-d * 0.54, d * 0.54, ny + 1))
    p = np.c_[gx.ravel(), gy.ravel()]
    i = np.arange((n + 1) * ny).reshape(ny, n + 1)[:, :-1].ravel()
    mesh("field", np.c_[p, z(p)], np.c_[i, i + 1, i + n + 2, i + n + 1], material, col(p), True)


def swirl(p, w, d, cells, seed):
    """นอยส์หลายชั้นที่บิดตำแหน่งก่อน ลอนจึงโค้งไม่เป็นตาราง (ยังต่อลาย) −1…1"""
    q = p + 0.55 * cells[0] * np.c_[loop_noise(p, w, d, cells[0] * 1.3, seed + 1), loop_noise(p, w, d, cells[0] * 1.3, seed + 2)]
    q = q + 0.3 * cells[0] * np.c_[loop_noise(q, w, d, cells[0] * 0.5, seed + 3), loop_noise(q, w, d, cells[0] * 0.5, seed + 4)]
    k = [0.55**i for i in range(len(cells))]
    return sum(a * loop_noise(q, w, d, c, seed + 5 + i) for i, (a, c) in enumerate(zip(k, cells))) / sum(k) * 1.5


def snowfield(w, d):  # กองหิมะลมพัด เงาฟ้าในร่อง
    z = lambda p: swirl(p, w, d, (2.1, 0.9, 0.4), 11)
    grain = lambda p: loop_noise(p, w, d, 0.07, 19)
    field(w, d, lambda p: 0.2 * z(p) + 0.006 * grain(p), lambda p: ramp(0.62 + 0.42 * z(p) + 0.05 * grain(p), ["#a9c0de", "#d3e0ef", "#f5f8fc"]), mat("snowf", None, 0.6, vary=0), 520)
    pebbles(w, d, 0.5, "#8a92a0", 0.04)


def sandfield(w, d):  # ริ้วลมบนทราย คดและขาดเป็นช่วง
    a = lambda p: swirl(p, w, d, (2.4, 1.0, 0.45), 21)
    grain = lambda p: loop_noise(p, w, d, 0.06, 29)

    def rip(p):
        t = a(p)
        s = np.sin(2 * math.pi * (3 * p[:, 0] / w + 30 * p[:, 1] / d) + 6.5 * t + 1.2 * loop_noise(p, w, d, 0.5, 31))
        return (1 - np.abs(s)) * np.clip(0.45 + 0.9 * loop_noise(p, w, d, 1.7, 33), 0, 1)

    field(
        w,
        d,
        lambda p: 0.13 * a(p) + 0.045 * rip(p) + 0.003 * grain(p),
        lambda p: ramp(0.42 + 0.3 * a(p) + 0.18 * rip(p) + 0.13 * grain(p), ["#a17c46", "#c5a164", "#e2c78f"]),
        mat("sandf", None, 0.95, vary=0),
        520,
    )
    pebbles(w, d, 3, "#a48a62", 0.05)


# ---------- หนองน้ำ ----------
def reeds(n, w, h, cats, seed_h=1.0):
    """กอกกธูปฤๅษีขึ้นจากเลน มีเลนกับน้ำขังที่โคน"""
    g = rng()
    p = np.c_[g.normal(size=n) * w, g.normal(size=n) * w * 0.6, np.full(n, -0.03)]
    blades("reed", p, h, 0.034, ["#24401a", "#4b7428", "#8aa644", "#c0c468"], 0.26, 4)
    for q in p[:: max(1, n // cats)]:
        t = h * R.uniform(0.95, 1.2) * seed_h
        lean = R.uniform(-0.08, 0.08)
        tube("cat", [q, q + [lean * 0.4, 0, t * 0.6], q + [lean, 0, t]], [0.009, 0.008, 0.007], mat("stem", "#5b7a2a", 0.6, vary=0), 5, rough=0)
        tube("cat", [q + [lean, 0, t - 0.03], q + [lean, 0, t + 0.2]], [0.03, 0.027], mat("cattail", "#6b4020", 0.9), 7, rough=0, cap=True)
    tuft((0, -w * 0.4), w * 0.9, 40, 0.16, ["#1c3416", "#3d5e26", "#6c8a3a", "#93a552"])


def reed_a():
    reeds(46, 0.2, 0.95, 6)


def reed_b():
    reeds(26, 0.15, 0.7, 4)


def lily():
    """กอบัวลอยน้ำ: ใบซ้อนกัน ดอกตูมกับดอกบาน"""
    for x, y, r in ((0, 0, 0.27), (0.42, 0.12, 0.21), (-0.36, 0.16, 0.2), (0.16, -0.3, 0.17), (-0.26, -0.22, 0.14)):
        a0, V, C = R.random() * 6, [(x, y, 0.01)], [srgb("#7dab4e")]
        for k in range(19):
            a = a0 + 0.25 + k / 18 * (2 * math.pi - 0.5)
            V.append((x + math.cos(a) * r, y + math.sin(a) * r, 0.015 + 0.014 * math.sin(k * 2.1)))
            C.append(srgb("#43803a") * R.uniform(0.85, 1.25))
        mesh("pad", V, [[0, k, k + 1] for k in range(1, 19)], mat("pad", None, 0.35, vary=0.12), C, True)
    for x, y, s in ((0.06, 0.08, 0.2), (-0.34, 0.2, 0.13)):
        for tilt, sc in ((0.45, 1.0), (0.95, 0.75)):
            V, F, C = [], [], []
            for k in range(8):
                a = 2 * math.pi * k / 8 + tilt
                u, w2 = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
                o, p, q, i = np.array([0, 0, 1.0]), np.array([x, y, 0.03]), s * sc, len(V)
                V += [p, p + (u * 0.55 - w2 * 0.24 + o * tilt * 0.55) * q, p + (u + o * tilt * 1.2) * q, p + (u * 0.55 + w2 * 0.24 + o * tilt * 0.55) * q]
                F.append([i, i + 1, i + 2, i + 3])
                C += [srgb("#fff0f2"), srgb("#f3c3e0"), srgb("#c06ab8"), srgb("#f3c3e0")]
            mesh("lotus", V, F, mat("petal", None, 0.5, vary=0, trans=0.3), C)
        ico("lotus_c", (x, y, 0.08), (0.035, 0.035, 0.03), mat("lotus_c", "#f2c13a", 0.6), 2, 0)


def swamp_log():
    """ขอนไม้ผุจมเลน มอสเกาะ เห็ดหิ้ง"""
    tube("log", [(-0.75, 0.1, 0.05), (-0.2, 0.0, 0.12), (0.4, -0.06, 0.13), (0.8, -0.05, 0.08)], [0.15, 0.17, 0.15, 0.12], bark("grey"), 14, ribs=0.4, cap=True)
    tube("log", [(0.2, -0.02, 0.2), (0.3, 0.04, 0.42), (0.42, 0.06, 0.55)], [0.05, 0.035, 0.015], bark("grey"), 8)
    puff("moss", [((-0.3, 0.0, 0.25), (0.28, 0.12, 0.05)), ((0.42, -0.04, 0.25), (0.2, 0.1, 0.04))], 160, 0.05, ["#2c4a1c", "#55782c", "#86a344", "#a8bb5a"])
    tuft((-0.6, -0.15), 0.14, 30, 0.22)
    tuft((0.62, -0.18), 0.1, 20, 0.18)


def marsh(w, d):
    """พื้นหนอง: เลนชื้นสลับมอสกับหญ้าเตี้ย"""
    z = lambda p: swirl(p, w, d, (1.9, 0.8, 0.35), 41)
    grain = lambda p: loop_noise(p, w, d, 0.07, 49)
    field(
        w,
        d,
        lambda p: 0.12 * z(p) + 0.012 * grain(p),
        lambda p: ramp(0.5 + 0.55 * z(p) + 0.12 * grain(p), ["#3a3222", "#55502c", "#5c6e30", "#7c9040"]),
        mat("marsh", None, 0.55, bump=0.5, scale=9, vary=0.22),
        520,
    )
    g = rng()
    n = int(w * d * 520)
    p = np.c_[g.uniform(-w / 2, w / 2, n), g.uniform(-d / 2, d / 2, n)]
    keep = z(p) > -0.05 + 0.5 * g.random(n) - 0.1
    p = np.c_[p, 0.12 * z(p)][keep]
    o = blades("moss_g", p, 0.1, 0.02, ["#2a4218", "#52722a", "#87a23e", "#a9b858"], 0.8)
    for i in (-1, 0, 1):  # สำเนารอบทิศ ใบที่คร่อมขอบแผ่นจึงต่อกันพอดี
        for j in (-1, 0, 1):
            if i or j:
                c = o.copy()
                c.location = (i * w, j * d, 0)
                bpy.context.scene.collection.objects.link(c)


def bogwater(w, d):
    """ผิวน้ำหนอง: เขียวน้ำทะเลขุ่น ระลอกเบา แหนลอยเป็นหย่อม"""
    z = lambda p: swirl(p, w, d, (1.6, 0.7, 0.3), 51)
    duck = lambda p: np.clip((loop_noise(p, w, d, 0.9, 57) + 0.6 * loop_noise(p, w, d, 0.16, 58) - 0.52) * 5, 0, 1)

    def col(p):
        c = ramp(0.5 + 0.5 * z(p), ["#0f3c40", "#1d5f5e", "#347a6c"])
        k = duck(p)[:, None]
        return c * (1 - k) + ramp(0.5 + 0.8 * loop_noise(p, w, d, 0.06, 59), ["#28501c", "#3f7228", "#5f9036"]) * k

    field(w, d, lambda p: 0.028 * z(p) + 0.012 * loop_noise(p, w, d, 0.28, 53) + 0.012 * duck(p), col, mat("bog", None, 0.16, vary=0), 520)


# ---------- ผาแดง ----------
RED = ["#4a1c12", "#742f1b", "#934122", "#ad5a32", "#cb8a5c"]
RED_DRY = ["#6b3a1c", "#a8672f", "#d49a4c", "#e6c06c"]


def grid_rock(name, x, y, z0, rad, nz, nt, material, col):
    """ผาจากตาราง มุมรอบแกน x ความสูง: rad(มุม, t) → รัศมี (x, y) กับความสูง, col(มุม, t) → สี · t = 0 โคน 1 ยอด"""
    a, t = np.meshgrid(np.linspace(0, 2 * math.pi, nt, endpoint=False), np.linspace(0, 1, nz))
    a, t = a.ravel(), t.ravel()
    r, h = rad(a, t)
    V = np.c_[x + np.cos(a) * r, y + np.sin(a) * r * 0.82, z0 + h]
    i = np.arange(nz * nt).reshape(nz, nt)
    j = np.roll(i, -1, 1)
    F = np.c_[i[:-1].ravel(), j[:-1].ravel(), j[1:].ravel(), i[1:].ravel()]
    V, C = np.r_[V, [[x, y, V[i[-1], 2].mean()]]], col(a, t, h)
    C = np.r_[C, C[i[-1]].mean(0)[None]]
    top = np.c_[i[-1], j[-1], np.full(nt, len(V) - 1), np.full(nt, len(V) - 1)]
    mesh(name, V, F, material, C, True)
    return mesh(name + "_t", V, top[:, :3], material, C, True)


def ring_noise(a, k, h, off):
    """นอยส์รอบแกนที่ไม่มีรอยต่อ −1…1"""
    return np.array([noise.noise(Vector((math.cos(q) * k + off, math.sin(q) * k, z + off))) for q, z in zip(a, h)])


def mesa(x, y, r, h, z0=-0.1, taper=0.34, step=0.42, over=0.0):
    """แท่งหินทรายแดงเป็นชั้น: ชั้นแข็งยื่น ชั้นอ่อนเว้า ร่องน้ำเซาะตั้ง ยอดแบน"""
    off, g = R.random() * 60, rng()
    n = max(3, round(h / step))
    edge = np.r_[0, np.sort((np.arange(1, n) + g.uniform(-0.46, 0.46, n - 1)) / n), 1.001]
    out, tone = g.uniform(-0.08, 0.08, n), np.where(g.random(n) < 0.2, 0.85, g.uniform(0.2, 0.6, n))
    out[-1] = 0.05 + over

    def lay(a, t):
        q = np.clip(t + 0.03 * ring_noise(a, 0.9, t * 0.5, off + 9), 0, 1)
        i = np.clip(np.searchsorted(edge, q, "right") - 1, 0, n - 1)
        return i, np.clip((q - edge[i]) / (edge[i + 1] - edge[i]), 0, 1)

    def rad(a, t):
        i, f = lay(a, t)
        big, cut = ring_noise(a, 1.25, t * 0.9, off), 1 - np.abs(ring_noise(a, 2.6, t * 0.7, off + 20))
        block = np.round(3.2 * ring_noise(a, 3.8, i * 0.8, off + 40)) / 3.2  # รอยแยกตั้งของแต่ละชั้นไม่ตรงกัน ผิวจึงเป็นบล็อกแตก
        k = 1 - taper * t**0.85 + 0.34 * big + out[i] + 0.2 * block - 0.7 * np.clip(cut - 0.84, 0, 1) - 0.05 * np.abs(2 * f - 1) ** 6 + 0.03 * ring_noise(a, 8, t * h * 1.5, off + 60)
        k *= 1 - 0.12 * np.clip((t - 0.985) / 0.015, 0, 1)
        return r * k + 0.2 * r * np.clip(1 - t * h / 0.4, 0, 1) ** 2, h * t * (1 + 0.1 * t**4 * ring_noise(a, 0.9, t * 0, off + 80))

    def col(a, t, z):
        i, f = lay(a, t)
        c = ramp(tone[i] + 0.07 * np.sin(z * 27 + 3 * ring_noise(a, 1, z, off)) + 0.22 * ring_noise(a, 2.2, z * 1.6, off + 70), RED)
        return c * (1 - 0.4 * np.abs(2 * f - 1) ** 7)[:, None]

    return grid_rock("mesa", x, y, z0, rad, int(60 + h * 46), 220, mat("strata", None, 0.92, bump=0.7, scale=5, vary=0.16), col)


def red_foot(span, d, n=9):
    """หินร่วงกับหญ้าแห้งที่ตีนผา"""
    for i in range(n):
        a = math.pi * (1.04 + 0.92 * i / (n - 1))
        x, y = span * math.cos(a), d * math.sin(a)
        if i % 3 == 1:
            tuft((x, y), 0.2, 28, 0.3, RED_DRY)
        else:
            rock(x, y, R.uniform(0.16, 0.34), R.uniform(0.12, 0.26), red_stone())


def red_stone():
    return mat("redstone", "#853c20", 0.92, bump=0.9, scale=3, vary=0.4, stretch=(0.6, 0.6, 3.2))


def mtn_red_a():  # หมู่ยอดสูงเป็นชั้น
    for q in ((0, 0.35, 1.25, 5.4), (-1.45, 0.1, 0.95, 3.6), (1.4, 0.05, 1.0, 3.0), (0.5, -0.8, 0.72, 1.7), (-0.75, -0.85, 0.6, 1.1)):
        mesa(*q)
    red_foot(2.3, 1.35)
    settle(0.32)


def mtn_red_b():  # โต๊ะหินกว้างกับเสาแยกข้าง
    mesa(-0.35, 0.3, 1.9, 3.3, taper=0.2)
    mesa(1.75, -0.1, 0.62, 3.9, taper=0.22, over=0.08)
    mesa(0.75, -0.95, 0.6, 1.2)
    mesa(-1.6, -0.75, 0.55, 0.9)
    red_foot(2.45, 1.45)
    settle(0.32)


def hoodoo():  # เสาหินหมวก: คอคอดรับแผ่นหินแข็ง
    mesa(0, 0.05, 0.36, 1.5, taper=0.42, step=0.2)
    mesa(0.02, 0.05, 0.36, 0.34, 1.36, 0.1, 0.2, 0.03)
    mesa(0.46, -0.08, 0.24, 0.72, taper=0.35, step=0.16, over=0.1)
    rock(-0.42, -0.14, 0.17, 0.13, red_stone())
    tuft((-0.22, -0.32), 0.12, 22, 0.24, RED_DRY)
    settle(0.12)


def adenium(tall):
    """ชวนชมป่า: โคนอวบ กิ่งบิดสั้น ดอกชมพูที่ปลายกิ่ง"""
    m = mat("adenium", "#a08a72", 0.7, bump=0.5, scale=7, vary=0.25)
    ico("caudex", (0, 0, 0.2 * tall), (0.3, 0.27, 0.32 * tall), m, 4, 0.22)
    tips = []
    for i in range(6):
        a = 1.05 * i + R.uniform(-0.2, 0.2)
        d, z = Vector((math.cos(a), math.sin(a) * 0.8, 0)), tall * R.uniform(0.8, 1.15)
        e = d * R.uniform(0.32, 0.5) + Vector((0, 0, z))
        tube("limb", [d * 0.08 + Vector((0, 0, 0.3 * tall)), d * 0.24 + Vector((0, 0, 0.5 * tall)), d * 0.26 + Vector((0, 0, z * 0.78)), e], [0.12, 0.08, 0.055, 0.035], m, 9)
        tips.append(e)
    puff("ad_l", [(tuple(e + Vector((0, 0, 0.04))), (0.15, 0.15, 0.09)) for e in tips], 95, 0.13, ["#23451c", "#4b7a34", "#86a94e"], [(["#e8457c", "#ff86a8", "#ffd0dc"], 0.5, 0.085)])
    for a in (0.6, 2.4, 4.4):
        rock(math.cos(a) * 0.36, math.sin(a) * 0.26, 0.11, 0.08, red_stone())
    tuft((0.28, -0.22), 0.1, 18, 0.18, RED_DRY)
    settle(0.08)


def adenium_a():
    adenium(1.0)


def adenium_b():
    adenium(0.7)


def thorn():  # พุ่มหนามแห้ง
    m = mat("thorn", "#7a5a44", 0.9, bump=0.6, scale=9, vary=0.3)
    for i in range(13):
        a, l = 2.4 * i, R.uniform(0.35, 0.7)
        d = Vector((math.cos(a), math.sin(a) * 0.8, 0))
        p = [d * 0.04, d * l * 0.35 + Vector((0, 0, l * 0.55)), d * l * 0.8 + Vector((0, 0, l * 0.85)), d * l * 1.15 + Vector((0, 0, l * 0.8))]
        tube("stem", p, [0.026, 0.02, 0.013, 0.004], m, 6)
        for k in range(4):
            q = p[1].lerp(p[2], k / 3)
            tube("twig", [q, q + Vector((R.uniform(-0.14, 0.14), R.uniform(-0.1, 0.1), 0.1)), q + Vector((R.uniform(-0.24, 0.24), R.uniform(-0.18, 0.18), R.uniform(0.08, 0.26)))], [0.011, 0.008, 0.002], m, 5)
    tuft((0.1, -0.12), 0.16, 22, 0.2, RED_DRY)
    settle(0.05)


def red_rock():
    m = red_stone()
    rock(0, 0, 0.34, 0.27, m)
    rock(0.37, -0.1, 0.18, 0.14, m)
    rock(-0.3, -0.15, 0.12, 0.09, m)
    tuft((-0.2, 0.2), 0.1, 16, 0.2, RED_DRY)
    settle(0.07)


def red_grass():
    tuft((0, 0), 0.15, 56, 0.34, RED_DRY, 0.018, 0.9)


# ---------- ภูเขาไฟ ----------
ASH = ["#17151a", "#29262d", "#413c45", "#625a62"]
MAGMA = ["#8a2000", "#d85200", "#f88c00", "#ffc400"]


def glow_mat(name="magma", power=0.45, rough=0.85, bump=0.6):
    """หินดำที่เรืองเฉพาะจุดสีลาวา (แดงมากกว่าน้ำเงินชัด) ใช้สีรายจุดชุดเดียวกัน"""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = mat(name, None, rough, bump=bump, scale=6, vary=0.15)
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bs, src = N["Principled BSDF"], next(n for n in N if n.type == "VERTEX_COLOR")
    sep, sub, rg = N.new("ShaderNodeSeparateColor"), N.new("ShaderNodeMath"), N.new("ShaderNodeMapRange")
    sub.operation = "SUBTRACT"
    L.new(src.outputs[0], sep.inputs[0])
    L.new(sep.outputs[0], sub.inputs[0])
    L.new(sep.outputs[2], sub.inputs[1])
    L.new(sub.outputs[0], rg.inputs[0])
    rg.inputs[1].default_value, rg.inputs[2].default_value, rg.inputs[4].default_value = 0.1, 0.8, power
    L.new(src.outputs[0], bs.inputs["Emission Color"])
    L.new(rg.outputs[0], bs.inputs["Emission Strength"])
    return m


def basalt_mat():
    return mat("basalt", "#37333b", 0.8, bump=1.0, scale=3.4, vary=0.45)


def cinder(x, y, r, h, streams, mouth=0.24):
    """กรวยภูเขาไฟ: ลาดเว้า สันร่องหยาบ ปากปล่องเรือง ธารลาวาไหลลงด้านหน้า"""
    off = R.random() * 60

    def rad(a, t):
        s = t / 0.93
        k = np.where(t < 0.93, mouth + (1 - mouth) * (1 - np.clip(s, 0, 1)) ** 1.55, mouth * (1 - 0.75 * (t - 0.93) / 0.07))
        rib = 1 - np.abs(ring_noise(a, 4.2, t * 1.4, off))
        k = k * (1 + 0.2 * ring_noise(a, 1.3, t * 1.5, off + 5) + 0.17 * (rib - 0.75) + 0.05 * ring_noise(a, 11, t * h * 4, off + 30))
        z = np.where(t < 0.93, h * s * (1 + 0.035 * ring_noise(a, 1.6, t * 0, off + 11) * s), h * (1 - 0.09 * (t - 0.93) / 0.07))
        return r * k, z

    def col(a, t, z):
        c = ramp(0.36 + 0.3 * ring_noise(a, 3, z * 1.6, off + 50) + 0.25 * ring_noise(a, 9, z * 5, off + 60) + 0.12 * t, ASH)
        hot = np.where(t > 0.945, 0.9, 0.0)
        for a0, low, w in streams:
            mid = a0 + 0.26 * np.sin(z * 2.1 + a0 * 3) * (1 - t) + 0.1 * np.sin(z * 5.2 + a0)
            d = np.abs((a - mid + math.pi) % (2 * math.pi) - math.pi)
            hot = np.maximum(hot, np.clip(1.35 - d / (w * (0.6 + 0.9 * t) * (1 + 0.9 * ring_noise(a * 0, 1, z * 2.3 + a0, off + 90))), 0, 1) * np.clip((z - low * h) / 0.25, 0, 1))
        k = np.clip(hot * 1.6, 0, 1)[:, None]
        return c * (1 - k) + ramp(hot * 0.85 + 0.12 * ring_noise(a, 6, z * 6, off + 80), MAGMA) * k

    grid_rock("cinder", x, y, -0.1, rad, int(90 + h * 34), 300, glow_mat(), col)


def ash_foot(span, d, n=9):
    for i in range(n):
        a = math.pi * (1.04 + 0.92 * i / (n - 1))
        rock(span * math.cos(a), d * math.sin(a), R.uniform(0.18, 0.4), R.uniform(0.14, 0.34), basalt_mat())


def mtn_fire_a():  # กรวยภูเขาไฟ ลาวาไหลสองสาย
    cinder(0, 0.3, 2.5, 4.3, [(-1.72, 0.06, 0.05), (-0.95, 0.34, 0.034), (-2.55, 0.5, 0.03)])
    for q in ((-1.75, -0.1, 0.7, 1.7), (1.8, -0.15, 0.72, 1.35), (0.95, -0.95, 0.5, 0.75)):
        crag(*q, basalt_mat())
    ash_foot(2.4, 1.4)
    settle(0.3)


def columns(cx, cy, n, r, h, spread=1.0, lean=0.0):
    """เสาหินบะซอลต์หกเหลี่ยมเบียดกัน กลางสูงขอบเตี้ย"""
    m = mat("column", None, 0.78, bump=0.6, scale=5, vary=0.3)
    V, F, C = [], [], []
    pts = sorted(((i * r * 1.74 + (j % 2) * r * 0.87, j * r * 1.5) for i in range(-n, n + 1) for j in range(-n, n + 1)), key=lambda p: math.hypot(*p))
    lim = n * r * 1.6 * spread
    for px, py in pts:
        q = math.hypot(px, py) / lim
        if q > 1 + R.uniform(-0.2, 0.05):
            continue
        z = max(0.08, h * (1 - q**1.7) * R.uniform(0.66, 1.08))
        z = z if q < 0.45 else z * R.uniform(0.6, 1)
        i, tone, tilt = len(V), R.uniform(0.35, 0.8), (R.uniform(-0.05, 0.05), R.uniform(-0.05, 0.05))
        for s, k, c in ((0.98, -0.1, 0.3), (0.98, z - 0.03, 0.9), (0.86, z, 1.5)):
            for e in range(6):
                a = math.pi * (e / 3 + 1 / 6)
                x, y = math.cos(a) * r * s, math.sin(a) * r * s
                V.append((cx + px + x + lean * k, cy + py * 0.9 + y, k + (x * tilt[0] + y * tilt[1]) * 4 * (k > 0)))
                C.append(ramp(np.array([tone * 0.7]), ASH)[0] * c)
        F += [[i + 6 * b + e, i + 6 * b + (e + 1) % 6, i + 6 * b + 6 + (e + 1) % 6, i + 6 * b + 6 + e] for b in range(2) for e in range(6)]
        F += [[i + 12, i + 13, i + 14, i + 15], [i + 12, i + 15, i + 16, i + 17]]
    mesh("columns", V, F, m, C)


def mtn_fire_b():  # หน้าผาเสาบะซอลต์
    columns(0, 0.35, 6, 0.2, 4.2)
    columns(-1.5, 0.05, 4, 0.19, 2.6)
    columns(1.5, 0, 4, 0.2, 2.1)
    columns(0.55, -0.85, 3, 0.17, 1.0)
    ash_foot(2.4, 1.35)
    settle(0.3)


def basalt_a():
    columns(0, 0.05, 3, 0.12, 1.15)
    rock(0.5, -0.16, 0.16, 0.12, basalt_mat())
    rock(-0.46, -0.2, 0.13, 0.1, basalt_mat())
    settle(0.12)


def ember_rock():
    """ก้อนหินที่ยังร้อนในรอยแตก"""
    for x, y, r in ((0, 0, 0.36), (0.42, -0.1, 0.2), (-0.36, -0.12, 0.17)):
        off = R.random() * 60

        def rad(a, t, r=r, off=off):
            u = t * math.pi / 2
            return r * np.cos(u) ** 0.7 * (1 + 0.3 * ring_noise(a, 1.4, t * 1.5, off)), r * 1.15 * np.sin(u) * (1 + 0.2 * ring_noise(a, 1.2, t, off + 4))

        def col(a, t, z, r=r, off=off):
            v = np.abs(ring_noise(a, 1.7, z * 3.4, off + 8))
            hot = np.clip(1 - v / 0.06, 0, 1) * np.clip(1.25 - t, 0, 1)
            k = np.clip(hot * 1.8, 0, 1)[:, None]
            return ramp(0.4 + 0.45 * ring_noise(a, 5, z * 8, off + 20), ASH) * (1 - k) + ramp(hot * 0.8, MAGMA) * k

        grid_rock("ember", x, y, -0.02, rad, 70, 150, glow_mat(), col)
    rock(0.14, -0.36, 0.1, 0.07, basalt_mat())
    settle(0.08)


def burnt_tree():
    """ต้นไม้ไหม้เป็นถ่าน กิ่งกุด ปลายยังคุ"""
    m = mat("char", "#262227", 0.85, bump=1.0, scale=11, vary=0.5, stretch=(2.4, 2.4, 0.5))
    t = [(0, 0, -0.05), (0.08, 0, 0.5), (-0.06, 0, 1.05), (0.1, 0, 1.6), (0.04, 0, 2.05)]
    tree(t, 0.17, [], None, 0, None, "dead", ribs=0.9, roots=5, grass=False)
    hot = mat("coal", "#ff7400", 0.6, vary=0.3, emit=0.5)
    for k, (x, y, z, s) in enumerate(((-0.75, -0.05, 2.0, 0.08), (0.85, 0, 2.2, 0.085), (-0.4, 0.1, 2.75, 0.07), (0.5, -0.1, 2.85, 0.07), (0.65, -0.12, 1.35, 0.055))):
        a, e = Vector(t[(2, 3, 4, 4, 2)[k]]), Vector((x, y, z))
        mid = a.lerp(e, 0.5) + Vector((0, 0, -0.14))
        tube("limb", [a, mid, e], [s, s * 0.7, s * 0.3], m, 9)
        q = mid.lerp(e, 0.4)
        tube("twig", [q, q + Vector((0.1 * (-1) ** k, 0, 0.18)), q + Vector((0.16 * (-1) ** k, 0, 0.42))], [s * 0.4, s * 0.25, 0.008], m, 6)
        ico("tip", e, (s * 0.42,) * 3, hot, 2, 0.3)
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.data.materials and o.data.materials[0].name.startswith("bark"):
            o.data.materials[0] = m
    for a in (0.5, 2.2, 3.9, 5.3):
        rock(math.cos(a) * 0.4, math.sin(a) * 0.3, 0.12, 0.08, basalt_mat())
    settle(0.1)


def fire_lily():
    """ว่านเพลิง: ใบดำแกมแดง ดอกตูมเรืองเหมือนถ่าน ไม้ของป่าหิมพานต์ถิ่นไฟ"""
    tuft((0, 0), 0.13, 26, 0.36, ["#1d1216", "#4a1a1c", "#8a2f22", "#c8542a"], 0.045, 0.8)
    for i in range(5):
        a, h = 1.26 * i, R.uniform(0.34, 0.56)
        d = Vector((math.cos(a) * 0.17, math.sin(a) * 0.13, 0))
        e = d + Vector((0, 0, h))
        tube("stem", [d * 0.2, d * 0.6 + Vector((0, 0, h * 0.6)), e], [0.014, 0.011, 0.009], mat("lilystem", "#5a2320", 0.7), 6)
        ico("bud", e, (0.034, 0.034, 0.05), mat("bud", "#ff9a10", 0.5, vary=0.1, emit=0.5), 2, 0.05)
        P = np.array([e] * 2)
        blossoms("lily_f", P, np.array([[d.x, d.y - 0.1, 0.5]] * 2), 0.12, ["#f05a00", "#ff8c00"], 6)


def ash_rock():
    m = basalt_mat()
    rock(0, 0, 0.3, 0.22, m)
    rock(0.33, -0.08, 0.17, 0.13, m)
    rock(-0.27, -0.14, 0.12, 0.08, m)
    settle(0.07)


def cells(p, w, d, cell, seed, bend=0.0):
    """แผ่นแตกแบบโวโรนอยที่ต่อลาย → (ระยะถึงรอยแตก หน่วยเมตร, ค่าสุ่มประจำแผ่น 0–1)"""
    if bend:
        p = p + bend * np.c_[loop_noise(p, w, d, cell * 0.6, seed + 1), loop_noise(p, w, d, cell * 0.6, seed + 2)]
    nx, ny = max(3, round(w / cell)), max(3, round(d / cell))
    g = np.random.default_rng(seed)
    J, T = g.uniform(0.12, 0.88, (ny, nx, 2)), g.random((ny, nx))
    q = np.c_[(p[:, 0] / w + 0.5) * nx, (p[:, 1] / d + 0.5) * ny]
    b = np.floor(q).astype(int)
    f1, f2, tone = np.full(len(p), 9e9), np.full(len(p), 9e9), np.zeros(len(p))
    for oy in (-1, 0, 1):
        for ox in (-1, 0, 1):
            i, j = (b[:, 0] + ox) % nx, (b[:, 1] + oy) % ny
            e = (b + [ox, oy] + J[j, i] - q) * [w / nx, d / ny]
            r = np.hypot(e[:, 0], e[:, 1])
            near = r < f1
            f2 = np.where(near, f1, np.minimum(f2, r))
            tone = np.where(near, T[j, i], tone)
            f1 = np.where(near, r, f1)
    return (f2 - f1) / 2, tone


def redland(w, d):
    """ดินแดงอัด: ริ้วตะกอนไล่สี ดินแตกระแหงเป็นหย่อม"""
    z = lambda p: swirl(p, w, d, (2.3, 1.0, 0.42), 61)
    grain = lambda p: loop_noise(p, w, d, 0.06, 69)

    def crack(p):
        e, _ = cells(p, w, d, 0.42, 71, 0.07)
        return np.clip(1 - e / 0.022, 0, 1) * np.clip(1.6 * loop_noise(p, w, d, 2.2, 73) + 0.15, 0, 1)

    field(
        w,
        d,
        lambda p: 0.1 * z(p) + 0.004 * grain(p) - 0.035 * crack(p),
        lambda p: ramp(0.5 + 0.24 * z(p) + 0.05 * np.sin(9 * z(p)) + 0.1 * grain(p) - 0.45 * crack(p), ["#6e2e16", "#a85429", "#c67842", "#d99a62"]),
        mat("redf", None, 0.95, vary=0),
        560,
    )
    pebbles(w, d, 5, "#8f4a28", 0.05)


def ashland(w, d):
    """ลานหินไหม้: แผ่นบะซอลต์แตก เถ้าเทาคลุม รอยแตกบางเส้นยังคุ"""
    z = lambda p: swirl(p, w, d, (2.2, 0.9, 0.4), 81)
    grain = lambda p: loop_noise(p, w, d, 0.06, 89)

    def look(p):
        e, tone = cells(p, w, d, 0.62, 91, 0.12)
        dust = np.clip(0.5 + 1.3 * loop_noise(p, w, d, 1.5, 93), 0, 1)
        return np.clip(1 - e / 0.03, 0, 1) * (1 - 0.75 * dust), tone, dust, np.clip(1.9 * loop_noise(p, w, d, 1.9, 95) - 0.62, 0, 1)

    def high(p):
        c, tone, dust, _ = look(p)
        return 0.08 * z(p) + 0.035 * tone * (1 - dust) - 0.05 * c + 0.005 * grain(p)

    def col(p):
        c, tone, dust, hot = look(p)
        k = np.clip(c * hot * 2, 0, 1)[:, None]
        return ramp(0.42 + 0.22 * (tone - 0.5) + 0.22 * z(p) + 0.12 * dust + 0.12 * grain(p) - 0.4 * c, ["#141216", "#2a272d", "#45404a", "#5f5860"]) * (1 - k) + ramp(np.clip(c * hot * 1.4, 0, 0.75), MAGMA) * k

    field(w, d, high, col, glow_mat("ashf", 1.6, 0.92, 0.3), 560)
    pebbles(w, d, 5, "#3a363e", 0.05)


def lavapool(w, d):
    """ผิวลาวา: เนื้อส้มเรือง แผ่นเปลือกดำลอยแตกออกจากกัน"""
    flow = lambda p: swirl(p, w, d, (1.6, 0.7, 0.3), 101)

    def crust(p):
        e, tone = cells(p, w, d, 0.95, 103, 0.24)
        return np.clip((e - 0.03 - 0.07 * tone) / 0.03, 0, 1) * (tone > 0.34) * np.clip(3 * loop_noise(p, w, d, 1.9, 107) + 1.1, 0, 1)

    def col(p):
        k = np.clip(crust(p) * 1.1, 0, 1)[:, None]
        return ramp(0.52 + 0.42 * flow(p) + 0.1 * loop_noise(p, w, d, 0.2, 109), ["#b92c08", "#f0600f", "#ff9a26", "#ffd25c"]) * (1 - k) + ramp(0.4 + 0.5 * loop_noise(p, w, d, 0.12, 111), ["#1f0e0c", "#4a1a10", "#7a2a12"]) * k

    field(w, d, lambda p: 0.03 * flow(p) + 0.05 * crust(p), col, glow_mat("lavaf", 1.3, 0.6, 0.2), 560)


# ---------- ของตามทาง ----------
CRYSTAL = {
    "start": ("#0f5a74", "#2fa3c5", "#b4f0fb"),
    "desert": ("#7a4a12", "#d9922e", "#ffe7ab"),
    "snow": ("#35659a", "#86c2ee", "#f0faff"),
    "badlands": ("#7a2c0c", "#e0782a", "#ffdca4"),
    "swamp": ("#0f5438", "#2fb57a", "#c6ffda"),
    "volcano": ("#6b1f08", "#e4571a", "#ffd596"),
    "wastes": ("#3d3060", "#8069bb", "#d9ccf8"),
    "abyss": ("#2a1066", "#8b4be0", "#e8c6ff"),
}


def crystal(bio):
    """ผลึกงอกจากกองหิน (สูง ~2.6 ม.): แท่งหกเหลี่ยมปลายแหลม โคนเข้มปลายเรืองแสง"""
    dk, md, lt = (srgb(c) for c in CRYSTAL[bio])
    m = mat("crystal", None, 0.12, vary=0.12, scale=3, emit=0.35)
    shards = (
        (0, 0.05, 2.45, 0.3, 0.02, 0.02),
        (0.42, 0.0, 1.7, 0.23, 0.2, 0.0),
        (-0.42, 0.02, 1.35, 0.21, -0.24, 0.0),
        (0.16, -0.34, 0.95, 0.17, 0.1, -0.16),
        (-0.24, -0.3, 0.7, 0.14, -0.16, -0.14),
        (0.68, -0.12, 0.72, 0.13, 0.3, -0.06),
    )
    for x, y, h, r, lx, ly in shards:
        V, C, a0 = [], [], R.random()
        for t, q, c in ((-0.1, 0.86, dk), (0.3, 1.0, dk * 0.4 + md * 0.6), (0.76, 0.94, md * 0.7 + lt * 0.3)):
            for k in range(6):
                a = a0 + math.pi * k / 3
                V.append((x + lx * t * h * 0.5 + math.cos(a) * r * q, y + ly * t * h * 0.5 + math.sin(a) * r * q, t * h))
                C.append(c * (0.8 if k % 2 else 1.15))
        V.append((x + lx * h * 0.5 + r * 0.2, y + ly * h * 0.5, h))
        C.append(lt)
        F = [[i * 6 + q for q in t] for i in range(2) for k in range(6) for t in ((k, (k + 1) % 6, 6 + (k + 1) % 6), (k, 6 + (k + 1) % 6, 6 + k))] + [[12 + k, 12 + (k + 1) % 6, 18] for k in range(6)]
        mesh("shard", V, F, m, C)
    for x, y, r, h in (
        (-0.62, -0.12, 0.3, 0.26),
        (0.72, 0.16, 0.32, 0.26),
        (0.38, -0.5, 0.26, 0.2),
        (-0.36, -0.52, 0.24, 0.18),
        (0.02, -0.6, 0.2, 0.15),
        (-0.2, 0.34, 0.34, 0.3),
        (0.95, -0.24, 0.14, 0.1),
    ):
        rock(x, y, r, h)


def torch():
    """เสาคบไฟปากช่องเขา: เสาไม้บนฐานหิน กระถางสำริดกลีบบัว ผ้าแดงผูก (เปลวไฟเป็นชิ้นแยก)"""
    for x, y, r, h in ((-0.17, -0.06, 0.17, 0.18), (0.17, -0.02, 0.18, 0.2), (0.0, -0.18, 0.15, 0.14), (0.02, 0.16, 0.18, 0.2)):
        rock(x, y, r, h)
    tube("post", [(0, 0, 0), (0.01, 0, 0.7), (0, 0, 1.3)], [0.1, 0.085, 0.075], bark("brown"), 12, ribs=0.15)
    gold = mat("bronze", "#b8842e", 0.35, vary=0.2, metal=0.9)
    for z in (0.95, 1.22):
        tube("band", [(0, 0, z - 0.03), (0, 0, z + 0.03)], [0.1, 0.1], gold, 14, rough=0, cap=True)
    tube("bowl", [(0, 0, 1.28), (0, 0, 1.36), (0, 0, 1.48), (0, 0, 1.54)], [0.07, 0.15, 0.215, 0.225], gold, 18, rough=0, cap=True)
    for k in range(10):
        a = 2 * math.pi * k / 10
        u = np.array([math.cos(a), math.sin(a), 0])
        tube("petal_g", [u * 0.16 + [0, 0, 1.38], u * 0.25 + [0, 0, 1.52], u * 0.25 + [0, 0, 1.63]], [0.045, 0.05, 0.004], gold, 7, rough=0)
    ico("coal", (0, 0, 1.6), (0.2, 0.2, 0.09), mat("coal", "#ff7a22", 0.9, vary=0.6, scale=16, emit=1.6), 3, 0.4, 5)
    red = mat("sash", "#a5281f", 0.75, vary=0.15)
    tube("sash", [(0, 0, 1.06), (0, 0, 1.15)], [0.112, 0.108], red, 14, rough=0.02, cap=True)
    for x, l in ((-0.05, 0.36), (0.04, 0.28)):
        mesh("sash", [(x - 0.04, -0.115, 1.09), (x + 0.04, -0.115, 1.09), (x + 0.055, -0.15, 1.09 - l), (x - 0.03, -0.16, 1.05 - l)], [[0, 1, 2, 3]], red)
    tuft((0.24, -0.14), 0.1, 26, 0.18)
    tuft((-0.26, -0.1), 0.09, 20, 0.16)


def flame():
    """เปลวไฟของคบ จุดวางอยู่ที่โคนเปลว"""
    for x, h, r, c, y in ((0, 0.62, 0.15, "#f04a06", 0.05), (-0.08, 0.42, 0.1, "#ff7a10", 0.0), (0.09, 0.36, 0.09, "#ff7a10", 0.0), (0, 0.38, 0.085, "#ffc83a", -0.12)):
        z = np.linspace(0, 1, 9)
        pts = [(x + 0.05 * math.sin(4 * t + x * 20) * t, y, t * h) for t in z]
        tube("flame", pts, [max(0.004, r * math.sin(math.pi * (0.16 + 0.84 * t) ** 0.62) * 1.05) for t in z], mat("fire" + c, c, 1, vary=0.1, emit=0.75), 14, rough=0)


# ---------- หมู่บ้าน ----------
def turn(deg):
    """หันทั้งชิ้นรอบแกนตั้ง (45 = หน้าไปขวาล่าง, -45 = หน้าไปซ้ายล่างของจอ)"""
    q = Matrix.Rotation(math.radians(deg), 4, "Z")
    bpy.context.view_layer.update()  # location ที่เพิ่งตั้งต้องเข้า matrix_world ก่อน
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.matrix_world = q @ o.matrix_world


def lathe(name, at, prof, material, sides=28):
    """ของกลึงรอบแกนตั้ง: prof = (รัศมี, สูง) จากล่างขึ้นบน"""
    x, y, z = at
    V = [(x + r * math.cos(2 * math.pi * k / sides), y + r * math.sin(2 * math.pi * k / sides), z + h) for r, h in prof for k in range(sides)]
    F = [[i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k] for i in range(len(prof) - 1) for k in range(sides)]
    o = mesh(name, V, F, material, smooth=True)
    o.modifiers.new("e", "EDGE_SPLIT").split_angle = math.radians(55)
    return o


def drape(name, nu, nv, f, material, thick=0.015):
    """ผืนผ้า: f(u, v) → จุด, u v = 0–1"""
    V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    F = [[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]
    o = mesh(name, V, F, material, smooth=True)
    o.modifiers.new("s", "SOLIDIFY").thickness = thick
    return o


def lotus(at, r, h, n, material, tip=1.12):
    """กลีบบัวหงายรอบฐาน"""
    for k in range(n):
        a = 2 * math.pi * (k + 0.5) / n
        u, w = np.array([math.cos(a), math.sin(a), 0]), 2.4 * r / n
        tube("lotus", [np.array(at) + u * r * 0.86, np.array(at) + u * r * 1.05 + [0, 0, h * 0.5], np.array(at) + u * r * tip + [0, 0, h]], [w, w * 0.95, 0.008], material, 8, rough=0)


def cloth(hexa):
    return mat("cloth" + hexa, hexa, 0.8, vary=0.15)


def khom(at, s=1.0):
    """โคมผ้าแขวน ขอบทอง พู่แดง: at = จุดแขวน"""
    x, y, z = at
    gold = wood("gold")
    beam((x, y, z), (x, y, z - 0.12 * s), 0.014, wood("dark"))
    lathe("khom", (x, y, z - 0.46 * s), [(0.09 * s, 0), (0.15 * s, 0.07 * s), (0.17 * s, 0.17 * s), (0.14 * s, 0.28 * s), (0.08 * s, 0.33 * s)], mat("khom", "#ffb861", 0.7, vary=0.15, emit=1.3), 8)
    for h, r in ((0.0, 0.1), (0.33, 0.09)):
        lathe("khom_r", (x, y, z - (0.48 - h) * s), [(0, 0), (r * s, 0), (r * s, 0.035 * s), (0, 0.035 * s)], gold, 12)
    for k in range(8):  # โครงไม้ตามเหลี่ยม
        a = 2 * math.pi * k / 8
        p = [(x + math.cos(a) * r * s, y + math.sin(a) * r * s, z - (0.46 - h) * s) for r, h in ((0.095, 0), (0.156, 0.07), (0.176, 0.17), (0.146, 0.28), (0.085, 0.33))]
        tube("rib", p, [0.009 * s] * 5, gold, 5, rough=0)
    tube("tassel", [(x, y, z - 0.48 * s), (x, y, z - 0.6 * s), (x, y, z - 0.74 * s)], [0.012 * s, 0.035 * s, 0.022 * s], cloth("#a3261e"), 8, rough=0)


def garland(pts, r=0.03, hexes=("#ffc53a", "#fff4dc")):
    """มาลัยดอกไม้ตามเส้น"""
    pts = [Vector(p) for p in pts]
    for a, b in pairwise(pts):
        n = max(1, round((b - a).length / (r * 1.5)))
        for i in range(n):
            ico("bloom", a.lerp(b, i / n), (r, r, r), cloth(hexes[(i // 2) % len(hexes)]), 2, 0.3, 3)


def small_roof(hw, run, z, drop, hexes=("#7c2f1c", "#a8472a", "#c8683c")):
    """หลังคาจั่วกระเบื้องเล็กตามแกน x: hw = ครึ่งยาว run = ยื่นข้างละ z = สัน drop = ลดลงถึงชายคา"""
    teak, dark, gold = wood("teak"), wood("dark"), wood("gold")
    g, V, F, C, cols = rng(), [], [], [], [srgb(c) for c in hexes]
    rows, n = max(4, round(run / 0.085)), round(hw * 2 / 0.127)
    for sg in (-1, 1):
        for i in range(rows):
            for k in range(n):
                x, j = -hw + 2 * hw * (k + 0.5 * (i % 2) + 0.25) / n, len(V)
                (ya, za), (yb, zb) = ((run * (0.86 * t + 0.14 * t * t), z - drop * (1.28 * t - 0.28 * t * t)) for t in (i / rows, (i + 1.3) / rows))
                c = cols[g.integers(3)] * g.uniform(0.8, 1.15)
                V += [(x - 0.06, sg * ya, za), (x + 0.06, sg * ya, za), (x + 0.06, sg * yb, zb + 0.03), (x, sg * (yb + 0.03), zb + 0.01), (x - 0.06, sg * yb, zb + 0.03)]
                F += [[j, j + 1, j + 2], [j, j + 2, j + 3], [j, j + 3, j + 4]]
                C += [c] * 5
    mesh("tiles", V, F, mat("tile", None, 0.75, bump=0.3, scale=14, vary=0.2), C)
    beam((-hw - 0.04, 0, z + 0.02), (hw + 0.04, 0, z + 0.02), 0.08, dark)
    for x in (-hw - 0.02, hw + 0.02):
        tube("finial", [(x, 0, z), (x * 1.05, 0, z + 0.1), (x * 1.04, 0, z + 0.3)], [0.05, 0.04, 0.008], gold, 8, rough=0)
        for sg in (-1, 1):
            beam((x, 0, z), (x, sg * run * 1.05, z - drop * 1.02), 0.05, teak, 0.1)


def shop_stall():
    """ร้านกลางตลาด: หลังคาผ้าลายแดงครีม แผงผลไม้ ขวดยา ไห โคม หันหน้าไปซ้ายล่าง"""
    teak, dark, old, gold = (wood(k) for k in ("teak", "dark", "old", "gold"))
    W, D = 1.25, 0.62
    for x in (-W, W):
        beam((x, -D, 0), (x, -D, 2.02), 0.085, dark)
        beam((x, D, 0), (x, D, 2.5), 0.085, dark)
        beam((x, -D, 1.98), (x, D, 2.46), 0.07, teak)
        for y in (-D, D):
            ico("foot", (x, y, 0.03), (0.12, 0.12, 0.08), stone_mat(), 3, 0.15)
    for y, z in ((-D, 2.0), (D, 2.48)):
        beam((-W - 0.12, y, z), (W + 0.12, y, z), 0.07, teak)
    n = 10  # ผ้าใบเป็นแถบ แต่ละแถบตกท้องช้างเอง ชายผ้าห้อยเป็นเขี้ยว
    for k in range(n):
        x0, x1 = -W - 0.28 + (2 * W + 0.56) * k / n, -W - 0.28 + (2 * W + 0.56) * (k + 1) / n
        m = cloth("#a92f22" if k % 2 else "#ead9b4")
        drape("awn", 4, 12, lambda u, v, a=x0, b=x1: (a + (b - a) * u, D + 0.26 - v * (2 * D + 0.72), 2.66 - 0.66 * v - 0.09 * math.sin(math.pi * v) - 0.025 * math.sin(math.pi * u)), m)
        drape("val", 4, 4, lambda u, v, a=x0, b=x1: (a + (b - a) * u, -D - 0.46 - 0.02 * math.sin(6 * u + v * 3), 2.0 - v * (0.13 + 0.13 * (1 - abs(2 * u - 1)))), m)
    beam((-W - 0.28, -D - 0.45, 2.0), (W + 0.28, -D - 0.45, 2.0), 0.04, gold)
    bx("counter", (0, -D + 0.02, 0.44), (2 * W - 0.1, 0.5, 0.78), wood("panel"), bevel=0.02)
    for i in range(9):
        x = -W + 0.1 + (2 * W - 0.2) * i / 8
        beam((x, -D - 0.245, 0.06), (x, -D - 0.245, 0.82), 0.05, teak)
    bx("top", (0, -D - 0.02, 0.86), (2 * W + 0.06, 0.66, 0.06), teak)
    drape("runner", 6, 8, lambda u, v: (-0.36 + 0.72 * u, -D - 0.36 - 0.012 * math.sin(9 * u), 0.9 - 0.5 * v), cloth("#7a1f2c"))
    beam((-0.36, -D - 0.38, 0.42), (0.36, -D - 0.38, 0.42), 0.035, gold)
    straw = mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35)
    for x, hexes, r in ((-0.98, ("#f0a024", "#e8741c"), 0.062), (-0.52, ("#b9282c", "#d8433a"), 0.055), (0.5, ("#8fb33a", "#c8c94c"), 0.06)):  # กระจาดผลไม้
        lathe("bask", (x, -D - 0.06, 0.89), [(0.12, 0), (0.17, 0.05), (0.21, 0.12), (0.225, 0.13), (0.2, 0.1)], straw, 20)
        for i in range(17):
            a, q = i * 2.4, 0.045 * math.sqrt(i)
            ico("fruit", (x + math.cos(a) * q, -D - 0.06 + math.sin(a) * q, 1.12 - 0.012 * i), (r, r, r), mat("fruit" + hexes[i % 2], hexes[i % 2], 0.4, vary=0.2), 3, 0.05)
    glass = (("#b3202c", 0.92), ("#2456b8", 1.08), ("#b3202c", 1.02))
    for i, (c, x) in enumerate(glass):  # ขวดยาแดง/น้ำเงินของร้าน
        y = -D + (0.1 if i == 2 else -0.1)
        lathe("phial", (x, y, 0.89), [(0.0, 0), (0.06, 0.01), (0.075, 0.07), (0.05, 0.14), (0.026, 0.17), (0.026, 0.22), (0.034, 0.225)], mat("glass" + c, c, 0.12, vary=0.1, emit=0.25), 16)
        ico("cork", (x, y, 1.125), (0.026, 0.026, 0.03), old, 2, 0)
    for z in (1.15, 1.6):  # ชั้นหลังร้าน
        bx("shelf", (0, D - 0.08, z), (2 * W - 0.1, 0.26, 0.04), old)
    clay = mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25)
    for i in range(9):
        x, z = -1.0 + (i % 5) * 0.48, 1.17 if i < 5 else 1.62
        lathe("jar", (x, D - 0.1, z), [(0.05, 0), (0.09, 0.07), (0.1, 0.13), (0.055, 0.2), (0.065, 0.22)], clay if i % 3 else mat("celadon", "#6f9a86", 0.3, vary=0.2), 18)
    for i in range(3):  # ผ้าพับ
        bx("bolt", (0.15 + 0.02 * i, D - 0.1, 1.655 + 0.055 * i), (0.36, 0.2, 0.05), cloth(("#7a1f2c", "#2d5a5c", "#c8912f")[i]))
    for x in (-W + 0.05, W - 0.05):
        khom((x, -D - 0.36, 1.97), 0.8)
    for x, s in ((-W - 0.42, 1.0), (-W - 0.2, 0.7)):
        lathe("big", (x, -D + (0.3 if s == 1 else -0.12), 0), [(0.13 * s, 0), (0.24 * s, 0.16 * s), (0.27 * s, 0.34 * s), (0.17 * s, 0.5 * s), (0.2 * s, 0.56 * s), (0.17 * s, 0.55 * s)], clay)
    for x, y, z in ((W + 0.4, -D + 0.15, 0.17), (W + 0.36, -D + 0.12, 0.49)):
        bx("crate", (x, y, z), (0.44 - z * 0.12, 0.4, 0.32), old)
        for s in (-0.15, 0.15):
            bx("lath", (x + s, y - 0.205, z), (0.05, 0.02, 0.32), dark)
    for i in range(16):
        tuft((R.uniform(-1.5, 1.5), R.choice((-0.98, 0.72)) + R.uniform(-0.1, 0.1)), 0.12, 18, 0.17)
    turn(-45)


def quest_board():
    """กระดานประกาศ: เสาคู่บนกองหิน หลังคากระเบื้องเล็ก ใบประกาศตราแดง"""
    teak, dark, old, gold = (wood(k) for k in ("teak", "dark", "old", "gold"))
    for x in (-0.78, 0.78):
        beam((x, 0, 0), (x, 0, 2.05), 0.11, dark)
        for dx, dy, r in ((-0.14, -0.08, 0.15), (0.13, -0.1, 0.14), (0.02, 0.13, 0.16)):
            rock(x + dx, dy, r, r * 0.9)
        ico("cap", (x, 0, 2.1), (0.07, 0.07, 0.1), gold, 2, 0)
    for i in range(5):
        bx("board", (0, 0.01, 0.78 + i * 0.205), (1.5, 0.05, 0.195), old)
    for z in (0.66, 1.72):
        beam((-0.84, -0.02, z), (0.84, -0.02, z), 0.08, teak)
    small_roof(1.08, 0.42, 2.42, 0.36)
    sheets = ((-0.5, 1.4, 0.34, 0.44, -4, "#efe0b6"), (-0.08, 1.34, 0.3, 0.38, 3, "#f6ecd0"), (0.4, 1.42, 0.42, 0.34, -2, "#e4cf9c"), (-0.42, 0.93, 0.36, 0.28, 5, "#f6ecd0"), (0.08, 0.9, 0.26, 0.32, -5, "#e4cf9c"), (0.5, 0.96, 0.32, 0.42, 3, "#efe0b6"))
    ink, wax = cloth("#5a4028"), mat("wax", "#b3201c", 0.35, vary=0.1)
    for x, z, w, h, a, c in sheets:
        q = Matrix.Translation((x, -0.05, z)) @ Matrix.Rotation(math.radians(a), 4, "Y")
        o = drape("sheet", 4, 5, lambda u, v, w=w, h=h: (w * (u - 0.5), -0.03 * abs(2 * u - 1) * v, h * (0.5 - v)), cloth(c), 0.006)
        o.matrix_world = q
        for i in range(4):
            bx("ink", q @ Vector((0, -0.02, h * (0.3 - 0.16 * i))), (w * (0.7 if i else 0.5), 0.008, 0.02), ink, q.to_3x3().to_4x4(), 0)
        ico("pin", q @ Vector((0, -0.02, h * 0.42)), (0.024, 0.024, 0.024), gold, 2, 0)
        ico("wax", q @ Vector((w * 0.28, -0.045, -h * 0.34)), (0.042, 0.02, 0.042), wax, 3, 0.15, 3)
    khom((-0.95, -0.36, 2.06), 0.72)
    for i in range(12):
        tuft((R.uniform(-1.0, 1.0), R.uniform(-0.3, 0.25)), 0.12, 18, 0.18)
    turn(12)


def map_shrine():
    """แท่นศิลาแผนที่: ฐานบัวซ้อนสองชั้น แผ่นศิลาเอียงสลักเส้นทางทอง ม้วนแผนที่กับแก้วม่วง"""
    sand, gold = masonry("sand"), wood("gold")
    lathe("base", (0, 0, 0), [(0.78, 0), (0.8, 0.1), (0.72, 0.13), (0.72, 0.22), (0, 0.22)], stone_mat(), 8)
    lathe("base2", (0, 0, 0.22), [(0.56, 0), (0.58, 0.07), (0.44, 0.12), (0.36, 0.3), (0.4, 0.5), (0.5, 0.56), (0.5, 0.62), (0, 0.62)], sand, 24)
    lotus((0, 0, 0.24), 0.46, 0.2, 14, sand)
    lotus((0, 0, 0.62), 0.36, 0.22, 14, sand, 1.35)
    q = Matrix.Translation((0, -0.02, 1.0)) @ Matrix.Rotation(math.radians(24), 4, "X")
    bx("slab", (0, -0.02, 1.0), (1.12, 0.82, 0.1), sand, Matrix.Rotation(math.radians(24), 4, "X"), 0.03)
    bx("field", q @ Vector((0, 0, 0.052)), (0.98, 0.68, 0.012), mat("slate", "#3f3a4c", 0.7, bump=0.3, vary=0.3), Matrix.Rotation(math.radians(24), 4, "X"), 0.01)
    line = mat("inlay", "#f0c050", 0.4, vary=0.1, metal=0.3, emit=0.35)
    P = lambda x, y: q @ Vector((x, y, 0.066))
    for pts in (((-0.42, -0.2), (-0.25, -0.05), (-0.28, 0.14), (-0.05, 0.22), (0.12, 0.08), (0.36, 0.16)), ((-0.25, -0.05), (0.0, -0.16), (0.2, -0.22), (0.4, -0.12)), ((0.12, 0.08), (0.2, -0.22))):
        tube("road", [P(*p) for p in pts], [0.012] * len(pts), line, 6, rough=0)
    for x, y, r in ((-0.42, -0.2, 0.035), (-0.05, 0.22, 0.03), (0.36, 0.16, 0.045), (0.4, -0.12, 0.03)):
        ico("mark", P(x, y), (r, r, r * 0.6), line, 3, 0)
    for k in range(8):  # ดาวทิศ
        a = math.pi * k / 4
        beam(P(-0.33 + 0.02 * math.cos(a), 0.0), P(-0.33 + (0.12 if k % 2 == 0 else 0.07) * math.cos(a), (0.12 if k % 2 == 0 else 0.07) * math.sin(a)), 0.012, line)
    gem, tone = mat("gem_v", None, 0.12, vary=0.12, scale=3, emit=0.45), [srgb(c) for c in ("#4a2590", "#8a4fd8", "#dcc0ff")]
    for x in (-0.6, 0.6):
        lathe("cup", (x * 0.92, 0.3, 0.2), [(0.09, 0), (0.05, 0.08), (0.045, 0.82), (0.1, 0.9), (0.12, 0.98)], gold, 14)
        for dx, dy, h, r, lean in ((0, 0, 0.42, 0.075, 0.0), (0.07, -0.03, 0.26, 0.05, 0.06), (-0.07, -0.02, 0.22, 0.045, -0.06)):
            shard((x * 0.92 + dx, 0.3 + dy, 1.12), h, r, lean, gem, tone)
    paper = cloth("#efe0b6")
    tube("scroll", [P(-0.2, -0.3) + Vector((0, -0.03, 0.04)), P(0.28, -0.27) + Vector((0, -0.03, 0.04))], [0.05, 0.05], paper, 14, rough=0, cap=True)
    tube("tie", [P(0.02, -0.29) + Vector((0, -0.03, 0.04)), P(0.06, -0.285) + Vector((0, -0.03, 0.04))], [0.056, 0.056], cloth("#a3261e"), 14, rough=0)
    garland([(0.5 * math.cos(t), -0.02 + 0.5 * math.sin(t), 0.79 - 0.06 * abs(math.sin(3 * t))) for t in np.linspace(math.pi, 2 * math.pi, 13)], 0.032)
    for i in range(12):
        a = 6.283 * i / 12
        tuft((0.86 * math.cos(a), 0.86 * math.sin(a)), 0.12, 20, 0.18)


def shard(at, h, r, lean, m, cols):
    """แท่งผลึกหกเหลี่ยมปลายแหลม cols = โคน กลาง ปลาย"""
    x, y, z = at
    dk, md, lt = cols
    V, C = [], []
    for t, q, c in ((-0.1, 0.86, dk), (0.35, 1.0, md), (0.78, 0.92, md * 0.6 + lt * 0.4)):
        for k in range(6):
            a = math.pi * k / 3 + x
            V.append((x + lean * t + math.cos(a) * r * q, y + math.sin(a) * r * q, z + t * h))
            C.append(c * (0.8 if k % 2 else 1.15))
    V.append((x + lean, y, z + h))
    C.append(lt)
    F = [[i * 6 + q for q in t] for i in range(2) for k in range(6) for t in ((k, (k + 1) % 6, 6 + (k + 1) % 6), (k, 6 + (k + 1) % 6, 6 + k))] + [[12 + k, 12 + (k + 1) % 6, 18] for k in range(6)]
    return mesh("shard", V, F, m, C)


def cave_mouth():
    """ปากถ้ำผลึก: ซุ้มหินผามืดข้างใน ผลึกฟ้างอกสองข้าง เถาไม้ห้อย หันหน้าไปขวาล่าง"""
    st = stone_mat()
    void = mat("void", "#0a1016", 1.0, vary=0)
    o = ico("hole", (0, 0.35, 0.9), (0.98, 0.4, 1.25), void, 4, 0.05)
    o.visible_shadow = False
    for x, y, r, h in ((-1.3, 0.1, 0.62, 1.5), (1.32, 0.12, 0.66, 1.62), (-1.75, 0.45, 0.6, 1.0), (1.85, 0.5, 0.62, 1.1), (-0.95, -0.15, 0.32, 0.6), (1.0, -0.2, 0.34, 0.55), (-1.5, -0.45, 0.32, 0.36), (1.55, -0.42, 0.36, 0.4)):
        rock(x, y, r, h)
    for x, z, rx, rz in ((-0.85, 2.1, 0.66, 0.46), (0.0, 2.42, 0.8, 0.48), (0.86, 2.16, 0.68, 0.48)):  # ทับหลังหิน
        k = rock(0, 0, rx, rz)
        k.location = (x, 0.15, z - rz * 0.35)
    for x, z, r in ((-0.3, 2.86, 0.5), (0.75, 2.75, 0.5), (-1.25, 2.3, 0.42)):
        k = rock(0, 0, r, r * 0.8)
        k.location = (x, 0.5, z - r * 0.28)
    dk, md, lt = (srgb(c) for c in CRYSTAL["start"])
    m = mat("crystal", None, 0.12, vary=0.12, scale=3, emit=0.55)
    for x, y, h, r, lx in ((-0.72, -0.3, 0.95, 0.14, -0.12), (-0.52, -0.46, 0.5, 0.09, 0.1), (0.74, -0.36, 0.75, 0.12, 0.14), (0.5, -0.5, 0.4, 0.08, -0.05), (-0.95, -0.5, 0.36, 0.07, -0.1)):
        shard((x, y, 0), h, r, lx, m, (dk, md, lt))
    for x, z, l in ((-0.62, 1.98, 0.62), (-0.28, 2.12, 0.42), (0.18, 2.14, 0.7), (0.58, 2.02, 0.48)):  # เถาห้อยหน้าปาก
        pts = [(x + 0.03 * math.sin(5 * t + x), -0.36 - 0.04 * math.sin(3 * t), z - l * t) for t in np.linspace(0, 1, 5)]
        tube("vine", pts, [0.016] * 5, bark("brown"), 6, rough=0)
        puff("vine_l", [((p[0], p[1], p[2]), (0.09, 0.07, 0.1)) for p in pts], 34, 0.075, LEAF)
    puff("moss", [((-0.7, 0.15, 2.66), (0.42, 0.3, 0.2)), ((0.6, 0.2, 2.78), (0.5, 0.3, 0.2)), ((-1.75, 0.3, 1.5), (0.36, 0.3, 0.2))], 150, 0.11, LEAF)
    for i in range(3):
        bx("step", (0, -0.35 - i * 0.24, 0.1 - i * 0.045), (1.15 + i * 0.16, 0.26, 0.09), st, Matrix.Rotation(R.uniform(-0.05, 0.05), 4, "Z"), 0.03)
    for i in range(16):
        tuft((R.uniform(-2.1, 2.1), R.uniform(-0.75, -0.3)), 0.14, 22, 0.2)
    turn(45)


def treasure(lid):
    """หีบสมบัติ: ไม้สักทาแดงครั่ง ขอบทองลายกระจัง · lid = เปิดฝา"""
    red, gold, dark = mat("lac", "#7c241c", 0.4, vary=0.2, bump=0.15), mat("gilt", "#d9a53c", 0.35, vary=0.2, metal=0.7), wood("dark")
    W, D, H = 0.52, 0.34, 0.42
    bx("body", (0, 0, 0.07 + H / 2), (2 * W, 2 * D, H), red, bevel=0.025)
    for x in (-W, W):
        for y in (-D, D):
            bx("foot", (x * 0.94, y * 0.94, 0.05), (0.13, 0.13, 0.1), gold)
            beam((x, y, 0.06), (x, y, 0.07 + H), 0.055, gold)
    for z in (0.09, 0.07 + H):
        for y in (-D, D):
            beam((-W, y, z), (W, y, z), 0.045, gold)
        for x in (-W, W):
            beam((x, -D, z), (x, D, z), 0.045, gold)
    for x in (-0.26, 0.26):  # ลายประจำยามหน้าหีบ
        for k in range(4):
            a = math.pi * k / 2 + math.pi / 4
            ico("leaf", (x + 0.05 * math.cos(a), -D - 0.012, 0.28 + 0.05 * math.sin(a)), (0.045, 0.014, 0.045), gold, 2, 0)
        ico("eye", (x, -D - 0.02, 0.28), (0.028, 0.02, 0.028), mat("ruby", "#d0202c", 0.15, vary=0.1, emit=0.3), 2, 0)
    n, V = 14, []
    for i in range(n + 1):  # ฝาโค้ง
        a = math.pi * i / n
        V += [(-W - 0.02, -math.cos(a) * (D + 0.02), math.sin(a) * 0.26), (W + 0.02, -math.cos(a) * (D + 0.02), math.sin(a) * 0.26)]
    parts = [mesh("lid", V, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(n)], red, smooth=True)]
    parts[0].modifiers.new("s", "SOLIDIFY").thickness = -0.04
    for x in (-W - 0.02, -0.17, 0.17, W + 0.02):
        parts.append(tube("hoop", [(x, -math.cos(a) * (D + 0.03), math.sin(a) * 0.27) for a in np.linspace(0, math.pi, 9)], [0.026] * 9, gold, 8, rough=0))
    for x in (-W - 0.005, W + 0.005):
        parts.append(mesh("end", [(x, -math.cos(a) * D, math.sin(a) * 0.25) for a in np.linspace(0, math.pi, 13)], [list(range(13))], red))
    if not lid:
        parts += [bx("hasp", (0, -D - 0.035, -0.02), (0.15, 0.04, 0.19), gold), ico("key", (0, -D - 0.062, -0.03), (0.022, 0.01, 0.034), dark, 2, 0)]
    q = Matrix.Translation((0, D, 0.09 + H)) @ (Matrix.Rotation(math.radians(-105), 4, "X") if lid else Matrix()) @ Matrix.Translation((0, -D, 0))
    for o in parts:
        o.matrix_world = q @ o.matrix_world
    if lid:
        coin = mat("coin", "#ffc63f", 0.3, vary=0.3, metal=0.5, emit=0.25)
        bx("in", (0, 0, 0.44), (2 * W - 0.08, 2 * D - 0.08, 0.05), mat("room", "#2a160c", 0.9, vary=0))
        for _ in range(16):  # หยิบของไปแล้ว เหลือเหรียญก้นหีบ
            o = lathe("coin", (0, 0, 0), [(0, 0), (0.045, 0), (0.045, 0.014), (0, 0.014)], coin, 10)
            o.matrix_world = Matrix.Translation((R.uniform(-0.4, 0.4), R.uniform(-0.24, 0.24), 0.475)) @ Matrix.Rotation(R.uniform(-0.3, 0.3), 4, "X")
    turn(-32)


def war_banner():
    """ธงค่ายมอน: เสาไม้คดปักกองหิน ผ้าแดงดำขาด หัวกะโหลกเขาควาย"""
    dark, bone = wood("dark"), mat("bone", "#d9cfb4", 0.7, bump=0.3, vary=0.25)
    for x, y, r in ((-0.16, -0.08, 0.18), (0.17, -0.05, 0.17), (0.02, 0.16, 0.2), (0.0, -0.2, 0.13)):
        rock(x, y, r, r)
    tube("pole", [(0, 0, 0), (0.03, 0, 0.9), (-0.02, 0, 1.8), (0.02, 0, 2.5)], [0.06, 0.05, 0.045, 0.035], dark, 10)
    beam((-0.42, -0.02, 2.08), (0.44, -0.02, 2.13), 0.05, dark)
    for s in (-0.34, 0.0, 0.36):
        tube("rope", [(s, -0.02, 2.07), (s, -0.02, 2.15)], [0.036, 0.036], mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35), 8, rough=0)

    def flag(u, v):
        e = 1.05 + 0.16 * math.sin(u * 19) + 0.12 * math.sin(u * 7 + 1)  # ชายผ้าขาดไม่เท่ากัน
        return (-0.36 + 0.74 * u, -0.05 - 0.05 * math.sin(4 * v + 5 * u) * v, 2.08 - v * e)

    drape("flag", 26, 16, flag, cloth("#8a1c1a"))
    ink = cloth("#231418")
    for k in range(8):  # ตราจักรดำบนผ้า
        a = math.pi * k / 4
        tube("mark", [(0.02 + 0.09 * math.cos(a), -0.11, 1.6 + 0.09 * math.sin(a)), (0.02 + 0.21 * math.cos(a + 0.35), -0.12, 1.6 + 0.21 * math.sin(a + 0.35))], [0.03, 0.006], ink, 6, rough=0)
    tube("ring", [(0.02 + 0.09 * math.cos(a), -0.11, 1.6 + 0.09 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 13)], [0.022] * 13, ink, 6, rough=0)
    ico("skull", (0.02, -0.03, 2.6), (0.13, 0.13, 0.15), bone, 4, 0.08)
    ico("snout", (0.02, -0.12, 2.5), (0.075, 0.08, 0.12), bone, 3, 0.06)
    for s in (-1, 1):
        ico("eye", (0.02 + s * 0.055, -0.135, 2.62), (0.034, 0.03, 0.034), mat("room", "#2a160c", 0.9, vary=0), 2, 0)
        tube("horn", [(0.02 + s * 0.1, -0.02, 2.66), (0.02 + s * 0.3, -0.03, 2.68), (0.02 + s * 0.42, -0.04, 2.84), (0.02 + s * 0.38, -0.04, 3.02)], [0.05, 0.045, 0.03, 0.005], mat("horn", "#4a3a2c", 0.5, bump=0.3, vary=0.3), 9, rough=0)
    tuft((0.2, -0.22), 0.12, 24, 0.18)
    tuft((-0.24, -0.12), 0.12, 24, 0.18)


def spirit_house():
    """ศาลพระภูมิ: เรือนทองจิ๋วบนเสาหิน ธูป น้ำแดง มาลัย"""
    sand, gold, red = masonry("sand"), wood("gold"), mat("lac", "#7c241c", 0.4, vary=0.2, bump=0.15)
    lathe("base", (0, 0, 0), [(0.42, 0), (0.43, 0.1), (0.3, 0.14), (0.3, 0.2), (0.14, 0.26), (0.12, 0.86), (0.2, 0.96), (0.3, 1.0), (0, 1.0)], sand, 8)
    lotus((0, 0, 0.88), 0.2, 0.14, 10, gold, 1.3)
    bx("deck", (0, 0, 1.04), (0.92, 0.8, 0.07), sand)
    for x in (-0.42, -0.14, 0.14, 0.42):
        beam((x, -0.37, 1.07), (x, -0.37, 1.18), 0.028, gold)
    beam((-0.42, -0.37, 1.18), (0.42, -0.37, 1.18), 0.03, gold)
    bx("room", (0, 0.06, 1.28), (0.5, 0.42, 0.42), red)
    bx("door", (0, -0.155, 1.26), (0.17, 0.02, 0.3), mat("glow", "#ffb457", 0.9, vary=0.3, emit=0.9))
    for x in (-0.27, 0.27):
        for y in (-0.17, 0.29):
            beam((x, y, 1.07), (x, y, 1.5), 0.045, gold)
    z, w = 1.48, 0.44
    for i in range(3):  # หลังคาซ้อนสามชั้น
        for sg in (-1, 1):
            drape("roof", 6, 5, lambda u, v, w=w, z=z, sg=sg: ((2 * u - 1) * (w + 0.04), 0.06 + sg * v * (w * 0.82), z + 0.32 - 0.36 * v + 0.12 * v * v), mat("gt", "#a8472a", 0.6, vary=0.3, bump=0.4, scale=22), 0.02)
            for x in (-w - 0.05, w + 0.05):
                pts = [(x, 0.06 + sg * v * w * 0.86, z + 0.35 - 0.36 * v + 0.12 * v * v) for v in (0, 0.4, 0.8, 1.0)] + [(x, 0.06 + sg * w * 1.0, z + 0.22)]
                tube("barge", pts, [0.022, 0.024, 0.024, 0.02, 0.004], gold, 7, rough=0)
        for x in (-w - 0.05, w + 0.05):
            tube("chofa", [(x, 0.06, z + 0.33), (x * 1.08, 0.06, z + 0.43), (x * 1.05, 0.06, z + 0.55)], [0.024, 0.018, 0.004], gold, 7, rough=0)
        z, w = z + 0.17, w * 0.74
    tube("spire", [(0, 0.06, z + 0.12), (0, 0.06, z + 0.34), (0, 0.06, z + 0.66)], [0.05, 0.028, 0.004], gold, 9, rough=0)
    garland([(0.44 * math.cos(t), -0.42, 1.12 - 0.13 * math.sin(t)) for t in np.linspace(math.pi, 0, 11)], 0.026)
    lathe("urn", (0, -0.27, 1.075), [(0.04, 0), (0.05, 0.05), (0.045, 0.08)], gold, 12)
    for x in (-0.018, 0.0, 0.018):
        beam((x, -0.27, 1.14), (x * 1.8, -0.27, 1.32), 0.008, red)
    for x, c in ((-0.28, "#d0202c"), (0.28, "#e0a62c")):
        lathe("cup", (x, -0.27, 1.075), [(0.025, 0), (0.032, 0.08)], mat("glass" + c, c, 0.12, vary=0.1, emit=0.25), 10)
    for x, y in ((-0.5, -0.2), (0.48, -0.26)):  # กระถางดาวเรือง
        lathe("pot", (x, y, 0), [(0.08, 0), (0.12, 0.16), (0.13, 0.17)], mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25), 16)
        puff("mari", [((x, y, 0.28), (0.15, 0.15, 0.13))], 260, 0.07, LEAF, [(["#ffb01c", "#ffd84a"], 0.3, 0.06)])
    for i in range(10):
        a = 6.283 * i / 10
        tuft((0.5 * math.cos(a), 0.45 * math.sin(a)), 0.12, 20, 0.17)


def lantern():
    """เสาโคมทางเดิน: เสาไม้ปลายงอนแบบคอหงส์ แขวนโคมผ้าหนึ่งใบ"""
    dark, gold = wood("dark"), wood("gold")
    for x, y, r in ((-0.12, -0.06, 0.12), (0.12, -0.05, 0.13), (0.0, 0.12, 0.13)):
        rock(x, y, r, r)
    tube("post", [(0, 0, 0), (0, 0, 1.0), (0, 0, 1.75), (0.08, 0, 2.08), (0.3, 0, 2.2), (0.5, 0, 2.12), (0.56, 0, 2.2)], [0.065, 0.055, 0.048, 0.044, 0.036, 0.026, 0.006], dark, 12, rough=0.02)
    for z in (0.55, 1.5):
        tube("band", [(0, 0, z), (0, 0, z + 0.06)], [0.066, 0.066], gold, 14, rough=0, cap=True)
    beam((0.02, 0, 1.68), (0.3, 0, 2.16), 0.03, dark)
    khom((0.44, 0, 2.13), 1.05)
    tuft((0.16, -0.12), 0.1, 22, 0.17)
    tuft((-0.16, -0.08), 0.1, 18, 0.15)


def fence(deg):
    """รั้วไม้ไผ่ยาว 1 ช่องแมพ (1.5 ม.) · deg 45 = ทอดตามแกน gy, -45 = ตามแกน gx"""
    cane = mat("cane", "#b08d4a", 0.6, bump=0.3, scale=6, vary=0.35, stretch=(3, 3, 0.7))
    for x in (-0.75, 0.75):
        beam((x, 0, 0), (x, 0, 1.08), 0.11, wood("dark"))
        ico("cap", (x, 0, 1.12), (0.075, 0.075, 0.07), wood("gold"), 2, 0)
    for i in range(6):
        x, h = -0.54 + i * 0.216, 0.9 + R.uniform(-0.05, 0.05)
        tube("cane", [(x, 0, 0), (x + R.uniform(-0.015, 0.015), 0, h * 0.5), (x, 0, h)], [0.036, 0.034, 0.031], cane, 9, rough=0.02, cap=True)
    for z in (0.3, 0.7):
        tube("rail", [(-0.75, -0.045, z), (0, -0.05, z + 0.01), (0.75, -0.045, z)], [0.03] * 3, cane, 9, rough=0.02, cap=True)
        for i in (0, 2, 4):
            ico("tie", (-0.54 + i * 0.216, -0.03, z), (0.05, 0.055, 0.03), wood("dark"), 2, 0.1)
    for _ in range(4):
        tuft((R.uniform(-0.7, 0.7), R.uniform(-0.1, 0.06)), 0.1, 18, 0.18)
    turn(deg)


def gate(deg):
    """ซุ้มประตูหมู่บ้านคร่อมทางกว้าง 2 ช่อง (3 ม.)"""
    teak, dark, gold = wood("teak"), wood("dark"), wood("gold")
    for x in (-1.5, 1.5):
        for y in (-0.28, 0.28):
            beam((x, y, 0), (x, y, 3.0), 0.16, dark)
            ico("foot", (x, y, 0.06), (0.2, 0.2, 0.16), stone_mat(), 3, 0.15)
        for z in (0.9, 1.9):
            beam((x, -0.34, z), (x, 0.34, z), 0.08, teak)
        for z in (0.55, 2.55):
            bx("band", (x, 0, z), (0.2, 0.76, 0.07), gold)
    for y in (-0.28, 0.28):
        beam((-1.95, y, 2.95), (1.95, y, 2.95), 0.15, teak)
        beam((-1.6, y, 2.5), (1.6, y, 2.5), 0.1, teak)
    for i in range(9):  # ลูกกรงระหว่างคาน
        beam((-1.2 + i * 0.3, -0.28, 2.5), (-1.2 + i * 0.3, -0.28, 2.95), 0.04, gold)
    bx("sign", (0, -0.36, 2.72), (1.15, 0.05, 0.4), mat("lac", "#7c241c", 0.4, vary=0.2, bump=0.15))
    for z in (2.52, 2.92):
        beam((-0.6, -0.38, z), (0.6, -0.38, z), 0.045, gold)
    lotus((0, -0.4, 2.62), 0.1, 0.14, 7, gold, 1.5)
    small_roof(2.15, 0.75, 3.85, 0.62)
    for x in (-1.5, 1.5):
        beam((x, 0, 2.95), (x, 0, 3.8), 0.1, dark)
    small_roof(1.1, 0.5, 4.3, 0.42)
    for x in (-1.0, 1.0):
        khom((x, -0.36, 2.5), 0.85)
    for x in (-1.5, 1.5):
        for _ in range(3):
            tuft((x + R.uniform(-0.25, 0.25), R.uniform(-0.45, 0.3)), 0.12, 20, 0.2)
    turn(deg)


def sala():
    """ศาลากลางบ้าน: โถงโล่งยกพื้น ม้านั่งรอบ เสื่อ กลองเพล"""
    house(ln=3.9, dp=3.0, stilt=0.45, wall=2.0, roof=2.0, tiles=("#7a4a14", "#a8701f", "#cf9a3a"), porch=0, jar=False, walls=False)
    teak, dark, gold = wood("teak"), wood("dark"), wood("gold")
    q, p = yard(45)
    for y in (-1.5, 1.5):  # พนักม้านั่ง เว้นช่องบันได
        for a, b in ((-1.95, -0.55), (0.55, 1.95)):
            beam(p(a, y, 1.15), p(b, y, 1.15), 0.07, teak)
            bx("seat", p((a + b) / 2, y * 0.88, 0.85), (b - a, 0.4, 0.06), teak, q)
            for i in range(7):
                x = a + (b - a) * i / 6
                beam(p(x, y, 0.5), p(x, y, 1.15), 0.04, gold)
    for i in range(3):
        bx("step", p(0, -1.75 - i * 0.24, 0.36 - i * 0.13), (1.0, 0.26, 0.1), stone_mat(), q, 0.03)
    bx("mat", p(-0.2, 0, 0.49), (2.2, 1.5, 0.02), cloth("#a3482f"), q, 0)
    bx("mat2", p(-0.2, 0, 0.5), (1.8, 1.1, 0.02), cloth("#d8b36a"), q, 0)
    a, b = p(1.25, 0.2, 1.05), p(1.25, 0.95, 1.05)
    tube("drum", [a, a.lerp(b, 0.5), b], [0.3, 0.4, 0.3], mat("lac", "#7c241c", 0.4, vary=0.2, bump=0.15), 24, rough=0)
    tube("skin", [a + (a - b) * 0.02, a], [0.29, 0.3], cloth("#ead9b4"), 24, rough=0, cap=True)
    for y in (0.35, 0.8):
        beam(p(0.98, y, 0.45), p(1.45, y, 0.9), 0.07, dark)
        beam(p(1.52, y, 0.45), p(1.05, y, 0.9), 0.07, dark)


def house2():
    """เรือนชาวบ้าน กระเบื้องคราม ผ้าตากราว"""
    house(ln=3.1, dp=2.4, stilt=0.95, wall=1.5, roof=1.85, tiles=("#1f4147", "#2f5f66", "#5b8a8c"), porch=0.9, flip=True)
    _, p = yard(-45)
    for x in (2.0, 3.3):
        beam(p(x, -1.6, 0), p(x, -1.6, 1.5), 0.06, wood("dark"))
    beam(p(1.9, -1.6, 1.45), p(3.4, -1.6, 1.45), 0.035, wood("old"))
    for x, c in ((2.1, "#a3261e"), (2.55, "#ead9b4"), (2.95, "#2d5a5c")):
        drape("wash", 5, 6, lambda u, v, x=x: tuple(p(x + 0.32 * u, -1.62 - 0.03 * math.sin(7 * u + 3 * v), 1.46 - 0.75 * v)), cloth(c), 0.012)


def thatch(at, r, h, n=1500):
    """หลังคาฟางทรงกรวย"""
    x, y, z = at
    straw = mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35)
    lathe("cone", at, [(r * 0.97, 0), (r * 0.55, h * 0.45), (0.05, h)], straw, 30)
    g = rng()
    t, a = np.sqrt(g.random(n)), g.random(n) * 6.283
    rr = r * t
    zz = z + h * (1 - t) ** 1.0 + 0.02
    P = np.c_[x + rr * np.cos(a), y + rr * np.sin(a), zz]
    d = np.c_[np.cos(a) * 0.8, np.sin(a) * 0.8, np.full(n, -h / r * 0.62)]
    for i in range(0, n, 3):
        u = d[i] / np.linalg.norm(d[i]) * g.uniform(0.2, 0.34)
        beam(tuple(P[i]), tuple(P[i] + u), 0.022, straw if i % 2 else wood("old"))
    tube("knot", [(x, y, z + h - 0.06), (x, y, z + h + 0.1), (x, y, z + h + 0.32)], [0.1, 0.07, 0.012], wood("dark"), 10, rough=0)


def granary():
    """ยุ้งข้าว: ตัวสานกลมบนเสาหกต้น หลังคาฟาง กระสอบข้าว"""
    dark, teak = wood("dark"), wood("teak")
    weave = mat("weave", "#b98f4c", 0.9, bump=1.0, scale=22, vary=0.35)
    for k in range(6):
        a = math.pi * k / 3 + 0.3
        x, y = 0.95 * math.cos(a), 0.95 * math.sin(a)
        beam((x, y, 0), (x, y, 2.5), 0.12, dark)
        ico("foot", (x, y, 0.04), (0.16, 0.16, 0.1), stone_mat(), 3, 0.15)
    lathe("deck", (0, 0, 0.66), [(0, 0), (1.15, 0), (1.15, 0.09), (0, 0.09)], teak, 24)
    lathe("body", (0, 0, 0.75), [(0.86, 0), (0.98, 0.35), (1.0, 0.9), (0.92, 1.5), (0.85, 1.65)], weave, 32)
    for z in (0.2, 0.8, 1.4):
        tube("hoop", [((1.0 - 0.04 * abs(z - 0.8)) * math.cos(t), (1.0 - 0.04 * abs(z - 0.8)) * math.sin(t), 0.75 + z) for t in np.linspace(0, 6.283, 25)], [0.03] * 25, dark, 7, rough=0)
    bx("door", (0, -0.97, 1.35), (0.5, 0.08, 0.72), teak)
    for x in (-0.27, 0.27):
        beam((x, -1.01, 0.96), (x, -1.01, 1.74), 0.06, dark)
    thatch((0, 0, 2.3), 1.5, 1.35)
    for x in (-0.2, 0.2):  # บันไดพาด
        beam((x, -1.75, 0), (x, -1.12, 0.78), 0.05, dark)
    for i in range(4):
        beam((-0.22, -1.62 + i * 0.15, 0.16 + i * 0.18), (0.22, -1.62 + i * 0.15, 0.16 + i * 0.18), 0.04, teak)
    for x, y, z in ((0.95, -1.15, 0.2), (1.35, -0.85, 0.2), (1.12, -1.0, 0.52)):
        ico("sack", (x, y, z), (0.27, 0.21, 0.2), cloth("#cdb98c"), 4, 0.12)
    for i in range(12):
        a = 6.283 * i / 12
        tuft((1.2 * math.cos(a), 1.2 * math.sin(a)), 0.12, 20, 0.19)
    turn(30)


def well():
    """บ่อน้ำก่อหิน หลังคาเล็ก รอกกับถังไม้"""
    dark, teak = wood("dark"), wood("teak")
    g = rng()
    for row in range(3):
        for k in range(14):
            a = 2 * math.pi * (k + 0.5 * (row % 2)) / 14
            o = bx("brick", (0.68 * math.cos(a), 0.68 * math.sin(a), 0.13 + row * 0.23), (0.24, 0.3, 0.215), stone_mat(), Matrix.Rotation(a, 4, "Z"), 0.045)
            o.scale = [g.uniform(0.94, 1.04)] * 3
    lathe("rim", (0, 0, 0.7), [(0.5, 0), (0.88, 0), (0.88, 0.1), (0.5, 0.1)], masonry("sand"), 28)
    lathe("water", (0, 0, 0.5), [(0, 0), (0.6, 0)], mat("jar_w", "#27434a", 0.1, vary=0), 28)
    for x in (-0.82, 0.82):
        beam((x, 0, 0), (x, 0, 2.05), 0.11, dark)
    beam((-0.95, 0, 1.6), (0.95, 0, 1.6), 0.09, teak)
    tube("drum", [(-0.25, 0, 1.6), (0.25, 0, 1.6)], [0.12, 0.12], wood("old"), 16, rough=0, cap=True)
    beam((0.1, -0.1, 1.6), (0.1, -0.1, 1.1), 0.025, mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35))
    lathe("pail", (0.1, -0.1, 0.84), [(0.12, 0), (0.16, 0.26), (0.13, 0.25)], teak, 16)
    small_roof(1.15, 0.72, 2.5, 0.55, ("#4a3420", "#6b4c2c", "#8a673c"))
    lathe("jar", (1.15, -0.4, 0), [(0.12, 0), (0.22, 0.15), (0.24, 0.3), (0.15, 0.45), (0.18, 0.5), (0.15, 0.49)], mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25), 22)
    for i in range(10):
        a = 6.283 * i / 10
        tuft((0.95 * math.cos(a), 0.95 * math.sin(a)), 0.12, 20, 0.18)
    turn(-45)


def chedi():
    """เจดีย์ประจำหมู่บ้าน: ฐานเหลี่ยมย่อมุม องค์ระฆังขาว ยอดทอง ผ้าแดงห่ม"""
    white, gold = mat("plaster", "#ddd2ba", 0.75, bump=0.35, scale=5, vary=0.25), mat("gilt", "#d9a53c", 0.35, vary=0.2, metal=0.7)
    q = Matrix.Rotation(math.radians(45), 4, "Z")
    for w, z, h in ((1.35, 0, 0.3), (1.12, 0.3, 0.32), (0.92, 0.62, 0.34)):
        for a, b in ((1, 0.78), (0.78, 1)):
            bx("base", (0, 0, z + h / 2), (2 * w * a, 2 * w * b, h), white, q, 0.04)
        for a, b in ((1.03, 0.8), (0.8, 1.03)):
            bx("lip", (0, 0, z + h - 0.03), (2 * w * a, 2 * w * b, 0.06), gold, q, 0.015)
    lotus((0, 0, 0.95), 0.72, 0.24, 18, gold, 1.15)
    lathe("bell", (0, 0, 0.98), [(0.74, 0), (0.76, 0.12), (0.66, 0.2), (0.62, 0.5), (0.55, 0.9), (0.4, 1.2), (0.26, 1.34), (0.2, 1.38)], white, 36)
    lathe("sash", (0, 0, 1.5), [(0.635, 0), (0.64, 0.02), (0.6, 0.22), (0.59, 0.23)], cloth("#c8751c"), 36)
    bx("throne", (0, 0, 2.42), (0.44, 0.44, 0.16), gold, q, 0.02)
    lathe("rings", (0, 0, 2.5), [p for i in range(9) for p in ((0.19 - i * 0.017, i * 0.11), (0.19 - i * 0.017, i * 0.11 + 0.06), (0.15 - i * 0.015, i * 0.11 + 0.08))], gold, 20)
    tube("spire", [(0, 0, 3.45), (0, 0, 3.8), (0, 0, 4.25)], [0.05, 0.03, 0.004], gold, 12, rough=0)
    ico("bud", (0, 0, 3.72), (0.07, 0.07, 0.1), gold, 3, 0)
    garland([(0.78 * math.cos(t), 0.78 * math.sin(t), 1.16 - 0.07 * abs(math.sin(3 * t))) for t in np.linspace(math.pi, 2 * math.pi, 15)], 0.034)
    for x, y in ((-1.25, -0.95), (1.25, -0.95)):
        lathe("pot", (x, y, 0), [(0.1, 0), (0.17, 0.2), (0.19, 0.22)], mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25), 16)
        puff("mari", [((x, y, 0.4), (0.22, 0.22, 0.2))], 260, 0.08, LEAF, [(["#ffb01c", "#ffd84a"], 0.3, 0.07)])
    for x, y in ((-0.35, -1.55), (0.35, -1.55)):
        beam((x, y, 0), (x, y, 0.5), 0.05, gold)
        ico("flame", (x, y, 0.58), (0.035, 0.035, 0.08), mat("ember", "#ff8a14", 0.9, vary=0.5, scale=14, emit=1.0), 2, 0)
    for i in range(16):
        a = 6.283 * i / 16
        tuft((1.5 * math.cos(a), 1.5 * math.sin(a)), 0.12, 20, 0.18)


def garden():
    """แปลงผักยกร่อง: กะหล่ำ พริก ค้างถั่ว หุ่นไล่กา"""
    soil = mat("soil", "#4a3020", 1.0, bump=1.0, scale=9, vary=0.4)
    old = wood("old")
    for y in (-0.95, 0.0, 0.95):
        ico("bed", (0, y, 0.0), (1.75, 0.36, 0.17), soil, 5, 0.12, 4)
        for sg in (-1, 1):
            beam((-1.72, y + sg * 0.38, 0.07), (1.72, y + sg * 0.38, 0.07), 0.05, old, 0.14)
    for i in range(8):
        x = -1.45 + i * 0.41
        puff("cab", [((x, -0.95, 0.22), (0.17, 0.17, 0.12))], 420, 0.13, ["#2f5a22", "#5f9438", "#9cc25a", "#d2e69a"])
        puff("chili", [((x, 0.0, 0.3), (0.13, 0.13, 0.17))], 420, 0.07, LEAF, [(["#d8281c", "#f0581c"], 0.22, 0.06)])
    for i in range(5):
        x = -1.4 + i * 0.7
        for sg in (-1, 1):
            beam((x, 0.95 + sg * 0.28, 0), (x + 0.03, 0.95 - sg * 0.05, 1.15), 0.035, old)
    beam((-1.5, 0.95, 1.08), (1.5, 0.95, 1.08), 0.035, old)
    puff("bean", [((x, 0.95, z), (0.26, 0.16, 0.26)) for x in (-1.2, -0.6, 0, 0.6, 1.2) for z in (0.35, 0.8)], 220, 0.09, LEAF, [(["#c58af0", "#f3e2ff"], 0.08, 0.05)])
    beam((1.95, -0.45, 0), (1.95, -0.45, 1.45), 0.06, old)
    beam((1.5, -0.45, 1.05), (2.4, -0.45, 1.05), 0.05, old)
    drape("shirt", 8, 6, lambda u, v: (1.6 + 0.7 * u, -0.5 - 0.06 * math.sin(math.pi * u), 1.12 - (0.5 + 0.05 * math.sin(11 * u)) * v), cloth("#2d4a7a"), 0.02)
    ico("head", (1.95, -0.47, 1.33), (0.13, 0.13, 0.15), cloth("#e2c88a"), 3, 0.08)
    lathe("hat", (1.95, -0.47, 1.4), [(0.3, 0), (0.12, 0.12), (0.02, 0.22)], mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35), 20)
    turn(-45)


def cart():
    """เกวียนบรรทุกฟาง"""
    teak, dark, gold = wood("teak"), wood("dark"), wood("gold")
    for y in (-0.62, 0.62):
        c = Vector((0, y, 0.55))
        ring = [c + Vector((0.53 * math.cos(t), 0, 0.53 * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 29)]
        tube("tyre", ring, [0.045] * 29, dark, 8, rough=0)
        for k in range(10):
            a = math.pi * k / 5
            beam(c, c + Vector((0.52 * math.cos(a), 0, 0.52 * math.sin(a))), 0.045, teak)
        tube("hub", [c + Vector((0, -0.1, 0)), c + Vector((0, 0.1, 0))], [0.1, 0.1], gold, 14, rough=0, cap=True)
    beam((0, -0.7, 0.55), (0, 0.7, 0.55), 0.08, dark)
    bx("bed", (0.05, 0, 0.72), (1.9, 0.94, 0.07), teak)
    for y in (-0.5, 0.5):
        for i in range(8):
            x = -0.85 + i * 0.26
            beam((x, y * 0.94, 0.74), (x, y * 1.12, 1.2), 0.035, teak)
        beam((-0.95, y * 1.12, 1.2), (1.05, y * 1.12, 1.2), 0.055, dark)
    for y in (-0.22, 0.22):
        tube("shaft", [(0.9, y, 0.7), (1.6, y * 0.6, 0.62), (2.25, y * 0.15, 0.25)], [0.05, 0.045, 0.035], dark, 9, rough=0)
    beam((2.2, -0.5, 0.27), (2.2, 0.5, 0.27), 0.07, teak)
    hay = ["#7a5c22", "#b8923f", "#dcbc68"]
    ico("hay", (0, 0, 1.0), (0.85, 0.45, 0.42), mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35), 4, 0.2)
    for x in (-0.5, 0, 0.5):
        tuft(Vector((x, 0, 1.18)), 0.45, 160, 0.3, hay, 0.02, 1.5)
    turn(-30)


def workshop():
    """โรงช่างโล่ง: โต๊ะช่างไม้ กองไม้ กี่ทอผ้า"""
    house(ln=4.1, dp=2.5, stilt=0.12, wall=1.8, roof=1.5, tiles=("#3f4a3a", "#5a6a50", "#7d8a68"), porch=0, jar=False, flip=True, walls=False)
    teak, dark, old = wood("teak"), wood("dark"), wood("old")
    q, p = yard(-45)
    iron = mat("iron", "#4a4d52", 0.35, vary=0.2, metal=0.8)
    bx("bench", p(-1.0, -1.75, 0.78), (1.5, 0.6, 0.1), teak, q, 0.02)
    for x in (-1.65, -0.35):
        for y in (-1.98, -1.52):
            beam(p(x, y, 0), p(x, y, 0.75), 0.09, dark)
    beam(p(-1.55, -1.75, 0.9), p(-0.5, -1.7, 0.9), 0.12, old)
    beam(p(-1.2, -1.95, 0.87), p(-0.75, -1.9, 0.87), 0.04, iron, 0.12)
    for i, (x, z) in enumerate(((0.35, 0.12), (0.6, 0.12), (0.85, 0.12), (0.47, 0.33), (0.73, 0.33), (0.6, 0.54))):
        tube("log", [p(x, -2.35 + 0.02 * i, z), p(x, -1.3, z)], [0.115, 0.12], old, 12, rough=0.03, cap=True)
    for x in (1.2, 2.1):  # กี่ทอผ้า
        for y in (-2.0, -1.2):
            beam(p(x, y, 0), p(x, y, 1.35), 0.08, dark)
        beam(p(x, -2.0, 1.32), p(x, -1.2, 1.32), 0.07, teak)
        beam(p(x, -2.0, 0.6), p(x, -1.2, 0.6), 0.07, teak)
    for y, z in ((-2.0, 0.62), (-1.2, 0.62), (-1.6, 1.32)):
        beam(p(1.15, y, z), p(2.15, y, z), 0.07, teak)
    for k, c in enumerate(("#a3261e", "#e0a62c", "#2d5a5c", "#a3261e")):
        bx("weft", p(1.65, -1.87 + k * 0.2, 0.68), (0.78, 0.19, 0.02), cloth(c), q, 0)


def kiln():
    """เตาเผาโดมอิฐ ปล่องไฟ กองฟืน โอ่งที่ปั้นแล้ว"""
    brick, clay = masonry("laterite"), mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25)
    lathe("dome", (0, 0, 0), [(1.0, 0), (1.02, 0.3), (0.95, 0.7), (0.72, 1.08), (0.4, 1.28), (0.22, 1.32)], brick, 32)
    for z, r in ((0.32, 1.03), (0.72, 0.95)):
        tube("hoop", [(r * math.cos(t), r * math.sin(t), z) for t in np.linspace(0, 6.283, 29)], [0.035] * 29, masonry("sand"), 7, rough=0.02)
    lathe("flue", (0, 0, 1.2), [(0.24, 0), (0.2, 0.7), (0.26, 0.72), (0.26, 0.84), (0.14, 0.84), (0.13, 0.4)], brick, 18)
    for k in range(9):  # ปากเตา
        a = math.pi * k / 8
        bx("arch", (0.42 * math.cos(a), -1.0, 0.3 + 0.36 * math.sin(a)), (0.17, 0.22, 0.13), masonry("sand"), Matrix.Rotation(-a, 4, "Y"), 0.02)
    ico("hole", (0, -0.93, 0.3), (0.35, 0.12, 0.31), mat("room", "#2a160c", 0.9, vary=0), 3, 0)
    ico("ember", (0, -1.0, 0.12), (0.3, 0.12, 0.13), mat("ember", "#ff8a14", 0.9, vary=0.5, scale=14, emit=1.0), 4, 0.4, 4)
    for x, z in ((-1.55, 0.1), (-1.33, 0.1), (-1.44, 0.29)):
        tube("log", [(x, -0.75, z), (x, 0.15, z)], [0.1, 0.105], wood("old"), 11, rough=0.04, cap=True)
    for x, y, k in ((1.3, -0.35, 1.0), (1.2, -0.95, 0.75), (1.65, -0.8, 0.6)):
        lathe("ware", (x, y, 0), [(0.13 * k, 0), (0.25 * k, 0.18 * k), (0.27 * k, 0.36 * k), (0.15 * k, 0.55 * k), (0.19 * k, 0.6 * k), (0.15 * k, 0.58 * k)], clay, 22)
    for i in range(12):
        a = 6.283 * i / 12
        tuft((1.1 * math.cos(a), 1.1 * math.sin(a)), 0.12, 18, 0.17)
    turn(-20)


def plot():
    """แปลงว่างยกร่องพร้อมปลูก: ดินไถ ขอบไม้ ป้ายปักรอ"""
    soil, old = mat("soil", "#4a3020", 1.0, bump=1.0, scale=9, vary=0.4), wood("old")
    for y in (-0.9, -0.3, 0.3, 0.9):
        ico("bed", (0, y, 0), (1.72, 0.27, 0.13), soil, 5, 0.12, 4)
    for sg in (-1, 1):
        beam((-1.8, sg * 1.22, 0.06), (1.8, sg * 1.22, 0.06), 0.06, old, 0.15)
        beam((sg * 1.8, -1.22, 0.06), (sg * 1.8, 1.22, 0.06), 0.06, old, 0.15)
    beam((1.55, -1.05, 0), (1.55, -1.05, 0.62), 0.05, wood("dark"))
    bx("tag", (1.55, -1.1, 0.55), (0.42, 0.04, 0.26), wood("teak"))
    turn(-45)


def pier():
    """ท่าไม้ริมบ่อ คันเบ็ดพาด ข้องใส่ปลา"""
    dark, old = wood("dark"), wood("old")
    for i in range(11):
        bx("plank", (0, -1.0 + i * 0.2, 0.32), (1.0 + R.uniform(-0.05, 0.05), 0.18, 0.05), old)
    for x in (-0.48, 0.48):
        for y in (-1.0, 0.0, 1.0):
            beam((x, y, -0.05), (x, y, 0.62 if y else 0.36), 0.1, dark)
    tube("rod", [(0.4, 0.3, 0.38), (0.2, -0.7, 0.9), (0.0, -1.75, 1.3)], [0.025, 0.018, 0.008], old, 7, rough=0)
    weave = mat("weave", "#b98f4c", 0.9, bump=1.0, scale=22, vary=0.35)
    lathe("creel", (-0.25, 0.65, 0.34), [(0.17, 0), (0.22, 0.12), (0.17, 0.3), (0.1, 0.36), (0.13, 0.42)], weave, 20)
    turn(-45)


def drying_rack():
    """ราวตากสมุนไพรกับกระด้ง"""
    dark, old = wood("dark"), wood("old")
    for x in (-0.95, 0.95):
        for sg in (-1, 1):
            beam((x, sg * 0.35, 0), (x, 0, 1.55), 0.07, dark)
    for z in (1.5, 0.95):
        beam((-1.1, 0, z), (1.1, 0, z), 0.05, old)
    for i in range(6):
        x, c = -0.78 + i * 0.31, (LEAF, ["#6b4a8a", "#b58ad8", "#e2c6f2"], ["#8a5a1c", "#c98f34", "#ecc875"])[i % 3]
        puff("herb", [((x, 0, 1.27), (0.1, 0.1, 0.2))], 330, 0.09, c)
    weave = mat("weave", "#b98f4c", 0.9, bump=1.0, scale=22, vary=0.35)
    for x, hexa in ((-0.55, "#b5391f"), (0.45, "#d8a02c")):
        lathe("tray", (x, -0.75, 0.08), [(0, 0), (0.38, 0), (0.42, 0.07), (0.38, 0.06)], weave, 26)
        ico("spice", (x, -0.75, 0.1), (0.31, 0.31, 0.05), mat("spice" + hexa, hexa, 0.9, bump=1.0, scale=30, vary=0.5), 4, 0.12, 5)
    turn(-45)


def jars():
    """กลุ่มโอ่งกับกระบุงข้างเรือน"""
    clay, dark = mat("clay", "#8c5230", 0.45, bump=0.2, vary=0.25), mat("clay_d", "#5a3a2a", 0.35, bump=0.2, vary=0.25)
    for x, y, s, m in ((-0.28, 0.1, 1.05, clay), (0.28, 0.16, 0.85, dark), (0.02, -0.24, 0.55, clay)):
        lathe("jar", (x, y, 0), [(0.15 * s, 0), (0.27 * s, 0.18 * s), (0.31 * s, 0.38 * s), (0.2 * s, 0.58 * s), (0.23 * s, 0.65 * s), (0.2 * s, 0.63 * s), (0.18 * s, 0.56 * s)], m)
        ico("water", (x, y, 0.57 * s), (0.18 * s, 0.18 * s, 0.01), mat("jar_w", "#27434a", 0.1, vary=0), 3, 0)
    straw = mat("straw", "#c9a557", 0.95, bump=0.8, scale=16, vary=0.35)
    lathe("bask", (0.46, -0.2, 0), [(0.13, 0), (0.19, 0.12), (0.2, 0.26), (0.215, 0.27), (0.19, 0.24)], straw, 20)
    for i in range(14):
        a, q = i * 2.4, 0.045 * math.sqrt(i)
        ico("rice", (0.46 + math.cos(a) * q, -0.2 + math.sin(a) * q, 0.27), (0.05, 0.05, 0.04), mat("fruit#8fb33a", "#8fb33a", 0.4, vary=0.2), 2, 0.1)
    for x, y in ((-0.5, -0.12), (0.2, -0.42), (0.6, 0.02)):
        tuft((x, y), 0.11, 20, 0.17)


def scaly(name, nu, nv, f, cols, material, lift=0.02, wrap=True):
    """ผิวเกล็ดซ้อนแบบงู: f(u, v) → (จุด, ทิศออก) · u รอบตัว v ตามยาว · cols(u, v, ขอบเกล็ด 0–1) → สี · nu/nv = จำนวนเกล็ด"""
    k = 5
    U, W = nu * k, nv * k
    V, C = [], []
    for j in range(W + 1):
        for i in range(U + (0 if wrap else 1)):
            u, v = i / U, j / W
            row = min(int(v * nv), nv - 1)
            a, b = (u * nu + 0.5 * (row % 2)) % 1 - 0.5, v * nv - row  # ตำแหน่งในเกล็ด: b = 0 โคน, 1 ปลาย
            edge = min(1.0, max(0.0, abs(a) * 1.25 + b * 0.62 - 0.42) * 2.1)  # เกล็ดปลายแหลม โคนกว้าง
            p, n = f(u, v)
            V.append(np.asarray(p) + np.asarray(n) * lift * (1 - edge) * (0.45 + 0.55 * b))
            C.append(cols(u, v, edge))
    m = U if wrap else U + 1
    F = [[j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i] for j in range(W) for i in range(U)]
    return mesh(name, V, F, material, C, True)


def naga_egg(at, r, h, lean, turn_z, tones):
    """ไข่นาคตั้งเอียงในรัง เกล็ดมุก ปลายอ่อนกว่าโคน ขอบเกล็ดทอง"""
    rot = np.array(Matrix.Rotation(turn_z, 3, "Z") @ Matrix.Rotation(lean, 3, "X"))
    lo, md, hi, gold = (srgb(c) for c in (*tones, "#d9a640"))

    def f(u, v):
        t, a = v * math.pi, u * 2 * math.pi
        q = math.sin(t) * (1 - 0.16 * math.cos(math.pi - t))  # ก้นป้านกว่าปลาย
        p = np.array([math.cos(a) * r * q, math.sin(a) * r * q, -math.cos(t) * h])
        return np.array(at) + rot @ p, rot @ unit(p / np.array([r * r, r * r, h * h]))

    def cols(u, v, e):
        c = lo * (1 - v) ** 1.5 + md * (1 - (1 - v) ** 1.5) if v < 0.6 else md * (1 - (v - 0.6) * 2.2) + hi * (v - 0.6) * 2.2
        return c * (1 - 0.8 * e) + gold * 0.3 * e

    return scaly("egg", 13, 11, f, cols, mat("naga_egg", None, 0.3, vary=0.08, scale=5), r * 0.075)


def slough(pts, radii, tones):
    """คราบนาคลอกทิ้ง พาดขอบรัง: ท่อเกล็ดสีซีด ท้องเป็นแผ่น"""
    P = [np.array(p, float) for p in pts]
    back, side, belly = (srgb(c) for c in tones)

    def at(v):
        x = min(v, 0.9999) * (len(P) - 1)
        i, t = int(x), x - int(x)
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        q = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
        return q, radii[i] * (1 - t) + radii[i + 1] * t

    def f(u, v):
        q, r = at(v)
        d = unit(at(min(1, v + 0.01))[0] - at(max(0, v - 0.01))[0])
        s = unit(np.cross(d, [0, 0, 1.0]))
        n = s * math.cos(u * 2 * math.pi) + np.cross(s, d) * math.sin(u * 2 * math.pi)
        w = 1 + 0.16 * noise.noise(Vector((u * 4, v * 26, 3.1))) - 0.2 * max(0, math.sin(v * 23)) ** 6  # คราบเหี่ยว ยุบเป็นช่วง
        return q + n * r * w * np.array([1, 1, 0.7]), n

    def cols(u, v, e):
        up = math.sin(u * 2 * math.pi)
        c = side * (1 - max(0, up)) + back * max(0, up) if up > -0.35 else belly
        band = 1 if math.sin(v * 52 + 1.6 * math.cos(u * 2 * math.pi)) < 0.35 else 0.42  # ลายพาดหลัง
        return c * (1 - 0.7 * e) * (band if up > 0.1 else 1)

    return scaly("slough", 12, 46, f, cols, mat("slough", None, 0.45, bump=0.3, vary=0.35, scale=7, trans=0.2), 0.016)


def nest_naga():
    """รังไข่นาค: วงโคลนสานรากไม้กับกก ไข่เกล็ดมุกกลางรัง คราบนาคพาดขอบ บัวกับกกขึ้นรอบ"""
    g = rng()
    mud = mat("nest_mud", "#4a3a28", 0.55, bump=1.0, scale=5, vary=0.45)
    ico("mud", (0, 0, -0.05), (1.62, 1.3, 0.2), mud, 5, 0.16, 2.2, flat=-0.04)
    ico("bowl", (0, 0, 0.1), (1.0, 0.8, 0.2), mat("nest_in", "#2a2118", 0.6, bump=0.8, scale=6, vary=0.4), 4, 0.1)
    woods = [bark("brown"), bark("grey"), bark("dead")]
    for i in range(54):  # รากกับกิ่งสานเป็นวง ขอบหน้าต่ำกว่าขอบหลัง เห็นไข่ชัด
        a0, ln = g.uniform(0, 2 * math.pi), g.uniform(0.9, 2.1)
        lay = g.random()
        ph, pts = g.uniform(0, 6), []
        for t in np.linspace(0, 1, 7):
            a = a0 + ln * t
            back = 0.5 + 0.5 * math.sin(a)
            rr = 1.2 - 0.2 * lay + 0.13 * math.sin(t * 7 + ph)
            pts.append((math.cos(a) * rr, math.sin(a) * rr * 0.82, 0.06 + lay * (0.3 + 0.26 * back) + 0.05 * math.sin(t * 9 + ph)))
        w = g.uniform(0.035, 0.085) * (1.15 - 0.4 * lay)
        tube("weave", pts, [w * 0.5, w, w * 1.1, w, w * 0.95, w * 0.7, w * 0.25], woods[i % 3], 8, rough=0.12)
    for _ in range(16):  # ปลายกิ่งชี้ออกนอกรัง
        a = g.uniform(0, 2 * math.pi)
        u = np.array([math.cos(a), math.sin(a) * 0.82, 0])
        z = g.uniform(0.18, 0.42) + 0.12 * max(0, math.sin(a))
        tube("twig", [u * 1.1 + [0, 0, z], u * 1.36 + [0, 0, z + 0.1], u * g.uniform(1.5, 1.72) + [g.normal() * 0.08, 0, z + g.uniform(0.1, 0.34)]], [0.035, 0.025, 0.008], woods[1], 6)
    straw = np.c_[(q := g.uniform(0, 2 * math.pi, 420), np.cos(q) * g.uniform(0.62, 1.05, 420))[1], np.sin(q) * g.uniform(0.5, 0.86, 420), g.uniform(0.2, 0.34, 420)]
    blades("straw", straw, 0.26, 0.022, ["#5a4a22", "#8d7a38", "#b9a558", "#d8c98a"], 1.5, 3)
    jade, pearl, dusk = ("#062a2c", "#0f5a52", "#6fae8c"), ("#1f3a34", "#5f8a72", "#d8cfa0"), ("#0a1830", "#1c4668", "#6fa3b0")
    for x, y, r, h, lean, tz, c in ((-0.02, 0.3, 0.29, 0.43, -0.08, 0.2, jade), (-0.47, 0.16, 0.25, 0.36, 0.2, 1.1, pearl), (0.46, 0.18, 0.26, 0.38, 0.2, -1.2, dusk), (-0.24, -0.2, 0.25, 0.35, 0.16, 0.5, dusk), (0.27, -0.22, 0.24, 0.34, 0.2, -0.5, jade)):
        naga_egg((x, y, 0.2 + h * 0.84), r, h, lean, tz, c)
    slough(
        [(-1.5, -0.7, 0.05), (-1.5, -0.2, 0.12), (-1.2, 0.2, 0.5), (-0.95, 0.62, 0.68), (-0.3, 0.84, 0.72), (0.4, 0.96, 0.78), (0.95, 0.6, 0.66), (1.12, 0.12, 0.5), (1.42, -0.2, 0.22), (1.3, -0.72, 0.08), (0.72, -1.08, 0.05)],
        [0.02, 0.06, 0.09, 0.115, 0.125, 0.125, 0.115, 0.1, 0.085, 0.055, 0.015],
        ("#3d5a3c", "#6d6a3e", "#a8945c"),
    )
    shell = mat("shell", None, 0.3, vary=0.1)
    for x, y, r, a0 in ((-0.86, -1.02, 0.15, 0.4), (-0.6, -1.16, 0.09, 2.0)):  # เปลือกไข่แตกหน้ารัง
        V, C = [], []
        for j in range(7):
            for k in range(20):
                t, a = j / 6 * (1.25 + 0.3 * math.sin(k * 2.3) * (j == 6)), 2 * math.pi * k / 20 + a0
                V.append((x + math.cos(a) * r * math.sin(t), y + math.sin(a) * r * math.sin(t), 0.03 + r * (1 - math.cos(t))))
                C.append(srgb("#0f5a52") * (1 - j / 7) + srgb("#b9b48c") * j / 7)
        o = mesh("shell", V, [[j * 20 + k, j * 20 + (k + 1) % 20, (j + 1) * 20 + (k + 1) % 20, (j + 1) * 20 + k] for j in range(6) for k in range(20)], shell, C, True)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.012
    for x, y, n, h in ((-1.4, 0.62, 26, 0.95), (1.46, 0.6, 30, 1.05), (1.62, -0.18, 14, 0.6)):  # กกหลังรัง
        p = np.c_[x + g.normal(size=n) * 0.13, y + g.normal(size=n) * 0.08, np.zeros(n)]
        blades("reed", p, h, 0.036, ["#24401a", "#4b7428", "#8aa644", "#c0c468"], 0.28, 4)
        for q in p[::7]:
            tube("cat", [q, q + [0.02, 0, h * 0.7], q + [0.05, 0, h * 1.05]], [0.009, 0.008, 0.007], mat("stem", "#5b7a2a", 0.6, vary=0), 5, rough=0)
            tube("cat", [q + [0.05, 0, h * 1.02], q + [0.06, 0, h * 1.02 + 0.2]], [0.03, 0.027], mat("cattail", "#6b4020", 0.9), 7, rough=0, cap=True)
    for x, y in ((-1.35, -0.5), (1.38, -0.62), (0.3, -1.3), (-0.3, -1.28), (-1.6, 0.1)):
        tuft((x, y), 0.16, 32, 0.2)
    puff("moss", [((-1.02, -0.5, 0.26), (0.24, 0.14, 0.06)), ((0.62, -0.92, 0.18), (0.2, 0.1, 0.05)), ((1.0, 0.62, 0.5), (0.2, 0.12, 0.06))], 130, 0.05, ["#2c4a1c", "#55782c", "#86a344", "#a8bb5a"])


def bone(a, b, r=0.035):
    """กระดูกท่อน หัวท้ายปุ่มคู่"""
    m, a, b = mat("bone", "#94825e", 0.6, bump=0.4, scale=9, vary=0.3), np.array(a, float), np.array(b, float)
    d = unit(b - a)
    w = unit(np.cross(d, [0, 0, 1.0]) + [1e-3, 0, 0])
    tube("bone", [a, (a + b) / 2, b], [r, r * 0.7, r], m, 8, rough=0.05)
    for q in (a, b):
        for k in (-1, 1):
            ico("knob", q + w * k * r * 0.8, (r * 1.15,) * 3, m, 2, 0.1)


def skull(at, s=1.0, tusk=False):
    """กะโหลกสัตว์หันมาทางกล้อง"""
    x, y, z = at
    m, dk = mat("bone", "#94825e", 0.6, bump=0.4, scale=9, vary=0.3), mat("void", "#0a1016", 1.0, vary=0)
    ico("skull", (x, y, z + 0.15 * s), (0.125 * s, 0.14 * s, 0.1 * s), m, 4, 0.1)
    ico("brow", (x, y - 0.09 * s, z + 0.19 * s), (0.135 * s, 0.055 * s, 0.035 * s), m, 3, 0.15)
    tube("snout", [(x, y - 0.05 * s, z + 0.13 * s), (x, y - 0.2 * s, z + 0.09 * s), (x, y - 0.38 * s, z + 0.05 * s)], [0.1 * s, 0.075 * s, 0.05 * s], m, 12, rough=0.08, cap=True)
    ico("nose", (x, y - 0.385 * s, z + 0.085 * s), (0.026 * s, 0.035 * s, 0.025 * s), dk, 2, 0)
    for k in (-1, 1):
        ico("eye", (x + k * 0.082 * s, y - 0.125 * s, z + 0.145 * s), (0.034 * s, 0.045 * s, 0.03 * s), dk, 2, 0)
        if tusk:
            tube("tusk", [(x + k * 0.05 * s, y - 0.3 * s, z + 0.05 * s), (x + k * 0.15 * s, y - 0.42 * s, z + 0.05 * s), (x + k * 0.18 * s, y - 0.44 * s, z + 0.24 * s)], [0.035 * s, 0.026 * s, 0.006 * s], m, 8, rough=0)


def mound(rx, ry, h, hexa, name="earth"):
    ico(name, (0, 0, -0.05), (rx, ry, h), mat("nest_" + name + hexa, hexa, 0.9, bump=1.0, scale=5, vary=0.45), 5, 0.16, 2.2, flat=-0.04)


def nest_kumbhan():
    """กระโจมกุมภัณฑ์: หนังสัตว์เย็บปะบนโครงไม้ ปากกระโจมมืด กองไฟ รั้วไม้แหลม กระบองพิง"""
    g = rng()
    mound(1.75, 1.35, 0.13, "#54452f")
    hides = [mat(f"hide{i}", c, 0.85, bump=0.7, scale=4, vary=0.5) for i, c in enumerate(("#6b4a30", "#84603e", "#59402f", "#937350"))]
    top, n = np.array([0.0, 0.3, 2.05]), 9
    void = mat("void", "#0a1016", 1.0, vary=0)

    def ring(a, t):
        return np.array([math.cos(a) * 1.2, 0.3 + math.sin(a) * 0.95, 0.0]) * (1 - t) + top * t

    for k in range(n):  # ผืนหนังรอบโครง เว้นช่องหน้า
        a0 = -math.pi / 2 + 0.3 + k * (2 * math.pi - 0.6) / n
        a1 = a0 + (2 * math.pi - 0.6) / n + 0.1

        def f(u, v, a0=a0, a1=a1):
            q = ring(a0 + (a1 - a0) * u, v * 0.93)
            sag = 1 - 0.11 * math.sin(math.pi * u) * (1 - v)
            return tuple((q - [0, 0.3, 0]) * [sag, sag, 1] + [0, 0.3, 0.03 + 0.05 * abs(math.sin(u * 9 + a0 * 3)) * (1 - v) ** 4])

        drape("hide", 14, 12, f, hides[k % 4], 0.03)
        for t in np.linspace(0.08, 0.85, 9):  # รอยเย็บ
            q = (ring(a1 - 0.06, t) - [0, 0.3, 0]) * [1.02, 1.02, 1] + [0, 0.3, 0.03]
            w = np.array([-math.sin(a1), math.cos(a1), 0]) * 0.055 * (1 - t * 0.6)
            tube("stitch", [q - w, q + [0, 0, 0.012], q + w], [0.009] * 3, mat("sinew", "#c9b68c", 0.7, vary=0.1), 5, rough=0)
    lathe("in", (0, 0.32, 0), [(0.78, 0.0), (0.42, 0.85), (0.02, 1.75)], void, 24)
    for k in range(8):  # ปลายไม้โครงโผล่เหนือยอด
        a = k * math.pi / 4 + 0.3
        u = np.array([math.cos(a), math.sin(a), 0])
        tube("pole", [top - u * 0.1 - [0, 0, 0.2], top + u * 0.1 + [0, 0, 0.16], top + u * g.uniform(0.2, 0.32) + [0, 0, g.uniform(0.36, 0.55)]], [0.035, 0.03, 0.02], bark("grey"), 7)
    tube("tie", [top + [0.13 * math.cos(t), 0.13 * math.sin(t), 0.0] for t in np.linspace(0, 6.5, 14)], [0.03] * 14, mat("rope", "#a88c58", 0.9, vary=0.3), 6)
    for k in (-1, 1):  # เสาปากกระโจม
        tube("post", [(k * 0.42, -0.72, 0), (k * 0.3, -0.42, 0.7), (k * 0.06, 0.12, 1.75)], [0.05, 0.045, 0.035], bark("brown"), 8)
    skull((0, -0.42, 0.98), 1.25, True)
    for x, y in [(-1.62, -0.1), (-1.72, 0.25), (-1.58, 0.58), (-1.32, 0.86), (1.62, -0.1), (1.72, 0.25), (1.58, 0.58), (1.32, 0.86)]:  # รั้วไม้แหลมเอนออก
        o = np.array([x, y, 0]) * 0.13
        h = g.uniform(0.68, 0.95)
        tube("spike", [(x, y, -0.05), (x + o[0], y + o[1], h * 0.75), (x + o[0] * 1.6, y + o[1] * 1.6, h)], [0.065, 0.055, 0.008], bark("brown" if g.random() < 0.6 else "dead"), 7)
    for k in (-1, 1):
        tube("rail", [(k * 1.68, -0.18, 0.36), (k * 1.86, 0.28, 0.4), (k * 1.42, 0.94, 0.38)], [0.03] * 3, bark("grey"), 6)
    for i in range(9):  # วงหินกองไฟ
        a = i * 2 * math.pi / 9
        ico("hearth", (0.92 + math.cos(a) * 0.27, -0.92 + math.sin(a) * 0.2, 0.04), (0.075, 0.065, 0.06), stone_mat(), 2, 0.3)
    for i in range(5):
        a = i * 1.26
        tube("log", [(0.92 + math.cos(a) * 0.2, -0.92 + math.sin(a) * 0.15, 0.04), (0.92, -0.92, 0.15)], [0.035, 0.03], bark("dead"), 7)
    for i in range(7):
        a = i * 0.9
        x, y, h = 0.92 + math.cos(a) * 0.06, -0.92 + math.sin(a) * 0.05, 0.2 + 0.2 * (i % 3) / 2
        tube("fire", [(x, y, 0.08), (x + 0.03, y, 0.08 + h * 0.5), (x - 0.02, y, 0.08 + h)], [0.05, 0.045, 0.004], mat("fire" + str(i % 2), ("#d63c06", "#f08a12")[i % 2], 0.6, vary=0.1, emit=0.9), 7, rough=0)
    tube("club", [(-0.98, -0.78, 0.0), (-0.88, -0.62, 0.5), (-0.8, -0.5, 0.95)], [0.12, 0.09, 0.035], bark("brown"), 10, cap=True)
    for i in range(7):
        a = i * 2.4
        q = np.array([-0.96, -0.76, 0.1 + i * 0.045])
        tube("stud", [q, q + np.array([math.cos(a), math.sin(a), 0.1]) * 0.17], [0.024, 0.003], mat("iron", "#5a5650", 0.4, metal=0.8), 6, rough=0)
    bone((-0.45, -1.12, 0.04), (-0.08, -1.2, 0.05))
    bone((-0.2, -1.02, 0.05), (-0.4, -1.28, 0.04), 0.028)
    for x, y in ((-1.4, -0.55), (1.45, -0.62), (0.3, -1.25), (-1.0, -1.1)):
        tuft((x, y), 0.15, 28, 0.18)


def nest_pret():
    """ป่าช้าเปรต: เนินหลุมศพ ไม้ตายบิด หินปักเอียง ผ้าขาวขาดห้อย หม้อดินแตก กระดูก เทียนริบหรี่"""
    g = rng()
    mound(1.7, 1.3, 0.16, "#3b352e")
    ico("grave", (0.12, -0.12, 0.1), (0.95, 0.5, 0.3), mat("nest_earth#3b352e", "#3b352e", 0.9), 5, 0.2, 2.6)
    wd = bark("dead")
    trunk = [(-0.62, 0.55, 0), (-0.52, 0.5, 0.6), (-0.72, 0.52, 1.15), (-0.42, 0.5, 1.7), (-0.52, 0.5, 2.2)]
    tube("trunk", trunk, [0.24, 0.16, 0.13, 0.09, 0.03], wd, 12, ribs=0.6)
    arms = []
    for i, d, ln in ((2, (0.95, -0.1, 0.22), 1.15), (2, (-0.8, -0.1, 0.4), 0.75), (3, (0.75, 0, 0.55), 0.95), (3, (-0.85, 0, 0.3), 0.8), (1, (-0.9, -0.2, 0.55), 0.6)):
        a, d = np.array(trunk[i]), np.array(d)
        p = [a, a + d * ln * 0.45 + [0, 0, 0.1], a + d * ln * 0.75 - [0, 0, 0.02], a + d * ln + [0, 0, 0.12]]
        tube("arm", p, [0.075, 0.05, 0.035, 0.008], wd, 8)
        for k in range(3):
            q = p[1] + (p[3] - p[1]) * (0.25 + k * 0.28)
            tube("twig", [q, q + [g.normal() * 0.12, 0, 0.17], q + [g.normal() * 0.2, 0, 0.33]], [0.022, 0.014, 0.004], wd, 5)
        arms.append(p)
    rag = mat("rag", "#8f8a7c", 0.95, vary=0.5, scale=5)
    for p, t, ln in ((arms[0], 0.55, 0.72), (arms[0], 0.95, 0.5), (arms[1], 0.8, 0.6), (arms[2], 0.7, 0.66), (arms[3], 0.85, 0.7)):  # ผ้าขาวขาดห้อยกิ่ง
        q, w, ph = p[1] + (p[3] - p[1]) * t, g.uniform(0.17, 0.24), g.uniform(0, 6)
        drape("rag", 5, 12, lambda u, v, q=q, w=w, ph=ph, ln=ln: (q[0] + (u - 0.5) * w * (1 - 0.25 * v) + 0.03 * math.sin(v * 5 + ph), q[1] - 0.05 + 0.04 * math.sin(u * 5 + v * 7 + ph), q[2] + 0.02 - v * ln * (0.9 + 0.1 * math.sin(u * 5 + ph))), rag, 0.008)
    for x, y, h, lean in ((0.78, 0.36, 0.8, 0.14), (1.24, 0.0, 0.58, -0.2), (0.28, 0.62, 0.62, -0.1), (-1.3, -0.02, 0.6, 0.24), (1.02, 0.8, 0.5, 0.2)):  # หินปักหลุม
        o = rock(0, 0, 0.19, h * 0.62)
        o.scale = (1, 0.5, 1)
        o.matrix_world = Matrix.Translation((x, y, 0.02)) @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Scale(0.5, 4, (0, 1, 0))
    clay = mat("urn", "#6d4a34", 0.6, bump=0.4, vary=0.35)
    for x, y, s in ((-0.98, -0.6, 0.95), (1.16, -0.56, 0.75)):
        lathe("urn", (x, y, 0), [(0.13 * s, 0), (0.24 * s, 0.14 * s), (0.27 * s, 0.32 * s), (0.17 * s, 0.48 * s), (0.2 * s, 0.55 * s), (0.17 * s, 0.53 * s), (0.14 * s, 0.44 * s)], clay)
        ico("ash", (x, y, 0.46 * s), (0.14 * s, 0.14 * s, 0.02), mat("ash", "#77736b", 1.0), 3, 0.2)
    skull((0.32, -0.58, 0.16), 1.0)
    skull((0.02, -0.68, 0.1), 0.85)
    for a, b in (((-0.42, -0.62, 0.14), (-0.1, -0.84, 0.08)), ((0.55, -0.76, 0.06), (0.9, -0.84, 0.05)), ((-0.35, -0.86, 0.06), (-0.62, -0.7, 0.08))):
        bone(a, b, 0.028)
    for k in range(5):  # มือกระดูกโผล่จากเนิน
        x = 0.52 + (k - 2) * 0.045
        tube("finger", [(0.52, -0.3, 0.3), (x, -0.33, 0.5), (x + (k - 2) * 0.02, -0.4, 0.62 - abs(k - 2) * 0.035)], [0.028, 0.018, 0.007], mat("bone", "#94825e", 0.6), 6)
    wax, fl = mat("wax", "#d8c9a0", 0.5, vary=0.1), mat("ghost", "#2fb87e", 0.5, vary=0, emit=1.6)
    for x, y, h in ((-0.6, -0.98, 0.13), (-0.48, -1.04, 0.09), (0.7, -1.02, 0.12), (0.3, -0.98, 0.08), (1.42, -0.32, 0.1)):
        tube("candle", [(x, y, 0), (x, y, h)], [0.034, 0.03], wax, 9, rough=0, cap=True)
        tube("flame", [(x, y, h + 0.02), (x, y, h + 0.07), (x + 0.008, y, h + 0.15)], [0.012, 0.024, 0.003], fl, 7, rough=0)
    for x, y in ((-1.42, -0.42), (1.5, 0.3), (0.05, -1.2), (-1.05, 0.7), (1.2, -0.9)):
        tuft((x, y), 0.17, 30, 0.24, ["#2a2a1c", "#4e4a30", "#77704a", "#988f62"])


def nest_hera():
    """หลุมไข่เหรา: แอ่งดินขุดขอบนูน ไข่หนังลายจุดซ้อนกัน รอยเล็บ แผ่นเกล็ดหลัง ซี่โครงปักรอบ"""
    g = rng()
    earth = mat("nest_burrow", "#76603f", 0.95, bump=1.0, scale=6, vary=0.4)
    nu, nv, V = 72, 22, []
    for j in range(nv + 1):  # หน้าตัดหลุม: ก้นแอ่ง → ขอบนูน → ลาดออก
        t = j / nv
        for i in range(nu):
            a = 2 * math.pi * i / nu
            z = 0.06 + 0.42 * math.exp(-(((t - 0.6) / 0.17) ** 2)) * (1 + 0.24 * math.sin(a)) - 0.12 * max(0, t - 0.85) / 0.15
            q = noise.noise(Vector((math.cos(a) * t * 3.2, math.sin(a) * t * 3.2, 4.0)))
            groove = 0.09 * max(0, math.sin(a * 15)) ** 5 * math.exp(-(((t - 0.7) / 0.14) ** 2))  # รอยเล็บครูดขอบ
            r = t * (1 + 0.07 * q)
            V.append((math.cos(a) * r * 1.68, math.sin(a) * r * 1.32, z + 0.1 * q * (0.3 + t) - groove))
    F = [[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i] for j in range(nv) for i in range(nu)]
    mesh("burrow", V, F, earth, smooth=True)
    tones = (("#5a4630", "#a88f62"), ("#4a3530", "#94765c"), ("#5b5336", "#b6a878"))
    spots = [(-0.45, 0.16), (0.0, 0.3), (0.46, 0.14), (-0.24, -0.16), (0.24, -0.18), (0.0, 0.05), (-0.62, -0.1), (0.66, -0.12), (0.02, -0.36)]
    for i, (x, y) in enumerate(spots):  # ไข่ยาวผิวหนัง นอนเอียงคนละทาง
        dk, lt = (srgb(c) for c in tones[i % 3])
        rot = np.array(Matrix.Rotation(g.uniform(0, 6.28), 3, "Z") @ Matrix.Rotation(g.uniform(0.6, 1.3), 3, "X"))
        s, at = g.uniform(0.9, 1.1), np.array([x, y, 0.27 if i == 5 else 0.2])
        V, C = [], []
        for j in range(25):
            for k in range(32):
                t, a = math.pi * j / 24, 2 * math.pi * k / 32
                p = np.array([math.cos(a) * math.sin(t) * 0.165, math.sin(a) * math.sin(t) * 0.165, -math.cos(t) * 0.245]) * s
                n = noise.noise(Vector(p * 17) + Vector((i * 3.1, 0, 0)))
                V.append(at + rot @ (p * (1 + 0.05 * n)))
                C.append(dk * 0.6 if n > 0.24 else dk * 0.4 + lt * 0.6)
        mesh("egg", V, [[j * 32 + k, j * 32 + (k + 1) % 32, (j + 1) * 32 + (k + 1) % 32, (j + 1) * 32 + k] for j in range(24) for k in range(32)], mat("leather_egg", None, 0.38, bump=0.4, scale=14, vary=0.2), C, True)
    m = mat("bone", "#94825e", 0.6, bump=0.4, scale=9, vary=0.3)
    for a in (0.35, 0.75, 1.15, 2.0, 2.4, 2.8):  # ซี่โครงปักโค้งเข้าหาหลุม
        u, h = np.array([math.cos(a) * 1.2, math.sin(a) * 0.95, 0]), 0.95 + 0.2 * math.sin(a)
        tube("rib", [u * 1.08 + [0, 0, 0.2], u * 1.2 + [0, 0, 0.2 + h * 0.5], u * 1.02 + [0, 0, 0.2 + h * 0.88], u * 0.74 + [0, 0, 0.2 + h]], [0.06, 0.05, 0.035, 0.008], m, 8)
    scute = mat("scute", "#4b4a5e", 0.4, bump=0.5, scale=8, vary=0.35)
    for i in range(9):  # เกล็ดหลังที่หลุดร่วง
        a, r = g.uniform(3.4, 6.0), g.uniform(1.18, 1.5)
        o = ico("scute", (0, 0, 0), (0.11, 0.075, 0.03), scute, 3, 0.15)
        o.matrix_world = Matrix.Translation((math.cos(a) * r, math.sin(a) * r * 0.78, 0.13)) @ Matrix.Rotation(g.uniform(0, 6), 4, "Z") @ Matrix.Rotation(g.uniform(-0.4, 0.4), 4, "X")
    skull((0.98, -0.72, 0.18), 1.1)
    bone((-1.05, -0.78, 0.18), (-0.68, -0.98, 0.14))
    bone((-1.0, -0.98, 0.1), (-0.76, -0.72, 0.2), 0.026)
    for x, y, r, h in ((-1.42, 0.52, 0.26, 0.24), (1.46, 0.46, 0.3, 0.3), (1.62, 0.02, 0.16, 0.14)):
        rock(x, y, r, h)
    for x, y in ((-1.52, -0.3), (1.5, -0.42), (0.2, -1.28), (-1.12, 0.92)):
        tuft((x, y), 0.15, 26, 0.24, DRY)


def nest_kochasi():
    """ถ้ำคชสีห์: เพิงหินใหญ่ปากมืด ฟางปูนอน งาหลุดปัก กระดูกเหยื่อ รอยเล็บบนหิน"""
    g = rng()
    mound(1.95, 1.4, 0.13, "#5a4a34")
    void = mat("void", "#0a1016", 1.0, vary=0)
    o = ico("hole", (0, 0.3, 0.5), (0.95, 0.42, 0.95), void, 4, 0.04)
    o.visible_shadow = False
    for x, y, r, h in ((-1.18, 0.3, 0.62, 1.25), (1.2, 0.32, 0.66, 1.35), (-1.55, 0.02, 0.4, 0.62), (1.6, 0.05, 0.42, 0.7), (-0.6, 0.85, 0.7, 1.4), (0.6, 0.85, 0.72, 1.45), (-1.25, -0.4, 0.26, 0.3), (1.36, -0.42, 0.28, 0.3)):
        rock(x, y, r, h)
    for x, z, rx, rz in ((-0.58, 1.42, 0.74, 0.36), (0.56, 1.5, 0.78, 0.4), (0.02, 1.78, 0.66, 0.36)):  # หลังคาหินพาดปากถ้ำ
        k = rock(0, 0, rx, rz)
        k.location = (x, 0.2, z - rz * 0.35)
    for o in bpy.context.scene.objects:  # ส่วนใต้ดินไม่โผล่พ้นขอบเนิน
        if o.name.startswith("rock") and o.location.z == 0:
            for v in o.data.vertices:
                v.co.z = max(v.co.z, -0.02)
    st = np.c_[g.normal(size=520) * 0.42, -0.42 + g.normal(size=520) * 0.17, g.uniform(0.03, 0.12, 520)]
    blades("bed", st, 0.24, 0.022, ["#5a4720", "#94783a", "#c4a457", "#dcc584"], 1.7, 3)
    tusk = mat("ivory", "#b39c68", 0.35, bump=0.2, vary=0.25)
    for k in (-1, 1):  # งาคู่ปักหน้าถ้ำ
        tube("tusk", [(k * 0.9, -0.5, -0.02), (k * 1.16, -0.62, 0.52), (k * 1.08, -0.66, 1.05), (k * 0.74, -0.62, 1.42)], [0.12, 0.105, 0.07, 0.008], tusk, 12, rough=0.03)
        tube("band", [(k * 1.12 + math.cos(t) * 0.115, -0.6 + math.sin(t) * 0.115, 0.44 + 0.02 * k) for t in np.linspace(0, 6.6, 14)], [0.02] * 14, mat("rope", "#a88c58", 0.9, vary=0.3), 6)
    claw = mat("claw", "#2c241c", 1.0, vary=0)
    for x0, z0 in ((-1.24, 0.86), (1.2, 0.98)):  # รอยเล็บสามรอยบนหินข้างปากถ้ำ
        for i in range(3):
            x = x0 + i * 0.1
            tube("claw", [(x, -0.24, z0), (x + 0.03, -0.31, z0 - 0.16), (x + 0.02, -0.33, z0 - 0.33)], [0.005, 0.019, 0.004], claw, 6, rough=0)
    skull((0.5, -0.88, 0.04), 1.35, True)
    for a, b, r in (((-0.62, -0.92, 0.06), (-0.18, -1.05, 0.05), 0.04), ((-0.5, -1.1, 0.05), (-0.3, -0.84, 0.09), 0.034), ((0.05, -0.92, 0.05), (0.2, -1.16, 0.04), 0.03)):
        bone(a, b, r)
    for i in range(5):  # ซี่โครงเหยื่อ
        x = -1.02 + i * 0.085
        tube("rib", [(x, -0.78, 0.03), (x + 0.02, -0.9, 0.22), (x + 0.05, -1.08, 0.24), (x + 0.06, -1.18, 0.1)], [0.02, 0.018, 0.013, 0.005], mat("bone", "#94825e", 0.6), 6)
    puff("moss", [((-0.55, 0.12, 1.72), (0.34, 0.24, 0.1)), ((0.72, 0.15, 1.82), (0.32, 0.24, 0.1))], 140, 0.09, LEAF)
    for x, y in ((-1.6, -0.5), (1.65, -0.5), (0.95, -1.12), (-0.9, -1.25), (1.85, 0.25), (-1.88, 0.25)):
        tuft((x, y), 0.17, 32, 0.24)


def nest_ruin():
    """ซากรัง: เนินดินยุบ กิ่งหัก เศษหิน เถ้า ใช้ร่วมกันทุกชนิดตอนรังถูกพัง"""
    g = rng()
    mound(1.5, 1.15, 0.12, "#3e342a")
    ico("ash", (0, 0, 0.02), (0.9, 0.62, 0.1), mat("cinder", "#24211e", 1.0, bump=1.0, scale=8, vary=0.5), 5, 0.3, 2.4)
    for i in range(34):
        a, r, z = g.uniform(0, 6.28), g.uniform(0.2, 1.15), g.uniform(0.05, 0.16)
        d, ln = g.uniform(0, 6.28), g.uniform(0.18, 0.5)
        p = np.array([math.cos(a) * r, math.sin(a) * r * 0.78, z])
        q = p + [math.cos(d) * ln, math.sin(d) * ln * 0.8, g.uniform(-0.02, 0.24)]
        tube("stick", [p, (p + q) / 2 + [0, 0, 0.03], q], [g.uniform(0.03, 0.06), 0.035, 0.012], (bark("dead"), bark("brown"), mat("char", "#1c1815", 1.0, bump=0.8))[i % 3], 7)
    for x, y, r in ((-0.85, 0.42, 0.2), (0.9, 0.36, 0.24), (0.62, -0.5, 0.13), (-0.68, -0.52, 0.12), (0.1, 0.62, 0.15)):
        rock(x, y, r, r * 0.85)
    bone((-0.2, -0.72, 0.07), (0.14, -0.82, 0.06), 0.028)
    for x, y in ((-1.2, -0.42), (1.22, -0.36), (0.45, -1.0)):
        tuft((x, y), 0.14, 24, 0.18, DRY)


# ---------- ใต้ทะเล (เมืองบาดาล) ----------
def reef_stone():
    return stone_mat("reef", "#4f9a86", 1.2, 1.55)


def frond(name, a, d, r, depth, m, spread=0.5, flat=1.0, gain=0.8):
    """กิ่งแตกสองแขนซ้ำๆ: ปะการังเขากวาง / กัลปังหา (flat = 0 ให้แผ่เป็นระนาบ)"""
    n = Vector((d.x + R.uniform(-0.12, 0.12), (d.y + R.uniform(-0.12, 0.12)) * flat, d.z)).normalized() * d.length
    e = a + n
    tube(name, [a, a.lerp(e, 0.5) + Vector((R.uniform(-1, 1), 0, 0)) * d.length * 0.07, e], [r, r * 0.9, r * 0.78], m, 7, rough=0.1, cap=depth == 0)
    if depth == 0:
        return
    for k in (-1, 1) if R.random() < 0.85 else (-1, 0, 1):
        q = Matrix.Rotation(k * spread * R.uniform(0.7, 1.25), 3, "Y") @ n
        if flat:
            q = Matrix.Rotation(R.uniform(0, 6.28), 3, n.normalized()) @ q
        q.z = max(q.z, n.length * 0.12)
        frond(name, e, q * gain, r * 0.76, depth - 1, m, spread, flat, gain)


def coral_branch():
    """ปะการังเขากวางสีชมพูส้ม"""
    m = mat("coral_pink", "#e8796a", 0.6, bump=0.5, scale=30, vary=0.3)
    for k in range(6):
        t = 1.05 * k + R.uniform(-0.2, 0.2)
        frond("stag", Vector((math.cos(t) * 0.08, math.sin(t) * 0.07, 0.02)), Vector((math.cos(t) * 0.17, math.sin(t) * 0.14, 0.25)), 0.05, 3, m, 0.5)
    rock(0, 0, 0.26, 0.12, reef_stone())
    settle(0.06)


def coral_fan():
    """กัลปังหาม่วงแผ่เป็นพัด"""
    m = mat("coral_fan", "#9a4fb4", 0.65, bump=0.4, scale=26, vary=0.35)
    for x in (-0.05, 0.06):
        frond("fan", Vector((x, 0, 0)), Vector((x * 2.4, 0, 0.27)), 0.042, 5, m, 0.46, 0.0, 0.84)
    rock(0.05, -0.05, 0.17, 0.1, reef_stone())
    settle(0.06)


def coral_brain():
    """ปะการังสมองก้อนมน ร่องคดเคี้ยว"""
    for x, y, r in ((0, 0, 0.36), (0.4, -0.12, 0.2), (-0.34, -0.16, 0.16)):
        off = R.random() * 40

        def rad(a, t, r=r):
            u = t * math.pi / 2
            return r * np.cos(u) ** 0.8, r * 0.85 * np.sin(u)

        def col(a, t, z, off=off):
            v = np.abs(ring_noise(a, 2.4, t * 7, off))
            return ramp(0.02 + np.clip(v * 2.0, 0, 0.85), ["#6d5a1e", "#b99a34", "#e9d873", "#f6eeb0"])

        grid_rock("brain", x, y, -0.02, rad, 80, 170, mat("brain", None, 0.6, bump=0.25, scale=20, vary=0.1), col)
    settle(0.06)


def coral_tube():
    """ฟองน้ำท่อสีส้มเหลือง"""
    m, dark = mat("sponge", "#e39a2e", 0.8, bump=0.9, scale=24, vary=0.35), mat("sponge_in", "#5a2a14", 0.9)
    for k in range(7):
        t, d, h = 0.9 * k, 0.05 + 0.16 * (k % 3) / 2, R.uniform(0.32, 0.72)
        a = Vector((math.cos(t) * d, math.sin(t) * d * 0.8, 0))
        e = a + Vector((math.cos(t) * 0.12, math.sin(t) * 0.08, h))
        r = R.uniform(0.055, 0.08)
        tube("pipe", [a, a.lerp(e, 0.5), e], [r * 0.75, r * 0.92, r * 1.12], m, 14, rough=0.08)
        ico("hole", e + Vector((0, 0, 0.004)), (r * 0.82, r * 0.82, 0.016), dark, 2, 0.05)
    rock(0, 0, 0.22, 0.1, reef_stone())
    settle(0.06)


def ribbon(n, w, h, width, cols):
    """สาหร่ายใบยาวพลิ้ว: ใบเป็นแถบคดจากโคนถึงปลาย"""
    V, F, C = [], [], []
    for _ in range(n):
        x, y, hh, ph, lean, face = R.gauss(0, w), R.gauss(0, w * 0.7), h * R.uniform(0.55, 1.1), R.uniform(0, 6.28), R.uniform(-0.25, 0.25), R.uniform(-0.7, 0.7)
        seg, b, tone = 22, len(V), R.uniform(0, 0.3)
        for i in range(seg + 1):
            t = i / seg
            c = np.array([x + lean * hh * t * t + math.sin(t * 7 + ph) * 0.09 * h * t**0.7 * 0.6, y + math.cos(t * 5 + ph) * 0.05 * t, hh * t])
            ww = width * (math.sin(min(1, t * 1.5 + 0.12) * 1.57)) * (1 - t**5) * (1 + 0.25 * math.sin(t * 40 + ph)) / 2 + 0.004
            side = np.array([math.cos(face + t * 1.2), math.sin(face + t * 1.2), 0.0])
            V += [c - side * ww, c, c + side * ww]
            k = ramp(np.array([tone + t * 0.7, tone + t * 0.55]), cols)
            C += [k[0], k[1] * 0.7, k[0]]
            if i:
                j = b + i * 3
                F += [[j - 3, j - 2, j + 1, j], [j - 2, j - 1, j + 2, j + 1]]
    mesh("kelp", V, F, mat("kelp", None, 0.45, vary=0.15, trans=0.4), C, True)


def kelp_a():
    ribbon(13, 0.13, 2.5, 0.15, ["#173a26", "#2f6a34", "#7a9a34", "#c2b84a"])
    rock(0.12, -0.08, 0.17, 0.09, reef_stone())
    settle(0.06)


def kelp_b():
    ribbon(17, 0.12, 0.85, 0.1, ["#4a1c34", "#8a2c4c", "#c4566a", "#eba08a"])
    settle(0.05)


def reef_rock():
    m = reef_stone()
    rock(0, 0, 0.44, 0.34, m)
    rock(0.45, -0.1, 0.24, 0.17, m)
    rock(-0.38, -0.18, 0.18, 0.12, m)
    c = mat("coral_pink", "#e8796a", 0.6, bump=0.5, scale=30, vary=0.3)
    for x, z in ((-0.1, 0.4), (0.18, 0.34)):
        frond("nub", Vector((x, -0.1, z)), Vector((x * 0.4, -0.04, 0.09)), 0.026, 2, c, 0.6)
    settle(0.08)


def clam():
    """หอยมือเสือเปิดฝา เนื้อฟ้า มีไข่มุก"""
    shell, flesh = mat("shell", "#d8cdb4", 0.6, bump=0.5, scale=16, vary=0.25), mat("mantle", "#2f86b8", 0.35, bump=0.3, scale=30, vary=0.5)
    for up in (0, 1):
        V, F, nu, nv = [], [], 60, 14
        for i in range(nu + 1):
            a = math.pi * (i / nu)
            for j in range(nv + 1):
                t = j / nv
                wave = 1 + 0.13 * math.cos(a * 11) * t
                x, y, z = math.cos(a) * 0.42 * t * wave, -math.sin(a) * 0.34 * t * wave, 0.16 * (1 - (1 - t) ** 2)
                if up:
                    V.append([x, 0.16 + y * -0.25, 0.1 + math.sin(a) * 0.46 * t * wave + 0.02])
                else:
                    V.append([x, y + 0.14, z + 0.02])
        for i in range(nu):
            for j in range(nv):
                q = i * (nv + 1) + j
                F.append([q, q + 1, q + nv + 2, q + nv + 1])
        o = mesh("valve", V, F, shell, smooth=True)
        o.modifiers.new("thick", "SOLIDIFY").thickness = 0.035
        pts = [(math.cos(a) * 0.33, (0.13 if up else 0.14 - math.sin(a) * 0.25), (0.14 + math.sin(a) * 0.34 if up else 0.2)) for a in np.linspace(0.15, math.pi - 0.15, 12)]
        tube("lip", pts, [0.05 + 0.014 * (k % 2) for k in range(12)], flesh, 10)
    ico("pearl", (0, 0, 0.24), (0.075,) * 3, mat("pearl", "#f4eee6", 0.15, vary=0.05), 4, 0.0)
    settle(0.05)


def pillar():
    """เสาศาลาบาดาลหัก มีปะการังเกาะ"""
    m = stone_mat("ruin", "#4f9a86", 1.25, 1.6)
    bx("base", (0, 0, 0.1), (0.62, 0.62, 0.2), m, bevel=0.03)
    bx("plinth", (0, 0, 0.25), (0.48, 0.48, 0.12), m, bevel=0.03)
    tube("shaft", [(0, 0, 0.3), (0.01, 0, 0.9), (0.02, 0, 1.45)], [0.19, 0.175, 0.165], m, 28, ribs=0.0, rough=0.02)
    tube("ring", [(0.02, 0, 1.18), (0.02, 0, 1.28)], [0.205, 0.205], mat("gilt", "#b8892e", 0.45, bump=0.4, metal=0.5), 28, rough=0.0)
    for x, y, z, r in ((0.05, 0.02, 1.47, 0.15), (-0.06, -0.03, 1.5, 0.11)):
        rock(x, y, r, r * 0.9, m).location.z = z - 0.03
    bx("fallen", (0.62, -0.2, 0.13), (0.34, 0.3, 0.26), m, Matrix.Rotation(0.5, 4, "Z") @ Matrix.Rotation(0.2, 4, "Y"), bevel=0.04)
    c = mat("coral_fan", "#9a4fb4", 0.65, bump=0.4, scale=26, vary=0.35)
    frond("fan", Vector((-0.24, -0.2, 0.15)), Vector((-0.06, 0, 0.13)), 0.024, 4, c, 0.48, 0.0, 0.84)
    settle(0.07)


SETS = {
    "nest": {k: (globals()[k], True) for k in ("nest_naga", "nest_kumbhan", "nest_pret", "nest_hera", "nest_kochasi", "nest_ruin")},
    "town": {
        **{k: (globals()[k], True) for k in ("shop_stall", "quest_board", "map_shrine", "cave_mouth", "war_banner", "spirit_house", "lantern", "jars", "sala", "house2", "granary", "well", "chedi", "garden", "cart", "workshop", "kiln", "plot", "pier", "drying_rack")},
        **{f"{f.__name__}_{ax}": (partial(f, d), True) for f in (fence, gate) for ax, d in (("x", -45), ("y", 45))},
        "chest": (partial(treasure, False), True),
        "chest_open": (partial(treasure, True), True),
    },
    "start": {
        **{
            k: (globals()[k], True)
            for k in (
                "tree_small",
                "tree_medium",
                "tree_large",
                "tree_round",
                "tree_dead",
                "house1",
                "home1",
                "home5",
                "blacksmith",
                "barracks",
                "archery",
                "stables",
                "castle",
                "watchtower",
                "rock_a",
                "rock_b",
                "rock_c",
                "bush_a",
                "bush_b",
            )
        },
        **{k: (globals()[k], False) for k in ("fern", "flower_a", "flower_b", "flower_c", "grass_a", "grass_b", "pond", "mtn_a", "mtn_b", "mtn_c", "mtn_dry")},
    },
    "snow": {"pine_a": (pine_a, True), "pine_b": (pine_b, True), "snow_rock": (snow_rock, True), "snow_grass": (snow_grass, False), "mtn_snow": (mtn_snow, False)},
    "desert": {"cactus_a": (cactus_a, True), "cactus_b": (cactus_b, True), "cactus_c": (cactus_c, True), "sand_rock": (sand_rock, True), "dry_grass": (dry_grass, False)},
    "swamp": {"reed_a": (reed_a, True), "reed_b": (reed_b, True), "lily": (lily, False), "swamp_log": (swamp_log, True)},
    "badlands": {**{k: (globals()[k], True) for k in ("hoodoo", "adenium_a", "adenium_b", "thorn", "red_rock")}, **{k: (globals()[k], False) for k in ("red_grass", "mtn_red_a", "mtn_red_b")}},
    "volcano": {**{k: (globals()[k], True) for k in ("basalt_a", "ember_rock", "burnt_tree", "ash_rock")}, **{k: (globals()[k], False) for k in ("fire_lily", "mtn_fire_a", "mtn_fire_b")}},
    "sea": {**{k: (globals()[k], True) for k in ("coral_branch", "coral_fan", "coral_brain", "coral_tube", "kelp_a", "reef_rock", "clam", "pillar")}, "kelp_b": (kelp_b, False)},
    "way": {"torch": (torch, True), "flame": (flame, False), **{"crystal_" + b: (partial(crystal, b), True) for b in CRYSTAL}},
}
GROUND = {
    "start": {"grass": (lawn, (92, 122, 50)), "dirt": (dirt, (146, 116, 74))},
    "snow": {"base": (snowfield, (216, 226, 238))},
    "desert": {"base": (sandfield, (194, 166, 112))},
    "swamp": {"base": (marsh, (98, 104, 58)), "water": (bogwater, (48, 98, 92))},
    "badlands": {"base": (redland, (172, 92, 52))},
    "volcano": {"base": (ashland, (66, 60, 68)), "lava": (lavapool, (222, 92, 28))},
}
TILE = (512, 45.25)  # พื้น: พิกเซลต่อด้าน, พิกเซลต่อเมตร (ในเกมวาดที่ 1.5 พิกเซลต่อหน่วยโลก)


# ---------- กล้องและเรนเดอร์ ----------
def bounds():
    """กรอบของทุกชิ้นบนระนาบกล้อง (เมตร): ขวา, ขึ้น"""
    dg, lo, hi = bpy.context.evaluated_depsgraph_get(), np.full(2, 1e9), np.full(2, -1e9)
    top = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        v = np.empty(len(ev.data.vertices) * 3, np.float32)
        ev.data.vertices.foreach_get("co", v)
        m = np.array(o.matrix_world)
        v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
        s = np.c_[v[:, 0], v[:, 1] * math.sin(TILT) + v[:, 2] * math.cos(TILT)]
        lo, hi, top = np.minimum(lo, s.min(0)), np.maximum(hi, s.max(0)), max(top, v[:, 2].max())
    return lo, hi, top


def shoot(sc, cam, lo, hi, px, path):
    """เรนเดอร์กรอบ lo–hi (เมตรบนระนาบกล้อง) ที่ px พิกเซลต่อเมตร"""
    w, h = (max(4, math.ceil((hi[i] - lo[i]) * px / 4) * 4) for i in (0, 1))
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cam.data.type, cam.data.sensor_fit, cam.data.ortho_scale = "ORTHO", "HORIZONTAL", w / px
    cam.data.clip_end = 200
    c = (lo + hi) / 2
    up = Vector((0, math.sin(TILT), math.cos(TILT)))
    t = Vector((c[0], 0, 0)) + up * c[1]
    rs.aim(cam, t + Vector((0, -math.cos(TILT), math.sin(TILT))) * 60, t)
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    return w, h


def shadow_pass(sc, top):
    """เหลือเฉพาะเงาบนพื้น: แดดทิศเดียวกับไฟหลัก แต่สูงกว่า เงาจึงสั้นไม่รกพื้น"""
    for o in list(sc.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
        elif o.type == "MESH":
            o.visible_camera = False
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0
    s = 14
    p = mesh("catch", [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [[0, 1, 2, 3]], mat("catch", "#ffffff", vary=0))
    p.is_shadow_catcher = True
    li = bpy.data.lights.new("sun", "SUN")
    li.energy, li.angle = 3, math.radians(9)
    o = bpy.data.objects.new("sun", li)
    o.rotation_euler = Vector((3.2, 3.4, -7.2)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


def load(path):
    im = bpy.data.images.load(str(path))
    im.alpha_mode = "CHANNEL_PACKED"
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)[::-1].copy()
    bpy.data.images.remove(im)
    return a


def half(a, k):
    h, w = a.shape[0] // k * k, a.shape[1] // k * k
    p = a[:h, :w].copy()
    p[:, :, :3] *= p[:, :, 3:]
    p = p.reshape(h // k, k, w // k, k, 4).mean((1, 3))
    p[:, :, :3] /= np.maximum(p[:, :, 3:], 1e-4)
    return p


def fresh(name, engine, samples, size=(64, 64)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")
    R.seed(name)
    return rs.setup(engine, samples, size)


def render_prop(name, a, cache):
    fn, shadow = SETS[a.set][name]
    sc, cam = fresh(name, a.engine, a.samples)
    sc.cycles.use_denoising = True
    fn()
    bpy.context.view_layer.update()
    lo, hi, top = bounds()
    rs.studio(max(1.0, top / 2.0))
    if a.save:
        Path(a.save).mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(a.save) / f"{name}.blend"))
    px, pad = PX * SS, 0.06
    if a.stills:
        Path(a.stills).mkdir(parents=True, exist_ok=True)
        shoot(sc, cam, lo - pad, hi + pad, px * a.zoom, Path(a.stills) / f"{name}.png")
        return
    lo, hi = lo - pad, hi + pad
    w, h = shoot(sc, cam, lo, hi, px, cache / f"{name}.png")
    c = (lo + hi) / 2
    meta = {"o": [w / 2 - c[0] * px, h / 2 + c[1] * px], "px": px}  # จุด (0,0,0) นับจากมุมซ้ายบน
    if shadow:
        shadow_pass(sc, top)
        r = max(0.6, top * 0.65)
        lo, hi = np.array([lo[0] - 0.4, -max(0.6, (hi[0] - lo[0]) * 0.32)]), np.array([hi[0] + r, (hi[0] - lo[0]) * 0.32 + r * 0.5])
        w, h = shoot(sc, cam, lo, hi, PX, cache / f"{name}_s.png")
        c = (lo + hi) / 2
        meta["s"] = [w / 2 - c[0] * PX, h / 2 + c[1] * PX]
    (cache / f"{name}.json").write_text(json.dumps(meta))


def render_ground(name, a, cache, out):
    n, px = TILE
    w = n / px
    d = w / math.sin(TILT)
    sc, cam = fresh(name, a.engine, a.samples)
    fn, tone = GROUND[a.set][name]
    fn(w, d)
    rs.studio(9)
    for o in [o for o in sc.objects if o.type == "LIGHT"]:  # แสงขนาน: สว่างเท่ากันทั้งแผ่น ลายจึงต่อกัน
        d2 = Vector((0, 0, 9)) - o.location
        li, k = bpy.data.lights.new(o.name + "_s", "SUN"), {"key": 3.4, "fill": 0.5, "rim_warm": 1.0, "rim_cool": 0.6}[o.name]
        li.energy, li.color, li.angle = k, o.data.color, 0.2
        s = bpy.data.objects.new(li.name, li)
        s.rotation_euler = d2.to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(s)
        bpy.data.objects.remove(o)
    shoot(sc, cam, np.array([-w / 2, -w / 2]), np.array([w / 2, w / 2]), px * SS, cache / f"g_{a.set}_{name}.png")
    img = half(load(cache / f"g_{a.set}_{name}.png"), SS)
    img[:, :, 3] = 1
    img[:, :, :3] = np.clip(img[:, :, :3] * (np.array(tone) / 255 / img[:, :, :3].mean((0, 1))), 0, 1)
    rs.save_webp(img, out / f"{a.set}_{name}.webp", a.quality)
    print(f"พื้น {name}: {img.shape[1]}x{img.shape[0]} · {(out / f'{a.set}_{name}.webp').stat().st_size / 1024:.0f} KB · สีเฉลี่ย {np.round(img[:, :, :3].mean((0, 1)) * 255).astype(int).tolist()}")


def atlas(a, cache, out):
    names, imgs, pts, scale = [], [], [], {}
    for n, (_, shadow) in SETS[a.set].items():
        m = json.loads((cache / f"{n}.json").read_text())
        names.append(n)
        imgs.append(half(load(cache / f"{n}.png"), SS))
        pts.append([v / SS for v in m["o"]])
        if shadow:
            s = load(cache / f"{n}_s.png")
            s[:, :, :3] = 0
            names.append(n + "_s")
            imgs.append(half(s, 2))
            pts.append([v / 2 for v in m["s"]])
            scale[n + "_s"] = 2
    boxes, cuts = [], []
    for im in imgs:
        ys, xs = np.nonzero(im[:, :, 3] > 0.012)
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
        cuts.append((x0, y0, x1 - x0, y1 - y0))
        boxes.append((x1 - x0 + 2, y1 - y0 + 2))
    pos, w, h = rs.pack(boxes)
    w, h = w + (w % 256 == 0), h + (h % 256 == 0)  # ไม่เป็นเลขยกกำลังสอง (Phaser จะตั้ง REPEAT)
    img, frames, origin = np.zeros((h, w, 4), np.float32), {}, {}
    for n, im, (cx, cy, cw, ch), (px, py), (ox, oy) in zip(names, imgs, cuts, pos, pts):
        img[py : py + ch, px : px + cw] = im[cy : cy + ch, cx : cx + cw]
        frames[n] = {"frame": {"x": px, "y": py, "w": cw, "h": ch}, "rotated": False, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": cw, "h": ch}, "sourceSize": {"w": cw, "h": ch}}
        origin[n] = [round((ox - cx) / cw, 4), round((oy - cy) / ch, 4)]
    img[img[:, :, 3] < 0.004] = 0
    rs.save_webp(img, out / f"{a.set}.webp", a.quality)
    meta = {"format": "himavanta-props-1", "px": PX, "half": sorted(scale), "origin": origin, "meta": {"image": a.set + ".webp", "size": {"w": w, "h": h}, "scale": "1"}, "frames": frames}
    (out / f"{a.set}.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"แผ่น {a.set}: {len(names)} เฟรม · {w}x{h} · {(out / (a.set + '.webp')).stat().st_size / 1024:.0f} KB · หน่วยความจำภาพ {w * h * 4 / 1048576:.1f} MB")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--set", default="start", choices=sorted(SETS))
    ap.add_argument("--only", default="", help="เรนเดอร์เฉพาะชิ้นเหล่านี้ คั่นด้วยจุลภาค (พื้นใช้ชื่อใน GROUND) · none = รวมแผ่นอย่างเดียว")
    ap.add_argument("--out", default="assets/rpg/env")
    ap.add_argument("--cache", required=True, help="โฟลเดอร์เก็บภาพรายชิ้น (นอก repo)")
    ap.add_argument("--stills", default="", help="โฟลเดอร์ภาพใหญ่ไว้ตรวจแบบ (ไม่รวมแผ่น)")
    ap.add_argument("--zoom", type=float, default=1.5, help="ขยายภาพ --stills")
    ap.add_argument("--save", default="", help="โฟลเดอร์เก็บ .blend")
    ap.add_argument("--engine", default="CYCLES", choices=("CYCLES", "EEVEE"))
    ap.add_argument("--samples", type=int, default=64)
    ap.add_argument("--quality", type=int, default=88)
    ap.add_argument("--no-pack", action="store_true", help="เรนเดอร์ลงแคชอย่างเดียว (แบ่งหลายโปรเซส แล้วค่อยรวม)")
    a = ap.parse_args(argv)
    cache, out = Path(a.cache).resolve(), Path(a.out).resolve()
    cache.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    every = [*SETS[a.set], *GROUND.get(a.set, {})]
    todo = [x for x in a.only.split(",") if x and x != "none"] if a.only else every
    if bad := [x for x in todo if x not in every]:
        raise SystemExit(f"ไม่รู้จัก {', '.join(bad)} (มี: {', '.join(every)})")
    for n in todo:
        if n in SETS[a.set]:
            render_prop(n, a, cache)
        else:
            render_ground(n, a, cache, out)
        print("เสร็จ", n, flush=True)
    if not a.stills and not a.no_pack:
        atlas(a, cache, out)


if __name__ == "__main__":
    main()
