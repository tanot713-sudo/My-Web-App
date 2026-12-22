"""เรนเดอร์ฉากหน้าไตเติลของ Himavanta และภาพปกของหน้ารวมเกม (games.html) ด้วย Blender 5.x

ทุกรูปทรงสร้างด้วยโค้ดในไฟล์นี้ ยกเว้นตัวละครซึ่งเป็นโมเดลเดียวกับในเกม (models3d.js)
ที่ส่งออกด้วย  node tools/rpg-models/render-sprites.mjs --meshes heroes.json

ใช้:  blender -b -P tools/rpg-models/render_covers.py -- --meshes heroes.json --out assets [--only title,typing] [--draft]

ผล:  <out>/rpg/title/{far,mid,near,heroes}.webp   ชั้นภาพของฉากป่า (far ทึบ ที่เหลือพื้นโปร่ง)
     <out>/games/<id>-bg.webp + <id>-fg.webp        ภาพปก 640x640: ฉาก + ชั้นหน้าที่ลอยพ้นกรอบ
"""

import argparse
import json
import math
import random
import sys
from itertools import pairwise
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector, noise

JADE = "#2fe0a6"
GOLD = "#ffc861"


# ---------- พื้นฐาน ----------
def rgb(hex_color):
    """สี sRGB '#rrggbb' → เชิงเส้น RGBA"""
    c = [int(hex_color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c], 1.0)


MATS = {}


def mat(color, rough=0.7, metal=0.0, emit=0.0):
    key = (color, rough, metal, emit)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(f"m{len(MATS)}")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    linear = color if isinstance(color, tuple) else rgb(color)
    b.inputs["Base Color"].default_value = linear
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = linear
        b.inputs["Emission Strength"].default_value = emit
    MATS[key] = m
    return m


LAYER = None  # คอลเลกชันที่ของชิ้นถัดไปจะเข้าไปอยู่


def layer(name):
    global LAYER
    LAYER = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(LAYER)
    return LAYER


def link(name, mesh, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=False):
    o = bpy.data.objects.new(name, mesh)
    o.location, o.rotation_euler = loc, rot
    o.scale = scale
    if material:
        mesh.materials.append(material)
    for p in mesh.polygons:
        p.use_smooth = smooth
    LAYER.objects.link(o)
    return o


def from_bm(bm, name="mesh"):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return me


def box(size, material, loc, rot=(0, 0, 0), bevel=0.0, segments=3):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, affect="EDGES", profile=0.5)
    return link("box", from_bm(bm), material, loc, rot)


def cyl(r1, r2, depth, material, loc, rot=(0, 0, 0), seg=24, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth)
    o = link("cyl", from_bm(bm), material, loc, rot)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = len(p.vertices) == 4
    return o


def blob(r, material, loc, scale=(1, 1, 1), rough=0.25, sub=2, seed=0.0):
    """ก้อนหิน/พุ่มใบ: ไอโคสเฟียร์บิดด้วย noise"""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        v.co *= 1 + rough * noise.noise(v.co * (1.7 / r) + Vector((seed, seed * 1.3, 0)))
    return link("blob", from_bm(bm), material, loc, (0, 0, seed), scale)


def crystal(h, r, material, loc, rot=(0, 0, 0)):
    bm = bmesh.new()
    angles = [i * math.tau / 6 for i in range(6)]
    ring = [bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for z in (h * 0.22, h * 0.72) for a in angles]
    lo, hi = bm.verts.new((0, 0, 0)), bm.verts.new((0, 0, h))
    for i in range(6):
        j = (i + 1) % 6
        bm.faces.new((ring[i], ring[j], ring[6 + j], ring[6 + i]))
        bm.faces.new((lo, ring[j], ring[i]))
        bm.faces.new((hi, ring[6 + i], ring[6 + j]))
    return link("crystal", from_bm(bm), material, loc, rot)


def tube(points, radii, material, res=6):
    """ท่อเรียวตามเส้นโค้ง — ลำต้น ราก เถาวัลย์"""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = "3D", 1.0, res // 2, 6
    sp = cu.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for p, co, r in zip(sp.points, points, radii):
        p.co, p.radius = (*co, 1), r
    sp.use_endpoint_u, sp.order_u = True, 3
    cu.materials.append(material)
    o = bpy.data.objects.new("tube", cu)
    LAYER.objects.link(o)
    return o


def leaf(length, width, material, loc, rot, droop=0.6):
    """ใบยาวพับกลาง ปลายโค้งลง"""
    bm, n, rows = bmesh.new(), 8, []
    for i in range(n + 1):
        t = i / n
        w = width * math.sin(math.pi * min(1, t * 0.92 + 0.06)) ** 0.8
        y, z = length * t * (1 - 0.18 * droop * t), length * (0.35 * t - droop * t * t)
        rows.append([bm.verts.new((s * w, y, z + abs(s) * w * 0.35)) for s in (-1, 0, 1)])
    for a, b in pairwise(rows):
        for k in (0, 1):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    return link("leaf", from_bm(bm), material, loc, rot)


def text(body, size, material, loc, extrude=0.03):
    cu = bpy.data.curves.new("text", "FONT")
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = body, size, extrude, "CENTER", "CENTER"
    cu.materials.append(material)
    o = bpy.data.objects.new("text", cu)
    o.location = loc
    LAYER.objects.link(o)
    return o


def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    e = bpy.data.objects.new("group", None)
    LAYER.objects.link(e)
    for o in objs:
        o.parent = e
    e.location, e.rotation_euler, e.scale = loc, rot, (scale,) * 3
    return e


def aim(o, loc, target):
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def area(loc, target, power, color, size=3.0):
    li = bpy.data.lights.new("area", "AREA")
    li.energy, li.color, li.size = power, rgb(color)[:3], size
    return aim(bpy.data.objects.new("area", li), loc, target)


def point(loc, power, color, size=0.3):
    li = bpy.data.lights.new("point", "POINT")
    li.energy, li.color, li.shadow_soft_size = power, rgb(color)[:3], size
    return aim(bpy.data.objects.new("point", li), loc, (0, 0, -9))


def camera(loc, target, lens):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    bpy.context.scene.camera = aim(bpy.data.objects.new("cam", cam), loc, target)


def backdrop(stops, loc, size, glow=None):
    """แผ่นท้องฟ้าไล่สีแนวตั้ง (เปล่งแสงเอง) · glow = (สี, x, y, รัศมี, แรง) เป็นสัดส่วนของแผ่น"""
    m = bpy.data.materials.new("sky")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()

    def node(kind, **props):
        n = nt.nodes.new("ShaderNode" + kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    out, em, tc, sep, ramp = node("OutputMaterial"), node("Emission"), node("TexCoord"), node("SeparateXYZ"), node("ValToRGB")
    nt.links.new(tc.outputs["UV"], sep.inputs[0])
    nt.links.new(sep.outputs["Y"], ramp.inputs[0])
    ramp.color_ramp.interpolation = "EASE"
    el = ramp.color_ramp.elements
    while len(el) < len(stops):
        el.new(0.5)
    for i, (pos, color) in enumerate(stops):
        el[i].position, el[i].color = pos, rgb(color)
    src = ramp.outputs[0]
    if glow:
        color, gx, gy, gr, power = glow
        ratio = size[0] / size[1]
        scale, dist = node("VectorMath", operation="MULTIPLY"), node("VectorMath", operation="DISTANCE")
        scale.inputs[1].default_value = (ratio, 1, 0)
        dist.inputs[1].default_value = (gx * ratio, gy, 0)
        fall, mul = node("MapRange", interpolation_type="SMOOTHERSTEP"), node("Math", operation="MULTIPLY")
        fall.inputs["From Min"].default_value, fall.inputs["From Max"].default_value = 0, gr
        fall.inputs["To Min"].default_value, fall.inputs["To Max"].default_value = 1, 0
        mul.inputs[1].default_value = power
        mix = node("MixRGB", blend_type="ADD")
        mix.inputs[2].default_value = rgb(color)
        nt.links.new(tc.outputs["UV"], scale.inputs[0])
        nt.links.new(scale.outputs[0], dist.inputs[0])
        nt.links.new(dist.outputs["Value"], fall.inputs["Value"])
        nt.links.new(fall.outputs[0], mul.inputs[0])
        nt.links.new(mul.outputs[0], mix.inputs[0])
        nt.links.new(src, mix.inputs[1])
        src = mix.outputs[0]
    nt.links.new(src, em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    w, h = size[0] / 2, size[1] / 2
    f = bm.faces.new([bm.verts.new(p) for p in ((-w, 0, -h), (w, 0, -h), (w, 0, h), (-w, 0, h))])
    for lp, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = t
    return link("sky", from_bm(bm), m, loc)


def character(meshes, loc, turn=0.0, scale=1.0):
    """โมเดลจากเกม (three.js: Y ขึ้น หันหา +Z) → Blender (Z ขึ้น หันหา -Y)"""
    objs = []
    for part in meshes:
        v, ix = part["verts"], part["idx"]
        me = bpy.data.meshes.new("part")
        verts = [(v[i], -v[i + 2], v[i + 1]) for i in range(0, len(v), 3)]
        me.from_pydata(verts, [], [tuple(ix[i : i + 3]) for i in range(0, len(ix), 3)])
        me.validate()
        m = mat((*part["color"], 1.0), max(0.3, part["rough"]), part["metal"], 3.0 if part["emit"] else 0.0)
        objs.append(link("part", me, m))
    return group(objs, loc, (0, 0, turn), scale)


# ---------- ชิ้นใหญ่ของป่าหิมพานต์ ----------
def redent(r, z, notch=0.2):
    """หน้าตัดย่อมุมแบบปรางค์"""
    a, b, c = r, r * (1 - notch), r * (1 - 2 * notch)
    q = [(a, c), (b, c), (b, b), (c, b), (c, a)]
    pts = []
    for k in range(4):
        co, si = round(math.cos(k * math.pi / 2)), round(math.sin(k * math.pi / 2))
        pts += [(x * co - y * si, x * si + y * co, z) for x, y in q]
    return pts


def prang(height, r, stone, trim, loc):
    """ปรางค์: ฐานซ้อน เรือนธาตุ ชั้นซ้อนสอบขึ้น ยอดผลึก"""
    prof, z = [], 0.0
    for rr, dz in ((1.7, 0.05), (1.62, 0.03), (1.42, 0.05), (1.34, 0.03), (1.18, 0.05)):
        prof += [(rr, z), (rr, z + dz)]
        z += dz
    base = z
    prof += [(0.92, z), (0.92, z + 0.16), (1.04, z + 0.17), (1.04, z + 0.2)]
    z += 0.2
    for i in range(7):
        t = i / 7
        rr = 0.94 * math.cos(t * 1.25) ** 0.8
        h = 0.075 * (1 - 0.35 * t)
        prof += [(rr * 0.88, z), (rr * 0.86, z + h * 0.68), (rr, z + h * 0.76), (rr, z + h)]
        z += h
    prof += [(0.2, z), (0.13, z + 0.05), (0.02, z + 0.1)]
    unit = height / (z + 0.1)
    bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in redent(rr * r, zz * unit)] for rr, zz in prof]
    for a, b in pairwise(rings):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    objs = [link("prang", from_bm(bm), stone)]
    body, glow = base * unit, mat(GOLD, 0.6, 0, 5.0)
    dw, dh = r * 0.36, 0.15 * unit
    for k in range(4):  # ซุ้มประตูสี่ทิศ เรืองแสงข้างใน + หน้าบันแหลมซ้อน
        turn = (0, 0, k * math.pi / 2)
        d = Euler(turn).to_matrix() @ Vector((0, -r * 0.95, 0))
        objs.append(box((dw * 1.7, r * 0.3, dh * 1.25), stone, (d.x, d.y, body + dh * 0.62), turn))
        objs.append(box((dw, r * 0.34, dh), glow, (d.x, d.y, body + dh * 0.5), turn))
        for i, s in enumerate((1.0, 0.7, 0.4)):
            f = 1 + 0.05 * i
            objs.append(cyl(dw * 1.3 * s, 0.0, dh * 0.95 * s, trim if i == 0 else stone, (d.x * f, d.y * f, body + dh * (1.6 + 0.32 * i)), (0, 0, math.pi / 4), 4, False))
    objs.append(crystal(height * 0.13, r * 0.11, mat(JADE, 0.2, 0, 5.0), (0, 0, height * 0.955)))
    return group(objs, loc)


def tree(h, r, bark, greens, loc, lean=0.0, seed=1, crown=1.0):
    rnd = random.Random(seed)
    top = Vector((lean * h, rnd.uniform(-0.3, 0.3), h))
    mid = Vector((lean * h * 0.25 + rnd.uniform(-0.3, 0.3), 0, h * 0.5))
    objs = [tube([(0, 0, -0.3), (0, 0, h * 0.15), mid, top], [r * 1.35, r, r * 0.72, r * 0.4], bark)]
    for i in range(9):  # พูพอน
        a = i * math.tau / 9 + rnd.uniform(-0.2, 0.2)
        d, ca, sa = r * rnd.uniform(2.2, 3.6), math.cos(a), math.sin(a)
        objs.append(tube([(0, 0, r * rnd.uniform(1.6, 3.2)), (ca * r, sa * r, r * 0.9), (ca * d, sa * d, -0.1)], [r * 0.4, r * 0.36, r * 0.12], bark))
    for _ in range(5):  # กิ่ง + พุ่ม
        a = rnd.uniform(0, math.tau)
        end = top + Vector((math.cos(a) * h * 0.26, math.sin(a) * h * 0.14, h * rnd.uniform(-0.12, 0.12)))
        objs.append(tube([mid.lerp(top, 0.55), top.lerp(end, 0.4) - Vector((0, 0, h * 0.05)), end], [r * 0.36, r * 0.24, r * 0.1], bark))
        for _ in range(3):
            c = end + Vector((rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6), rnd.uniform(-0.25, 0.5))) * h * 0.12
            objs.append(blob(h * rnd.uniform(0.1, 0.17) * crown, rnd.choice(greens), c, (1.25, 1, 0.62), 0.5, 3, rnd.uniform(0, 9)))
    for _ in range(4):  # เถาวัลย์
        x, z, ln = top.x + rnd.uniform(-0.28, 0.28) * h, h * rnd.uniform(0.92, 1.02), h * rnd.uniform(0.18, 0.42)
        objs.append(tube([(x, 0, z), (x + 0.12, 0, z - ln / 2), (x, 0, z - ln)], [r * 0.05] * 3, greens[0], 4))
    return group(objs, loc)


def ridge(width, height, y, color, seed, z0=-1.0, rough=1.0):
    """สันเขาแผ่นหลายเหลี่ยม"""
    bm, n, rows, grid = bmesh.new(), 60, 7, []
    for j in range(rows):
        row = []
        for i in range(n + 1):
            x, f = (i / n - 0.5) * width, 1 - j / (rows - 1)
            peak = 0.5 + 0.5 * noise.fractal(Vector((x * 0.13 * rough, seed, 0)), 0.8, 2.1, 4)
            dx, dy = noise.noise((x, j, seed)) * 0.5, noise.noise((x * 0.7, seed, j)) * 0.7
            row.append(bm.verts.new((x + dx, y - j * 1.1 + dy, z0 + height * peak * f**1.15)))
        grid.append(row)
    for a, b in pairwise(grid):
        for i in range(n):
            bm.faces.new((b[i], b[i + 1], a[i + 1], a[i]))
    return link("ridge", from_bm(bm), mat(color, 0.95))


def moon(r, loc, color, power):
    return cyl(r, r, 0.1, mat(color, 0.5, 0, power), loc, (math.pi / 2, 0, 0), 96)


def temple():
    stone, trim = mat("#5d6f63", 0.9), mat("#c79a4b", 0.45, 0.6)
    prang(7.4, 1.75, stone, trim, (0, 2.0, 0.3))
    prang(4.3, 0.95, stone, trim, (-3.7, 3.0, 0.2))
    prang(4.3, 0.95, stone, trim, (3.7, 3.0, 0.2))
    for i in range(6):
        box((3.0 - i * 0.18, 0.42, 0.13), stone, (0, -1.5 + i * 0.4, 0.05 + i * 0.13))
    rnd = random.Random(3)
    for _ in range(26):
        x = rnd.uniform(-7, 7)
        tone = mat(rnd.choice(("#34463e", "#2a3b35")), 0.95)
        blob(rnd.uniform(0.16, 0.55), tone, (x, rnd.uniform(-1.2, 1.6), 0.05), (1.2, 1, 0.7), 0.4, 2, rnd.uniform(0, 9))
    shards = ((-2.3, -0.7, 1.1, -0.25), (-2.65, -0.5, 0.7, -0.5), (2.5, -0.6, 1.25, 0.22), (2.9, -0.4, 0.75, 0.5), (-5.1, 0.6, 0.8, -0.2), (5.3, 0.7, 0.9, 0.3))
    for x, y, h, tilt in shards:
        crystal(h, h * 0.17, mat(JADE, 0.15, 0, 2.2), (x, y, 0), (0, tilt, 0))


# ---------- ฉาก ----------
def scene_title(_meshes, render):
    camera((0, -15.5, 2.5), (0, 0, 3.5), 30)
    area((-9, -7, 12), (0, 2, 2), 1500, "#a9ffe0", 6)
    area((10, 9, 9), (0, 0, 3), 2600, "#ffd08a", 5)
    area((0, -14, 1.2), (0, 0, 3), 160, "#5fd0ff", 8)
    point((0, 0.2, 1.7), 420, GOLD)
    point((-2.4, -1.2, 0.9), 130, JADE)
    point((2.6, -1.2, 0.9), 130, JADE)

    far = layer("far")
    sky = [(0.0, "#0f4a42"), (0.36, "#1f7a66"), (0.5, "#17594f"), (0.72, "#0a2b2c"), (1.0, "#051315")]
    backdrop(sky, (0, 60, 15), (150, 84), ("#ffe2a0", 0.5, 0.53, 0.36, 0.55))
    moon(6.2, (0, 56, 17.5), "#ffe9b8", 1.2)
    ridge(110, 26, 48, "#1c6a5b", 3.1, -4)
    ridge(90, 18, 36, "#12473f", 8.4, -4)
    ridge(70, 11, 26, "#0b302c", 14.2, -3, 1.6)

    mid = layer("mid")
    temple()
    bark = mat("#2b2f28", 0.95)
    greens = [mat(c, 0.85) for c in ("#0d3a2c", "#15513a", "#1f6b47")]
    tree(8.6, 0.62, bark, greens, (-8.3, 3.6, 0), 0.06, 4)
    tree(9.6, 0.7, bark, greens, (8.6, 3.2, 0), -0.07, 11)
    tree(6.8, 0.4, bark, greens, (-5.6, 5.6, 0), 0.05, 21, 0.9)
    tree(6.6, 0.4, bark, greens, (5.9, 6.0, 0), -0.05, 33, 0.9)
    tree(8.0, 0.5, bark, greens, (-12.4, 5.0, 0), 0.04, 45)
    tree(8.0, 0.5, bark, greens, (12.8, 5.0, 0), -0.04, 57)
    rnd = random.Random(6)
    for _ in range(44):
        x = rnd.uniform(3.2, 15) * rnd.choice((-1, 1))
        blob(rnd.uniform(0.4, 1.0), rnd.choice(greens), (x, rnd.uniform(1.5, 6.5), 0.15), (1.3, 1, 0.75), 0.5, 3, rnd.uniform(0, 9))
    box((60, 24, 0.1), mat("#0a3a37", 0.12), (0, -5, -0.06))
    # ใบบัว + ดอกบัวเรืองแสง
    for x, y, s in ((-4.6, -4.4, 0.42), (-3.4, -5.6, 0.3), (4.2, -4.0, 0.46), (5.6, -5.4, 0.36), (2.6, -6.4, 0.26), (-6.6, -5.8, 0.4)):
        cyl(s, s, 0.03, mat("#1f6b47", 0.6), (x, y, 0.01), seg=14, smooth=False)
        crystal(s * 0.62, s * 0.2, mat("#ffd9a0", 0.4, 0, 1.6), (x, y, 0.02))

    near = layer("near")
    dark = [mat(c, 0.75) for c in ("#07231d", "#0a2f25", "#0e3d2e")]
    nb = mat("#101a16", 0.95)
    rnd = random.Random(12)
    for side in (-1, 1):
        trunk = [(side * x, -7.4, z) for x, z in ((7.7, -1), (7.2, 2), (7.6, 5), (6.7, 10))]
        tube(trunk, [0.95, 0.7, 0.6, 0.7], nb)
        tube([(side * 7.3, -7.4, 6.3), (side * 5.6, -7.6, 7.0), (side * 3.6, -7.8, 7.0)], [0.34, 0.2, 0.07], nb)
        for _ in range(24):  # กอใบใหญ่มุมล่าง
            loc = (side * rnd.uniform(5.1, 7.9), -8.4 + rnd.uniform(-0.9, 0.7), rnd.uniform(-0.55, 0.3))
            rot = (rnd.uniform(0.35, 0.95), 0, side * rnd.uniform(-0.35, 1.35))
            leaf(rnd.uniform(1.3, 2.7), rnd.uniform(0.16, 0.34), rnd.choice(dark), loc, rot, rnd.uniform(0.4, 0.9))
        for _ in range(16):  # ใบห้อยจากกิ่งบน
            loc = (side * rnd.uniform(3.5, 7.6), -7.6, rnd.uniform(6.4, 7.3))
            leaf(rnd.uniform(0.7, 1.5), rnd.uniform(0.1, 0.2), rnd.choice(dark), loc, (-rnd.uniform(1.1, 1.8), 0, rnd.uniform(-0.8, 0.8)), 0.3)
        for _ in range(5):
            x = side * rnd.uniform(3.7, 6.8)
            tube([(x, -7.5, 7.4), (x + 0.1, -7.5, 6.3), (x, -7.5, 7.0 - rnd.uniform(0.9, 2.2))], [0.022] * 3, dark[2], 4)

    group(list(near.objects), (0, -2.66, 0.7), scale=0.64)  # ย่อทั้งชั้นให้ขอบซ้าย-ขวาเข้ามาในเฟรม

    size = (1920, 1080)
    render("rpg/title/far", size, [far], alpha=False)
    render("rpg/title/mid", size, [mid])
    render("rpg/title/near", size, [near])


def scene_heroes(meshes, render):
    camera((0, -9.2, 1.5), (0.1, 0, 1.2), 88)
    area((-4, -6, 5), (0, 0, 1), 1150, "#fff0d2", 3)
    area((4, 4, 4), (0, 0, 1.2), 900, JADE, 2.5)
    area((-5, 4, 3), (0, 0, 1.2), 700, GOLD, 2.5)
    lay = layer("heroes")
    character(meshes["mage"], (-1.02, 0.7, 0), 0.25)
    character(meshes["archer"], (1.18, 0.6, 0), -0.55)
    character(meshes["rogue"], (0.62, -0.5, 0), -0.35)
    character(meshes["knight"], (-0.42, -0.85, 0), 0.3)
    render("rpg/title/heroes", (1200, 1000), [lay])


def cover_himavanta(meshes, render):
    camera((0, -9.4, 1.5), (0, 0, 2.6), 34)
    area((-6, -6, 9), (0, 0, 2), 900, "#d8fff0", 4)
    area((6, 7, 7), (0, 0, 2), 2200, "#ffc873", 4)
    point((0, 0.2, 1.7), 300, GOLD)
    bg = layer("bg")
    sky = [(0.0, "#0f5a4c"), (0.45, "#2a9a7c"), (0.75, "#0f4a45"), (1.0, "#06211f")]
    backdrop(sky, (0, 40, 12), (60, 60), ("#ffe7a8", 0.5, 0.5, 0.4, 0.7))
    moon(6.4, (0, 38, 13.5), "#ffedc4", 1.2)
    ridge(60, 13, 26, "#17594c", 5.2, -3)
    temple()
    greens = [mat(c, 0.85) for c in ("#15513a", "#1f6b47", "#2c8a58")]
    bark = mat("#2b2f28", 0.95)
    tree(7.4, 0.5, bark, greens, (-5.0, 1.2, 0), 0.06, 4)
    tree(7.8, 0.5, bark, greens, (5.2, 1.4, 0), -0.07, 11)
    box((40, 22, 0.1), mat("#0c4a42", 0.14), (0, -5, -0.06))
    render("games/himavanta-bg", (640, 640), [bg], alpha=False)
    area((-1.5, -7, 3), (0, -4, 1.2), 260, "#fff0d2", 2)
    area((3, -1, 3), (0, -4, 1.2), 420, JADE, 1.5)
    fg = layer("fg")
    character(meshes["knight"], (-0.1, -4.6, 0.12), 0.42, 1.62)
    render("games/himavanta-fg", (640, 640), [fg])


def cover_typing(_meshes, render):
    camera((0, -8.2, 6.2), (0, 0.1, 0.15), 48)
    area((-5, -3, 8), (0, 0, 0), 900, "#fff1e0", 3)
    area((6, 3, 4), (0, 0, 0), 700, "#ff7a4d", 3)
    area((0, 6, 3), (0, 0, 0.5), 380, "#ffd36e", 4)
    bg = layer("bg")
    box((40, 40, 0.2), mat("#c43a26", 0.55), (0, 0, -0.9))
    box((7.4, 5.1, 0.7), mat("#5a130f", 0.5), (0, 0, -0.42), bevel=0.22, segments=5)
    cream, red, ink = mat("#ffe9cf", 0.42), mat("#ff6a3d", 0.4), mat("#6b1a12", 0.6)

    def key(ch, x, y, z, m, rot=(0, 0, 0)):
        """ปุ่มทรงสอบ ขอบมน"""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            k = 1.32 if v.co.z > 0 else 1.52
            v.co = Vector((v.co.x * k, v.co.y * k, v.co.z * 0.72))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.14, segments=5, affect="EDGES", profile=0.5)
        cap = link("key", from_bm(bm), m, smooth=True)
        return group([cap, text(ch, 0.74, ink if m is cream else cream, (0, 0, 0.37), 0.012)], (x, y, z), rot)

    for r, row in enumerate(("QWER", "A  F", "ZXCV")):
        for c, ch in enumerate(row):
            if ch != " ":
                down = ch in "RZ"
                key(ch, (c - 1.5) * 1.66, (1 - r) * 1.62, 0.02 if down else 0.25, red if down else cream)
    render("games/typing-bg", (640, 640), [bg], alpha=False)
    fg = layer("fg")
    key("ก", -0.86, -0.25, 1.55, red, (0.26, -0.2, 0.2))
    key("A", 0.98, 0.35, 1.2, cream, (0.12, 0.26, -0.22))
    render("games/typing-fg", (640, 640), [fg])


def loft(rings, material, bevel=0.0):
    """ต่อหน้าตัดเป็นตัวถังปิดหัวท้าย"""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(vs[0])
    for a, b in pairwise(vs):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(vs[0][::-1])
    bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect="EDGES")
    return link("loft", from_bm(bm), material)


def car(body, dark):
    """รถแข่งทรงลิ่ม ออกแบบเอง หน้ารถหัน -Y"""
    # (y, ครึ่งกว้าง, z ล่าง, z บน)
    prof = [(-2.15, 0.72, 0.24, 0.36), (-1.9, 0.9, 0.2, 0.5), (-0.7, 0.98, 0.2, 0.74), (0.9, 1.0, 0.2, 0.86), (1.75, 0.98, 0.26, 0.92), (2.0, 0.86, 0.38, 0.86)]
    shell = [[(-w, y, a), (w, y, a), (w * 1.02, y, (a + b) / 2), (w * 0.84, y, b), (-w * 0.84, y, b), (-w * 1.02, y, (a + b) / 2)] for y, w, a, b in prof]
    cabin = [[(-0.8, y, 0.72), (0.8, y, 0.72), (w, y, 0.76 + h), (-w, y, 0.76 + h)] for y, w, h in ((-0.75, 0.72, 0.02), (-0.05, 0.62, 0.44), (0.75, 0.6, 0.46), (1.6, 0.66, 0.05))]
    objs = [loft(shell, body, 0.035), loft(cabin, mat("#0c1a24", 0.08, 0.3))]
    tyre, rim, lamp = mat("#121214", 0.85), mat("#ffd36e", 0.3, 0.8), mat("#fff3cf", 0.3, 0, 9.0)
    for x in (-0.95, 0.95):
        for y in (-1.3, 1.25):
            objs.append(cyl(0.4, 0.4, 0.34, tyre, (x, y, 0.4), (0, math.pi / 2, 0), 28))
            objs.append(cyl(0.23, 0.23, 0.36, rim, (x, y, 0.4), (0, math.pi / 2, 0), 6, False))
    for x in (-0.6, 0.6):
        objs.append(box((0.42, 0.1, 0.09), lamp, (x, -1.99, 0.42), (0.35, 0, 0)))
        objs.append(box((0.07, 0.34, 0.3), dark, (x * 1.1, 1.75, 1.05)))
    objs.append(box((2.0, 0.42, 0.06), body, (0, 1.82, 1.24), (-0.12, 0, 0), 0.02))
    objs.append(box((1.7, 0.3, 0.07), dark, (0, -2.05, 0.2)))
    return objs


def cover_racing(_meshes, render):
    camera((1.5, -8.8, 1.7), (0.1, 0, 1.75), 36)
    area((-5, -7, 6), (0, -2, 0.5), 700, "#ffe2c4", 3)
    area((5, 3, 4), (0, -2, 0.8), 1200, "#ff4d5e", 3)
    area((-6, 4, 3), (0, -2, 0.8), 700, "#ffb03a", 3)
    bg = layer("bg")
    backdrop([(0.0, "#ff9a3d"), (0.44, "#ff7a3a"), (0.58, "#e2403f"), (0.78, "#7c1d3a"), (1.0, "#2a0d22")], (0, 60, 12), (100, 74))
    moon(9.5, (-3, 57, 9.5), "#ffe08a", 1.4)
    ridge(90, 11, 46, "#7a2036", 2.2, -2)
    ridge(70, 7, 32, "#4a1229", 9.2, -2, 1.5)
    box((200, 120, 0.1), mat("#54182c", 0.9), (0, 40, -0.1))
    box((8.6, 120, 0.1), mat("#221620", 0.5), (0, 40, -0.05))
    pole, bulb = mat("#2a0d1c", 0.6), mat("#ffd36e", 0.5, 0, 6)
    for i in range(16):
        box((0.2, 2.2, 0.02), mat("#ffe9cf", 0.6, 0, 0.6), (0, -5 + i * 4.4, 0.02))
        for x in (-4.3, 4.3):
            box((0.36, 1.1, 0.16), mat("#ffe9cf" if i % 2 else "#ff4d3d", 0.6), (x, -6 + i * 2.2, 0.06))
    for i in range(7):  # เสาไฟโค้งข้างทาง
        for s in (-1, 1):
            y = -2 + i * 6.5
            tube([(s * 5.4, y, 0), (s * 5.4, y, 3.6), (s * 3.9, y, 4.3)], [0.07, 0.06, 0.05], pole, 4)
            box((0.9, 0.2, 0.08), bulb, (s * 3.7, y, 4.28))
    render("games/racing-bg", (640, 640), [bg], alpha=False)
    fg = layer("fg")
    group(car(mat("#ff3b3f", 0.28, 0.25), mat("#1c1218", 0.6)), (0.25, -3.2, 0.12), (0, 0.03, 0.5), 1.02)
    render("games/racing-fg", (640, 640), [fg])


def cover_words(_meshes, render):
    camera((0, -9, 1.4), (0, 0, 1.15), 48)
    area((-4, -6, 6), (0, 0, 1), 620, "#ffffff", 3)
    area((5, 2, 4), (0, 0, 1), 640, "#7ff0ff", 3)
    area((-5, 3, 1), (0, 0, 1), 360, "#ffd36e", 3)
    bg = layer("bg")
    backdrop([(0.0, "#0a5f8a"), (0.5, "#19a0c4"), (1.0, "#0a4a78")], (0, 14, 1), (40, 40), ("#bff6ff", 0.5, 0.5, 0.42, 0.45))
    rnd = random.Random(4)
    tones = [mat(c, 0.6) for c in ("#0f7fa8", "#1289b2", "#0c6e98")]
    for i, ch in enumerate("BกCพDมEตFรGนHส"):  # แผ่นตัวอักษรลอยไกลๆ
        a = i / 14 * math.tau
        loc = (math.cos(a) * rnd.uniform(3.0, 4.6), 4.5 + rnd.uniform(-1, 2), 1.1 + math.sin(a) * rnd.uniform(2.6, 3.6))
        rot = (math.pi / 2 + rnd.uniform(-0.3, 0.3), rnd.uniform(-0.5, 0.5), rnd.uniform(-0.4, 0.4))
        card = box((1.1, 1.1, 0.24), rnd.choice(tones), (0, 0, 0), bevel=0.1)
        group([card, text(ch, 0.8, mat("#7fdcf2", 0.6), (0, 0, 0.13), 0.01)], loc, rot)
    render("games/words-bg", (640, 640), [bg], alpha=False)
    fg = layer("fg")
    navy = mat("#0b3f66", 0.6)

    def tile(ch, m, loc, rot):
        group([box((1.75, 1.75, 0.42), m, (0, 0, 0), bevel=0.17, segments=5), text(ch, 1.35, navy, (0, 0, 0.215), 0.02)], loc, rot)

    tile("A", mat("#fdf6e3", 0.45), (-0.95, -0.4, 1.62), (math.pi / 2 - 0.12, 0.16, 0.34))
    tile("อ", mat("#ffc02e", 0.42), (0.92, -0.7, 0.72), (math.pi / 2 + 0.08, -0.14, -0.3))
    render("games/words-fg", (640, 640), [fg])


def cover_law(_meshes, render):
    camera((0, -9, 1.9), (0, 0, 1.5), 48)
    area((-4, -6, 7), (0, 0, 1), 620, "#fff0d8", 3)
    area((5, 3, 5), (0, 0, 1), 900, "#ffb45e", 3)
    bg = layer("bg")
    backdrop([(0.0, "#3a0f1c"), (0.5, "#8a2438"), (1.0, "#3d0e1e")], (0, 16, 2), (44, 44), ("#ffbf7a", 0.5, 0.5, 0.4, 0.4))
    pillar, shade = mat("#a5475a", 0.8), mat("#7a2438", 0.85)
    for x in (-4.9, -2.9, 2.9, 4.9):  # เสาศาล
        cyl(0.55, 0.48, 6.4, pillar, (x, 6, 1.7), seg=12, smooth=False)
        box((1.5, 1.5, 0.35), pillar, (x, 6, 4.95))
        box((1.5, 1.5, 0.35), pillar, (x, 6, -1.4))
    box((16, 1.9, 0.9), shade, (0, 6, 5.5))
    for i in range(4):
        box((20, 1.2, 0.35), shade if i % 2 else pillar, (0, 3.6 - i * 1.1, -1.45 - i * 0.32))
    render("games/law-bg", (640, 640), [bg], alpha=False)
    fg = layer("fg")
    brass, wine = mat("#e8b04a", 0.28, 0.85), mat("#5a1526", 0.6)
    tilt = 0.16
    objs = [
        cyl(0.9, 0.78, 0.22, wine, (0, 0, -0.35), seg=8, smooth=False),
        cyl(0.62, 0.5, 0.18, brass, (0, 0, -0.16), seg=8, smooth=False),
        cyl(0.1, 0.075, 2.9, brass, (0, 0, 1.3), seg=10),
        blob(0.2, brass, (0, 0, 2.85), rough=0),
        box((3.3, 0.13, 0.13), brass, (0, 0, 2.55), (0, tilt, 0), 0.03),
    ]
    for s, card, ch in ((-1, "#fdf1dc", "§"), (1, "#ffc861", "ม")):
        x, z = s * 1.58 * math.cos(tilt), 2.55 - s * 1.58 * math.sin(tilt)
        for dx in (-0.55, 0.55):
            objs.append(tube([(x, 0, z), (x + dx / 2, 0, z - 0.65), (x + dx, 0, z - 1.3)], [0.018] * 3, brass, 4))
        objs.append(cyl(0.44, 0.68, 0.16, brass, (x, 0, z - 1.36), seg=20))
        sheet = [box((0.72, 0.95, 0.09), mat(card, 0.5), (0, 0, 0), bevel=0.03), text(ch, 0.62, wine, (0, 0, 0.05), 0.008)]
        objs.append(group(sheet, (x, -0.05, z - 0.85), (math.pi / 2 - 0.1, 0, s * -0.15)))
    group(objs, (0, -0.4, 0.12), (0, 0, 0.2))
    render("games/law-fg", (640, 640), [fg])


SCENES = {
    "title": scene_title,
    "heroes": scene_heroes,
    "himavanta": cover_himavanta,
    "typing": cover_typing,
    "racing": cover_racing,
    "words": cover_words,
    "law": cover_law,
}


def setup(draft):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            sc.cycles.device = "GPU"
            break
    sc.cycles.samples = 32 if draft else 220
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bgn = w.node_tree.nodes["Background"]
    bgn.inputs[0].default_value, bgn.inputs[1].default_value = rgb("#1d4a44"), 0.35
    sc.world = w
    sc.render.image_settings.file_format = "WEBP"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--meshes", required=True)
    ap.add_argument("--out", default="assets")
    ap.add_argument("--only", default="")
    ap.add_argument("--draft", action="store_true", help="ตัวอย่างน้อย ขนาดครึ่งหนึ่ง")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    meshes = json.loads(Path(args.meshes).read_text(encoding="utf8"))
    out = Path(args.out).resolve()

    def render(name, size, layers, alpha=True):
        sc = bpy.context.scene
        for c in sc.collection.children:
            c.hide_render = c not in layers
        sc.render.film_transparent = alpha
        im = sc.render.image_settings
        im.color_mode, im.quality = "RGBA" if alpha else "RGB", 84
        sc.render.resolution_x, sc.render.resolution_y = size
        sc.render.resolution_percentage = 50 if args.draft else 100
        path = out / f"{name}.webp"
        path.parent.mkdir(parents=True, exist_ok=True)
        sc.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        print(f"[covers] {name}: {path.stat().st_size // 1024} KB")

    for key in [k for k in args.only.split(",") if k] or SCENES:
        setup(args.draft)
        SCENES[key](meshes, render)


main()
