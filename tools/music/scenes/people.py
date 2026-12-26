"""คนดูในฉาก 360° ของ music.html — หุ่นจากข้อมูลเปิด MPFB2/MakeHuman (CC0) + เสื้อผ้า ผม ท่านั่ง/ยืน ที่ปั้นต่อด้วยโค้ด

ข้อมูลหุ่น: `pip download --no-deps anny==0.6.2` แล้วแตก wheel → <ที่แตก>/anny/data/mpfb2 (ใช้เฉพาะโฟลเดอร์นี้ ซึ่งเป็น CC0)
หน่วยเมตร Z ขึ้น คนหันหา -Y เท้าอยู่ที่ z=0 (ท่านั่ง: ก้นอยู่เหนือพื้นตามความสูงเก้าอี้)
"""

import gzip
import json
import math
import random
from pathlib import Path

import bpy
import numpy as np

V = lambda *a: np.array(a, float)
unit = lambda a: a / np.linalg.norm(a)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def aim(a, b):
    """หมุนน้อยที่สุดจากทิศ a ไป b"""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        return np.diag([1.0, -1.0, -1.0])
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


class Kit:
    def __init__(self, root):
        self.root = Path(root)
        co, faces, uv_i, uv, group, groups = [], [], [], [], "", {}
        for line in open(self.root / "3dobjs/base.obj"):
            p = line.split()
            if not p:
                continue
            if p[0] == "v":
                co.append([float(q) for q in p[1:4]])
            elif p[0] == "g":
                group = p[1]
            elif p[0] == "f":
                faces.append([int(q.split("/")[0]) - 1 for q in p[1:]])
                groups.setdefault(group, []).append(len(faces) - 1)
        self.co, self.faces, self.groups = np.array(co), faces, groups
        ranges = json.load(open(self.root / "mesh_metadata/basemesh_vertex_groups.json"))
        self.cubes = {k: np.concatenate([np.arange(a, b + 1) for a, b in v]) for k, v in ranges.items()}
        self.rig = json.load(open(self.root / "rigs/standard/rig.game_engine.json"))
        w = json.load(open(self.root / "rigs/standard/weights.game_engine.json"))["weights"]
        self.names = [n for n in self.rig if n != "Root"]
        self.w = np.zeros((len(co), len(self.names)))
        for j, n in enumerate(self.names):
            for i, x in w.get(n, []):
                self.w[i, j] = x
        s = self.w.sum(1, keepdims=True)
        self.w = np.where(s > 1e-6, self.w / np.maximum(s, 1e-6), 0)
        self.w[s[:, 0] <= 1e-6, self.names.index("pelvis")] = 1
        self.targets = {}

    def target(self, name):
        if name not in self.targets:
            d = np.zeros_like(self.co)
            for line in gzip.open(self.root / "targets" / (name + ".target.gz"), "rt"):
                p = line.split()
                if len(p) == 4 and p[0] != "#":
                    d[int(p[0])] = [float(q) for q in p[1:]]
            self.targets[name] = d
        return self.targets[name]

    def body(self, sex, age, weight="averageweight", heavy=0.0, race="asian", extra=()):
        d = self.co + self.target(f"macrodetails/{race}-{sex}-{age}")
        a = self.target(f"macrodetails/universal-{sex}-{age}-averagemuscle-averageweight")
        b = self.target(f"macrodetails/universal-{sex}-{age}-averagemuscle-{weight}")
        d = d + a * (1 - heavy) + b * heavy
        for n, k in extra:
            d = d + self.target(n) * k
        return np.stack([d[:, 0], -d[:, 2], d[:, 1]], 1) * 0.1

    def joint(self, co, spec):
        if spec["strategy"] == "CUBE":
            return co[self.cubes[spec["cube_name"]]].mean(0)
        return co[spec["vertex_indices"]].mean(0)


# ---------- ท่า: ทิศของแต่ละท่อน (L = ซ้ายของคน = +x) ท่อนที่ไม่ระบุตามท่อนแม่ ----------
def both(d):
    out = {}
    for k, v in d.items():
        if k.endswith("_"):
            out[k + "l"] = v
            out[k + "r"] = V(-v[0], v[1], v[2])
        else:
            out[k] = v
    return out


POSES = {
    "sit": both({"thigh_": V(0.16, -1, 0.02), "calf_": V(0.03, -0.1, -1), "foot_": V(0.12, -1, -0.45), "upperarm_": V(0.24, -0.28, -1), "lowerarm_": V(-0.3, -1, -0.2), "hand_": V(-0.4, -1, -0.25)}),
    "sit_clap": both({"thigh_": V(0.16, -1, 0.02), "calf_": V(0.03, -0.05, -1), "foot_": V(0.12, -1, -0.45), "upperarm_": V(0.3, -0.45, -1), "lowerarm_": V(-0.72, -0.9, 0.62), "hand_": V(-0.25, -0.7, 0.8)}),
    "sit_lean": both({"thigh_": V(0.2, -1, 0.02), "calf_": V(0.0, 0.12, -1), "foot_": V(0.12, -1, -0.45), "spine_01": V(0, -0.3, 1), "spine_02": V(0, -0.35, 1), "spine_03": V(0, -0.3, 1), "neck_01": V(0, -0.35, 1), "head": V(0, 0, 1), "upperarm_": V(0.2, -0.75, -1), "lowerarm_": V(-0.45, -1, -0.1), "hand_": V(-0.5, -1, 0)}),
    "stand": both({"thigh_": V(0.07, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.14, 0.04, -1), "lowerarm_": V(0.02, -0.25, -1), "hand_": V(0, -0.25, -1)}),
    "stand_clap": both({"thigh_": V(0.08, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.32, -0.35, -1), "lowerarm_": V(-0.75, -0.9, 0.7), "hand_": V(-0.25, -0.6, 0.9)}),
    "stand_fold": both({"thigh_": V(0.09, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.3, -0.35, -1), "lowerarm_": V(-1, -0.55, 0.15), "hand_": V(-1, -0.1, 0.1)}),
    "stand_cheer": both({"thigh_": V(0.09, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.55, -0.3, 0.8), "lowerarm_": V(0.05, -0.35, 1), "hand_": V(0, -0.2, 1)}),
    "cheer1": {**both({"thigh_": V(0.09, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.2, -0.2, -1), "lowerarm_": V(-0.1, -0.7, -0.6)}), "upperarm_l": V(0.35, -0.45, 0.9), "lowerarm_l": V(-0.05, -0.3, 1), "hand_l": V(0, -0.2, 1)},
    "phone": {**both({"thigh_": V(0.07, 0, -1), "calf_": V(0.02, 0.03, -1), "upperarm_": V(0.26, -0.55, -0.8), "lowerarm_": V(-0.4, -0.75, 0.95), "hand_": V(-0.3, -0.3, 1)})},
    "mat": both({"thigh_": V(0.95, -1, -0.1), "calf_": V(-1, -0.18, -0.12), "foot_": V(-0.7, -0.75, 0), "upperarm_": V(0.26, -0.3, -1), "lowerarm_": V(-0.3, -1, -0.35), "hand_": V(-0.3, -1, -0.2)}),
}


def smear(co, faces, keep, n, k=0.5):
    """เกลี่ยผิวผ้าให้เรียบกว่าตัวคน (Laplacian)"""
    e = np.array(sorted({tuple(sorted((f[i], f[i - 1]))) for f in faces for i in range(len(f))}))
    for _ in range(n):
        s, c = np.zeros_like(co), np.zeros(len(co))
        for a, b in ((0, 1), (1, 0)):
            np.add.at(s, e[:, a], co[e[:, b]])
            np.add.at(c, e[:, a], 1)
        m = c > 0
        co[m] += (s[m] / c[m, None] - co[m]) * k * keep[m, None]
    return co


def normals(co, faces):
    n = np.zeros_like(co)
    for f in faces:
        q = np.cross(co[f[2]] - co[f[0]], co[f[-1]] - co[f[1]])
        n[f] += q
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


SKIN, HAIR, TOP, LOW, SHOE, EYE = range(6)


def person(kit, name, mats, sex="female", age="young", pose="sit", hair="long", sleeve=0.45, low="trousers", turn=0.0, nod=0.0, heavy=0.0, weight="maxweight", scale=1.0, seed=0, collar=True):
    """คนหนึ่งคนเป็น mesh เดียว 6 วัสดุ · sleeve 0–1 ตามความยาวแขน · low = trousers/shorts/skirt/long"""
    rnd = random.Random(seed)
    extra = [(n, rnd.uniform(-0.5, 0.7)) for n in ("nose/nose-scale-horiz-incr", "head/head-oval", "head/head-square", "cheek/l-cheek-volume-incr", "cheek/r-cheek-volume-incr") if (kit.root / "targets" / (n + ".target.gz")).exists()]
    extra += [(f"expression/units/asian/mouth-corner-{q}", k) for q, k in (("puller", rnd.uniform(0.2, 0.9)),) if (kit.root / "targets" / f"expression/units/asian/mouth-corner-{q}.target.gz").exists()]
    co = kit.body(sex, age, weight, heavy, extra=extra)
    co[:, 2] -= co[:13380, 2].min()
    J = {n: kit.joint(co, kit.rig[n]["head"]) for n in kit.names}
    T = {n: kit.joint(co, kit.rig[n]["tail"]) for n in kit.names}
    W = lambda *ns: kit.w[:, [kit.names.index(n) for n in ns]].sum(1)
    body = [kit.faces[i] for i in kit.groups["body"]]
    N = normals(co, body)
    hgt = co[:13380, 2].max()
    limb = lambda s: [n for n in kit.names if n.endswith("_" + s) and n.split("_")[0] in ("upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky")]
    arm = np.maximum(W(*limb("l")), W(*limb("r"))) > 0.5
    # ระยะไปตามแขน 0 = ไหล่ 1 = ข้อมือ
    a, b = J["upperarm_l"], J["hand_l"]
    along = np.clip(((np.abs(co[:, :1]) * [1, 0, 0] + co * [0, 1, 1] - a) @ (b - a)) / ((b - a) @ (b - a)), -1, 2)
    waist, neck, crotch, ankle, knee = J["spine_01"][2], J["neck_01"][2], J["thigh_l"][2] - 0.07, J["foot_l"][2], J["calf_l"][2]
    face_c = lambda f: co[f].mean(0)
    out_co, out_f, out_m, own = [], [], [], []

    def put(verts, faces, mat, src):
        used = sorted({i for f in faces for i in f})
        at = {i: k + len(out_co) for k, i in enumerate(used)}
        out_co.extend(verts[i] for i in used)
        own.extend(src[i] for i in used)
        out_f.extend([at[i] for i in f] for f in faces)
        out_m.extend([mat] * len(faces) if isinstance(mat, int) else [mat(f) for f in faces])

    ids = np.arange(len(co))
    # เสื้อ: ลำตัว + แขนถึงระดับที่กำหนด พองออกจากตัวและเกลี่ยให้เป็นทรงผ้า
    hem = waist - 0.12 if low != "long" else waist - 0.02
    is_top = lambda f: (along[f].mean() < sleeve if arm[f].any() else (hem < face_c(f)[2] < neck + (0.0 if collar else -0.03)))
    top = [f for f in body if is_top(f) and W("head", "neck_01")[f].mean() < 0.55]
    c = co + N * 0.013
    k = np.where(arm, 0.6, 1.0)
    c = smear(c, top, k, 14)
    c = c + N * (0.008 + 0.012 * smooth(waist + 0.2, hem, co[:, 2]) * ~arm)[:, None]
    put(c, top, TOP, ids)
    # กางเกง / กระโปรง
    end = {"trousers": ankle + 0.02, "shorts": knee + 0.06, "skirt": crotch - 0.05, "long": crotch - 0.05}[low]
    legs = [f for f in body if end < face_c(f)[2] < waist + 0.02 and not arm[f].any()]
    under = set(map(id, top)) | set(map(id, legs)) if low in ("trousers", "shorts") else set(map(id, top)) | {id(f) for f in body if (knee + 0.03 if low == "skirt" else ankle + 0.06) < face_c(f)[2] < waist and not arm[f].any()}
    edge = {i for f in body if id(f) not in under for i in f}
    put(co, [f for f in body if id(f) not in under or any(i in edge for i in f)], SKIN, ids)  # ผิวใต้ผ้าตัดออก ไม่ให้ทะลุ
    c = smear(co + N * 0.01, legs, np.ones(len(co)), 8)
    c = c + N * (0.004 + 0.016 * smooth(crotch, ankle, co[:, 2]))[:, None]
    if low in ("trousers", "shorts"):
        put(c, legs, LOW, ids)
    if low in ("skirt", "long"):
        sk = [kit.faces[i] for i in kit.groups["helper-skirt"]]
        c = co.copy()
        z = c[:, 2]
        if low == "skirt":
            top_z, bot = z[kit.cubes["helper-skirt"]].max(), z[kit.cubes["helper-skirt"]].min()
            c[:, 2] = top_z - (top_z - z) * (top_z - knee + 0.02) / (top_z - bot)
        put(c, sk, LOW, ids)
    shoe = [f for f in body if face_c(f)[2] < ankle - 0.01 and not arm[f].any()]
    put(co + N * 0.007, shoe, SHOE, ids)
    for g in ("helper-l-eye", "helper-r-eye"):
        put(co, [kit.faces[i] for i in kit.groups[g]], EYE, ids)
    # ผม: เปลือกหนังศีรษะ (ทุกทรง) + ผมยาวจากแม่แบบ
    head, crown = J["head"], hgt
    hz = lambda y: crown - 0.075 + np.clip((-(y - head[1]) - 0.055) * 0.8, -0.16, 0.05)  # แนวไรผม: หน้าผากสูง ท้ายทอยต่ำ
    eye = co[kit.cubes["helper-l-eye"]].mean(0)
    scalp = [f for f in body if W("head")[f].mean() > 0.6 and face_c(f)[2] > (eye[2] + 0.052 if face_c(f)[1] < head[1] - 0.045 else eye[2] if face_c(f)[1] < head[1] + 0.012 else eye[2] - 0.075)]
    part = rnd.uniform(-0.02, 0.02)  # แสก: เปิดหน้าผากเป็นสามเหลี่ยม ไม่เป็นหน้าม้าตรง
    brow_z = lambda f: eye[2] + 0.079 - 0.2 * abs(face_c(f)[0] - part) + (rnd_bangs if abs(face_c(f)[0]) < 0.05 else 0)
    rnd_bangs = rnd.choice([0, 0, 0, -0.026])
    scalp = [f for f in scalp if face_c(f)[1] > head[1] - 0.045 or face_c(f)[2] > brow_z(f)]
    thick = {"short": 0.014, "crop": 0.006, "long": 0.02, "bob": 0.022, "bun": 0.012, "bald": 0.0}[hair]
    if thick:
        bump = np.array([0.35 * math.sin(p[0] * 190 + p[1] * 70 + seed) + 0.3 * math.sin(p[1] * 160 + p[2] * 60) for p in co])
        put(co + N * (thick * (1 + 0.35 * bump) * smooth(eye[2] - 0.09, eye[2] + 0.07, co[:, 2]) + 0.003)[:, None], scalp, HAIR, ids)
    if hair in ("long", "bob"):
        hh = [kit.faces[i] for i in kit.groups["helper-hair"]]
        cut = head[2] - (0.16 if hair == "long" else 0.0)
        hh = [f for f in hh if face_c(f)[2] > cut and not (face_c(f)[1] < head[1] - 0.05 and face_c(f)[2] < eye[2] + 0.085 and abs(face_c(f)[0]) < 0.066)]
        c = co.copy()
        put(c, hh, HAIR, ids)
    out_co, own = np.array(out_co), np.array(own)
    if hair == "bun":
        th, ph = np.meshgrid(np.linspace(0, math.pi, 9), np.linspace(0, 2 * math.pi, 13)[:-1], indexing="ij")
        q = np.stack([np.sin(th) * np.cos(ph) * 0.042, np.sin(th) * np.sin(ph) * 0.038, np.cos(th) * 0.04], -1).reshape(-1, 3) + [0, head[1] + 0.1, crown - 0.06]
        base = len(out_co)
        for i in range(8):
            for j in range(12):
                out_f.append([base + i * 12 + j, base + (i + 1) * 12 + j, base + (i + 1) * 12 + (j + 1) % 12, base + i * 12 + (j + 1) % 12])
                out_m.append(HAIR)
        out_co = np.vstack((out_co, q))
        own = np.concatenate((own, np.full(len(q), int(np.argmax(kit.w[:13380, kit.names.index("head")])))))
    # สีผิวหน้า (คิ้ว ปาก แก้ม) เป็นสีรายจุด
    tint = np.ones((len(out_co), 3))
    d = np.stack([np.abs(out_co[:, 0]) - eye[0], out_co[:, 2] - eye[2]], 1)
    front = out_co[:, 1] < head[1] - 0.04
    brow = np.exp(-((d[:, 0] / 0.021) ** 4) - ((d[:, 1] - 0.021 + np.abs(d[:, 0]) * 0.12) / 0.0055) ** 2) * front
    lip = co[kit.cubes["helper-upper-teeth"]].mean(0)
    mouth = np.exp(-((out_co[:, 0] / 0.021) ** 4) - ((out_co[:, 2] - lip[2] + 0.006) / 0.009) ** 2) * front
    tint = tint * (1 - 0.8 * brow[:, None]) * (1 - mouth[:, None] * np.array([0.12, 0.42, 0.38]))
    # โครงกระดูก: ทิศสัมบูรณ์ต่อท่อน
    P = dict(POSES[pose])
    G, H = {"pelvis": np.eye(3)}, {"pelvis": J["pelvis"].copy()}
    for n in kit.names:
        if n in G:
            continue
        chain = [n]
        while chain[-1] not in G:
            chain.append(kit.rig[chain[-1]]["parent"])
        for q in reversed(chain[:-1]):
            p = kit.rig[q]["parent"]
            H[q] = H[p] + G[p] @ (J[q] - J[p])
            want = P.get(q)
            G[q] = aim(T[q] - J[q], want + V(*[rnd.uniform(-0.07, 0.07) for _ in range(3)])) if want is not None else G[p]
            if q == "head":
                t, x = math.radians(turn), math.radians(nod)
                G[q] = np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]]) @ G[p]
    w = kit.w[own].copy()
    done = np.zeros_like(out_co)
    for j, n in enumerate(kit.names):
        m = w[:, j] > 0
        done[m] += w[m, j, None] * ((out_co[m] - J[n]) @ G[n].T + H[n])
    done *= scale
    if pose.startswith("sit"):
        done -= [0, H["pelvis"][1] * scale, 0]
    if pose == "mat":
        done[:, 2] -= done[:, 2].min()
    elif pose.startswith("sit"):
        done[:, 2] -= done[np.array(own) < 13380, 2].min()
    me = bpy.data.meshes.new(name)
    me.from_pydata(done.tolist(), [], out_f)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("material_index", out_m)
    me.polygons.foreach_set("use_smooth", [True] * len(out_f))
    at = me.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.concatenate((tint, np.ones((len(tint), 1))), 1).ravel())
    me.update()
    me["seat"] = float((H["thigh_l"][2] - 0.08) * scale - (0 if pose == "mat" else 0))
    return me


# ---------- วัสดุ: สีสุ่มต่อคนด้วย Object Info ----------
def node_mat(name, colors, rough, seed, noise=0.0, tint=False, sss=0.0, scale=40, stretch=None, vary=0.0):
    m = bpy.data.materials.new(name)
    if hasattr(m, "use_nodes") and not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bs = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    info = N.new("ShaderNodeObjectInfo")
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY_ADD"
    mul.inputs[1].default_value = 7.31 + seed * 3.77
    mul.inputs[2].default_value = seed * 0.37
    L.new(info.outputs["Random"], mul.inputs[0])
    fr = N.new("ShaderNodeMath")
    fr.operation = "FRACT"
    L.new(mul.outputs[0], fr.inputs[0])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    e = ramp.color_ramp.elements
    while len(e) < len(colors):
        e.new(0.5)
    for i, c in enumerate(colors):
        e[i].position = i / len(colors)
        e[i].color = rgb(c)
    L.new(fr.outputs[0], ramp.inputs[0])
    col = ramp.outputs[0]
    if tint:
        at = N.new("ShaderNodeAttribute")
        at.attribute_name = "tint"
        mx = N.new("ShaderNodeMix")
        mx.data_type = "RGBA"
        mx.blend_type = "MULTIPLY"
        mx.inputs[0].default_value = 1
        L.new(col, mx.inputs[6])
        L.new(at.outputs["Color"], mx.inputs[7])
        col = mx.outputs[2]
    L.new(col, bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = rough
    if sss:
        bs.inputs["Subsurface Weight"].default_value = sss
        bs.inputs["Subsurface Radius"].default_value = (0.012, 0.004, 0.002)
    if noise:
        tc = N.new("ShaderNodeTexCoord")
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = stretch or (1, 1, 1)
        nz = N.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = scale
        nz.inputs["Detail"].default_value = 3
        bp = N.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = noise
        bp.inputs["Distance"].default_value = 0.02
        L.new(tc.outputs["Object"], mp.inputs[0])
        L.new(mp.outputs[0], nz.inputs["Vector"])
        L.new(nz.outputs[0], bp.inputs["Height"])
        L.new(bp.outputs[0], bs.inputs["Normal"])
    return m


def rgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], 1)


SKINS = ["#e3b795", "#d6a27c", "#c98f68", "#e9c4a6", "#b87a54", "#dcae8a"]
TOPS = {
    "smart": ["#1e2430", "#f0eee9", "#2c2c2e", "#7a2230", "#24374f", "#d9d3c7", "#3d3d42", "#5c2d46", "#dfe5ea", "#1f3a36", "#8d8579", "#b8a27c"],
    "casual": ["#e9e6df", "#3f6a8c", "#c8553d", "#2c3440", "#d9bd7c", "#7c917a", "#b9c9d6", "#d98a86", "#4a4a4d", "#75708f", "#f3f1ec", "#a8b88f", "#2f5d62", "#d5a37e"],
    "party": ["#f1ece4", "#b5283b", "#1b2a4a", "#d8b765", "#5a2a55", "#1f4a44", "#e7c3bd", "#2a2a2e", "#c9d3dc", "#8a3a2a", "#345a8a", "#eadfce"],
    "thai": ["#c98f2f", "#f1e8d8", "#8c2f3a", "#5b7a4c", "#d7a9a0", "#37506e", "#e6d3a8", "#7c4a68", "#c4663a", "#ece9e2", "#2f5a55"],
}
LOWS = {
    "smart": ["#17181c", "#22262f", "#2f2a28", "#3b3d44", "#14161b"],
    "casual": ["#2c3f5a", "#4a5f7c", "#26282c", "#b9ab92", "#5a5348", "#1f2a3c", "#8a8f94"],
    "party": ["#15161a", "#1f2433", "#3a2a2a", "#d8cfc0", "#2a2f3a"],
    "thai": ["#5a2430", "#2c3f5a", "#3b3024", "#6b4a1e", "#26352e", "#26282c", "#4c2a4a"],
}


def materials(style):
    return [
        node_mat("skin", SKINS, 0.5, 1, tint=True, sss=0.12),
        node_mat("hair", ["#0f0c0b", "#17110e", "#0b0a0a", "#221812", "#120e0c", "#3a271b"], 0.42, 2, noise=0.5, scale=70, stretch=(1, 1, 0.12)),
        node_mat("top-" + style, TOPS[style], 0.85, 3, noise=0.5, scale=9),
        node_mat("low-" + style, LOWS[style], 0.85, 4, noise=0.4, scale=8),
        node_mat("shoe", ["#17171a", "#ece9e4", "#3b2a20", "#26262a"], 0.5, 5),
        node_mat("eye", ["#1a1210"], 0.12, 6),
    ]


def cast(kit, style, poses, n=16, seed=1):
    """คน n แบบ คละเพศ วัย ทรงผม → mesh ให้ฉากวางซ้ำด้วยสีสุ่ม"""
    rnd, mats, out = random.Random(seed), materials(style), []
    for i in range(n):
        f, age = i % 2 == 0, rnd.choices(["young", "old", "child"], [0.76, 0.16, 0.08])[0]
        low = rnd.choice(["trousers", "trousers", "skirt", "long"] if f else ["trousers"] * 4 + (["shorts"] if style == "casual" else []))
        hair = rnd.choice(["long", "long", "bob", "bun"] if f else ["short", "short", "crop"])
        me = person(kit, f"{style}-{i}", mats, "female" if f else "male", age, poses[i % len(poses)], hair, rnd.choice([0.4, 0.45, 0.95, 0.95] if style != "casual" else [0.36, 0.42, 0.45, 0.95]), low, rnd.uniform(-16, 16), rnd.uniform(-2, 8), rnd.uniform(0, 0.6), rnd.choice(["maxweight", "minweight"]), rnd.uniform(0.97, 1.03) * (0.98 if age != "child" else 1), seed * 100 + i)
        out.append(me)
    return out
