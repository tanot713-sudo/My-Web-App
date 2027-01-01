"""ชิ้นส่วนพื้นฐานที่ทุกโมเดลใช้ร่วมกัน (รันใน Blender)

แกนตอนปั้น: X = ขวา, Z = ขึ้น, Y = ลึกเข้าไป (ด้านผ่าหันไป -Y)
ส่งออกเป็น .glb แล้ว Y ชี้ขึ้น เพลาอยู่ตามแกน Z และด้านผ่าหันไป +Z
"""

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parents[2] / "assets" / "eng" / "glb"

# สีตัวอย่างเท่านั้น หน้าเว็บเปลี่ยนสีตามชื่อวัสดุเอง
COLORS = {
    "steel": ((0.58, 0.62, 0.67), 0.45),
    "dark": ((0.085, 0.10, 0.125), 0.5),
    "accent": ((0.03, 0.23, 0.62), 0.45),
    "cut": ((0.80, 0.27, 0.08), 0.7),
}
NAMES = list(COLORS)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, (rgb, rough) in COLORS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = 0.0


# ---------- เมช ----------


def solid(verts, faces, mat="steel"):
    """ผิวปิดหนึ่งชิ้น ทิศผิวหันออกนอกเสมอ"""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.material_index = NAMES.index(mat)
    me = bpy.data.meshes.new("part")
    bm.to_mesh(me)
    bm.free()
    for name in NAMES:
        me.materials.append(bpy.data.materials[name])
    ob = bpy.data.objects.new("part", me)
    bpy.context.collection.objects.link(ob)
    return ob


def extrude(outline, y0, y1, mat="steel"):
    """เส้นรอบรูป (x, z) ยืดตามแกน Y"""
    n = len(outline)
    verts = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return solid(verts, faces, mat)


def extrude_ring(outer, inner, y0, y1, mat="steel"):
    """แผ่นมีรู: เส้นนอกกับเส้นในต้องมีจุดเท่ากันและเรียงคู่กัน"""
    n = len(outer)
    verts = [(x, y, z) for y in (y0, y1) for loop in (outer, inner) for x, z in loop]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        oa, ob, ia, ib = i, j, n + i, n + j
        o2a, o2b, i2a, i2b = 2 * n + i, 2 * n + j, 3 * n + i, 3 * n + j
        faces += [(oa, ob, ib, ia), (o2a, o2b, i2b, i2a)]
        faces += [(oa, ob, o2b, o2a), (ia, ib, i2b, i2a)]
    return solid(verts, faces, mat)


def frame(axis):
    """เมทริกซ์ที่หมุนแกน Z ไปทาง axis"""
    return Vector(axis).to_track_quat("Z", "Y").to_matrix()


def lathe(profile, origin=(0, 0, 0), axis=(0, 1, 0), n=32, mat="steel", closed=False):
    """กลึงเส้น (รัศมี, ระยะตามแกน) รอบแกน; closed = เส้นวนปิดเอง (ชิ้นที่มีรูกลาง)"""
    rot, org, m = frame(axis), Vector(origin), len(profile)
    verts = []
    for k in range(n):
        a = math.tau * k / n
        for r, t in profile:
            verts.append(org + rot @ Vector((r * math.cos(a), r * math.sin(a), t)))
    faces = []
    for k in range(n):
        p, q = k * m, (k + 1) % n * m
        for i in range(m if closed else m - 1):
            j = (i + 1) % m
            quad = [p + i, p + j, q + j, q + i]
            if profile[i][0] == 0:
                quad.pop(3)
            if profile[j][0] == 0:
                quad.pop(2)
            if len(quad) > 2:
                faces.append(quad)
    return solid(verts, faces, mat)


def rod(r, t0, t1, origin=(0, 0, 0), axis=(0, 1, 0), n=32, mat="steel", bevel=0.0):
    b = bevel
    if b:
        prof = [(0, t0), (r - b, t0), (r, t0 + b), (r, t1 - b), (r - b, t1), (0, t1)]
    else:
        prof = [(0, t0), (r, t0), (r, t1), (0, t1)]
    return lathe(prof, origin, axis, n, mat)


def pipe(r_out, r_in, t0, t1, origin=(0, 0, 0), axis=(0, 1, 0), n=32, mat="steel"):
    prof = [(r_in, t0), (r_out, t0), (r_out, t1), (r_in, t1)]
    return lathe(prof, origin, axis, n, mat, closed=True)


def tube(path, r, n=16, mat="steel"):
    """หน้าตัดกลมลากตามเส้นทาง ปิดหัวท้าย"""
    pts = [Vector(p) for p in path]
    verts, normal = [], None
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if normal is None:
            # เริ่มที่แกน Y: เส้นทางบนระนาบผ่าจะมีจุดอยู่บนระนาบพอดี ไม่เกิดเศษผิวบางๆ
            normal = Vector((0, 1, 0)) if abs(d.y) < 0.9 else Vector((1, 0, 0))
        normal = (normal - d * normal.dot(d)).normalized()
        side = d.cross(normal)
        for k in range(n):
            a = math.tau * k / n
            verts.append(p + r * (math.cos(a) * normal + math.sin(a) * side))
    faces = [tuple(range(n)), tuple(range(len(verts) - n, len(verts)))]
    for i in range(len(pts) - 1):
        for k in range(n):
            j = (k + 1) % n
            faces.append((i * n + k, i * n + j, (i + 1) * n + j, (i + 1) * n + k))
    return solid(verts, faces, mat)


def spring(r, wire, t0, t1, turns, origin, axis, seg=10, n=6, mat="steel"):
    rot, org, steps = frame(axis), Vector(origin), int(turns * seg)
    path = []
    for i in range(steps + 1):
        a = math.tau * i / seg
        t = t0 + wire + (t1 - t0 - 2 * wire) * i / steps
        path.append(org + rot @ Vector((r * math.cos(a), r * math.sin(a), t)))
    return tube(path, wire, n, mat)


# ---------- เส้นรอบรูป ----------


def rounded(points, radius, seg=5):
    """มนมุมรูปหลายเหลี่ยม; radius เป็นเลขเดียวหรือรายมุม"""
    out, n = [], len(points)
    for i, p in enumerate(points):
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        p = Vector(p)
        a, b = Vector(points[i - 1]) - p, Vector(points[(i + 1) % n]) - p
        if r <= 0:
            out.append(tuple(p))
            continue
        half = a.angle(b) / 2
        back = r / math.tan(half)
        mid = p + (a.normalized() + b.normalized()).normalized() * (r / math.sin(half))
        s, e = p + a.normalized() * back - mid, p + b.normalized() * back - mid
        turn = s.angle_signed(e)
        for k in range(seg + 1):
            ang = -turn * k / seg
            c, sn = math.cos(ang), math.sin(ang)
            out.append((mid.x + c * s.x - sn * s.y, mid.y + sn * s.x + c * s.y))
    return out


def belt_loop(c1, r1, c2, r2, step=12):
    """เส้นรัดรอบวงกลมสองวง"""
    d = Vector(c2) - Vector(c1)
    up, split = math.atan2(d.y, d.x), math.acos((r1 - r2) / d.length)
    angs = []
    for lo, hi, c, r in ((-split, split, c2, r2), (split, math.tau - split, c1, r1)):
        k = max(2, round(math.degrees(hi - lo) / step))
        angs += [(up + lo + (hi - lo) * i / k, c, r) for i in range(k + 1)]
    return [(c[0] + r * math.cos(a), c[1] + r * math.sin(a)) for a, c, r in angs]


def pulley(x, z, r_out, r_root, teeth):
    """เส้นรอบพูลเลย์ฟันสี่เหลี่ยมคางหมู"""
    out = []
    for k in range(teeth):
        for frac, r in ((-0.36, r_root), (-0.2, r_out), (0.2, r_out), (0.36, r_root)):
            a = math.tau * (k + frac) / teeth
            out.append((x + r * math.cos(a), z + r * math.sin(a)))
    return out


# ---------- รวม / เจาะ / ผ่า ----------


def volume(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    v = bm.calc_volume()
    bm.free()
    return v


def boolean(a, others, op="DIFFERENCE"):
    for b in others if isinstance(others, (list, tuple)) else [others]:
        mod = a.modifiers.new("b", "BOOLEAN")
        mod.operation, mod.object, mod.solver = op, b, "MANIFOLD"
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(a.evaluated_get(dg), depsgraph=dg)
        a.modifiers.clear()
        before, a.data = volume(a), me
        if not 0 < volume(a) < before:  # ตัวเจาะล้มเหลวแล้วคืนชิ้นว่างหรือชิ้นเดิมเงียบๆ
            raise RuntimeError(f"เจาะ {op} ไม่สำเร็จ")
        bpy.data.objects.remove(b)
    bm = bmesh.new()
    bm.from_mesh(a.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.02)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.02)
    bm.to_mesh(a.data)
    bm.free()
    return a


BIG = 2000


def cutaway(ob, x0=-BIG, z0=-BIG, y1=BIG):
    """ตัดส่วน X > x0, Z > z0, Y < y1 ออก แล้วให้ผิวรอยผ่าเป็นวัสดุ cut"""
    boolean(ob, extrude([(x0, z0), (BIG, z0), (BIG, BIG), (x0, BIG)], -BIG, y1))
    vs, eps = ob.data.vertices, 1e-3
    for p in ob.data.polygons:
        pts = [vs[v].co for v in p.vertices]
        if not all(c.x > x0 - eps and c.z > z0 - eps and c.y < y1 + eps for c in pts):
            continue
        n = p.normal
        if (
            (n.x > 0.99 and all(abs(c.x - x0) < eps for c in pts))
            or (n.z > 0.99 and all(abs(c.z - z0) < eps for c in pts))
            or (n.y < -0.99 and all(abs(c.y - y1) < eps for c in pts))
        ):
            p.material_index = NAMES.index("cut")
    return ob


def section(ob, y):
    """ผ่าตามระนาบ Y = y เอาด้านหน้าออก"""
    return cutaway(ob, y1=y)


def quarter(ob, half=False):
    """ตัดหนึ่งในสี่ด้าน X > 0, Z > 0 ออก; half = ตัดครึ่งบนทั้งหมด"""
    return cutaway(ob, x0=-BIG if half else 0, z0=0)


def box(x, y, z, mat="steel"):
    """กล่องจากช่วง (ต่ำ, สูง) ของแต่ละแกน"""
    return extrude([(x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])], *y, mat)


def polar(r, a, off=0.0):
    """จุดที่รัศมี r มุม a แล้วเลื่อนตั้งฉากไปอีก off"""
    return (r * math.cos(a) - off * math.sin(a), r * math.sin(a) + off * math.cos(a))


def join(name, parts, pivot):
    """รวมชิ้นย่อยเป็น object เดียว จุดหมุนอยู่ที่ pivot (x, y, z)"""
    bm = bmesh.new()
    for ob in parts:
        bm.from_mesh(ob.data)
        bpy.data.objects.remove(ob)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for mat in NAMES:
        me.materials.append(bpy.data.materials[mat])
    me.transform(Matrix.Translation(-Vector(pivot)))
    ob = bpy.data.objects.new(name, me)
    ob.location = pivot
    bpy.context.collection.objects.link(ob)
    return ob


def twin(ob, name, loc):
    """ชิ้นที่สองรูปเดียวกัน ใช้เมชร่วมกัน ไฟล์จึงเก็บครั้งเดียว"""
    other = bpy.data.objects.new(name, ob.data)
    other.location = loc
    bpy.context.collection.objects.link(other)
    return other


def smooth(ob, angle=61):
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces, ngon_method="EAR_CLIP")
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    mod = ob.modifiers.new("w", "WEIGHTED_NORMAL")
    mod.keep_sharp = True


# ---------- ส่งออก ----------


def export(filename, objs):
    """ย่อให้ด้านยาวสุด 2 หน่วย ศูนย์กลางที่ 0,0,0 แล้วส่งออก คืนสเกลกับจุดเลื่อน"""
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ v.co for ob in objs for v in ob.data.vertices]
    lo = Vector(min(p[i] for p in pts) for i in range(3))
    hi = Vector(max(p[i] for p in pts) for i in range(3))
    scale, mid = 2 / max(hi - lo), (lo + hi) / 2
    shared = {}  # object ที่ใช้เมชเดียวกันถูกเขียนลงไฟล์ครั้งเดียว
    for ob in objs:
        ob.location = (ob.location - mid) * scale
        raw = ob.data
        if raw not in shared:
            raw.transform(Matrix.Scale(scale, 4))
            smooth(ob)
            dg = bpy.context.evaluated_depsgraph_get()
            done = bpy.data.meshes.new_from_object(
                ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg
            )
            ob.modifiers.clear()
            shared[raw] = done
        ob.data = shared[raw]
    for raw, done in shared.items():
        name = raw.name
        bpy.data.meshes.remove(raw)
        done.name = name
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / filename),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_draco_mesh_compression_enable=False,
    )
    return scale
