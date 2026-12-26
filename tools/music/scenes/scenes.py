"""ฉากหลัง 360° ของ music.html — สร้างสถานที่ + คนดูใน Blender แล้วเรนเดอร์เป็นภาพ equirectangular

  python scenes.py --mpfb <anny/data/mpfb2> --out <โฟลเดอร์> [--only hall] [--crowd none,some,full] [--width 4096] [--samples 12]

หน่วยเมตร Z ขึ้น · เครื่องดนตรีอยู่ที่จุด (0,0,0) ผู้เล่นหันหา +Y (ตรงกับ -z ของ three.js) คนดูจึงอยู่ฝั่ง +Y
ตาของภาพอยู่ที่ EYE ต้องตรงกับ `EYE` ใน music-3d.js · ห้ามวางของสูงในรัศมี ~3.5 ม. รอบเครื่อง (จะไปนอนบนพื้นตอนฉายภาพลงฉาก)
"""

import argparse
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import people

EYE = (0, -1.6, 1.5)
rgb = people.rgb
R = random.Random(7)


# ---------- เครื่องมือ ----------
def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def mesh(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, q)) for q in v], [], [tuple(map(int, q)) for q in f])
    me.materials.append(mat)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(f))
    me.update()
    return me


def obj(me, at=(0, 0, 0), rot=0.0, scale=1.0, name="o"):
    o = link(bpy.data.objects.new(name, me))
    o.location = at
    o.rotation_euler = rot if isinstance(rot, tuple) else (0, 0, rot)
    o.scale = scale if isinstance(scale, tuple) else (scale,) * 3
    return o


BOX_F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def box(c, s, mat, rot=0.0, bevel=0.0):
    v = [((i >> 2 & 1) - 0.5, (i >> 1 & 1) - 0.5, (i & 1) - 0.5) for i in range(8)]
    o = obj(mesh("box", [[a * b for a, b in zip(q, s)] for q in v], BOX_F, mat), c, rot)
    if bevel:
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments = bevel, 2
    return o


def lathe(prof, mat, n=24, smooth=True):
    v, f = [], []
    for r, z in prof:
        v += [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for k in range(n)]
    for i in range(len(prof) - 1):
        f += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    return mesh("lathe", v, f, mat, smooth)


def cyl(c, r, h, mat, n=20):
    return obj(lathe([(0, 0), (r, 0), (r, h), (0, h)], mat, n, False), c)


class Mat:
    """วัสดุ Principled พร้อมลายไม้/ผ้า/ดิน แบบสั้น"""

    def __init__(self, name, color, rough=0.6, metal=0.0, emit=0.0, coat=0.0, trans=0.0):
        self.m = bpy.data.materials.new(name)
        if not self.m.node_tree:
            self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")
        i = self.b.inputs
        i["Base Color"].default_value = rgb(color)
        i["Roughness"].default_value, i["Metallic"].default_value = rough, metal
        i["Coat Weight"].default_value = coat
        i["Transmission Weight"].default_value = trans
        if emit:
            i["Emission Color"].default_value, i["Emission Strength"].default_value = rgb(color), emit

    def n(self, kind, **kw):
        q = self.t.nodes.new("ShaderNode" + kind)
        for k, v in kw.items():
            if hasattr(q, k):
                setattr(q, k, v)
            else:
                q.inputs[k].default_value = v
        return q

    def coords(self, scale=(1, 1, 1), rot=(0, 0, 0), space="Object"):
        c, m = self.n("TexCoord"), self.n("Mapping")
        m.inputs["Scale"].default_value, m.inputs["Rotation"].default_value = scale, rot
        self.t.links.new(c.outputs[space], m.inputs[0])
        return m.outputs[0]

    def ramp(self, src, stops):
        r = self.n("ValToRGB")
        e = r.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for q, (p, c) in zip(e, stops):
            q.position, q.color = p, rgb(c)
        self.t.links.new(src, r.inputs[0])
        return r.outputs[0]

    def bump(self, src, k, dist=0.01):
        b = self.n("Bump", Strength=k, Distance=dist)
        self.t.links.new(src, b.inputs["Height"])
        self.t.links.new(b.outputs[0], self.b.inputs["Normal"])

    def mul(self, a, b, k=1.0):
        x = self.n("Mix", data_type="RGBA", blend_type="MULTIPLY")
        x.inputs[0].default_value = k
        self.t.links.new(a, x.inputs[6])
        self.t.links.new(b, x.inputs[7])
        return x.outputs[2]

    def color(self, src):
        self.t.links.new(src, self.b.inputs["Base Color"])
        return self

    def noise(self, stops, scale=4, stretch=(1, 1, 1), bump=0.0, detail=5, dist=0.01):
        z = self.n("TexNoise", Scale=scale, Detail=detail, Roughness=0.6)
        self.t.links.new(self.coords(stretch), z.inputs["Vector"])
        self.color(self.ramp(z.outputs[0], stops))
        if bump:
            self.bump(z.outputs[0], bump, dist)
        return self

    def planks(self, a, b, gap="#1a0f08", w=0.11, length=1.8, rot=0.0, grain=0.5):
        """พื้นไม้กระดาน ยาวตามแกน x (rot หมุน)"""
        co = self.coords(rot=(0, 0, rot))
        br = self.n("TexBrick", Scale=1.0, **{"Mortar Size": 0.0016, "Mortar Smooth": 0.3, "Brick Width": length, "Row Height": w})
        br.inputs["Color1"].default_value, br.inputs["Color2"].default_value, br.inputs["Mortar"].default_value = rgb(a), rgb(b), rgb(gap)
        br.offset, br.offset_frequency = 0.37, 2
        self.t.links.new(co, br.inputs["Vector"])
        z = self.n("TexNoise", Scale=3.0, Detail=8, Roughness=0.65, Distortion=0.6)
        self.t.links.new(self.coords((1.2, 16, 1), (0, 0, rot)), z.inputs["Vector"])
        g = self.ramp(z.outputs[0], [(0.3, "#8a7a70"), (0.62, "#ffffff")])
        self.color(self.mul(br.outputs[0], g, grain))
        r = self.ramp(z.outputs[0], [(0.3, "#8c8c8c"), (0.7, "#6a6a6a")])
        self.t.links.new(r, self.b.inputs["Roughness"])
        return self

    def bricks(self, a, b, gap, w, h, mortar=0.006, bump=0.4, plane=(0, 0, 0)):
        br = self.n("TexBrick", Scale=1.0, **{"Mortar Size": mortar, "Mortar Smooth": 0.2, "Brick Width": w, "Row Height": h})
        br.inputs["Color1"].default_value, br.inputs["Color2"].default_value, br.inputs["Mortar"].default_value = rgb(a), rgb(b), rgb(gap)
        self.t.links.new(self.coords(rot=plane), br.inputs["Vector"])
        z = self.n("TexNoise", Scale=2.5, Detail=6)
        self.t.links.new(self.coords(), z.inputs["Vector"])
        self.color(self.mul(br.outputs[0], self.ramp(z.outputs[0], [(0.3, "#b0aca6"), (0.7, "#ffffff")]), 0.8))
        if bump:
            self.bump(br.outputs[1], -bump, 0.004)
        return self


def mat(*a, **k):
    return Mat(*a, **k).m


def lamp(kind, at, power, color="#ffd9a8", size=0.3, aim=None, angle=0.9, blend=0.5, cam=False):
    d = bpy.data.lights.new("l", kind)
    d.energy, d.color = power, rgb(color)[:3]
    if kind == "AREA":
        d.size = size
    elif kind == "SUN":
        d.angle = size
    else:
        d.shadow_soft_size = size
    if kind == "SPOT":
        d.spot_size, d.spot_blend = angle, blend
    o = link(bpy.data.objects.new("l", d))
    o.location = at
    o.visible_camera = cam
    o.visible_glossy = False  # ไม่ให้เงาสะท้อนดวงไฟติดอยู่บนพื้นในภาพ
    if aim is not None:
        from mathutils import Vector

        o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return o


def world(color="#0a0a10", power=0.2, sky=None):
    w = bpy.data.worlds.new("w")
    if not w.node_tree:
        w.use_nodes = True
    bpy.context.scene.world = w
    t = w.node_tree
    bg = next(n for n in t.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = rgb(color), power
    if sky:
        c, s, r = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeSeparateXYZ"), t.nodes.new("ShaderNodeValToRGB")
        e = r.color_ramp.elements
        while len(e) < len(sky):
            e.new(0.5)
        for q, (p, h) in zip(e, sky):
            q.position, q.color = p, rgb(h)
        t.links.new(c.outputs["Generated"], s.inputs[0])
        up = t.nodes.new("ShaderNodeMapRange")  # ทิศขึ้นลง -1..1 → 0..1 (0.5 = ขอบฟ้า)
        up.inputs[1].default_value = -1
        t.links.new(s.outputs[2], up.inputs[0])
        t.links.new(up.outputs[0], r.inputs[0])
        # เมฆบางๆ
        z, m, x = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeMapping"), t.nodes.new("ShaderNodeMix")
        z.inputs["Scale"].default_value, z.inputs["Detail"].default_value = 2.2, 9
        m.inputs["Scale"].default_value = (1, 1, 3.2)
        k = t.nodes.new("ShaderNodeValToRGB")
        k.color_ramp.elements[0].position, k.color_ramp.elements[1].position = 0.5, 0.78
        x.data_type = "RGBA"
        x.inputs[7].default_value = rgb(world.cloud)
        t.links.new(c.outputs["Generated"], m.inputs[0])
        t.links.new(m.outputs[0], z.inputs["Vector"])
        t.links.new(z.outputs[0], k.inputs[0])
        t.links.new(k.outputs[0], x.inputs[0])
        t.links.new(r.outputs[0], x.inputs[6])
        t.links.new(x.outputs[2], bg.inputs[0])


world.cloud = "#ffffff"


def tree(seed, h=7.0, leaves=26000, leaf="#4f7a2c", bark="#5a4433", spread=1.0, size=0.085):
    """ต้นไม้ใบกว้าง: กิ่งแตกซ้ำ + ใบเป็นแผ่นเล็กรวมเป็นพุ่ม"""
    r = random.Random(seed)
    bm = Mat("bark", bark, 0.95).noise([(0.3, "#3a2b20"), (0.7, "#7a6350")], 9, (1, 1, 0.2), 0.8).m
    v, f, tips = [], [], []

    def limb(a, d, L, rad, depth):
        d = d / np.linalg.norm(d)
        b = a + d * L
        u = np.cross(d, [0.3, 0.9, 0.2])
        u /= np.linalg.norm(u)
        w = np.cross(d, u)
        i = len(v)
        for p, q in ((a, rad), (b, rad * 0.68)):
            v.extend(p + (u * math.cos(k * math.pi / 4) + w * math.sin(k * math.pi / 4)) * q for k in range(8))
        f.extend((i + k, i + (k + 1) % 8, i + 8 + (k + 1) % 8, i + 8 + k) for k in range(8))
        if depth >= 3:
            tips.append(b)
        if depth < 5:
            for _ in range(3 if depth < 3 else 2):
                limb(b, d + np.array([r.gauss(0, 0.62 * spread), r.gauss(0, 0.62 * spread), r.uniform(-0.1, 0.35)]), L * r.uniform(0.62, 0.82), rad * 0.62, depth + 1)

    limb(np.zeros(3), np.array([0.02, 0.03, 1.0]), h * 0.32, h * 0.03, 0)
    trunk = mesh("trunk", v, f, bm, True)
    g = np.random.default_rng(seed)
    t = np.array(tips)
    c = t[g.integers(0, len(t), leaves)] + g.normal(0, h * 0.055, (leaves, 3))
    a = g.normal(size=(leaves, 3))
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(a, g.normal(size=(leaves, 3)))
    b /= np.linalg.norm(b, axis=1, keepdims=True)
    s = size * g.uniform(0.6, 1.3, (leaves, 1))
    q = np.stack([c - a * s, c + b * s * 0.45, c + a * s, c - b * s * 0.45], 1).reshape(-1, 3)
    lm = Mat("leaf", leaf, 0.55)
    z = lm.n("TexNoise", Scale=1.1, Detail=3)
    lm.t.links.new(lm.coords(), z.inputs["Vector"])
    dark = tuple(x * 0.45 for x in rgb(leaf)[:3])
    x = lm.ramp(z.outputs[0], [(0.3, "#ffffff"), (0.7, "#ffffff")])
    e = x.node.color_ramp.elements
    e[0].color, e[1].color = (*dark, 1), rgb(leaf)
    lm.color(x)
    lm.b.inputs["Transmission Weight"].default_value = 0.0
    lm.b.inputs["Subsurface Weight"].default_value = 0.0
    crown = mesh("crown", q, np.arange(leaves * 4).reshape(-1, 4), lm.m)
    return trunk, crown


def plant(tr, at, rot=0.0, scale=1.0):
    for m in tr:
        obj(m, at, rot, scale)


def seat_mesh(cloth, wood):
    """เก้าอี้โรงละครบุผ้า"""
    parts = [((0, 0, 0.42), (0.5, 0.48, 0.12)), ((0, 0.25, 0.74), (0.5, 0.1, 0.62)), ((-0.29, 0.02, 0.55), (0.06, 0.46, 0.08)), ((0.29, 0.02, 0.55), (0.06, 0.46, 0.08)), ((-0.29, 0.06, 0.26), (0.05, 0.3, 0.52)), ((0.29, 0.06, 0.26), (0.05, 0.3, 0.52))]
    return joined(parts, [cloth, cloth, wood, wood, wood, wood])


def chair_mesh(frame, cushion):
    p = [((0, 0, 0.45), (0.42, 0.42, 0.05)), ((0, 0.2, 0.86), (0.4, 0.03, 0.2)), ((0, 0.2, 0.66), (0.4, 0.025, 0.05))] + [((x, y, 0.22 if y < 0 else 0.48), (0.03, 0.03, 0.44 if y < 0 else 0.96)) for x in (-0.19, 0.19) for y in (-0.19, 0.2)]
    return joined(p, [cushion] + [frame] * 6)


def joined(parts, mats):
    v, f, mi, uniq = [], [], [], []
    for (c, s), m in zip(parts, mats):
        i = len(v)
        v += [[((k >> 2 & 1) - 0.5) * s[0] + c[0], ((k >> 1 & 1) - 0.5) * s[1] + c[1], ((k & 1) - 0.5) * s[2] + c[2]] for k in range(8)]
        f += [tuple(i + j for j in q) for q in BOX_F]
        if m not in uniq:
            uniq.append(m)
        mi += [uniq.index(m)] * 6
    me = mesh("joined", v, f, uniq[0])
    for m in uniq[1:]:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", mi)
    return me


class Crowd:
    """วางคนตามที่นั่ง ระดับ none/some/full ใช้เลขสุ่มชุดเดียวกัน คนกลุ่มเดิมจึงอยู่ที่เดิมทุกระดับ"""

    def __init__(self, kit, level):
        self.kit, self.level, self.casts, self.n, self.r = kit, level, {}, 0, random.Random(11)

    def add(self, group, at, face=(0, 0), some=0.3, full=0.95, jitter=0.12):
        """group = (ชุดเสื้อผ้า, (ท่า, …)) · face = จุดที่หันไปมอง"""
        x, y, z = at
        k, pick, turn, dx, dy, big = self.r.random(), self.r.random(), self.r.gauss(0, 0.1), self.r.gauss(0, jitter), self.r.gauss(0, jitter * 0.5), self.r.uniform(0.95, 1.05)
        if self.level == "none" or k > (full if self.level == "full" else some):
            return
        if group not in self.casts:
            self.casts[group] = people.cast(self.kit, group[0], group[1], 14, 3 + len(self.casts) * 5)
        me = self.casts[group][int(pick * 14)]
        x, y = x + dx, y + dy
        o = obj(me, (x, y, z), math.atan2(face[0] - x, -(face[1] - y)) + turn, big, "person")
        self.n += 1
        return o


SIT, STAND, MAT = ("sit", "sit", "sit_clap", "sit_lean", "sit"), ("stand", "stand_clap", "stand", "stand_fold", "phone", "stand"), ("mat",)


# ---------- คอนเสิร์ตฮอลล์ ----------
def hall(cr):
    world("#0b0908", 0.25)
    wood = Mat("stage", "#b98a55", 0.3, coat=0.25).planks("#a5805a", "#b8956c", w=0.12, length=2.4)
    box((0, 0.3, -0.55), (17, 10.6, 1.1), wood.m)
    panel = Mat("panel", "#8a5a34", 0.45).planks("#7c4e2b", "#92623a", w=0.6, length=3.2, rot=0, grain=0.7).m
    wall = Mat("wall", "#9a6a42", 0.5).noise([(0.3, "#7a4d2c"), (0.7, "#a87749")], 2, (6, 6, 0.4), 0.2).m
    trim = mat("trim", "#e9c98f", 0.4)
    dark = mat("dark", "#1c1512", 0.8)
    glow = mat("glow", "#ffcf90", emit=9)
    # ผนังหลังเวที: แผงไม้เอียงสลับ + แนวไฟ
    for i in range(9):
        x = (i - 4) * 1.9
        box((x, -5.6 + 0.35, 4.4), (1.86, 0.3, 9), panel, 0.13 * (1 if i % 2 else -1), 0.02)
        box((x + 0.95, -5.5, 4.4), (0.03, 0.05, 8.6), glow)
    for s in (-1, 1):
        for i in range(5):
            box((s * (9.2 + 0.25 * i), -4.2 + i * 2.3, 4.4), (0.3, 2.2, 9), panel, s * (0.22 + 0.05 * (i % 2)), 0.02)
    # แผ่นสะท้อนเสียงเหนือเวที
    for i in range(3):
        box((0, -3 + i * 3.4, 8.6 + i * 0.5), (13, 2.9, 0.16), wall, (0.16 - 0.1 * i, 0, 0), 0.05)
        for x in range(-5, 6, 2):
            cyl((x, -2.2 + i * 3.4, 8.3 + i * 0.5), 0.13, 0.05, glow)
    # โถงคนดู: พื้นลาด ผนังข้าง ระเบียง เพดาน
    seat = seat_mesh(Mat("velvet", "#6d1420", 0.9).noise([(0.3, "#4d0c16"), (0.7, "#7d1a28")], 6, bump=0.2).m, mat("arm", "#3a2214", 0.4))
    carpet = mat("carpet", "#2a1214", 0.95)
    row = lambda i: (6.9 + i * 1.02, -1.05 + 0.02 * i + 0.0075 * i * i)
    for i in range(25):
        y, z = row(i)
        box((0, y + 0.1, z - 0.5), (25, 1.04, 1.0), carpet)
        half = min(10.2, 7.2 + i * 0.22)
        n = int(half / 0.62)
        for k in range(-n, n + 1):
            x = k * 0.62
            if 2.9 < abs(x) < 3.9:
                continue
            yy = y - 0.012 * x * x * 0.6
            a = math.atan2(-x, yy + 9) * -0.55
            obj(seat, (x, yy, z), -a * 0.6)
            cr.add(("smart", SIT), (x, yy - 0.04, z - 0.02), (0, -3), 0.3, 0.95, 0.03)
    box((0, 33.5, 6), (27, 0.6, 16), wall)
    for s in (-1, 1):
        for i in range(12):
            box((s * 12.6, 6.4 + i * 2.3, 5), (0.5, 2.24, 14), panel, s * (0.12 if i % 2 else -0.12), 0.02)
            box((s * 12.1, 7.5 + i * 2.3, 4), (0.05, 0.05, 5), glow)
        # ระเบียงข้าง
        for lv in (3.0, 6.0):
            box((s * 11.3, 18.5, lv), (2.2, 24, 0.3), wall, 0, 0.04)
            box((s * 10.25, 18.5, lv + 0.45), (0.14, 24, 0.85), trim if lv == 9 else panel, 0, 0.03)
            box((s * 10.16, 18.5, lv - 0.1), (0.03, 24, 0.05), glow)
            for i in range(22):
                cr.add(("smart", SIT), (s * 11.2, 7.5 + i * 1.05, lv + 0.12), (0, 0), 0.2, 0.85, 0.05)
    # ชั้นลอยด้านหลัง
    for lv, y0 in ((5.4, 24.5), (8.6, 27.5)):
        for i in range(4):
            y = y0 + i * 1.1
            box((0, y + 0.3, lv + i * 0.5 - 0.35), (22, 1.2, 0.7), carpet)
            for k in range(-16, 17):
                obj(seat, (k * 0.62, y, lv + i * 0.5), 0)
                cr.add(("smart", SIT), (k * 0.62, y - 0.04, lv + i * 0.5), (0, 0), 0.15, 0.9, 0.03)
        box((0, y0 - 0.75, lv + 0.1), (22, 0.16, 1.1), panel, 0, 0.03)
        box((0, y0 - 0.85, lv - 0.5), (22, 0.03, 0.05), glow)
    box((0, 19, 12.6), (28, 30, 0.4), dark)
    for j in range(6):
        box((0, 7 + j * 4.6, 11.7), (22, 3.6, 0.2), wall, (0.08 * (-1) ** j, 0, 0), 0.05)
        for x in range(-8, 9, 4):
            cyl((x, 9.2 + j * 4.6, 11.6), 0.1, 0.05, glow)
    # ไฟ: สปอตเวทีอุ่น + ไฟโถงหรี่
    for x in (-6, -2.2, 2.2, 6):
        lamp("SPOT", (x, 9.5, 9.6), 1500, "#ffeedb", 0.25, (x * 0.2, -0.6, 0), 0.62, 0.7)
    for x in (-4, 4):
        lamp("SPOT", (x, -2, 8.2), 420, "#ffe9d2", 0.3, (x * 0.4, -0.5, 0), 1.3, 0.8)
    lamp("AREA", (0, 9, 9.5), 1500, "#ffe6cc", 9, (0, 14, 0))
    lamp("AREA", (0, 20, 11), 2600, "#ffe2c4", 14, (0, 20, 0))
    for s in (-1, 1):
        lamp("AREA", (s * 6, -1, 8), 700, "#ffe6cc", 3, (s * 9, -2, 3))
    return 0.3


# ---------- ห้องดนตรี ----------
def room(cr):
    world("#cfe3f5", 1.1)
    floor = Mat("oak", "#c49a6c", 0.4, coat=0.1).planks("#b39a7a", "#c4ad8f", w=0.14, length=1.9)
    box((0, 1.5, -0.05), (11, 14, 0.1), floor.m)
    white = Mat("plaster", "#e8e1d6", 0.95).noise([(0.3, "#e2dacd"), (0.7, "#eee8de")], 3, bump=0.05).m
    oak = Mat("slat", "#a9794b", 0.5).noise([(0.3, "#8f6238"), (0.7, "#b98a5a")], 3, (1, 1, 0.12), 0.1).m
    dark, black = mat("gap", "#2a211a", 0.9), mat("black", "#1b1b1d", 0.4)
    glow = mat("bulb", "#ffe2b5", emit=14)
    box((0, 1.5, 3.65), (11, 14, 0.1), white)
    # ผนังหลังผู้เล่น: ระแนงไม้ + ชั้นหนังสือ
    box((0, -5.4, 1.8), (11, 0.1, 3.7), dark)
    for i in range(110):
        box((-5.45 + i * 0.1, -5.31, 1.8), (0.055, 0.06, 3.6), oak)
    # ผนังซ้าย: หน้าต่างบานสูง + ม่าน
    curtain = Mat("curtain", "#efe9de", 0.95).m
    curtain.node_tree.nodes  # ผ้าโปร่งรับแสง
    for i in range(5):
        y = -3.7 + i * 2.6
        box((-5.5, y + 1.15, 1.8), (0.16, 0.55, 3.7), white)
        for z in (0.45, 1.9, 3.2):
            box((-5.5, y - 0.1, z), (0.08, 2.05, 0.05), black)
        for q in (-1.05, -0.1, 0.85):
            box((-5.5, y + q, 1.85), (0.08, 0.05, 2.75), black)
        box((-5.5, y - 0.1, 0.22), (0.2, 2.1, 0.44), white)
    n = 60
    for y0 in (-4.6, 0.9, 6.4):
        v = [(0.05 * math.sin(k * 1.1), k * 0.018, z) for z in (0.05, 3.45) for k in range(n)]
        obj(mesh("curtain", v, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)], curtain, True), (-5.3, y0, 0))
    # ผนังขวา: แผงซับเสียง กีตาร์แขวน ชั้นแผ่นเสียง
    box((5.5, 1.5, 1.8), (0.1, 14, 3.7), white)
    for i, c in enumerate(["#5f7468", "#c9a26a", "#8a9a90", "#b5694a", "#5f7468", "#d9c7a4"]):
        pm = Mat("felt%d" % i, c, 1).noise([(0.3, c), (0.7, c)], 80, bump=0.5).m
        box((5.42, -3.6 + (i % 3) * 1.25, 2.6 - (i // 3) * 1.25), (0.08, 1.15, 1.15), pm, 0, 0.03)
    gm = [mat("g%d" % i, c, 0.25, coat=1) for i, c in enumerate(["#c2722e", "#e0b16a", "#7a2c1c"])]
    gs = joined([((0, 0, 0), (0.09, 0.36, 0.34)), ((0, 0, 0.27), (0.09, 0.27, 0.24)), ((0, 0, 0.72), (0.03, 0.055, 0.7)), ((0, 0, 1.13), (0.03, 0.09, 0.18))], [gm[0], gm[0], black, black])
    for i in range(3):
        o = obj(gs, (5.36, 1.4 + i * 0.75, 1.35))
        m = o.modifiers.new("b", "BEVEL")
        m.width, m.segments = 0.03, 3
        if i:
            o.data = gs.copy()
            o.data.materials[0] = gm[i]
    books = [mat("b%d" % i, c, 0.7) for i, c in enumerate(["#7c2f2a", "#e6dcc6", "#2f4858", "#b98a3c", "#4d6350", "#1f2228", "#c9b9a0", "#94553a"])]
    shelf = lambda x, y, w, h: [box((x, y, z), (0.36, w, 0.035), oak) for z in np.arange(0.1, h + 0.01, 0.42)] + [box((x, y + s * w / 2, h / 2), (0.36, 0.035, h), oak) for s in (-1, 1)]
    shelf(5.24, 5.6, 2.8, 2.2)
    for z in np.arange(0.12, 2.1, 0.42):
        y = 4.26
        while y < 6.9:
            t, h = R.uniform(0.02, 0.05), R.uniform(0.22, 0.34)
            box((5.24, y, z + h / 2), (0.24, t, h), R.choice(books))
            y += t + 0.003
    # ผนังท้ายห้อง: ภาพ + ประตูกระจก
    box((0, 8.5, 1.8), (11, 0.1, 3.7), white)
    for x, w, h, c in ((-3.3, 1.2, 1.6, "#cf7b4f"), (-1.7, 1.0, 1.3, "#3f5f6e"), (2.6, 1.5, 1.05, "#d8b46a")):
        box((x, 8.43, 1.95), (w + 0.08, 0.04, h + 0.08), black)
        box((x, 8.4, 1.95), (w, 0.03, h), Mat("art", c, 0.8).noise([(0.3, c), (0.5, "#efe6d8"), (0.7, "#2b2f36")], 1.6, detail=2).m)
    # โคมแขวน ต้นไม้กระถาง พรม
    for x, y in ((-2.4, 3.4), (0, 4.6), (2.4, 3.4), (-2.4, 6.6), (2.4, 6.6)):
        cyl((x, y, 2.62), 0.008, 1.0, black, 6)
        obj(lathe([(0.05, 0.22), (0.2, 0.05), (0.24, 0), (0.22, 0.0), (0.18, 0.05), (0.04, 0.2)], mat("shade", "#2f4038", 0.4)), (x, y, 2.45))
        obj(lathe([(0, -0.06), (0.05, -0.03), (0.06, 0.02), (0, 0.08)], glow), (x, y, 2.5))
        lamp("POINT", (x, y, 2.35), 28, "#ffe6c8", 0.08)
    for x, y, s in ((-4.7, -4.6, 1), (4.7, -4.6, 0.9), (-4.7, 7.7, 1.1), (4.5, 7.9, 0.8)):
        obj(lathe([(0, 0), (0.2, 0), (0.27, 0.42), (0.24, 0.42), (0.22, 0.36), (0, 0.36)], mat("pot", "#d9d2c6", 0.7)), (x, y, 0), 0, s)
        leaf = mat("fig", "#2f5a34", 0.35)
        for k in range(26):
            a, t, L = k * 2.4, R.uniform(0.35, 1.0), R.uniform(0.35, 0.55)
            v = [(0, 0, 0), (0.1, L * 0.5, 0.03), (0, L, -0.06), (-0.1, L * 0.5, 0.03)]
            obj(mesh("leaf", v, [(0, 1, 2, 3)], leaf), (x, y, (0.45 + t * 1.1) * s), (R.uniform(-0.2, 0.9), 0, a), s)
    chair = chair_mesh(mat("beech", "#c79c66", 0.45), mat("cush", "#58695f", 0.9))
    for j in range(4):
        for k in range(-3, 4):
            x, y = k * 0.74 + (0.2 if j % 2 else -0.05), 4.0 + j * 1.05 + 0.05 * k * k
            obj(chair, (x, y, 0), math.atan2(-x, y + 4) * -0.7)
            cr.add(("casual", SIT), (x, y - 0.03, -0.06), (0, 0), 0.36, 1, 0.02)
    for k in range(9):
        cr.add(("casual", STAND), (-4.0 + k * 1.0, 8.0, 0), (0, 0), 0.0, 0.85, 0.1)
    lamp("SUN", (-20, 4, 12), 3.2, "#ffe6c4", 0.02, (0, 1.2, 0))
    lamp("AREA", (-6.2, 1.5, 2), 260, "#dcebff", 7, (0, 1.5, 1))
    lamp("AREA", (0, 0, 3.55), 70, "#ffe8cc", 5, (0, 0, 0))
    out = Mat("yard", "#5f8a45", 0.9).noise([(0.3, "#3f6a2e"), (0.7, "#8ab05c")], 0.8).m
    box((-30, 0, -0.3), (48, 80, 0.2), out)
    tr = tree(5, 6, 16000, "#6a9a3c")
    for i in range(7):
        plant(tr, (-12 - R.uniform(0, 6), -12 + i * 4.6, -0.2), i * 1.3, R.uniform(0.8, 1.2))
    return 0.85


def string_lights(a, b, sag, n, bulb, wire, watt=0.0, color="#ffdfb4"):
    a, b = np.array(a, float), np.array(b, float)
    pts = [a + (b - a) * t - np.array([0, 0, sag * 4 * t * (1 - t)]) for t in np.linspace(0, 1, n * 2 + 1)]
    v, f = [], []
    for p in pts:
        v += [p + (0.006, 0, 0.006), p + (-0.006, 0, 0.006), p - (0, 0, 0.008)]
    for i in range(len(pts) - 1):
        f += [(i * 3 + k, i * 3 + (k + 1) % 3, i * 3 + 3 + (k + 1) % 3, i * 3 + 3 + k) for k in range(3)]
    obj(mesh("wire", v, f, wire))
    for i in range(1, len(pts), 2):
        obj(bulb, pts[i] - (0, 0, 0.07))
    if watt:
        for i in range(4, len(pts), 9):
            lamp("POINT", pts[i] - (0, 0, 0.2), watt, color, 0.2)


# ---------- งานฉลองในสวนยามค่ำ ----------
def party(cr):
    world.cloud = "#a5748a"
    world("#26304f", 0.55, [(0.0, "#1c2036"), (0.5, "#e8a072"), (0.56, "#b77a86"), (0.68, "#5a5b8c"), (1.0, "#1b2348")])
    deck = Mat("deck", "#a87a50", 0.45).planks("#8f7354", "#a68a6b", w=0.14, length=2.6)
    box((0, 0, -0.16), (9, 7.6, 0.32), deck.m)
    grass(400, "#39502c", "#5a7040")
    treeline(75, -0.4, 6)
    white = Mat("linen", "#f3eee6", 0.85).noise([(0.3, "#ece6dc"), (0.7, "#fffaf2")], 5, (1, 1, 0.2), 0.3).m
    wire, black, gold = mat("wire", "#15120f", 0.7), mat("post", "#2b2119", 0.7), mat("gold", "#d6ab5c", 0.25, 1)
    bulb = lathe([(0, -0.055), (0.035, -0.03), (0.042, 0.005), (0.02, 0.05), (0, 0.055)], mat("bulb", "#ffc978", emit=16), 10)
    posts = [(-7, -4.8), (7, -4.8), (-8.5, 5), (8.5, 5), (-9.5, 14), (9.5, 14), (0, 21), (-9, 21), (9, 21)]
    for x, y in posts:
        cyl((x, y, -0.3), 0.06, 4.9, black, 10)
    P = lambda i: (*posts[i], 4.5)
    for a, b in ((0, 1), (0, 2), (1, 3), (2, 3), (0, 3), (1, 2), (2, 4), (3, 5), (4, 5), (2, 5), (3, 4), (4, 6), (5, 6), (4, 7), (5, 8), (7, 6), (6, 8)):
        string_lights(P(a), P(b), 0.75, int(math.dist(P(a), P(b)) / 0.42), bulb, wire, 13)
    # ฉากดอกไม้หลังเวที
    pink = [mat("fl%d" % i, c, 0.8) for i, c in enumerate(["#f2d5cf", "#e8a9a2", "#fff4ea", "#d9808a", "#f0c08a"])]
    bloom = [lathe([(0, 0.05), (0.045, 0.04), (0.06, 0), (0.03, -0.03), (0, -0.035)], m, 8) for m in pink]
    leafm = mat("ivy", "#3f6136", 0.6)
    for k in range(1500):
        t = R.random() * math.pi
        rr = 2.7 + R.gauss(0, 0.17)
        x, z = -rr * math.cos(t), rr * 1.05 * math.sin(t)
        (obj(R.choice(bloom), (x, -4.4 + R.gauss(0, 0.13), z + 0.1), (R.uniform(0.6, 2.2), 0, R.uniform(0, 6)), R.uniform(0.8, 1.9)) if k % 5 < 3 else obj(mesh("lf", [(0, 0, 0), (0.05, 0.09, 0), (0, 0.2, 0.02), (-0.05, 0.09, 0)], [(0, 1, 2, 3)], leafm), (x, -4.45, z + 0.1), (R.uniform(0, 6), R.uniform(0, 6), R.uniform(0, 6)), 1.2))
    # โต๊ะกลม แขก เทียน ดอกไม้
    cloth = lathe([(0, 0.76), (0.86, 0.76), (0.9, 0.73), (0.93, 0.4), (1.0, 0.02)], white, 48)
    chair = chair_mesh(gold, white)
    flame = lathe([(0, 0), (0.02, 0.03), (0, 0.08)], mat("flame", "#ffb45a", emit=60), 8)
    glass = lathe([(0.035, 0), (0.005, 0.01), (0.005, 0.1), (0.035, 0.14), (0.04, 0.2)], mat("glass", "#ffffff", 0.02, trans=1), 14)
    for x, y in ((-5.2, 7.6), (0, 8.6), (5.2, 7.6), (-7.4, 11.8), (-2.6, 12.6), (2.6, 12.6), (7.4, 11.8), (-5.2, 16.6), (0, 17), (5.2, 16.6)):
        obj(cloth, (x, y, -0.32))
        for _ in range(34):
            obj(R.choice(bloom), (x + R.gauss(0, 0.13), y + R.gauss(0, 0.13), 0.52 + R.random() * 0.2), (R.random(), R.random(), 0), 1.2)
        for k in range(8):
            a = k * math.pi / 4 + 0.2
            cx, cy = x + 1.22 * math.cos(a), y + 1.22 * math.sin(a)
            obj(chair, (cx, cy, -0.32), a - math.pi / 2)
            obj(glass, (x + 0.62 * math.cos(a), y + 0.62 * math.sin(a), 0.44))
            cr.add(("party", SIT), (cx, cy, -0.36), (x * 0.75, y * 0.75 - 1.4) if math.sin(a) > -0.3 else (x * 0.3, 0), 0.38, 1, 0.02)
        for a in (0.5, 2.6, 4.7):
            q = (x + 0.3 * math.cos(a), y + 0.3 * math.sin(a), 0.44)
            cyl(q, 0.035, 0.1, white, 12)
            obj(flame, (q[0], q[1], 0.56))
        lamp("POINT", (x, y, 0.95), 7, "#ffca94", 0.1)
    for k in range(46):  # แขกยืนล้อมหน้าเวที
        a = math.pi * (0.16 + 0.68 * (k % 23) / 22)
        r0 = 5.3 + (k // 23) * 0.9
        cr.add(("party", ("stand", "stand_clap", "stand", "stand_cheer", "phone", "stand_clap")), (r0 * math.cos(a) * 1.15, r0 * math.sin(a), -0.32), (0, 0), 0.22, 0.86, 0.16)
    tr = [tree(3, 7.5, 22000, "#48692f"), tree(8, 8.5, 22000, "#3f6338")]
    for i in range(26):
        a = i / 26 * 2 * math.pi
        plant(tr[i % 2], (21 * math.cos(a) + R.gauss(0, 1), 7 + 21 * math.sin(a) + R.gauss(0, 1), -0.4), i * 1.7, R.uniform(0.85, 1.25))
    for x in (-3.4, 3.4):
        lamp("SPOT", (x * 1.6, 4.5, 4.4), 330, "#ffecd8", 0.2, (0, -0.4, 0.4), 0.9, 0.7)
    lamp("SUN", (30, 40, 8), 0.5, "#ff9a6a", 0.1, (0, 0, 0))
    lamp("AREA", (0, 11, 8), 800, "#ffdcb8", 14, (0, 11, 0))
    return 0.5


def treeline(r, z, h, color="#1c2a1c"):
    """แนวพุ่มไม้ไกล ปิดรอยต่อพื้นกับท้องฟ้า"""
    n = 720
    up = [h * (0.55 + 0.25 * math.sin(k * 0.21) + 0.2 * math.sin(k * 0.077 + 1) + R.uniform(-0.09, 0.09)) for k in range(n)]
    v = [(r * math.cos(k / n * 2 * math.pi), r * math.sin(k / n * 2 * math.pi), z + (up[k] if t else -1)) for t in (0, 1) for k in range(n)]
    obj(mesh("treeline", v, [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], mat("treeline", color, 1)))


def grass(size, a="#4c7a30", b="#7ea24c", z=-0.32):
    g = Mat("grass", a, 0.95).noise([(0.25, a), (0.5, b), (0.75, a)], 0.7, detail=12, bump=0.9, dist=0.05)
    obj(mesh("ground", [(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [(0, 1, 2, 3)], g.m))
    rng = np.random.default_rng(4)
    n = 90000
    r, t = 5 + 16 * rng.random(n) ** 0.7, rng.random(n) * 2 * math.pi
    c = np.stack([r * np.cos(t), r * np.sin(t) + 2, np.full(n, z)], 1)
    d = rng.normal(0, 0.03, (n, 3))
    d[:, 2] = rng.uniform(0.04, 0.09, n)
    s = np.stack([np.cos(t * 7), np.sin(t * 7), np.zeros(n)], 1) * 0.006
    keep = (np.abs(c[:, 0]) > 4.6) | (np.abs(c[:, 1]) > 3.9)
    q = np.stack([c - s, c + s, c + d], 1)[keep].reshape(-1, 3)
    obj(mesh("blades", q, np.arange(len(q)).reshape(-1, 3), mat("blade", b, 0.7)))


# ---------- สวนสาธารณะกลางวัน ----------
def park(cr):
    world.cloud = "#ffffff"
    world("#8fbde8", 0.85, [(0.0, "#c9c2b4"), (0.5, "#e6eef2"), (0.58, "#b9d6ee"), (0.75, "#79aee2"), (1.0, "#4a86cc")])
    pave = Mat("pave", "#cfc6b8", 0.8).bricks("#c9bfae", "#dad2c4", "#8d8576", 0.6, 0.3, 0.008)
    obj(lathe([(0, 0), (12.5, 0), (12.5, -0.2)], pave.m, 96, False))
    grass(400, "#54713a", "#7f9a56", -0.12)
    treeline(95, -0.2, 7, "#4c6b3c")
    path = Mat("path", "#c4b9a8", 0.85).noise([(0.3, "#b8ad9b"), (0.7, "#d2c9ba")], 3).m
    box((0, 38, -0.1), (5, 54, 0.12), path)
    box((-34, 6, -0.1), (48, 4, 0.12), path, 0.1)
    box((34, 4, -0.1), (48, 4, 0.12), path, -0.12)
    stone = Mat("stone", "#d8cfbf", 0.8).noise([(0.3, "#c2b8a6"), (0.7, "#e2dacb")], 5, bump=0.2).m
    # แปลงดอกไม้ขอบลาน + ม้านั่ง
    curb = lambda a0, a1, r: [box((r * math.cos(a), r * math.sin(a), 0.16), (0.32, 1.0, 0.36), stone, a, 0.03) for a in np.arange(a0, a1, 1.0 / r)]
    for a0, a1 in ((0.25, 1.32), (1.82, 2.9), (3.4, 4.5), (4.95, 6.0)):
        curb(a0, a1, 12.8)
        fl = [lathe([(0, 0.05), (0.05, 0.04), (0.06, 0), (0, -0.03)], mat("f" + c, c, 0.8), 7) for c in ("#e8b23c", "#d9486a", "#f3efe6", "#8f5fb8")]
        bush = mat("bush", "#3f6b2c", 0.8)
        lf = mesh("lf", [(0, 0, 0), (0.05, 0.08, 0), (0, 0.18, 0.02), (-0.05, 0.08, 0)], [(0, 1, 2, 3)], bush)
        for _ in range(520):
            a, r = R.uniform(a0, a1), R.uniform(13.1, 14.4)
            obj(lf, (r * math.cos(a), r * math.sin(a), R.uniform(0.05, 0.4)), (R.uniform(0, 3), R.uniform(0, 3), R.uniform(0, 6)), R.uniform(1, 2.4))
            if _ % 2:
                obj(fl[int(a * 9) % 4], (r * math.cos(a), r * math.sin(a), R.uniform(0.3, 0.52)), 0, R.uniform(0.8, 1.6))
    slat = Mat("bench", "#9a6b42", 0.6).noise([(0.3, "#7f5532"), (0.7, "#ab7a4e")], 4, (0.2, 2, 2)).m
    iron = mat("iron", "#24282a", 0.5, 0.6)
    bench = joined([((0, -0.18 + i * 0.12, 0.45), (1.7, 0.09, 0.035)) for i in range(4)] + [((0, 0.24 + i * 0.03, 0.6 + i * 0.13), (1.7, 0.03, 0.1)) for i in range(3)] + [((x, 0, 0.22), (0.05, 0.5, 0.44)) for x in (-0.7, 0.7)], [slat] * 7 + [iron] * 2)
    for a in (0.45, 0.8, 1.15, 2.0, 2.35, 2.7, 3.7, 4.2, 5.2, 5.7):
        x, y = 11.6 * math.cos(a), 11.6 * math.sin(a)
        obj(bench, (x, y, 0), a - math.pi / 2)
        for s in (-0.42, 0.42):
            cr.add(("casual", SIT), (x + s * -math.sin(a), y + s * math.cos(a), -0.02), (0, 0), 0.4, 0.95, 0.03)
    # โคมไฟสวน น้ำพุ
    for a in (0.2, 1.4, 1.75, 2.95, 3.35, 4.6, 4.85, 6.08):
        x, y = 12.2 * math.cos(a), 12.2 * math.sin(a)
        cyl((x, y, 0), 0.05, 3.3, iron, 10)
        obj(lathe([(0.06, 0), (0.17, 0.12), (0.17, 0.36), (0.04, 0.52), (0, 0.54)], mat("lampg", "#fbf6ea", 0.3)), (x, y, 3.3))
    fy = 27
    obj(lathe([(0, 0.25), (3.0, 0.25), (3.0, 0.55), (3.4, 0.55), (3.4, -0.1)], stone, 64, False), (0, fy, 0))
    obj(lathe([(0.3, 0.2), (0.22, 1.0), (1.2, 1.35), (1.25, 1.42), (0.2, 1.3), (0.14, 2.1), (0.6, 2.35), (0, 2.3)], stone, 40), (0, fy, 0))
    spray = mat("spray", "#f4fbff", 0.2)
    drops = lathe([(0, 0.012), (0.012, 0), (0, -0.03)], spray, 5)
    for _ in range(2600):
        a, t, v0 = R.uniform(0, 6.28), R.uniform(0, 1.25), R.uniform(0.7, 1.7)
        obj(drops, (v0 * t * math.cos(a), fy + v0 * t * math.sin(a), 2.4 + 3.6 * t - 4.9 * t * t), 0, R.uniform(0.8, 2.2))
    # คนดูล้อมเป็นครึ่งวง + คนเดินผ่าน + ปิกนิกบนหญ้า
    for ring, (r0, n) in enumerate(((5.2, 15), (6.1, 19), (7.0, 22), (7.9, 24))):
        for k in range(n):
            a = math.pi * (0.1 + 0.8 * (k + 0.5 * (ring % 2)) / n)
            g = ("casual", MAT) if ring == 0 else ("casual", STAND)
            cr.add(g, (r0 * math.cos(a) * 1.1, r0 * math.sin(a), 0), (0, 0), 0.24, 0.93, 0.16)
    for _ in range(30):
        a, r = R.uniform(0, 6.28), R.uniform(15, 34)
        cr.add(("casual", STAND), (r * math.cos(a), r * math.sin(a), -0.1), (R.uniform(-20, 20), R.uniform(-20, 30)), 0.5, 0.9, 0.5)
    for _ in range(18):
        a, r = R.uniform(0.2, 2.9), R.uniform(15, 24)
        cr.add(("casual", MAT), (r * math.cos(a), r * math.sin(a), -0.1), (0, 0), 0.4, 0.9, 0.5)
    tr = [tree(3, 10, 60000, "#5f8f34"), tree(8, 9, 60000, "#4c7f30"), tree(12, 11, 60000, "#79a03c")]
    for i in range(120):
        a, r = i * 2.39996, 15.6 + 34 * (i / 120) ** 0.8
        x, y = r * math.cos(a), r * math.sin(a)
        if abs(x) < 4.5 and y > 0:
            continue
        plant(tr[i % 3], (x, y, -0.15), i * 1.7, R.uniform(0.8, 1.35))
    # ตึกไกล
    for i in range(40):
        a = i / 40 * 6.28
        h, w = R.choice([18, 26, 34, 48, 62]), R.uniform(9, 16)
        c = R.choice(["#c8ccd0", "#b7bec6", "#d8d2c8", "#a8b4c0"])
        m = Mat("bld", c, 0.5).bricks("#6f8496", "#8ea2b2", c, 1.6, 3.2, 0.42, 0, (math.pi / 2, 0, 0)).m
        box((125 * math.cos(a), 125 * math.sin(a), h / 2), (w, w, h), m, 0)
    lamp("SUN", (-14, -10, 24), 3.6, "#fff1da", 0.012, (0, 0, 0))
    return 0.15


# ---------- งานวัดไทยยามค่ำ ----------
def thai(cr):
    world.cloud = "#7a5a78"
    world("#1c2444", 0.5, [(0.0, "#171a2c"), (0.5, "#c9805c"), (0.55, "#8d5f74"), (0.66, "#46477a"), (1.0, "#141b3c")])
    deck = Mat("teak", "#7a4a2a", 0.35, coat=0.15).planks("#6b4b36", "#7f5c44", w=0.2, length=3.0)
    box((0, 0, -0.25), (9.4, 7.6, 0.5), deck.m)
    earth = Mat("earth", "#a58a68", 0.95).noise([(0.3, "#8a7052"), (0.7, "#b79c78")], 1.4, detail=10, bump=0.5, dist=0.03).m
    obj(mesh("g", [(-400, -400, -0.5), (400, -400, -0.5), (400, 400, -0.5), (-400, 400, -0.5)], [(0, 1, 2, 3)], earth))
    treeline(80, -0.5, 6.5, "#1a2230")
    roof = Mat("tile", "#a8431f", 0.45).bricks("#a5401d", "#bd5626", "#5a1e0c", 0.16, 0.1, 0.01, 0.6).m
    green, gold = mat("edge", "#1f5a3a", 0.4), Mat("gold", "#d9a23a", 0.28, 1).m
    wall, red = Mat("lime", "#efe6d6", 0.9).noise([(0.3, "#e2d6c2"), (0.7, "#f7f0e4")], 2).m, mat("lacq", "#7c1f16", 0.4)
    win = mat("win", "#ffbf6a", emit=1.8)

    def gable(cx, cy, rot, L, W, h0, H, tiers=3):
        """วิหาร: ผนังขาว เสาแดง หลังคาจั่วซ้อนชั้นโค้งแอ่น ช่อฟ้า"""
        e = bpy.data.objects.new("e", None)
        link(e)
        e.location, e.rotation_euler = (cx, cy, -0.5), (0, 0, rot)
        kids = [box((0, 0, 0.4), (L * 1.05, W * 1.1, 0.8), wall), box((0, 0, 0.8 + h0 / 2), (L * 0.9, W * 0.8, h0), wall)]
        for i in range(7):
            x = (i - 3) * L * 0.14
            for s in (-1, 1):
                kids += [box((x, s * W * 0.405, 0.9 + h0 * 0.5), (0.8, 0.06, h0 * 0.55), win), box((x + L * 0.07, s * W * 0.5, 0.8 + h0 / 2), (0.26, 0.26, h0), red)]
        kids.append(box((L * 0.452, 0, 0.9 + h0 * 0.42), (0.06, W * 0.22, h0 * 0.8), win))
        for t in range(tiers):
            l, w0, up = L * (1.12 - 0.24 * t), W * 0.72, 0.8 + h0 + t * H * 0.1
            for band, (u0, u1) in enumerate(((0.0, 0.56), (0.5, 1.0))):
                v, f, n = [], [], 9
                for k in range(n):
                    u = u0 + (u1 - u0) * k / (n - 1)
                    y, z = w0 * (1 - u), up + H * (u**1.45) + (0.0 if band else -0.22)
                    for s in (-1, 1):
                        v += [(-l / 2, s * y, z), (l / 2, s * y, z)]
                for k in range(n - 1):
                    for s in (0, 2):
                        i = k * 4 + s
                        f.append((i, i + 1, i + 5, i + 4))
                o = obj(mesh("roof", v, f, roof))
                m = o.modifiers.new("s", "SOLIDIFY")
                m.thickness = 0.12
                kids.append(o)
                for x in (-l / 2, l / 2):  # ปั้นลมทอง
                    for s in (-1, 1):
                        p = [(x, s * w0 * (1 - (u0 + (u1 - u0) * k / 8)), up + H * ((u0 + (u1 - u0) * k / 8) ** 1.45) + (0.05 if band else -0.17)) for k in range(9)]
                        vv = [q for a in p for q in ((a[0] - 0.09, a[1], a[2] - 0.12), (a[0] + 0.09, a[1], a[2] - 0.12), (a[0] + 0.09, a[1], a[2] + 0.16), (a[0] - 0.09, a[1], a[2] + 0.16))]
                        kids.append(obj(mesh("bar", vv, [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(8) for k in range(4)], gold)))
            for x, s in ((-l / 2, -1), (l / 2, 1)):  # หน้าบัน + ช่อฟ้า
                kids.append(obj(mesh("ped", [(x * 0.97, -w0 * 0.86, up), (x * 0.97, w0 * 0.86, up), (x * 0.97, 0, up + H * 0.97)], [(0, 1, 2)], gold if t == 0 else red)))
                horn = [(x, 0, up + H), (x + s * 0.12, 0, up + H + 0.5), (x + s * 0.4, 0, up + H + 0.95), (x + s * 0.35, 0, up + H + 1.35)]
                vv = [q for a, r in zip(horn, (0.13, 0.11, 0.08, 0.01)) for q in ((a[0] - r, -r, a[2]), (a[0] + r, -r, a[2]), (a[0] + r, r, a[2]), (a[0] - r, r, a[2]))]
                kids.append(obj(mesh("horn", vv, [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(3) for k in range(4)], gold)))
        for k in kids:
            k.parent = e

    gable(-1, 33, -math.pi / 2, 17, 9, 4.2, 5.4)
    gable(-24, 17, -0.5, 13, 7, 3.2, 4.2)
    gable(22, -14, 2.5, 13, 7, 3.2, 4.2)
    gable(-15, -19, 0.8, 12, 7, 3.0, 4.0, 2)
    # เจดีย์ทรงระฆัง
    chedi = [(4.4, 0), (4.4, 0.7), (3.9, 0.7), (3.9, 1.4), (3.4, 1.4), (3.4, 2.0), (3.0, 2.1), (3.1, 2.4), (2.8, 2.6), (2.9, 2.9), (2.6, 3.1), (2.35, 3.4), (2.1, 4.2), (1.75, 5.2), (1.2, 6.0), (0.9, 6.2), (0.9, 6.7), (0.6, 6.8)] + [(0.62 - 0.05 * i + (0.06 if i % 2 else 0), 6.9 + i * 0.28) for i in range(11)] + [(0.05, 11.5), (0, 12.6)]
    obj(lathe(chedi, gold, 48), (18, 24, -0.5))
    obj(lathe(chedi, gold, 48), (-13, 29, -0.5), 0, 0.7)
    for x, y in ((14, 18), (21, 18), (-10, 25)):
        lamp("SPOT", (x, y, 0), 5200, "#ffdca8", 0.3, (18 if x > 0 else -13, 24 if x > 0 else 29, 5), 1.0, 0.6)
    for x in (-6, 4):
        lamp("SPOT", (x, 20, 0), 3200, "#ffcf92", 0.3, (-1, 28, 6), 1.2, 0.6)
    lamp("SPOT", (-17, 11, 0), 2600, "#ffcf92", 0.3, (-24, 17, 4), 1.3, 0.6)
    # โคมล้านนา/โคมกระดาษเป็นราว + เสาธงราว
    lan = [lathe([(0.02, 0.2), (0.11, 0.17), (0.17, 0.05), (0.17, -0.06), (0.11, -0.18), (0.02, -0.2)], mat("lan" + c, c, emit=e), 12) for c, e in (("#ffb045", 1.7), ("#ff7a3a", 1.5), ("#ffd98a", 1.7), ("#f2553a", 1.5))]
    bead = lathe([(0, -0.03), (0.02, 0), (0, 0.03)], mat("bead", "#ffd9a0", emit=6), 8)
    wire, pole = mat("wire", "#17120e", 0.8), mat("pole", "#5a3a22", 0.7)
    posts = [(-5.6, -4.6), (5.6, -4.6), (-7, 5), (7, 5), (-8.5, 13), (8.5, 13), (-8, 21), (8, 21)]
    for x, y in posts:
        cyl((x, y, -0.5), 0.06, 4.8, pole, 10)
    Q = lambda i: (*posts[i], 4.2)
    for a, b in ((0, 1), (0, 2), (1, 3), (2, 3), (2, 4), (3, 5), (4, 5), (4, 6), (5, 7), (6, 7), (2, 5), (3, 4), (0, 3), (1, 2)):
        p, q = np.array(Q(a)), np.array(Q(b))
        n = int(math.dist(p, q) / 1.5)
        string_lights(p, q, 0.6, n, bead, wire, 0)
        for i in range(1, n):
            t = i / n
            obj(R.choice(lan), p + (q - p) * t - np.array([0, 0, 0.6 * 4 * t * (1 - t) + 0.25]), 0, R.uniform(0.75, 1.0))
            if i % 2 == 1:
                lamp("POINT", p + (q - p) * t - np.array([0, 0, 1.4]), 15, "#ffd09a", 0.25)
    # เสื่อ + คนนั่งฟัง + คนยืนรอบนอก + ซุ้มขายของ
    mt = Mat("mat", "#c9a86a", 0.9).bricks("#c4a262", "#d5b67a", "#8e6f3e", 0.09, 0.03, 0.002, 0.2).m
    rm = mat("matedge", "#8c2f2a", 0.9)
    for j in range(5):
        for k in range(-3, 4):
            x, y = k * 2.1 + (0.4 if j % 2 else 0), 5.7 + j * 1.9
            if abs(x) > 6.9:
                continue
            box((x, y, -0.49), (1.95, 1.6, 0.02), rm)
            box((x, y, -0.485), (1.8, 1.45, 0.022), mt)
            for dx, dy in ((-0.55, -0.4), (0.3, -0.35), (-0.2, 0.4), (0.65, 0.38)):
                cr.add(("thai", MAT), (x + dx, y + dy, -0.47), (0, 0), 0.26, 0.93, 0.07)
    for k in range(64):
        s, t = (-1 if k % 2 else 1), (k // 2) / 31
        cr.add(("thai", STAND), (s * (7.9 + R.uniform(0, 1.2)), 3 + 13 * t, -0.5), (0, 0), 0.2, 0.9, 0.2)
    for k in range(26):
        cr.add(("thai", STAND), (-6.4 + k * 0.52, 15.7 + R.uniform(0, 1.4), -0.5), (0, 0), 0.2, 0.92, 0.12)
    for i, (x, y, rt) in enumerate(((-13, 4, 1.3), (-14, 9, 1.4), (13, 4, -1.3), (14, 9.5, -1.4), (13, -4, -1.8), (-13, -3, 1.8))):
        c = ["#c23b2e", "#e0a83a", "#2f7a6a", "#d96a3a", "#e6dcc6", "#3a6ea0"][i]
        aw = mat("aw%d" % i, c, 0.8)
        fx, fy = math.sin(rt), -math.cos(rt)
        box((x, y, 0.0), (2.8, 0.9, 1.0), pole, rt)
        box((x, y, 0.52), (2.9, 1.0, 0.05), mat("ct", "#e9dcc4", 0.7), rt)
        box((x, y, 2.0), (3.2, 1.9, 0.07), aw, (0.22, 0, rt))
        for sx in (-1.4, 1.4):
            cyl((x + sx * math.cos(rt), y + sx * math.sin(rt), -0.5), 0.035, 2.5, pole, 8)
        for k in range(40):
            box((x + R.uniform(-1.2, 1.2) * math.cos(rt), y + R.uniform(-1.2, 1.2) * math.sin(rt), 0.6), (0.14, 0.14, 0.12), R.choice([aw, gold, green, red]), R.random())
        lamp("POINT", (x, y, 1.75), 60, "#ffe0b0", 0.15)
    tr = [tree(21, 8, 24000, "#3f5f30"), tree(23, 9, 24000, "#48662f")]
    for i in range(20):
        a = i / 20 * 6.28 + 0.1
        plant(tr[i % 2], (40 * math.cos(a), 6 + 38 * math.sin(a), -0.5), i * 2.1, R.uniform(0.9, 1.4))
    for x in (-4.2, 4.2):
        lamp("SPOT", (x, 4.4, 4.2), 300, "#ffe9d0", 0.2, (0, -0.4, 0.3), 1.0, 0.7)
    lamp("AREA", (0, 10, 7.5), 700, "#ffd8b0", 14, (0, 10, 0))
    return 0.55


# ---------- คอนเสิร์ตกลางแจ้งกลางคืน ----------
def show(cr):
    world.cloud = "#3a3560"
    world("#12142a", 0.5, [(0.0, "#0b0c18"), (0.5, "#5a4a80"), (0.56, "#34326a"), (0.7, "#191b42"), (1.0, "#090a1e")])
    deck = Mat("deck", "#3a3a40", 0.35).planks("#3a3a42", "#45454e", "#0c0c10", w=1.2, length=2.4, grain=0.4)
    box((0, 0.2, -0.65), (13, 9.0, 1.3), deck.m)
    ground = Mat("ground", "#2c3226", 0.95).noise([(0.3, "#232a1e"), (0.7, "#3a4130")], 1.2, detail=9, bump=0.5, dist=0.04).m
    obj(mesh("g", [(-400, -400, -1.3), (400, -400, -1.3), (400, 400, -1.3), (-400, 400, -1.3)], [(0, 1, 2, 3)], ground))
    treeline(110, -1.3, 8, "#10141c")
    steel, black = mat("steel", "#9a9da6", 0.35, 0.9), mat("black", "#111114", 0.6)

    def truss(a, b):
        a, b = np.array(a, float), np.array(b, float)
        L = np.linalg.norm(b - a)
        d = (b - a) / L
        u = np.cross(d, [0.0, 0.0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0])
        u /= np.linalg.norm(u)
        w = np.cross(d, u)
        v, f = [], []

        def bar(p, q, r):
            i, k = len(v), (q - p) / np.linalg.norm(q - p)
            s = np.cross(k, [0.31, 0.52, 0.79])
            s /= np.linalg.norm(s)
            t = np.cross(k, s)
            for e in (p, q):
                v.extend(e + (s * math.cos(j * math.pi / 2) + t * math.sin(j * math.pi / 2)) * r for j in range(4))
            f.extend((i + j, i + (j + 1) % 4, i + 4 + (j + 1) % 4, i + 4 + j) for j in range(4))

        c = [u * x + w * y for x, y in ((0.17, 0.17), (-0.17, 0.17), (-0.17, -0.17), (0.17, -0.17))]
        for e in c:
            bar(a + e, b + e, 0.028)
        n = int(L / 0.45)
        for i in range(n):
            p, q = a + d * L * i / n, a + d * L * (i + 1) / n
            for j in range(4):
                bar(p + c[j], q + c[(j + 1) % 4], 0.014)
        obj(mesh("truss", v, f, steel))

    for x in (-7, 7):
        for y in (-4.6, 4.4):
            truss((x, y, -1.3), (x, y, 7.2))
        truss((x, -4.6, 7), (x, 4.4, 7))
    for y in (-4.6, -0.2, 4.4):
        truss((-7, y, 7), (7, y, 7))
    # จอ LED หลังเวที + ตู้ลำโพงแขวน + มอนิเตอร์
    led = Mat("led", "#4a3aff", 0.4)
    z = led.n("TexNoise", Scale=0.35, Detail=2, Distortion=1.4)
    led.t.links.new(led.coords(), z.inputs["Vector"])
    c = led.ramp(z.outputs[0], [(0.3, "#1b1466"), (0.45, "#6a2fd0"), (0.56, "#e0468f"), (0.7, "#ff9a5a")])
    led.t.links.new(c, led.b.inputs["Emission Color"])
    led.b.inputs["Emission Strength"].default_value = 1.5
    box((0, -4.9, 3.0), (11.6, 0.15, 5.6), led.m)
    for s in (-1, 1):
        for i in range(8):
            box((s * 8.3, 4.6 - 0.05 * i * i * 0.3, 6.4 - i * 0.42), (1.15, 0.7, 0.39), black, (0.05 * i, 0, s * 0.12), 0.02)
        box((s * 8.3, 4.6, -0.3), (2.4, 1.2, 2.0), black, 0, 0.03)
    # ไฟหัวหมุน: ดวงไฟ + ลำแสงโปร่ง
    hues = ["#7a6bff", "#ff5fa2", "#4fc3ff", "#ffb45a", "#b86bff"]
    for i in range(15):
        x, y, z0 = -6.2 + (i % 5) * 3.1, (-4.6, -0.2, 4.4)[i // 5], 6.7
        h = hues[(i * 2 + i // 5) % 5]
        obj(lathe([(0, -0.16), (0.12, -0.14), (0.15, 0.1), (0.05, 0.22), (0, 0.22)], mat("head%d" % i, h, emit=22), 12), (x, y, z0))
        if i // 5 == 1:  # แถวกลางอยู่เหนือกล้อง ลำแสงจะครอบภาพทั้งภาพ
            continue
        beam = bpy.data.materials.new("beam%d" % i)
        if not beam.node_tree:
            beam.use_nodes = True
        t = beam.node_tree
        out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
        em, tr, mx, tc, sp, rp, lw, ml = (t.nodes.new("ShaderNode" + k) for k in ("Emission", "BsdfTransparent", "AddShader", "TexCoord", "SeparateXYZ", "ValToRGB", "LayerWeight", "Math"))
        em.inputs[0].default_value = rgb(h)
        rp.color_ramp.elements[0].color, rp.color_ramp.elements[1].color = (0, 0, 0, 1), (0.22, 0.22, 0.22, 1)
        ml.operation = "MULTIPLY"
        lw.inputs[0].default_value = 0.35
        inv = t.nodes.new("ShaderNodeMath")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        t.links.new(lw.outputs[1], inv.inputs[1])
        t.links.new(tc.outputs["Generated"], sp.inputs[0])
        t.links.new(sp.outputs[2], rp.inputs[0])
        t.links.new(rp.outputs[0], ml.inputs[0])
        t.links.new(inv.outputs[0], ml.inputs[1])
        t.links.new(ml.outputs[0], em.inputs[1])
        t.links.new(em.outputs[0], mx.inputs[0])
        t.links.new(tr.outputs[0], mx.inputs[1])
        t.links.new(mx.outputs[0], out.inputs[0])
        cone = lathe([(1.3, -20), (0.1, 0)], beam, 28)
        o = obj(cone, (x, y, z0), ((1.5 if y > 0 else 2.45) + 0.22 * math.sin(i * 1.9), 0.5 * math.sin(i * 2.7), 0))
        o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
        if y > 4:
            lamp("SPOT", (x, y, z0), 2600, h, 0.15, (x * 1.9, 13 + 3 * math.sin(i), -1), 0.7, 0.6)
    for x in (-5, 0, 5):
        lamp("SPOT", (x, 4.2, 6.6), 620, "#fff0e0", 0.25, (x * 0.2, -0.5, 0), 0.8, 0.7)
    for x in (-10, 10):
        lamp("SPOT", (x, 1, 7), 5200, "#c8b8ff", 0.4, (x * 0.2, 16, -1), 1.25, 0.8)
    lamp("AREA", (0, 5, 9), 1500, "#ffd8c0", 9, (0, 17, -1))
    # แผงกั้น + คนแน่นถึงท้ายสนาม + ไฟมือถือ
    for i in range(16):
        box((-12 + i * 1.6, 6.3, -0.75), (1.5, 0.06, 1.1), steel, 0, 0.02)
    flash = lathe([(0, -0.035), (0.03, 0), (0, 0.035)], mat("flash", "#f4f8ff", emit=55), 8)
    crowd = ("casual", ("stand_cheer", "stand_clap", "cheer1", "stand", "cheer1", "stand_clap", "stand_cheer"))
    for j in range(26):
        y = 6.9 + j * 0.82 + 0.012 * j * j
        half = 8.5 + j * 0.62
        n = int(half / 0.36)
        for k in range(-n, n + 1):
            x, y1 = k * 0.72 + (0.36 if j % 2 else 0), y
            if abs(x) > half:
                continue
            o = cr.add(crowd, (x, y1, -1.3), (0, 0), 0.16, 0.95, 0.12)
            if o and cr.r.random() < 0.13:
                obj(flash, (o.location.x + 0.22, y1 - 0.35, 0.72 + cr.r.uniform(-0.1, 0.12)))
    # หอควบคุมเสียง ซุ้มไฟท้ายงาน
    truss((-3, 33, -1.3), (-3, 33, 4.2)), truss((3, 33, -1.3), (3, 33, 4.2))
    box((0, 34, 3.9), (7, 3, 0.2), black)
    box((0, 33.5, 0.6), (6, 2.4, 0.2), black)
    lamp("POINT", (0, 33.5, 2.6), 200, "#ffd0a0", 0.3)
    bulb = lathe([(0, -0.09), (0.07, 0), (0, 0.09)], mat("fair", "#ffcf8a", emit=30), 8)
    for s in (-1, 1):
        for i in range(9):
            x, y = s * (22 + i * 1.5), 10 + i * 4
            m = mat("tent%d%d" % (s, i), ["#d9d2c6", "#b5473a", "#3f6f86"][i % 3], 0.8)
            obj(lathe([(2.3, 2.3), (1.2, 2.9), (0, 4.2)], m, 4, False), (x, y, -1.3), math.pi / 4)
            for q in range(-3, 4):
                obj(bulb, (x + q * 0.5, y - 1.7, 0.95))
            lamp("POINT", (x, y - 0.6, 0.5), 55, "#ffcf90", 0.2)
    return 0.5


SCENES = {"hall": hall, "show": show, "room": room, "party": party, "park": park, "thai": thai}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mpfb", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default=",".join(SCENES))
    ap.add_argument("--crowd", default="none,some,full")
    ap.add_argument("--width", type=int, default=4096)
    ap.add_argument("--samples", type=int, default=12)
    ap.add_argument("--exposure", type=float)
    a = ap.parse_args()
    kit = people.Kit(a.mpfb)
    for name in a.only.split(","):
        for level in a.crowd.split(","):
            R.seed(7)
            bpy.ops.wm.read_factory_settings(use_empty=True)
            sc = bpy.context.scene
            cr = Crowd(kit, level)
            exp = SCENES[name](cr)
            cam = bpy.data.cameras.new("c")
            cam.type, cam.panorama_type = "PANO", "EQUIRECTANGULAR"
            cam.clip_end = 600
            o = link(bpy.data.objects.new("c", cam))
            o.location, o.rotation_euler = EYE, (math.pi / 2, 0, 0)
            sc.camera = o
            sc.render.engine = "CYCLES"
            sc.cycles.samples, sc.cycles.use_denoising = a.samples, True
            sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = True, 0.03
            sc.cycles.max_bounces, sc.cycles.diffuse_bounces, sc.cycles.glossy_bounces, sc.cycles.transmission_bounces = 5, 3, 2, 4
            sc.cycles.sample_clamp_indirect = 3
            sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
            sc.render.resolution_x, sc.render.resolution_y = a.width, a.width // 2
            sc.view_settings.view_transform = "AgX"
            sc.view_settings.look = "AgX - Base Contrast"
            sc.view_settings.exposure = exp if a.exposure is None else a.exposure
            sc.render.image_settings.file_format = "PNG"
            sc.render.filepath = str(Path(a.out).resolve() / f"{name}-{level}.png")
            bpy.ops.render.render(write_still=True)
            print("RENDERED", name, level, "people", cr.n, flush=True)


if __name__ == "__main__":
    main()
