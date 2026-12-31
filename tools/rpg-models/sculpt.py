"""ชุดเครื่องมือปั้นด้วยโค้ดสำหรับโมเดลของ Himavanta (Blender 5.x: ใช้ bpy, numpy, openvdb ที่มากับ Blender)

หลักการ: ทุกชิ้นนิยามเป็น SDF (ระยะถึงผิว ติดลบ = ข้างใน) บนตารางจุด แล้วแปลงเป็นตาข่ายสี่เหลี่ยมผิวเรียบ
จึงผสานรูปทรงได้เนียน และทำเกราะให้แนบตัวได้ด้วย "เปลือก" ของตัวเดียวกัน · หน่วยเมตร Z ขึ้น ตัวละครหันหา -Y
จุด P = (x, y, z) อาร์เรย์ที่ broadcast กันได้ · ไฟล์นี้ใช้ร่วมกันทุกตัวละคร ไม่มีรูปทรงของตัวใดตัวหนึ่ง
"""

import math

import bpy
import numpy as np
import openvdb
from mathutils import Matrix, Vector


# ---------- รูปทรงพื้นฐาน ----------
def length(*v):
    return np.sqrt(sum(a * a for a in v))


def ell(P, c, r):
    """ทรงรี (ระยะโดยประมาณ ใกล้ผิวแม่นพอ)"""
    q = [(p - a) for p, a in zip(P, c)]
    k0 = length(*[a / b for a, b in zip(q, r)])
    k1 = length(*[a / (b * b) for a, b in zip(q, r)])
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cap(P, a, b, ra, rb=None):
    """แคปซูลเรียว"""
    rb = ra if rb is None else rb
    d = [q - p for p, q in zip(a, b)]
    n = sum(v * v for v in d) or 1e-9
    t = np.clip(sum((p - q) * v for p, q, v in zip(P, a, d)) / n, 0, 1)
    return length(*[p - q - v * t for p, q, v in zip(P, a, d)]) - (ra + (rb - ra) * t)


def curve(pts, radii, n=5):
    """แบ่งเส้นหักเป็นเส้นโค้งเรียบ (Catmull-Rom) n ช่วงต่อปล้อง → (จุด, รัศมี) ใช้กับ path"""
    a = np.array([(*p, r) for p, r in zip(pts, radii)])
    a = np.vstack((2 * a[0] - a[1], a, 2 * a[-1] - a[-2]))
    out = [a[1]]
    for i in range(1, len(a) - 2):
        p0, p1, p2, p3 = a[i - 1 : i + 3]
        for t in np.arange(1, n + 1) / n:
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3))
    return [tuple(q[:3]) for q in out], [max(q[3], 0.0005) for q in out]


def path(P, pts, radii, k=0.0):
    """แคปซูลต่อกันตามเส้น — เขา เปลวกนก นิ้ว"""
    d = None
    for i in range(len(pts) - 1):
        e = cap(P, pts[i], pts[i + 1], radii[i], radii[i + 1])
        d = e if d is None else (smin(d, e, k) if k else np.minimum(d, e))
    return d


def box(P, c, h, r=0.0):
    q = [np.abs(p - a) - b + r for p, a, b in zip(P, c, h)]
    return length(*[np.maximum(v, 0) for v in q]) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r


def torus(rho, h, r, t):
    """rho = ระยะจากแกน, h = ตามแกน"""
    return length(rho - r, h) - t


def lathe(rho, h, prof):
    """ทรงกลึง: prof = [(ความสูง, รัศมี), …] เรียงความสูงขึ้น"""
    hs, rs = zip(*prof)
    r = np.interp(h, hs, rs).astype(np.float32)
    slope = np.gradient(np.interp(np.linspace(hs[0], hs[-1], 200), hs, rs), (hs[-1] - hs[0]) / 199)
    k = 1 / np.sqrt(1 + np.minimum(np.interp(h, np.linspace(hs[0], hs[-1], 200), slope) ** 2, 9))
    return np.maximum((rho - r) * k.astype(np.float32), np.maximum(hs[0] - h, h - hs[-1]))


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def smax(a, b, k):
    return -smin(-a, -b, k)


def union(k, *ds):
    d = ds[0]
    for e in ds[1:]:
        d = smin(d, e, k)
    return d


def shell(d, inner, outer):
    """เปลือกหนาระหว่างระยะ inner..outer จากผิว d"""
    return np.abs(d - (inner + outer) / 2) - (outer - inner) / 2


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ogive(u, v, w, h, p=1.7):
    """กลีบบัวปลายแหลมชี้ขึ้น ฐานที่ v=0 สูง h กว้างครึ่ง w (ระยะโดยประมาณ)"""
    s = np.clip(v / h, 0, 1)
    half = w * (1 - s**p) * (0.82 + 0.18 * np.sin(math.pi * np.clip(s * 1.6, 0, 1)))
    slope = 1 / math.sqrt(1 + (w * 1.1 / h) ** 2)
    return np.maximum((np.abs(u) - half) * slope, np.maximum(-v, v - h))


def cell(u, n):
    """พิกัดในช่องซ้ำ n ช่องต่อ 1 หน่วย: คืน -0.5..0.5"""
    return u * n - np.floor(u * n) - 0.5


class Frame:
    """แกนท้องถิ่น: u ออกข้าง, v ไปหน้า, w ตามท่อน — ใช้กับแขน ขา อาวุธ"""

    def __init__(self, o, w, v):
        self.o = Vector(o)
        self.w = Vector(w).normalized()
        v = Vector(v)
        self.v = (v - self.w * v.dot(self.w)).normalized()
        self.u = self.w.cross(self.v)
        if self.u.x < 0:
            self.u = -self.u

    def local(self, P):
        q = [p - a for p, a in zip(P, self.o)]
        return tuple(sum(a * b for a, b in zip(q, ax)) for ax in (self.u, self.v, self.w))

    def world(self, u, v, w):
        return self.o + self.u * u + self.v * v + self.w * w


# ---------- ตาข่าย ----------
def polygonize(fn, lo, hi, vox):
    """SDF → (จุด, หน้า) · คำนวณเฉพาะบล็อก 16³ ที่อยู่ใกล้ผิว จึงเร็วและไม่กินแรม"""
    side = 16
    nb = [math.ceil(((b - a) / vox + 1) / side) for a, b in zip(lo, hi)]
    band, reach = vox * 3, vox * side * 0.87
    mids = [a + (np.arange(m) + 0.5) * side * vox for m, a in zip(nb, lo)]
    d = np.broadcast_to(fn((mids[0][:, None, None], mids[1][None, :, None], mids[2][None, None, :])), nb)
    out = np.where(np.repeat(np.repeat(np.repeat(d, side, 0), side, 1), side, 2) < 0, -band, band).astype(np.float32)
    near = np.argwhere(np.abs(d) < reach * 1.8 + 0.012)  # เผื่อไว้เพราะระยะเป็นค่าประมาณ
    step = np.arange(side, dtype=np.float32) * vox
    for i in range(0, len(near), 256):
        b = near[i : i + 256]
        P = [(lo[k] + b[:, k] * side * vox).astype(np.float32).reshape(-1, 1, 1, 1) + step.reshape([-1 if j == k else 1 for j in range(3)]) for k in range(3)]
        v = np.clip(np.broadcast_to(fn(tuple(P)), (len(b), side, side, side)), -band, band)
        for (x, y, z), e in zip(b * side, v):
            out[x : x + side, y : y + side, z : z + side] = e
    for k in (0, -1):  # ปิดผิวที่ขอบกล่อง
        out[k], out[:, k], out[:, :, k] = band, band, band
    grid = openvdb.FloatGrid(band)
    grid.copyFromArray(out)
    pts, quads = grid.convertToQuads(isovalue=0.0)
    return pts.astype(np.float64) * vox + np.array(lo), quads[:, ::-1]


def relax(f, n):
    """ตัวเฉลี่ยค่าของจุดข้างเคียงบนตาข่ายสี่เหลี่ยม (ใช้เกลี่ยผิวและหาร่อง/สัน)"""
    a, b = f.ravel(), np.roll(f, -1, axis=1).ravel()
    a, b = np.concatenate((a, b)), np.concatenate((b, a))
    count = np.maximum(np.bincount(a, minlength=n), 1)

    def mean(v):
        if v.ndim == 1:
            return np.bincount(a, v[b], n) / count
        return np.stack([np.bincount(a, v[b, i], n) / count for i in range(3)], axis=1)

    return mean


def normals(v, f):
    fn = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]])
    vn = np.stack([sum(np.bincount(f[:, k], fn[:, i], len(v)) for k in range(4)) for i in range(3)], axis=1)
    return vn / np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)


MATS, EXACT = {}, {}


def surface_normals(me, fn, e=0.0004):
    """ตั้งทิศผิวของตาข่ายจากความชันของ fn"""
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3)
    g = np.stack([fn(tuple(v[:, i] + e * (i == k) for i in range(3))) - fn(tuple(v[:, i] - e * (i == k) for i in range(3))) for k in range(3)], -1)
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    n = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("normal", n)
    side = np.sign(np.median((n.reshape(-1, 3) * g).sum(1)))  # หันด้านเดียวกับหน้าตาข่าย ไม่งั้นแสงกลับด้านจนดำ
    me.normals_split_custom_set_from_vertices(g * side)


class Part:
    """ชิ้นส่วนหนึ่งชิ้นของตัวละคร: ตาข่าย + วัสดุ + น้ำหนักกระดูก"""

    def __init__(self, name, fn, lo, hi, vox, material, bones, mask=None, mirror=False, smooth=2, ratio=1.0, steps=40, paint=None, exact=None):
        self.exact = exact  # ฟังก์ชันผิวจริง: ใช้หาทิศแสงแทนทิศของหน้าตาข่าย แผ่นที่ซ้อนกันจึงเรียบต่อเนื่อง
        v, f = polygonize(fn, lo, hi, vox)
        if not len(v):
            raise ValueError(f"{name}: ได้ตาข่ายว่าง")
        P = tuple(v[:, i] for i in range(3))
        m = None if mask is None else np.clip(np.broadcast_to(mask(P), len(v)), 0, 1)
        self.paint = None if paint is None else paint(P)  # สีรายจุด (sRGB) → attribute "tint"
        mean = relax(f, len(v))
        for _ in range(smooth):
            v = v + 0.5 * (mean(v) - v)
        bend = np.einsum("ij,ij->i", mean(v) - v, normals(v, f)) / vox  # + = ร่อง, - = สัน
        for _ in range(4):
            bend = mean(bend)
        self.bend = np.clip(0.5 + bend * 4, 0, 1)
        self.sides = [(name + (".L" if mirror else ""), v, f, m, bones)]
        if mirror:
            if isinstance(bones, str):
                rb = bones.replace(".L", ".R")
            elif callable(bones):  # ฟังก์ชันน้ำหนัก: คำนวณฝั่งซ้ายแล้วสลับชื่อ

                def rb(p):
                    return {k.replace(".L", ".R"): w for k, w in bones((-p[0], p[1], p[2])).items()}

            else:
                rb = [b.replace(".L", ".R") for b in bones]
            self.sides.append((name + ".R", v * (-1, 1, 1), f[:, ::-1], m, rb))
        self.material, self.ratio, self.steps = material, ratio, steps

    def build(self, rig, bones, coll, hide=None):
        for name, v, f, m, b in self.sides:
            me = bpy.data.meshes.new(name)
            me.from_pydata(v, [], f)
            me.attributes.new("bend", "FLOAT", "POINT").data.foreach_set("value", self.bend.astype(np.float32))
            if m is not None:
                me.attributes.new("mask", "FLOAT", "POINT").data.foreach_set("value", m.astype(np.float32))
            if self.paint is not None:
                c = np.clip(self.paint, 0, 1)
                c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
                me.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.column_stack((c, np.ones(len(v)))).astype(np.float32).ravel())
            me.shade_smooth()
            me.materials.append(MATS[self.material])
            o = bpy.data.objects.new(name, me)
            coll.objects.link(o)
            if self.exact:
                EXACT[name] = self.exact
            weights = b(tuple(v[:, i] for i in range(3))) if callable(b) else ({b: None} if isinstance(b, str) else near_bones(v, b, bones))
            for bone, w in weights.items():
                g = o.vertex_groups.new(name=bone)
                if w is None:
                    g.add(range(len(v)), 1.0, "REPLACE")
                    continue
                q = np.round(np.broadcast_to(w, len(v)) * self.steps).astype(int)  # น้ำหนักเป็นขั้น 1/steps เพื่อเพิ่มเป็นกลุ่ม
                for lv in np.unique(q[q > 0]):
                    g.add(np.nonzero(q == lv)[0].tolist(), lv / self.steps, "REPLACE")
            for g, inside in (hide(name) if hide else {}).items():
                o.vertex_groups.new(name=g).add(np.nonzero(np.broadcast_to(inside(tuple(v[:, i] for i in range(3))), len(v)))[0].tolist(), 1.0, "REPLACE")
            if self.ratio < 1:
                o.modifiers.new("decimate", "DECIMATE").ratio = self.ratio
            o.parent = rig


class Strands(Part):
    """เส้นผม: ท่อสามเหลี่ยมปลายเรียวตามแนวเส้น · groups = [(แนวเส้น (n, m, 3), รัศมีโคน[, ความสว่าง (n, m)]), …] ในแกนโลก · ความสว่างให้เป็นสี (n, m, 3) ก็ได้"""

    def __init__(self, name, groups, material, bones, thick=1.0, carry=False):
        vs, fs, base, tone = [], [], 0, []
        for q, r, *glow in groups:
            n, m = q.shape[:2]
            t = np.gradient(q, axis=1)
            t /= np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9)
            u = np.cross(t, (0.31, 0.55, 0.77))
            u /= np.maximum(np.linalg.norm(u, axis=-1, keepdims=True), 1e-9)
            if carry:  # หมุนหน้าตัดสุ่มทีละเส้น แสงจึงเกลี่ยเรียบ ไม่ขึ้นเป็นปื้นพร้อมกันทั้งแผง
                a = np.random.default_rng(n).uniform(0, 2 * np.pi, (n, 1))
                u[:, 0] = u[:, 0] * np.cos(a) + np.cross(t[:, 0], u[:, 0]) * np.sin(a)
            for i in range(1, m if carry else 0):  # หมุนกรอบตามเส้น ท่อจึงไม่บี้แบนตรงที่เส้นขนานกับแกนอ้างอิง
                k = u[:, i - 1] - (u[:, i - 1] * t[:, i]).sum(-1, keepdims=True) * t[:, i]
                u[:, i] = k / np.maximum(np.linalg.norm(k, axis=-1, keepdims=True), 1e-9)
            w = np.cross(t, u)
            s = np.linspace(0, 1, m)[None, :, None]
            rad = r * thick * np.clip(1.15 - s**4, 0.15, 1) * np.clip(0.25 + s * 9, 0, 1)
            ring = [q + rad * (u * math.cos(a) + w * math.sin(a)) for a in (0, 2.0944, 4.1888)]
            vs.append(np.stack(ring, 2).reshape(-1, 3))
            i = base + (np.arange(n)[:, None] * m + np.arange(m - 1)[None]).ravel() * 3
            fs += [np.stack((i + k, i + (k + 1) % 3, i + 3 + (k + 1) % 3, i + 3 + k), -1) for k in range(3)]
            base += n * m * 3
            tone += [np.repeat((k if k.ndim == 3 else np.repeat(k[..., None], 3, -1)).reshape(-1, 3), 3, 0) for k in glow]
        v, f = np.concatenate(vs), np.concatenate(fs)
        self.bend, self.paint = np.full(len(v), 0.5), np.concatenate(tone) if tone else None
        self.sides = [(name, v, f, None, bones)]
        self.material, self.ratio, self.steps, self.exact = material, 1.0, 40, None


def finish(rig):
    """อบ modifier ของทุกชิ้นลงตาข่ายในรอบเดียว แล้วผูกกับกระดูก — ไฟล์ .blend เล็กและแก้ต่อง่าย"""
    dg = bpy.context.evaluated_depsgraph_get()
    done = [(o, bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)) for o in rig.children]
    for o, me in done:
        old, name = o.data, o.name
        o.modifiers.clear()
        o.data = me
        bpy.data.meshes.remove(old)
        me.name = name
        if name in EXACT:
            surface_normals(me, EXACT[name])
        o.modifiers.new("rig", "ARMATURE").object = rig


def near_bones(v, names, bones, power=7):
    """น้ำหนักจากระยะถึงกระดูก: แข็งกลางท่อน นุ่มที่ข้อต่อ"""
    P = tuple(v[:, i] for i in range(3))
    ws = {n: 1 / (cap(P, *bones[n][:2], 0) + 0.02) ** power for n in names}
    total = sum(ws.values())
    return {n: w / total for n, w in ws.items()}


# ---------- วัสดุ ----------
def rgb(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c], 1.0)


def material(name, a, b=None, grain=0.0, grain_scale=60, dirt=0.0, coat=0.0, sheen=0.0, sss=0.0, emit=0.0, tint=False, gloss=0.5, crease=0.0):
    """a, b = (สี, ความหยาบ, ความเป็นโลหะ) · b ใช้ตรง attribute "mask" · grain = ผิวไม่เรียบเล็กๆ · dirt = คราบในร่อง"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes["Principled BSDF"]
    new, wire = nt.nodes.new, nt.links.new
    color, rough, metal = rgb(a[0]), a[1], a[2]
    bs.inputs["Base Color"].default_value, bs.inputs["Roughness"].default_value, bs.inputs["Metallic"].default_value = color, rough, metal
    bs.inputs["Specular IOR Level"].default_value = gloss
    src = None
    if b:
        at = new("ShaderNodeAttribute")
        at.attribute_name = "mask"
        mix = new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs[6].default_value, mix.inputs[7].default_value = color, rgb(b[0])
        wire(at.outputs["Fac"], mix.inputs[0])
        src = mix.outputs[2]
        for sock, x, y in (("Roughness", rough, b[1]), ("Metallic", metal, b[2])):
            r = new("ShaderNodeMapRange")
            r.inputs[3].default_value, r.inputs[4].default_value = x, y
            wire(at.outputs["Fac"], r.inputs[0])
            wire(r.outputs[0], bs.inputs[sock])
    if tint:  # สีจาก Part(paint=…)
        at = new("ShaderNodeAttribute")
        at.attribute_name = "tint"
        src = at.outputs["Color"]
    if grain or dirt:
        tex = new("ShaderNodeTexCoord")
        no = new("ShaderNodeTexNoise")
        no.inputs["Scale"].default_value, no.inputs["Detail"].default_value = grain_scale, 5
        wire(tex.outputs["Object"], no.inputs["Vector"])
        if grain:
            bump = new("ShaderNodeBump")
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = grain, 0.004
            high = no.outputs[0]
            if crease:  # ริ้วผิวละเอียดเป็นตาข่าย
                cell = new("ShaderNodeTexVoronoi")
                cell.feature = "DISTANCE_TO_EDGE"
                cell.inputs["Scale"].default_value = 620
                warp = new("ShaderNodeMapping")
                warp.inputs["Scale"].default_value, warp.inputs["Rotation"].default_value = (0.7, 1, 1.5), (0.3, 0.5, 0.2)
                wire(tex.outputs["Object"], warp.inputs["Vector"])
                wire(warp.outputs[0], cell.inputs["Vector"])
                add = new("ShaderNodeMath")
                add.operation = "MULTIPLY_ADD"
                add.inputs[1].default_value = crease
                wire(cell.outputs[0], add.inputs[0])
                wire(high, add.inputs[2])
                high = add.outputs[0]
            wire(high, bump.inputs["Height"])
            wire(bump.outputs[0], bs.inputs["Normal"])
    if dirt:
        bend = new("ShaderNodeAttribute")
        bend.attribute_name = "bend"
        r = new("ShaderNodeMapRange")  # ร่องมืดลง สันถูกขัดจนสว่างขึ้น
        r.inputs[1].default_value, r.inputs[2].default_value = 0.2, 0.8
        r.inputs[3].default_value, r.inputs[4].default_value = 1 + dirt * 0.5, 1 - dirt
        wire(bend.outputs["Fac"], r.inputs[0])
        mul = new("ShaderNodeMix")
        mul.data_type, mul.blend_type, mul.clamp_result = "RGBA", "MULTIPLY", False
        mul.inputs[0].default_value = 1
        mul.inputs[6].default_value = color
        if src:
            wire(src, mul.inputs[6])
        wire(r.outputs[0], mul.inputs[7])
        src = mul.outputs[2]
    if src:
        wire(src, bs.inputs["Base Color"])
    if coat:
        bs.inputs["Coat Weight"].default_value, bs.inputs["Coat Roughness"].default_value = coat, 0.12
    if sheen:
        bs.inputs["Sheen Weight"].default_value, bs.inputs["Sheen Roughness"].default_value = sheen, 0.4
    if sss:
        bs.inputs["Subsurface Weight"].default_value, bs.inputs["Subsurface Scale"].default_value = sss, 0.012
        bs.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
    if emit:
        bs.inputs["Emission Color"].default_value, bs.inputs["Emission Strength"].default_value = color, emit
    MATS[name] = m
    return m


# ---------- กระดูกและท่า ----------
def armature(name, bones, coll):
    """bones = {ชื่อ: (หัว, ปลาย, แม่)} เรียงแม่ก่อนลูก"""
    arm = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, arm)
    coll.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (a, b, parent) in bones.items():
        e = arm.edit_bones.new(n)
        e.head, e.tail = a, b
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    arm.display_type = "STICK"
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return rig


def basis(direction, pole):
    """เมทริกซ์แกนจากทิศของท่อน + ทิศที่ข้อพับชี้"""
    a = Vector(direction).normalized()
    p = Vector(pole)
    b = p - a * p.dot(a)
    b = b.normalized() if b.length > 1e-5 else a.orthogonal().normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def two_bone(root, target, l1, l2, pole):
    """IK สองท่อน → (ทิศท่อนบน, ทิศท่อนล่าง)"""
    d = Vector(target) - Vector(root)
    dist = min(max(d.length, abs(l1 - l2) + 1e-3), (l1 + l2) * 0.998)
    n = d.normalized()
    p = Vector(pole)
    p = (p - n * p.dot(n)).normalized()
    c = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
    knee = n * (l1 * c) + p * (l1 * math.sqrt(max(0, 1 - c * c)))
    return knee.normalized(), (n * dist - knee).normalized()


class Poser:
    """สั่งกระดูกด้วยการหมุนในแกนของตัวละคร (ต่างจากท่าพัก) แล้วแปลงเป็นคีย์เฟรม FK ที่แก้ต่อใน Blender ได้"""

    def __init__(self, rig, bones):
        self.rig, self.bones = rig, bones
        self.rest = {b.name: b.matrix_local.to_3x3() for b in rig.data.bones}

    def begin(self):
        self.G, self.offset = {}, Vector()
        self.move, self.size = {}, {}  # กระดูกของประกอบเท่านั้น: ระยะเลื่อน (แกนตัวละคร) และขนาด

    def turn(self, name, x=0, y=0, z=0):
        """หมุนต่อจากแม่ (องศา): x ก้ม+/เงย- , y เอียง, z บิดซ้าย+"""
        r = Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X")
        self.G[name] = self.parent(name) @ r

    def aim(self, name, direction, pole, rest_dir, rest_pole):
        self.G[name] = basis(direction, pole) @ basis(rest_dir, rest_pole).transposed()

    def parent(self, name):
        p = self.bones[name][2]
        return self.G.get(p, self.parent(p)) if p else Matrix.Identity(3)

    def head(self, name):
        """ตำแหน่งหัวกระดูกในท่าปัจจุบัน"""
        p = self.bones[name][2]
        if not p:
            return Vector(self.bones[name][0]) + self.offset
        return self.at(p, self.bones[name][0]) + self.move.get(name, Vector())

    def at(self, name, point):
        """จุดที่ติดกับกระดูก (พิกัดท่าพัก) อยู่ที่ไหนในท่าปัจจุบัน"""
        return self.head(name) + self.G.get(name, self.parent(name)) @ (Vector(point) - Vector(self.bones[name][0]))

    def key(self, frame):
        for n, (_, _, p) in self.bones.items():
            pb, rest = self.rig.pose.bones[n], self.rest[n]
            pb.rotation_quaternion = (rest.transposed() @ self.parent(n).transposed() @ self.G.get(n, self.parent(n)) @ rest).to_quaternion()
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            if not p:
                pb.location = rest.transposed() @ self.offset
                pb.keyframe_insert("location", frame=frame)
            if n in self.move:
                pb.location = rest.transposed() @ self.parent(n).transposed() @ self.move[n]
                pb.keyframe_insert("location", frame=frame)
            if n in self.size:
                pb.scale = [self.size[n]] * 3
                pb.keyframe_insert("scale", frame=frame)
