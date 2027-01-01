"""ของสามมิติในเอฟเฟกต์ฤๅษี (ผลึกทรงยอดปราสาท หอกน้ำแข็ง บัวทิพย์ ดาวตก กลีบบัวบานบนพื้น) และพรานไพร (ลูกศรหัวใบกนก) ปั้นด้วยโค้ดทั้งหมด (Blender 5.x)

ใช้:  blender -b --factory-startup -P tools/rpg-models/relics.py -- --out <โฟลเดอร์> [--only spire,lance]
ได้ <ชื่อ>.png พื้นใส 4 พิกเซลต่อหน่วยโลก จุดบนพื้นอยู่กลางภาพ แสงกับมุมกล้องชุดเดียวกับตัวละคร แล้ว render_fx.py --relics <โฟลเดอร์> รวมเข้าแผ่น mage / archer
"""

import argparse
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_sprites as rs

U = 1 / (64 * 0.472)  # เมตรต่อหน่วยโลก


# ---------- ผิว ----------
class Skin:
    """ตัวช่วยต่อโหนดวัสดุ"""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.nt = self.m.node_tree
        self.b = self.nt.nodes["Principled BSDF"]

    def add(self, kind, **props):
        n = self.nt.nodes.new("ShaderNode" + kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def put(self, sock, v):
        if hasattr(v, "is_output"):
            self.nt.links.new(v, sock)
        else:
            sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and sock.type == "RGBA" else v

    def set(self, **kw):
        for k, v in kw.items():
            self.put(self.b.inputs[k.replace("_", " ")], v)
        return self

    def calc(self, op, *v):
        n = self.add("Math", operation=op)
        for i, x in enumerate(v):
            self.put(n.inputs[i], x)
        return n.outputs[0]

    def span(self, v, a, b, c=0.0, d=1.0):
        n = self.add("MapRange", interpolation_type="SMOOTHSTEP")
        for i, x in enumerate((v, a, b, c, d)):
            self.put(n.inputs[i], x)
        return n.outputs[0]

    def ramp(self, v, *stops):
        n = self.add("ValToRGB")
        el = n.color_ramp.elements
        el[0].position, el[0].color = stops[0][0], (*stops[0][1], 1)
        el[1].position, el[1].color = stops[-1][0], (*stops[-1][1], 1)
        for q, c in stops[1:-1]:
            el.new(q).color = (*c, 1)
        self.put(n.inputs[0], v)
        return n.outputs[0]

    def noise(self, scale, detail=3.0, at=None):
        n = self.add("TexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        self.put(n.inputs["Vector"], at or self.add("TexCoord").outputs["Object"])
        return n.outputs[0]

    def facing(self, blend=0.4):
        n = self.add("LayerWeight")
        n.inputs["Blend"].default_value = blend
        return n.outputs["Facing"]

    def bump(self, height, k, dist=0.02):
        n = self.add("Bump")
        n.inputs["Strength"].default_value, n.inputs["Distance"].default_value = k, dist
        self.put(n.inputs["Height"], height)
        self.put(self.b.inputs["Normal"], n.outputs[0])

    def leaf(self):
        """(t ตามยาว, |v| ตามขวาง) ของกลีบ"""
        n = self.add("SeparateColor")
        self.put(n.inputs[0], self.add("Attribute", attribute_name="leaf").outputs["Color"])
        return n.outputs[0], n.outputs[1]


def ice_skin(root=(0.004, 0.045, 0.13), name="ice"):
    """น้ำแข็งใส: โคนน้ำเงินลึก ยอดขาว ข้างในขุ่นเป็นริ้ว สันรับแสง · root = สีโคน"""
    s = Skin(name)
    sep = s.add("SeparateXYZ")
    s.put(sep.inputs[0], s.add("TexCoord").outputs["Generated"])
    haze = s.noise(16, 5)
    f = s.facing(0.35)
    k = s.calc("ADD", s.calc("MULTIPLY", sep.outputs[2], 0.62), s.calc("MULTIPLY", haze, 0.42))
    s.set(Base_Color=s.ramp(k, (0.12, root), (0.4, (0.03, 0.2, 0.36)), (0.66, (0.24, 0.6, 0.72)), (0.92, (0.86, 0.97, 1.0))), Roughness=0.1, IOR=1.32, Transmission_Weight=0.5)
    s.set(Emission_Color=s.ramp(f, (0.0, (0.0, 0.05, 0.16)), (0.6, (0.03, 0.22, 0.42)), (1.0, (0.62, 0.92, 1.0))), Emission_Strength=0.42, Alpha=s.span(f, 0.0, 0.7, 0.86, 1.0))
    s.bump(s.noise(30, 4), 0.35, 0.01)
    return s.m


def gold_skin(name="gold", glow=0.12):
    s = Skin(name)
    s.set(Base_Color=(0.78, 0.46, 0.12), Metallic=0.95, Roughness=s.span(s.noise(40, 3), 0.3, 0.7, 0.2, 0.42), Emission_Color=(1.0, 0.55, 0.14), Emission_Strength=glow)
    return s.m


def jade_skin():
    """กลีบบัวทิพย์: หยกใสมีเส้นใยกลีบ โคนเข้ม ปลายเรืองทองอ่อน ขอบบางเป็นทอง"""
    s = Skin("jade")
    t, v = s.leaf()
    vein = s.calc("POWER", s.calc("ABSOLUTE", s.calc("SINE", s.calc("MULTIPLY", v, 15.0))), 5.0)
    f = s.facing(0.45)
    rim = s.span(v, 0.86, 0.97)
    body = s.calc("ADD", s.calc("MULTIPLY", t, 0.78), s.calc("MULTIPLY", s.noise(22, 3), 0.25))
    col = s.ramp(body, (0.05, (0.004, 0.1, 0.055)), (0.4, (0.03, 0.34, 0.17)), (0.75, (0.25, 0.68, 0.36)), (1.0, (0.92, 0.95, 0.62)))
    mix = s.add("MixRGB")
    for i, x in enumerate((rim, col, (0.95, 0.62, 0.2))):
        s.put(mix.inputs[i], x)
    s.set(Base_Color=mix.outputs[0], Roughness=0.3, Emission_Color=s.ramp(body, (0.1, (0.0, 0.1, 0.05)), (0.7, (0.1, 0.5, 0.24)), (1.0, (1.0, 0.85, 0.45))))
    s.set(Emission_Strength=s.calc("ADD", 0.14, s.calc("ADD", s.calc("MULTIPLY", rim, 0.35), s.calc("MULTIPLY", vein, 0.16))))
    s.set(Alpha=s.calc("MULTIPLY", s.span(t, 0.0, 0.28), s.calc("ADD", s.calc("ADD", 0.52, s.calc("MULTIPLY", f, 0.3)), s.calc("MULTIPLY", rim, 0.4))))
    s.bump(vein, 0.4)
    return s.m


def slab_skin():
    """กลีบบัวหินไหม้: ถ่านดำผิวแตก โคนยังแดงร้อน เส้นใยกับขอบเป็นทองหลอม"""
    s = Skin("slab")
    t, v = s.leaf()
    grit = s.noise(14, 6)
    vein = s.calc("POWER", s.calc("ABSOLUTE", s.calc("SINE", s.calc("MULTIPLY", v, 8.0))), 14.0)
    rim = s.calc("MULTIPLY", s.span(v, 0.84, 0.95), s.span(grit, 0.3, 0.55, 0.35, 1.0))
    heat = s.calc("ADD", s.span(t, 0.62, 0.0, 0.0, 0.75), s.calc("MULTIPLY", s.span(grit, 0.42, 0.7), 0.3))
    hot = s.calc("ADD", s.calc("MULTIPLY", heat, s.calc("ADD", 0.25, s.calc("MULTIPLY", vein, 0.85))), s.calc("MULTIPLY", rim, 0.8))
    s.set(Base_Color=s.ramp(grit, (0.3, (0.006, 0.003, 0.004)), (0.7, (0.05, 0.022, 0.016))), Roughness=0.62)
    s.set(Emission_Color=s.ramp(hot, (0.0, (0.0, 0.0, 0.0)), (0.3, (0.42, 0.03, 0.005)), (0.62, (1.0, 0.24, 0.02)), (1.0, (1.0, 0.68, 0.22))), Emission_Strength=1.15, Alpha=s.span(t, 0.0, 0.12))
    s.bump(grit, 0.7, 0.03)
    return s.m


def star_skin():
    """หินดาว: เปลือกดำขรุขระ รอยแยกเรืองจากข้างใน"""
    s = Skin("rock")
    co = s.add("TexCoord").outputs["Object"]
    mixv = s.add("VectorMath", operation="MULTIPLY_ADD")
    w = s.add("TexNoise")
    w.inputs["Scale"].default_value = 2.2
    s.put(w.inputs["Vector"], co)
    s.put(mixv.inputs[0], w.outputs["Color"])
    mixv.inputs[1].default_value = (0.8, 0.8, 0.8)
    s.put(mixv.inputs[2], co)
    vo = s.add("TexVoronoi", feature="DISTANCE_TO_EDGE")
    vo.inputs["Scale"].default_value = 1.7
    s.put(vo.inputs["Vector"], mixv.outputs[0])
    d = vo.outputs["Distance"]
    s.set(Base_Color=s.ramp(s.noise(5, 6), (0.3, (0.018, 0.012, 0.02)), (0.7, (0.12, 0.07, 0.075))), Roughness=0.7)
    s.set(Emission_Color=s.ramp(d, (0.0, (1.0, 0.66, 0.2)), (0.035, (1.0, 0.2, 0.012)), (0.11, (0.2, 0.012, 0.004)), (0.26, (0.0, 0.0, 0.0))), Emission_Strength=1.7)
    s.bump(s.calc("ADD", s.noise(7, 6), s.span(d, 0.0, 0.12)), 0.8, 0.08)
    return s.m


def mesh(name, verts, faces, mats, idx=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats:
        me.materials.append(m)
    for i, p in enumerate(me.polygons):
        p.material_index = idx[i] if idx else 0
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


# ---------- ยอดปราสาทน้ำแข็ง ----------
def plan(r):
    """ผังย่อมุมไม้สิบสอง"""
    a, b = r, r * 0.72
    c = r * 0.86
    q = [(a, -b * 0.62), (a, b * 0.62), (c, b * 0.62), (c, c), (b * 0.62, c), (b * 0.62, a)]
    out = []
    for k in range(4):
        s, t = math.sin(k * math.pi / 2), math.cos(k * math.pi / 2)
        out += [(x * t - y * s, x * s + y * t) for x, y in q[1:]]
    return out


def prang(h, r, ice, gold, tiers=5):
    """ปรางค์ซ้อนชั้นสอบขึ้นยอด บัวขอบชั้นเป็นเส้นทอง ปลายเป็นยอดแหลม"""
    ring, mat = [(0, r * 0.94)], []
    for k in range(tiers):
        t0, t1 = k / tiers, (k + 1) / tiers
        z0, z1 = h * 0.72 * t0**0.86, h * 0.72 * t1**0.86
        r0, r1 = r * (1 - t0**1.7 * 0.78), r * (1 - t1**1.7 * 0.78)
        ring += [(z0 + (z1 - z0) * 0.7, r0 * 0.88), (z0 + (z1 - z0) * 0.76, r0 * 1.04), (z0 + (z1 - z0) * 0.9, r0 * 1.0), (z1, r1 * 0.94)]
        mat += [0, 0, 1, 0]
    top = r * 0.22
    ring += [(h * 0.76, top * 0.7), (h * 0.8, top * 0.9), (h * 0.86, top * 0.4), (h, top * 0.03)]
    mat += [0, 0, 1, 0]
    n = len(plan(1))
    verts = [Vector((x, y, z)) for z, q in ring for x, y in plan(q)]
    faces, idx = [], []
    for i in range(len(ring) - 1):
        for j in range(n):
            faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
            idx.append(mat[i])
    faces.append(tuple(range((len(ring) - 1) * n, len(ring) * n)))
    idx.append(0)
    return mesh("prang", verts, faces, (ice, gold), idx)


def splinter(h, r, ice, rng, sides=6):
    """แท่งผลึกดิบเหลี่ยมไม่เท่ากันที่โคนปราสาท"""
    a0 = rng.random()
    base = [(math.cos((k + a0) / sides * math.tau) * r * rng.uniform(0.8, 1.15), math.sin((k + a0) / sides * math.tau) * r * rng.uniform(0.8, 1.15)) for k in range(sides)]
    verts = [Vector((x, y, 0)) for x, y in base] + [Vector((x * 0.9, y * 0.9, h * rng.uniform(0.55, 0.72))) for x, y in base] + [Vector((rng.uniform(-0.2, 0.2) * r, rng.uniform(-0.2, 0.2) * r, h))]
    faces = [(k, (k + 1) % sides, sides + (k + 1) % sides, sides + k) for k in range(sides)] + [(sides + k, sides + (k + 1) % sides, 2 * sides) for k in range(sides)]
    return mesh("splinter", verts, faces, (ice,))


def stand(o, x, y, lean=0.0, turn=0.0):
    """ปักบนพื้นที่ (x, y) หน่วยโลก เอนออกจากกลางวง"""
    d = Vector((x, y, 0)).normalized() if x or y else Vector((0, 1, 0))
    o.matrix_world = Matrix.Translation((x * U, y * U, -1.5 * U)) @ Matrix.Rotation(lean, 4, Vector((-d.y, d.x, 0))) @ Matrix.Rotation(turn, 4, "Z")
    return o


# ---------- กลีบบัว ----------
def petal(ln, wd, curl, lift, mat, rows=22, cols=20, thick=0.03):
    """กลีบบัวหนึ่งกลีบ โคนอยู่จุดเริ่ม ยาวไปทาง +X · lift = มุมเงยที่โคน curl = โค้งขึ้น (+) หรือแบะลง (−) · พิกัดในกลีบเก็บที่แอตทริบิวต์ leaf"""
    verts, faces, at = [], [], []
    x = z = 0.0
    for i in range(rows + 1):
        t = i / rows
        a = lift + curl * t
        w = wd * (math.sin(math.pi * min(1, t**0.8 * 0.93 + 0.07)) ** 0.75) * (1 - 0.25 * t) if t < 1 else 0.0
        for j in range(cols + 1):
            v = j / cols * 2 - 1
            cup = 0.34 * w * v * v * (1 - 0.4 * t)  # แอ่งกลีบ
            verts.append(Vector((x - math.sin(a) * cup, v * w, z + math.cos(a) * cup)))
            at.append((t, max(abs(v), t**9), 0, 1))
        x, z = x + math.cos(a) * ln / rows, z + math.sin(a) * ln / rows
    c = cols + 1
    for i in range(rows):
        for j in range(cols):
            faces.append((i * c + j, i * c + j + 1, (i + 1) * c + j + 1, (i + 1) * c + j))
    o = mesh("petal", verts, faces, (mat,), None, True)
    o.data.attributes.new("leaf", "FLOAT_COLOR", "POINT").data.foreach_set("color", [q for c in at for q in c])
    s = o.modifiers.new("t", "SOLIDIFY")
    s.thickness = thick * wd
    return o


def flower(rings, mat, z=0.0):
    """rings = [(จำนวน, รัศมีโคน, ยาว, กว้าง, โค้ง, เงย, เหลื่อม)] หน่วยโลก"""
    out = []
    for n, r, ln, wd, curl, lift, off in rings:
        for k in range(n):
            a = (k + off) / n * math.tau
            o = petal(ln * U, wd * U, curl, lift, mat)
            o.matrix_world = Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((r * U, 0, z * U))
            o["back"] = math.sin(a) > 0.05
            out.append(o)
    return out


# ---------- ลูกศรพรานไพร ----------
def wood_skin():
    s = Skin("wood")
    s.set(Base_Color=s.ramp(s.noise(30, 4), (0.3, (0.05, 0.012, 0.008)), (0.7, (0.2, 0.05, 0.022))), Roughness=0.34, Coat_Weight=0.5)
    return s.m


def shaft(frame, ln, head, mats, k=1.0):
    """ลูกศรชี้ +X ปลายอยู่จุดเริ่ม: ก้านลงรักแดง ปลอกทอง ขนหางหยกขอบทองสามแผง หัวใบกนกมีสัน (head = มีหัว) · frame = วางในฉาก"""
    wood, gold, jade = mats
    out = []

    def rod(x0, x1, r, m, n=12):
        ring = [Vector((x * U, math.cos(a) * r * U, math.sin(a) * r * U)) for x in (x0, x1) for a in [q / n * math.tau for q in range(n)]]
        out.append(mesh("rod", ring, [(q, (q + 1) % n, n + (q + 1) % n, n + q) for q in range(n)] + [tuple(range(n)), tuple(range(n, 2 * n))], (m,)))

    tip = -7 * k if head else 0
    rod(-ln, tip, 0.62 * k, wood)
    for x in (-ln, -ln + 10.5 * k, *((tip - 1.2 * k,) if head else ())):
        rod(x, x + 1.4 * k, 0.95 * k, gold)
    for q in range(3):
        o = petal(11 * k * U, 2.9 * k * U, 0.0, 0.0, jade, 12, 8)
        o.matrix_world = Matrix.Rotation(q / 3 * math.tau + 0.5, 4, "X") @ Matrix.Translation(((-ln + 0.6 * k) * U, 0, 1.9 * k * U)) @ Matrix.Rotation(math.pi / 2, 4, "X")
        out.append(o)
    if head:
        side = [(0, 0), (-3.2, 1.7), (-6.2, 3.1), (-9.6, 4.6), (-8.2, 2.0), (-7.4, 0.8)]
        edge = [*side, *[(x, -y) for x, y in side[:0:-1]]]
        v = [Vector((x * k * U, y * k * U, 0)) for x, y in edge] + [Vector((-4.6 * k * U, 0, z * k * U)) for z in (1.15, -1.15)]
        n = len(edge)
        out.append(mesh("head", v, [(q, (q + 1) % n, n) for q in range(n)] + [((q + 1) % n, q, n + 1) for q in range(n)], (gold,)))
    for o in out:
        o.matrix_world = frame @ o.matrix_world
    return out


def quiver(st, out):
    mats = wood_skin(), gold_skin("tip", 0.3), jade_skin()
    face = Matrix.Rotation(-rs.TILT, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "X")  # นอนในระนาบภาพ
    shaft(face @ Matrix.Translation((17 * U, 0, 0)) @ Matrix.Rotation(0.6, 4, "X"), 34, True, mats)
    st.shoot(out / "arrow.png", 44, 16)
    st.clear()
    shaft(face @ Matrix.Translation((24 * U, 0, 0)) @ Matrix.Rotation(0.6, 4, "X"), 48, True, mats, 1.7)
    st.shoot(out / "skybolt.png", 64, 24)
    st.clear()
    for i, (lean, yaw) in enumerate(((0.42, 0.25), (0.6, -0.3), (0.3, 0.6))):  # ปักดิน เอนไปทางซ้าย (มาจากซ้าย) หัวจมมิด
        d = Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(math.pi / 2 - lean, 4, "Y")
        shaft(d, 25, False, mats)
        st.shoot(out / f"stick_{i}.png", 50, 60)
        st.clear()


# ---------- แผ่นผาแดงของ Red Cliff Yaksha ----------
RED_ROCK = ((0.2, (0.075, 0.014, 0.01)), (0.5, (0.3, 0.075, 0.035)), (0.8, (0.52, 0.19, 0.095))), ((0.0, (1.0, 0.2, 0.05)), (0.035, (0.75, 0.035, 0.012)), (0.09, (0.1, 0.002, 0.002)), (0.16, (0.0, 0.0, 0.0)))
CLAY = ((0.2, (0.06, 0.032, 0.014)), (0.5, (0.24, 0.13, 0.055)), (0.8, (0.5, 0.32, 0.15))), ((0.0, (1.0, 0.72, 0.24)), (0.035, (0.85, 0.36, 0.06)), (0.09, (0.1, 0.03, 0.004)), (0.16, (0.0, 0.0, 0.0)))  # ดินของสกิลธาตุดิน: รอยแยกเรืองทอง


def cliff_skin(tint=RED_ROCK, deep=0.62):
    """หินทรายผาแดง: ชั้นหินสลับเข้มอ่อนตามแนวนอน โคนที่เพิ่งแตกยังคุแดงตามรอยแยก · deep = รอยคุสูงถึงไหนของก้อน"""
    s = Skin("cliff")
    co = s.add("TexCoord").outputs["Object"]
    sep = s.add("SeparateXYZ")
    s.put(sep.inputs[0], co)
    z = s.calc("DIVIDE", sep.outputs[2], 40 * U)
    grit = s.noise(9, 6)
    band = s.calc("SINE", s.calc("ADD", s.calc("MULTIPLY", z, 15.0), s.calc("MULTIPLY", grit, 9.0)))
    tone = s.calc("ADD", s.calc("MULTIPLY", band, 0.09), s.calc("ADD", s.calc("MULTIPLY", grit, 0.75), 0.08))
    vo = s.add("TexVoronoi", feature="DISTANCE_TO_EDGE")
    vo.inputs["Scale"].default_value = 3.4
    s.put(vo.inputs["Vector"], co)
    d = s.calc("ADD", vo.outputs["Distance"], s.span(z, 0.02, deep, 0.0, 0.16))
    s.set(Base_Color=s.ramp(tone, *tint[0]), Roughness=0.85)
    s.set(Emission_Color=s.ramp(d, *tint[1]), Emission_Strength=1.5)
    s.bump(s.calc("ADD", s.noise(16, 6), s.calc("MULTIPLY", band, 0.35)), 0.7, 0.05)
    return s.m


def scale_skin():
    """ครีบน้ำแข็งของมกร: ลายเกล็ดนูนตามกลีบ โคนแดงดำ ปลายขาว"""
    s = Skin("fin")
    t, v = s.leaf()
    row = s.calc("ABSOLUTE", s.calc("SINE", s.calc("MULTIPLY", t, 26.0)))
    col = s.calc("ABSOLUTE", s.calc("SINE", s.calc("ADD", s.calc("MULTIPLY", v, 11.0), s.calc("MULTIPLY", t, 13.0))))
    net = s.calc("MULTIPLY", row, col)
    k = s.calc("ADD", s.calc("MULTIPLY", t, 0.8), s.calc("MULTIPLY", net, 0.24))
    s.set(Base_Color=s.ramp(k, (0.04, (0.1, 0.004, 0.012)), (0.26, (0.012, 0.1, 0.24)), (0.6, (0.06, 0.4, 0.62)), (0.95, (0.85, 0.97, 1.0))), Roughness=0.16)
    s.set(Emission_Color=s.ramp(k, (0.0, (0.1, 0.0, 0.005)), (0.4, (0.0, 0.08, 0.2)), (1.0, (0.4, 0.8, 1.0))), Emission_Strength=0.4)
    s.bump(net, 0.8, 0.04)
    return s.m


def cliff(h, r, skin, rng, sides=7):
    """แผ่นหินผาแตกเป็นชั้น ขอบบิ่น ยอดหักเฉียง"""
    a0 = rng.random()
    base = [(math.cos((k + a0) / sides * math.tau) * r * rng.uniform(0.75, 1.2), math.sin((k + a0) / sides * math.tau) * r * 0.62 * rng.uniform(0.8, 1.15)) for k in range(sides)]
    rows, n = [], 6
    tx, ty = rng.uniform(-0.55, 0.55), rng.uniform(-0.3, 0.3)
    for i in range(n):
        t = i / (n - 1)
        k = (1 - 0.5 * t**1.8) * rng.uniform(0.86, 1.1)
        for z, q in ((t, k), (t + 0.1, k * rng.uniform(0.94, 1.0))):  # ชั้นหินยื่นเป็นขั้น
            rows.append([Vector((x * q + tx * r * t, y * q + ty * r * t, h * min(1.0, z * 0.86) + (h * 0.26 * (x / r + 0.4) * t if i == n - 1 else 0))) for x, y in base])
    v = [p for row in rows for p in row]
    f = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(len(rows) - 1) for j in range(sides)]
    f.append(tuple(range((len(rows) - 1) * sides, len(rows) * sides)))
    return mesh("cliff", v, f, (skin,))


def earth(st, out):
    """สกิลธาตุดิน: แท่งดินผุดสี่แบบ (clod_0..3) และของในไอคอนสามรูป (ico_guard, ico_pull, ico_wave ประกอบฉากหลังด้วย fx_earth.py --icons)"""
    clay, gold, rng = cliff_skin(CLAY), gold_skin("earth_gold", 0.2), random.Random(23)

    def rock(h, r, x=0.0, y=0.0, lean=0.0, face=0.0, sides=7):
        """แท่งดินที่ (x, y) เอนไปทางมุม face"""
        o = cliff(h * U, r * U, clay, rng, sides)
        o.matrix_world = Matrix.Translation((x * U, y * U, -2 * U)) @ Matrix.Rotation(face, 4, "Z") @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Rotation(rng.random() * 6, 4, "Z")
        return o

    for i, (h, r, lean) in enumerate(((46, 11, 0.3), (37, 12, 0.16), (29, 9.5, 0.44), (20, 11, 0.24))):
        rock(h, r, lean=lean)
        for k in range(4):
            q = 1.7 * k + i
            rock(6 + 2 * k, 3.6, math.cos(q) * r, math.sin(q) * r * 0.8, 0.5, q, 5)
        st.shoot(out / f"clod_{i}.png", 76, 110)
        st.clear()
    # ธรณีสูบ: แท่งดินล้อมวงเอนเข้าหาหลุมเรืองทอง
    for ring, n, h, lean in ((33, 11, 24, -0.55), (20, 7, 13, -0.75)):
        for k in range(n):
            q = k / n * math.tau + ring
            rock(h * rng.uniform(0.75, 1.2) * (1.25 if math.sin(q) > 0 else 0.7), h * 0.3, math.cos(q) * ring, math.sin(q) * ring, lean, q)
    for k in range(9):
        q, r = k * 2.4, 5 + 2.2 * k
        rock(5, 2.6, math.cos(q) * r, math.sin(q) * r, 0.6, q, 5).location.z += (7 + 3.2 * k) * U
    st.shoot(out / "ico_pull.png", 84, 84, 8)
    st.clear()
    # แผ่นดินพิโรธ: กำแพงดินสามระลอก สูงขึ้นทุกระลอก
    for row, (y, h) in enumerate(((-34, 13), (-8, 27), (20, 50))):
        for k in range(5):
            x = (k - 2) * 14 - 8 + 5 * row + rng.uniform(-2, 2)
            rock(h * (0.55 + 0.16 * k - 0.05 * max(0, k - 3) * 5), 6 + h * 0.15, x, y + abs(k - 2) * 2, 0.5, rng.uniform(-0.25, 0.25))
    st.shoot(out / "ico_wave.png", 92, 92, 16)
    st.clear()
    # เกราะธรณี: โล่ดินขอบทองหันเข้ากล้อง ดอกบัวทองกลางโล่ ยอดผาอยู่หลัง
    for k in range(7):
        rock(50 - 6 * abs(k - 3) + rng.uniform(-3, 3), 9, (k - 3) * 11, 26, 0.16 * (k - 3) / 3, 0)
    look = Matrix.Translation((0, 0, 27 * U)) @ Matrix.Rotation(math.pi / 2 - rs.TILT, 4, "X")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)
    o = bpy.context.object
    o.data.materials.append(clay)
    o.matrix_world = look @ Matrix.Diagonal((29 * U, 29 * U, 9 * U, 1))
    for r, w in ((29, 2.6), (19, 1.1)):
        bpy.ops.mesh.primitive_torus_add(major_segments=72, minor_segments=14, major_radius=r * U, minor_radius=w * U)
        o = bpy.context.object
        o.data.materials.append(gold)
        o.matrix_world = look @ Matrix.Translation((0, 0, (1.5 if r > 20 else 7.0) * U))
    for n, ln, wd, z in ((8, 17, 6.2, 8.0), (8, 11, 4.6, 9.5)):
        for k in range(n):
            o = leaf(ln * U, wd * U, 1.6 * U, gold)
            o.matrix_world = look @ Matrix.Translation((0, 0, z * U)) @ Matrix.Rotation((k + (0.5 if ln < 12 else 0)) / n * math.tau, 4, "Z")
    st.shoot(out / "ico_guard.png", 92, 92, 27)
    st.clear()


def leaf(ln, wd, high, mat, n=14):
    """กลีบนูนแบนชี้ +X"""
    v, f = [], []
    for i in range(n + 1):
        t = i / n
        b = wd * 0.5 * math.sin(math.pi * t**0.75) ** 0.8 if 0 < t < 1 else 0.0
        v += [Vector((ln * t, -b, 0)), Vector((ln * t, 0, high * math.sin(math.pi * min(1, t * 0.9 + 0.1)))), Vector((ln * t, b, 0))]
    for i in range(n):
        for j in (0, 1):
            f.append((i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j))
    return mesh("leaf", v, f, (mat,))


# ---------- ฉาก ----------
class Stage:
    def __init__(self, samples):
        self.sc, self.cam = rs.setup("CYCLES", samples, (256, 256))
        self.sc.cycles.transparent_max_bounces = 48
        rs.studio()
        self.cam.data.type = "ORTHO"

    def shoot(self, path, w, h, up=0.0):
        """ภาพ w × h หน่วยโลก · up = หน่วยโลกที่จุดพื้นอยู่ต่ำกว่ากลางภาพ (เก็บเข้าแผ่นด้วยจุดพื้นกลางภาพเสมอ จึงใช้ 0)"""
        r = self.sc.render
        r.resolution_x, r.resolution_y = w * 4, h * 4
        self.cam.data.ortho_scale = max(w, h) * U
        at = Vector((0, 0, up * U / math.cos(rs.TILT)))
        rs.aim(self.cam, at + Vector((0, -math.cos(rs.TILT), math.sin(rs.TILT))) * 12, at)
        r.filepath = str(path)
        bpy.ops.render.render(write_still=True)

    def clear(self):
        for o in [o for o in bpy.data.objects if o.type == "MESH"]:
            bpy.data.objects.remove(o)


def show(objs, on):
    for o in objs:
        o.hide_render = not on(o)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--samples", type=int, default=64)
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    st = Stage(a.samples)
    want = set(a.only.split(",")) if a.only else {"spire", "lance", "shard", "lotus", "star", "bloom", "arrow", "cliff"}
    ice, rime = ice_skin(), gold_skin()
    rng = random.Random(4)

    if "spire" in want:  # ล้อมเป้า: หลังสูง หน้าเตี้ย ตัวมอนจึงไม่ถูกบัง
        back = [stand(prang(h * U, r * U, ice, rime), x, y, le, tu) for x, y, h, r, le, tu in ((0, 20, 62, 8.5, 0.05, 0.4), (-21, 13, 44, 7, 0.16, 0.1), (21, 12, 48, 7.2, 0.15, 0.7))]
        front = [
            stand(prang(h * U, r * U, ice, rime, 4), x, y, le, tu)
            for x, y, h, r, le, tu in ((-27, -6, 27, 5.4, 0.26, 0.2), (27, -7, 25, 5.2, 0.28, 0.5), (-12, -21, 17, 4.4, 0.3, 0.9), (13, -21, 19, 4.6, 0.3, 0.3))
        ]
        for g, ring in ((back, 0.15), (front, math.pi + 0.15)):
            for k in range(11):
                an, q = ring + k / 10 * (math.pi - 0.3), rng.uniform(20, 31)
                g.append(stand(splinter(rng.uniform(7, 17) * U, rng.uniform(1.6, 3) * U, ice, rng), math.cos(an) * q, math.sin(an) * q, rng.uniform(0.3, 0.75)))
        show(back + front, lambda o: o in back)
        st.shoot(out / "spire_b.png", 96, 150)
        show(back + front, lambda o: o in front)
        st.shoot(out / "spire_f.png", 96, 100)
        st.clear()
    if "lance" in want:  # หอก: ยอดปราสาทเป็นหัว นอนชี้ +X ในระนาบภาพ
        lay = Matrix.Rotation(-rs.TILT, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Y")
        head = prang(46 * U, 5.6 * U, ice, rime, 5)
        head.matrix_world = lay @ Matrix.Rotation(0.35, 4, "Z")
        for k in range(5):
            s = splinter((30 - 3 * k) * U, (2.6 - 0.25 * k) * U, ice, rng)
            an = k / 5 * math.tau
            s.matrix_world = lay @ Matrix.Translation((math.cos(an) * 2.6 * U, math.sin(an) * 2.6 * U, 3 * U)) @ Matrix.Rotation(math.pi - 0.12, 4, Vector((-math.sin(an), math.cos(an), 0)))
        st.shoot(out / "lance.png", 110, 40)
        st.clear()
    if "shard" in want:
        for i in range(4):
            s = splinter((13 - 2 * i) * U, (2.8 - 0.35 * i) * U, ice, rng, 5)
            s.matrix_world = Matrix.Rotation(-rs.TILT, 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Translation((0, 0, -6 * U)) @ Matrix.Rotation(i, 4, "Z")
            st.shoot(out / f"shard_{i}.png", 20, 20)
            st.clear()
    if "lotus" in want:  # บัวทิพย์รอบเท้า: ตูม → บาน แยกครึ่งหลัง/หน้าให้ตัวละครยืนกลางดอก
        jade = jade_skin()
        for i, k in enumerate((0.12, 0.42, 0.75, 1.0, 1.12)):
            grow = 0.45 + 0.55 * min(1, k)
            f = flower(
                [(8, 14, 21 * grow, 7.8 * grow, 0.5, 1.5 - 0.62 * k, 0.5), (10, 17, 28 * grow, 9 * grow, 0.34, 1.35 - 0.98 * k, 0.0), (12, 21, 31 * grow, 8.6 * grow, -0.12, 1.1 - 0.98 * k, 0.5)], jade
            )  # fmt: skip
            for part, side in (("b", 1), ("f", 0)):
                show(f, lambda o, side=side: bool(o["back"]) == bool(side))
                st.shoot(out / f"lotus_{part}_{i}.png", 124, 100)
            st.clear()
    if "star" in want:  # ดาวตก: หินดำแยกเป็นรอยไฟ หมุนสี่จังหวะ
        rock = star_skin()
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1)
        o = bpy.context.object
        o.data.materials.append(rock)
        for v in o.data.vertices:
            d = v.co.normalized()
            q = 0.16 * noise.noise(d * 1.6) + 0.1 * noise.noise(d * 3.7) + 0.09 * abs(noise.noise(d * 5.2))
            v.co = d * (1 + q * 1.5)
        for p in o.data.polygons:
            p.use_smooth = False
        for i in range(4):
            o.matrix_world = Matrix.Rotation(i * 0.55, 4, Vector((0.7, 0.5, 0.3)).normalized()) @ Matrix.Scale(18 * U, 4)
            st.shoot(out / f"rockstar_{i}.png", 56, 56)
        st.clear()
    if "arrow" in want:
        quiver(st, out)
    if "cliff" in want:  # แผ่นผาแดงผุดสี่ก้อน เอนไปทางขวา (เกมพลิกซ้ายเอง)
        skin, r2 = cliff_skin(), random.Random(11)
        for i, (h, r, lean) in enumerate(((50, 11.5, 0.3), (42, 13, 0.18), (33, 10, 0.46), (25, 12, 0.28))):
            stand(cliff(h * U, r * U, skin, r2), 0, 0).matrix_world = Matrix.Translation((0, 0, -2 * U)) @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Rotation(0.5 * i, 4, "Z")
            for k in range(3):  # เศษหินรอบโคน
                q = 2.1 * k + i
                stand(cliff((7 + 2 * k) * U, 4 * U, skin, r2, 5), math.cos(q) * r, math.sin(q) * r * 0.8, 0.5, q)
            st.shoot(out / f"cliff_{i}.png", 76, 110)
            st.clear()
    if "earth" in want:
        earth(st, out)
    if "blade" in want:  # คลังศาสตราถล่ม: ดาบ หอก ขวานเหล็กดำปักดิน ด้ามพันผ้าแดง
        iron = Skin("iron")
        rust = iron.noise(14, 5)
        iron.set(Base_Color=iron.ramp(rust, (0.3, (0.12, 0.105, 0.115)), (0.7, (0.5, 0.46, 0.47))), Metallic=0.55, Roughness=iron.span(rust, 0.3, 0.7, 0.28, 0.6))
        cloth = Skin("cloth")
        cloth.set(Base_Color=(0.42, 0.02, 0.025), Roughness=0.9)

        def slab(pts, thick, mat):
            """แผ่นขึ้นรูปจากโครงด้านหน้า (x, z) สันกลางหนา ขอบบาง"""
            cx, cz = sum(x for x, _ in pts) / len(pts), sum(z for _, z in pts) / len(pts)
            v = [Vector((x * U, 0, z * U)) for x, z in pts] + [Vector((cx * U, s * thick * U, cz * U)) for s in (-1, 1)]
            n = len(pts)
            return mesh("slab", v, [(k, (k + 1) % n, n) for k in range(n)] + [((k + 1) % n, k, n + 1) for k in range(n)], (mat.m,))

        sword = [slab([(-3.4, 0), (3.4, 0), (4.4, 24), (2.8, 34), (-2.8, 34)], 2.0, iron), slab([(-9, 34), (9, 34), (11, 38), (0, 36.5), (-11, 38)], 2.6, iron), slab([(-1.5, 36), (1.5, 36), (1.5, 50), (-1.5, 50)], 1.5, cloth), slab([(-3, 50), (0, 48), (3, 50), (0, 56)], 2.4, iron)]
        for i, parts in enumerate((sword, None, None)):
            if i == 1:  # หอกปลายกนก
                parts = [slab([(-2, 0), (2, 0), (2, 50), (-2, 50)], 2, cloth), slab([(-1.5, 48), (-7, 53), (-3, 57), (-4.6, 63), (0, 78), (4.6, 63), (3, 57), (7, 53), (1.5, 48)], 2.0, iron)]
            if i == 2:  # ขวานศึก
                parts = [slab([(-2.1, 0), (2.1, 0), (2.1, 48), (-2.1, 48)], 2, cloth), slab([(0, 30), (12, 24), (16, 34), (12, 46), (0, 41)], 2.2, iron), slab([(0, 32), (-9, 28), (-8, 36), (-10, 43), (0, 40)], 2.0, iron)]
            for o in parts:
                o.matrix_world = Matrix.Translation((0, 0, -3 * U)) @ Matrix.Rotation((0.26, 0.38, 0.2)[i], 4, "Y") @ Matrix.Rotation(0.45, 4, "Z")
            st.shoot(out / f"blade_{i}.png", 90, 160)
            st.clear()
    if "rime" in want:  # ผลึกกระบองของ Kumbhan Chieftain: แท่งดิบโคนแดงดำ เอนไปทางขวา
        raw, r2 = ice_skin((0.13, 0.004, 0.012), "rime"), random.Random(23)
        for i, (h, r, lean) in enumerate(((50, 8, 0.22), (42, 8.5, 0.34), (34, 7, 0.14), (25, 7, 0.42))):
            stand(splinter(h * U, r * U, raw, r2), 0, 0).matrix_world = Matrix.Translation((0, 0, -2 * U)) @ Matrix.Rotation(lean, 4, "Y") @ Matrix.Rotation(0.6 * i, 4, "Z")
            for k in range(5):
                q = k / 5 * math.tau + i
                stand(splinter(h * r2.uniform(0.3, 0.62) * U, r * 0.55 * U, raw, r2), math.cos(q) * r * 0.9, math.sin(q) * r * 0.6, r2.uniform(0.35, 0.75), q)
            st.shoot(out / f"rime_{i}.png", 76, 110)
            st.clear()
    if "floe" in want:  # ครีบน้ำแข็งของมกร: กลีบโค้งซ้อนสามเหมือนครีบหาง
        fin, r2 = scale_skin(), random.Random(31)
        for i, (h, wd) in enumerate(((54, 19), (45, 20), (36, 16), (27, 15))):
            for k, (tu, sc, le) in enumerate(((0.0, 1.0, 1.25), (0.75, 0.72, 1.05), (-0.8, 0.62, 0.95), (2.6, 0.45, 1.0))):
                o = petal(h * sc * U, wd * sc * U, -0.75, le + r2.uniform(-0.08, 0.08), fin)
                o.matrix_world = Matrix.Translation((0, (0.02 * k - 0.03) * 1.0, -2 * U)) @ Matrix.Rotation(tu - 0.35, 4, "Z")
            st.shoot(out / f"floe_{i}.png", 90, 110)
            st.clear()
    if "bloom" in want:  # ดาราดับโลกา: กลีบบัวหินไฟแย้มออกจากหลุม นอนราบกับพื้น
        slab = slab_skin()
        for i, k in enumerate((0.1, 0.4, 0.75, 1.0)):
            g = 0.4 + 0.6 * k
            flower(
                [(8, 9, 27 * g, 9 * g, 0.12, 0.95 - 0.55 * k, 0.5), (12, 23 * g, 38 * g, 10.5 * g, 0.02, 0.6 - 0.44 * k, 0.0), (16, 42 * g, 48 * g, 11 * g, -0.06, 0.36 - 0.27 * k, 0.5)], slab
            )  # fmt: skip
            st.shoot(out / f"bloom_{i}.png", 210, 150)
            st.clear()


if __name__ == "__main__":
    main()
