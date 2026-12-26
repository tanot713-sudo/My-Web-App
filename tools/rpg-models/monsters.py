"""ปั้นมอนสเตอร์ของ Himavanta พร้อมกระดูกและท่า แล้วบันทึกเป็น .blend ให้ render_sprites.py เรนเดอร์ (Blender 5.x)

ใช้:  blender -b --factory-startup -P tools/rpg-models/monsters.py -- --kind kumbhan [--coarse 2] [--out E:/rpg-build/models/kumbhan.blend]
      blender -b E:/rpg-build/models/kumbhan.blend -P tools/rpg-models/render_sprites.py -- --kind kumbhan --frame 256 --span 4 --center 0.9 --grade 0.95 1.12 0.2 --out assets/rpg/sprites/mon

หน่วยเมตร Z ขึ้น หันหา -Y · ".L" = ซ้ายของตัว (+X) · แต่ละตัวมี BONES / parts() / apply() / ANIMS ของตัวเอง ลงทะเบียนใน KINDS
น้ำหนักกระดูกของผิวมาจากรูปทรงของท่อนนั้นเอง (soft): จุดใกล้ท่อนไหนขยับตามท่อนนั้น ท้องใหญ่จึงไม่ถูกแขนดึง
"""

import argparse
import json
import math
import sys
from concurrent.futures import ThreadPoolExecutor
from itertools import pairwise
from pathlib import Path
from typing import ClassVar

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sculpt as S
from sculpt import cap, curve, ell, length, path, smax, smin, smoothstep

FWD, BACK, UP = Vector((0, -1, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))


# ---------- ใช้ร่วมกัน ----------
def flip(P):
    return (-P[0], P[1], P[2])


def soft(shapes, k=0.022):
    """shapes = {กระดูก: SDF} → ฟังก์ชันน้ำหนัก · ชื่อ .L สร้างคู่ .R ให้เอง"""

    def weights(P):
        d = {}
        for n, fn in shapes.items():
            d[n] = np.broadcast_to(fn(P), np.shape(P[0]))
            if n.endswith(".L"):
                d[n[:-1] + "R"] = np.broadcast_to(fn(flip(P)), np.shape(P[0]))
        low = np.min(list(d.values()), axis=0)
        e = {n: np.exp(-(v - low) / k) for n, v in d.items()}
        total = sum(e.values())
        return {n: v / total for n, v in e.items()}

    return weights


def hexa(h):
    return np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


class Paint:
    """สีรายจุด: เริ่มจากสีพื้นแล้วทับทีละชั้นด้วยน้ำหนัก 0–1"""

    def __init__(self, P, base):
        self.c = np.tile(hexa(base), (len(P[0]), 1))

    def mix(self, color, k):
        k = np.clip(np.broadcast_to(k, len(self.c)), 0, 1)[:, None]
        self.c = self.c * (1 - k) + hexa(color) * k
        return self


def blotch(P, scale, seed=0.0):
    """ลายด่างนุ่ม -1..1"""
    x, y, z = (p * scale + seed * q for p, q in zip(P, (1.7, 2.9, 4.1)))
    return (np.sin(x * 1.3 + 1.9 * np.sin(y * 0.9 + z)) + np.sin(y * 1.7 + 1.6 * np.sin(z * 1.1 + x)) + np.sin(z * 1.5 + 1.8 * np.sin(x * 0.8 - y))) / 3


def spot(P, c, r):
    """จุดนุ่มรอบตำแหน่ง c (สมมาตรซ้ายขวา)"""
    return np.exp(-((np.abs(P[0]) - c[0]) ** 2 + (P[1] - c[1]) ** 2 + (P[2] - c[2]) ** 2) / (r * r))


def eyeball(P, c, r):
    return length(np.abs(P[0]) - c[0], P[1] - c[1], P[2] - c[2]) - r


def gaze(P, c, r, look, iris, white="#f6efe2", slit=False):
    """ดวงตาแบบเดียวกับตัวผู้เล่น: ม่านตาใหญ่ ขอบเข้ม ครึ่งล่างสว่าง มีประกายสองจุด · iris = (ขอบ, กลาง, สว่าง)"""
    g = Vector(look).normalized()
    a = g.cross(UP).normalized()
    b = a.cross(g)
    q = (np.abs(P[0]) - c[0], P[1] - c[1], P[2] - c[2])
    u, v, w = (sum(i * j for i, j in zip(q, e)) / r for e in (a, b, g))
    k, on = length(u, v), w > 0
    p = Paint(P, white).mix("#c9a898", 0.45 * smoothstep(0.7, 1.0, k)).mix("#8d776f", 0.5 * smoothstep(0.1, 0.6, v))
    p.mix(iris[0], smoothstep(0.74, 0.69, k) * on).mix(iris[1], smoothstep(0.66, 0.56, k) * on).mix(iris[2], 0.9 * smoothstep(0.1, -0.4, v) * smoothstep(0.62, 0.5, k) * on)
    p.mix("#150b08", smoothstep(1.1, 0.92, length(u / 0.17, v / 0.5) if slit else k / 0.36) * on)
    return p.mix("#ffffff", smoothstep(0.2, 0.15, length(u - 0.24, v - 0.27)) * on).mix("#ffffff", 0.8 * smoothstep(0.1, 0.07, length(u + 0.24, v + 0.26)) * on).c


def eyebox(c, r, at=tuple):
    """กล่องปั้นของตาทั้งคู่และเปลือกตา"""
    k = r * 1.3
    return at((-c[0] - k, c[1] - k, c[2] - k)), at((c[0] + k, c[1] + k, c[2] + k))


def eyelid(P, c, r, cut, tilt, back=0.0, low=None):
    """เปลือกตาบาง · cut = ขอบเปลือกบน (เท่าของรัศมี) tilt = เอียงขึ้นทางหางตา (ดุ) low = ขอบเปลือกล่าง"""
    q = (np.abs(P[0]) - c[0], P[1] - c[1], P[2] - c[2])
    skin = np.abs(length(*q) - r * 1.045) - r * 0.085
    d = smax(skin, -(q[2] - cut * r - tilt * q[0] - back * q[1]), 0.004)
    return d if low is None else np.minimum(d, smax(skin, q[2] + low * r - 0.15 * q[0], 0.004))


def lashes(p, P, c, r, cut, tilt, back=0.0):
    """เส้นขอบตาเข้มตามขอบเปลือกบน ทับลงบนสี p"""
    q = (np.abs(P[0]) - c[0], P[1] - c[1], P[2] - c[2])
    edge = np.abs(q[2] - cut * r - tilt * q[0] - back * q[1])
    return p.mix("#1a0f0e", 0.95 * smoothstep(0.2 * r, 0.1 * r, edge) * smoothstep(1.22, 1.14, length(*q) / r))


def tress(items, colors, seed=1, n=68, r=0.004, wave=0.012, loose=1.15):
    """ปอยผมเส้นจริงตามแนวของแต่ละกลีบใน items: โคนแน่น ปลายสอบเข้าหากัน · colors = (โคน, กลาง, ปลาย)"""
    g, groups = np.random.default_rng(seed), []
    ramp, s = np.array([hexa(c) for c in colors]), np.linspace(0, 1, 13)[None]
    for pts, radii in items:
        pts = np.array([tuple(p) for p in pts], np.float64)
        at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        at /= at[-1]
        t = s * g.uniform(0.7, 1.08, (n, 1))
        q = np.stack([np.interp(t, at, pts[:, i]) for i in range(3)], -1)
        over = np.maximum(t - 1, 0)[..., None] * (pts[-1] - pts[-2]) / max(at[-1] - at[-2], 1e-6)
        wide = np.interp(t, at, radii)[..., None] * 0.55 + max(radii) * 0.3 * (1 - 0.8 * s[..., None])
        q = q + over + g.normal(size=(n, 1, 3)).clip(-1.6, 1.6) * wide * loose * 0.75
        ph = g.uniform(0, 6.28, 3)
        q += np.stack([np.sin(s * 6 + a) for a in ph], -1) * wave * s[..., None]
        k = np.clip(t + g.normal(size=(n, 1)) * 0.08, 0, 1)
        c = np.stack([np.interp(k, [0.05, 0.5, 0.95], ramp[:, i]) for i in range(3)], -1)
        groups.append((q, r, c * g.uniform(0.72, 1.15, (n, 1, 1))))
    return groups


def fang(root, h, r, lean=(0, 0)):
    """ฟันหนึ่งซี่ ปลายเรียวโค้ง · h บวก = ชี้ขึ้น ลบ = ชี้ลง lean = ปลายเอนไปทาง (x, y) เท่าของความยาว"""
    x, y, z = root
    dx, dy = lean[0] * abs(h), lean[1] * abs(h)
    return curve([(x, y, z - h * 0.25), (x + dx * 0.05, y + dy * 0.05, z + h * 0.35), (x + dx * 0.4, y + dy * 0.4, z + h * 0.72), (x + dx, y + dy, z + h)], [r * 0.95, r, r * 0.6, 0.0008], 3)


def both(items):
    """กลีบข้างซ้าย → สองข้าง"""
    return [*items, *(([(-p[0], p[1], p[2]) for p in pts], rad) for pts, rad in items)]


def theme():
    """วัสดุชุดเดียวกับตัวผู้เล่น: ผิวเรียบด้านมีเลือดฝาด สีไม่จัด ทองเหลืองเก่าแทนทองเงา"""
    for name, m in S.MATS.items():
        nt = m.node_tree
        bs = nt.nodes["Principled BSDF"]
        inp = bs.inputs
        inp["Coat Weight"].default_value *= 1 if name == "eye" else 0.3
        if name == "eye":
            inp["Emission Strength"].default_value, inp["Roughness"].default_value = 0.0, 0.1
            continue
        metal = inp["Metallic"].default_value > 0.5
        flesh = name in ("skin", "fin", "beak")
        for n in nt.nodes:
            if n.type == "BUMP":
                n.inputs["Strength"].default_value *= 0.3 if flesh else 0.8
        inp["Emission Strength"].default_value *= 0.5
        if flesh:
            inp["Roughness"].default_value, inp["Specular IOR Level"].default_value = 0.5, 0.4
            inp["Subsurface Weight"].default_value, inp["Subsurface Scale"].default_value = 0.18, 0.012
            inp["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
        if metal:
            inp["Roughness"].default_value = max(inp["Roughness"].default_value, 0.4)
        hue = nt.nodes.new("ShaderNodeHueSaturation")
        hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = (0.72, 0.8) if metal else (0.95, 0.7) if name == "ruby" else (0.8, 0.97)
        col = inp["Base Color"]
        if col.is_linked:
            nt.links.new(col.links[0].from_socket, hue.inputs["Color"])
        else:
            hue.inputs["Color"].default_value = col.default_value
        nt.links.new(hue.outputs[0], col)


def skin_y(fn, x, z, lo=-0.55, hi=0.1):
    """ผิวด้านหน้าของรูปทรงที่ (x, z) อยู่ที่ y เท่าไร — ไว้วางเครื่องประดับให้แนบตัว"""
    y = np.linspace(lo, hi, 400)
    d = np.broadcast_to(fn((np.full(400, x), y, np.full(400, z))), 400)
    return float(y[np.argmax(d < 0)])


def mix(a, b, k):
    """ผสมสองท่า · ค่าในท่าเป็นตัวเลขหรือ tuple (ซ้อนได้)"""

    def one(p, q):
        return tuple(one(i, j) for i, j in zip(p, q)) if isinstance(p, tuple) else p + (q - p) * k

    return {n: one(x, b.get(n, x)) for n, x in a.items()}


def at_frame(i, values):
    """ค่าระหว่างเฟรม (i เป็นเศษได้ตอนคิดแรงเฉื่อย)"""
    return float(np.interp(i, range(len(values)), values))


def keyed(x, keys):
    """x = เลขเฟรม · keys = [(เฟรม, ท่า[, กำลังโค้ง])] · กำลัง > 1 = ออกตัวช้าแล้วเร่ง (ฟาด ล้ม)"""
    for (a, p, *_), (b, q, *e) in pairwise(keys):
        if x <= b:
            k = max(0.0, (x - a) / (b - a))
            return mix(p, q, k ** e[0] if e else k * k * (3 - 2 * k))
    return keys[-1][1]


def step(ph, x, reach, lift, ground):
    """ฝีเท้าเดิน: ครึ่งแรกยันพื้นถอยหลัง ครึ่งหลังยกไปข้างหน้า → (ข้อเท้า, มุมปลายเท้า)"""
    ph %= 1
    if ph < 0.56:
        k = ph / 0.56
        up = max(0, k - 0.72) / 0.28
        return (x, reach * (2 * k - 1), ground + 0.045 * up), -10 * max(0, 1 - k * 5) + 30 * up
    k = (ph - 0.56) / 0.44
    e = k * k * (3 - 2 * k)
    return (x, reach * (1 - 2 * e), ground + 0.045 * (1 - k) + lift * math.sin(math.pi * k)), 30 - 40 * e


# ---------- กุมภัณฑ์: อสูรท้องหม้อ แขนยาว ขาสั้น เขี้ยวงอน ถือกระบอง ----------
class Kumbhan:
    FLOW: ClassVar = {"mane": ((0, 0.2, -0.04), 0.07, 24), "front": ((0, -0.03, -0.26), 0.09, 12), "tail": ((0, 0.04, -0.25), 0.09, 12)}
    SHOULDER, ELBOW, WRIST = Vector((0.31, 0.03, 1.05)), Vector((0.47, 0.06, 0.8)), Vector((0.53, -0.03, 0.545))
    HIP, KNEE, ANKLE = Vector((0.15, 0.03, 0.5)), Vector((0.205, -0.03, 0.285)), Vector((0.215, 0.02, 0.085))
    FIST = Vector((0.55, -0.045, 0.455))
    EYE, R, LID = (0.083, -0.2, 1.318), 0.06, (0.3, 0.4)
    IRIS = ("#4a1c0a", "#c0661c", "#ffc45a")
    BONES: ClassVar = {
        "hips": ((0, 0.03, 0.5), (0, 0.03, 0.68), None),
        "belly": ((0, 0.02, 0.72), (0, -0.24, 0.7), "hips"),
        "chest": ((0, 0.04, 0.76), (0, 0.05, 1.08), "hips"),
        "head": ((0, 0.0, 1.12), (0, -0.05, 1.46), "chest"),
        "jaw": ((0, -0.08, 1.2), (0, -0.25, 1.14), "head"),
        "mane": ((0, 0.04, 1.4), (0, 0.24, 1.36), "head"),
        "front": ((0, -0.2, 0.52), (0, -0.23, 0.26), "hips"),
        "tail": ((0, 0.2, 0.55), (0, 0.24, 0.3), "hips"),
    }
    for _s, _f in ((".L", Vector((1, 1, 1))), (".R", Vector((-1, 1, 1)))):
        BONES |= {
            "upper_arm" + _s: (tuple(SHOULDER * _f), tuple(ELBOW * _f), "chest"),
            "forearm" + _s: (tuple(ELBOW * _f), tuple(WRIST * _f), "upper_arm" + _s),
            "hand" + _s: (tuple(WRIST * _f), tuple(FIST * _f), "forearm" + _s),
            "thigh" + _s: (tuple(HIP * _f), tuple(KNEE * _f), "hips"),
            "shin" + _s: (tuple(KNEE * _f), tuple(ANKLE * _f), "thigh" + _s),
            "foot" + _s: (tuple(ANKLE * _f), tuple(Vector((0.24, -0.15, 0.03)) * _f), "shin" + _s),
        }

    # --- รูปทรง ---
    @staticmethod
    def hips(P):
        X = (np.abs(P[0]), P[1], P[2])
        return smin(ell(P, (0, 0.04, 0.55), (0.23, 0.2, 0.14)), ell(X, (0.1, 0.13, 0.5), (0.13, 0.12, 0.12)), 0.06)

    @staticmethod
    def belly(P):
        d = ell(P, (0, -0.075, 0.715), (0.3, 0.275, 0.235))
        d = smin(d, ell(P, (0, -0.14, 0.655), (0.25, 0.23, 0.16)), 0.08)  # ท้องย้อยลงหน้า
        return d + 0.03 * np.exp(-((P[0] / 0.02) ** 2) - ((P[2] - 0.665) / 0.024) ** 2) * (P[1] < 0)  # สะดือ

    @staticmethod
    def chest(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, 0.05, 0.96), (0.275, 0.19, 0.21))
        d = smin(d, ell(X, (0.13, -0.09, 0.965), (0.145, 0.1, 0.09)), 0.045)  # อกย้อยทับท้อง
        d = smin(d, cap(X, (0.05, 0.07, 1.15), (0.27, 0.05, 1.07), 0.105, 0.09), 0.07)  # บ่าหนา
        return smin(d, ell(P, (0, 0.13, 1.09), (0.17, 0.12, 0.13)), 0.08)  # หลังค่อม

    @classmethod
    def upper_arm(cls, P):
        d = cap(P, cls.SHOULDER, cls.ELBOW, 0.105, 0.068)
        return smin(d, ell(P, (0.375, 0.0, 0.95), (0.075, 0.075, 0.1)), 0.04)

    @classmethod
    def forearm(cls, P):
        d = cap(P, cls.ELBOW, cls.WRIST, 0.066, 0.052)
        return smin(d, ell(P, (0.495, 0.035, 0.73), (0.082, 0.082, 0.105)), 0.03)

    @classmethod
    def thigh(cls, P):
        return cap(P, cls.HIP, cls.KNEE, 0.125, 0.088)

    @classmethod
    def shin(cls, P):
        d = cap(P, cls.KNEE, cls.ANKLE, 0.082, 0.062)
        return smin(d, ell(P, (0.212, 0.035, 0.21), (0.078, 0.078, 0.085)), 0.03)

    @staticmethod
    def foot(P):
        d = smin(ell(P, (0.215, 0.015, 0.05), (0.066, 0.085, 0.058)), ell(P, (0.232, -0.1, 0.042), (0.086, 0.1, 0.045)), 0.05)
        for x, y, r in ((0.178, -0.19, 0.034), (0.222, -0.205, 0.028), (0.258, -0.193, 0.026), (0.29, -0.165, 0.024)):
            d = smin(d, ell(P, (x, y, r * 0.9), (r, r * 1.35, r * 0.95)), 0.014)
        return smax(d, 0.004 - P[2], 0.01)

    @classmethod
    def fist(cls, P):
        """กำรอบแกน Y (ด้ามกระบอง)"""
        c = cls.FIST
        d = smin(ell(P, (c.x + 0.018, c.y, c.z + 0.012), (0.05, 0.066, 0.068)), cap(P, cls.WRIST, c, 0.05, 0.05), 0.03)
        for i in range(4):
            y = c.y - 0.052 + i * 0.034
            d = smin(d, path(P, [(c.x + 0.045, y, c.z + 0.005), (c.x + 0.022, y, c.z - 0.05), (c.x - 0.026, y, c.z - 0.046), (c.x - 0.045, y, c.z - 0.008)], [0.021, 0.022, 0.021, 0.018]), 0.008)
        return smin(d, path(P, [(c.x - 0.02, c.y - 0.045, c.z + 0.045), (c.x - 0.05, c.y - 0.05, c.z + 0.012), (c.x - 0.04, c.y - 0.045, c.z - 0.03)], [0.026, 0.023, 0.018]), 0.01)

    FINGERS: ClassVar = [[(0.575, -0.09, 0.46), (0.6, -0.125, 0.395), (0.585, -0.145, 0.335)], [(0.585, -0.05, 0.45), (0.615, -0.065, 0.37), (0.6, -0.085, 0.305)],
               [(0.58, -0.01, 0.45), (0.61, -0.005, 0.375), (0.595, -0.025, 0.31)], [(0.565, 0.025, 0.455), (0.59, 0.045, 0.395), (0.575, 0.035, 0.34)],
               [(0.535, -0.09, 0.5), (0.505, -0.135, 0.455), (0.5, -0.15, 0.4)]]  # fmt: skip

    @classmethod
    def claw_hand(cls, P):
        d = smin(ell(P, (0.565, -0.035, 0.475), (0.042, 0.072, 0.062)), cap(P, cls.WRIST, cls.FIST, 0.048, 0.045), 0.03)
        for f in cls.FINGERS:
            d = smin(d, path(P, f, [0.026, 0.023, 0.017]), 0.014)
        return d

    @classmethod
    def claws(cls, P):
        d = None
        for f in cls.FINGERS:
            a, b = Vector(f[1]), Vector(f[2])
            e = path(P, [tuple(b - (b - a) * 0.12), tuple(b + (b - a) * 0.34 + Vector((-0.004, 0, 0))), tuple(b + (b - a) * 0.72 + Vector((-0.016, 0, 0)))], [0.0165, 0.012, 0.002])
            d = e if d is None else np.minimum(d, e)
        return d

    @staticmethod
    def toe_claws(P):
        d = None
        for x, y, r in ((0.176, -0.22, 0.021), (0.223, -0.232, 0.018), (0.262, -0.218, 0.016), (0.297, -0.188, 0.015)):
            e = path(P, [(x, y, 0.034), (x + 0.002, y - 0.032, 0.026), (x + 0.004, y - 0.055, 0.008)], [r, r * 0.75, 0.002])
            d = e if d is None else np.minimum(d, e)
        return smax(d, 0.003 - P[2], 0.004)

    @classmethod
    def head(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, -0.05, 1.34), (0.178, 0.19, 0.168))
        d = smin(d, ell(P, (0, -0.11, 1.225), (0.165, 0.15, 0.1)), 0.07)
        d = smin(d, cap(P, (0, 0.05, 1.1), (0, 0.0, 1.28), 0.15, 0.13), 0.07)  # คอสั้นหนา
        d = smin(d, ell(X, (0.108, -0.168, 1.226), (0.07, 0.072, 0.058)), 0.05)  # แก้มยุ้ย
        d = smin(d, path(X, *curve([(0.018, -0.222, 1.384), (0.075, -0.238, 1.408), (0.14, -0.185, 1.424), (0.172, -0.11, 1.4)], [0.014, 0.024, 0.02, 0.006])), 0.035)  # สันคิ้ว
        d = smax(d, -(eyeball(P, cls.EYE, cls.R) - 0.003), 0.014)
        nose = smin(ell(P, (0, -0.268, 1.25), (0.036, 0.036, 0.028)), ell(X, (0.033, -0.25, 1.243), (0.022, 0.024, 0.018)), 0.014)
        nose = smin(nose, cap(P, (0, -0.225, 1.335), (0, -0.262, 1.265), 0.018, 0.025), 0.03)
        nose = smax(nose, -ell(X, (0.019, -0.282, 1.226), (0.01, 0.014, 0.01)), 0.006)
        d = smin(d, nose, 0.024)
        d = smin(d, path(X, [(0, -0.256, 1.203), (0.065, -0.242, 1.198), (0.118, -0.195, 1.186)], [0.014, 0.0135, 0.008]), 0.02)  # ริมฝีปากบน
        return smax(d, -cls.mouth(P), 0.01)

    @staticmethod
    def mouth(P):
        X = np.abs(P[0])
        z = 1.172 + 0.9 * X * X  # มุมปากยกขึ้น
        return smax(ell((P[0], P[1], P[2] - z), (0, -0.2, 0), (0.104, 0.12, 0.018)), P[1] + 0.12, 0.01)

    @staticmethod
    def jaw(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, -0.1, 1.128), (0.138, 0.135, 0.058))
        d = smin(d, ell(P, (0, -0.186, 1.118), (0.06, 0.045, 0.04)), 0.05)  # คางมน
        d = smin(d, path(X, [(0, -0.234, 1.153), (0.06, -0.22, 1.156), (0.112, -0.172, 1.17)], [0.0145, 0.0135, 0.008]), 0.022)
        return smax(d, P[2] - (1.163 + 0.6 * X[0] * X[0]), 0.012)

    @classmethod
    def ear(cls, P):
        """หูกางปลายแหลม ติ่งยาวเจาะห่วง"""
        d = path(P, *curve([(0.155, -0.02, 1.29), (0.225, 0.015, 1.345), (0.3, 0.055, 1.42)], [0.045, 0.042, 0.006]), 0.01)
        d = smin(d, path(P, [(0.165, -0.02, 1.28), (0.2, 0.0, 1.215)], [0.03, 0.021]), 0.03)
        cup = path(P, *curve([(0.17, -0.055, 1.3), (0.23, -0.03, 1.345), (0.28, 0.02, 1.395)], [0.026, 0.024, 0.004]))
        return smax(d, -cup, 0.01)

    @classmethod
    def skin(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        trunk = smin(smin(cls.belly(P), cls.chest(P), 0.035), cls.hips(P), 0.06)
        arm = smin(cls.upper_arm(X), cls.forearm(X), 0.025)
        d = smin(trunk, arm, 0.045)
        leg = smin(cls.thigh(X), cls.shin(X), 0.03)
        d = smin(d, smin(leg, cls.foot(X), 0.03), 0.04)
        for x, y, z, r in ((0.27, 0.1, 1.14, 0.017), (0.33, 0.115, 1.06, 0.013), (0.21, 0.155, 1.12, 0.014), (0.4, 0.1, 0.92, 0.012), (0.16, 0.225, 1.0, 0.015), (0.25, 0.19, 0.93, 0.012)):
            d = smin(d, length(P[0] - x, P[1] - y, P[2] - z) - r, 0.012)  # หูดบนหลังและบ่า
            d = smin(d, length(P[0] + x * 0.92, P[1] - y, P[2] - z + 0.03) - r * 0.9, 0.012)
        return d

    @classmethod
    def skin_paint(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        p = Paint(P, "#5c8071")
        b = blotch(P, 9)
        p.mix("#3b5c55", 0.55 * smoothstep(0.1, 0.8, b))
        p.mix("#86a184", 0.4 * smoothstep(0.0, 0.8, -b))
        p.mix("#2b4945", 0.75 * smoothstep(-0.02, 0.2, P[1]) * smoothstep(0.55, 0.95, P[2]))  # หลังเข้ม
        front = smoothstep(-0.05, -0.28, P[1]) * smoothstep(0.42, 0.55, P[2]) * smoothstep(1.02, 0.9, P[2]) * smoothstep(0.34, 0.16, X[0])
        p.mix("#cdb183", 0.8 * front)
        for c, r, k in (((0.47, 0.11, 0.8), 0.06, 0.45), ((0.2, -0.12, 0.29), 0.06, 0.45), ((0.55, -0.05, 0.43), 0.08, 0.4), ((0.23, -0.19, 0.03), 0.07, 0.45)):
            p.mix("#93573c", k * spot(P, c, r))
        p.mix("#8e5a42", 0.7 * spot(P, (0.14, -0.185, 0.945), 0.022))
        p.mix("#5b4630", 0.8 * spot(P, (0, -0.35, 0.665), 0.022))
        dots = smoothstep(0.72, 0.95, np.sin(P[0] * 61 + 2 * np.sin(P[2] * 23)) * np.sin(P[2] * 57 + 2 * np.sin(P[0] * 19 + P[1] * 31)))
        p.mix("#24403c", 0.5 * dots * smoothstep(-0.1, 0.1, P[1]) * smoothstep(0.7, 0.9, P[2]))
        return p.c

    @classmethod
    def head_paint(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        p = Paint(P, "#6b9080")
        b = blotch(P, 9, 3)
        p.mix("#55796c", 0.35 * smoothstep(0.1, 0.8, b)).mix("#8dac94", 0.3 * smoothstep(0, 0.8, -b))
        p.mix("#3a5b54", 0.65 * smoothstep(-0.12, 0.08, P[1]))
        p.mix("#c07a62", 0.55 * spot(P, (0.125, -0.21, 1.232), 0.045))  # แก้มระเรื่อแบบตัวผู้เล่น
        p.mix("#b87660", 0.5 * smoothstep(0.055, 0.015, length(P[0], P[1] + 0.29, P[2] - 1.25)))
        p.mix("#3f5f56", 0.45 * smoothstep(cls.R * 1.5, cls.R * 1.05, eyeball(P, cls.EYE, 0)) * smoothstep(0.0, 0.03, P[2] - cls.EYE[2]))
        lip = np.abs(P[2] - 1.176 - 0.9 * X[0] ** 2)
        p.mix("#a0584c", 0.7 * smoothstep(0.03, 0.012, lip) * smoothstep(0.125, 0.1, X[0]) * smoothstep(-0.19, -0.22, P[1]))
        p.mix("#3a1210", smoothstep(0.004, -0.004, cls.mouth(P) - 0.004) * smoothstep(0.02, 0.035, -cls.head_open(P)))
        p.mix("#a86a4c", 0.6 * smoothstep(0.17, 0.24, X[0]) * smoothstep(1.24, 1.3, P[2]) * smoothstep(0.05, -0.01, P[1] - (X[0] - 0.2) * 0.5))
        return lashes(p, P, cls.EYE, cls.R, *cls.LID).c

    @staticmethod
    def head_open(P):
        return ell(P, (0, -0.12, 1.24), (0.185, 0.18, 0.13))

    @staticmethod
    def tusks(P):
        """เขี้ยวโง้งคู่เดียวจากปากล่าง"""
        X = (np.abs(P[0]), P[1], P[2])
        return path(X, *curve([(0.068, -0.205, 1.145), (0.082, -0.24, 1.172), (0.088, -0.254, 1.205), (0.083, -0.254, 1.236)], [0.0145, 0.015, 0.0105, 0.002]))

    @staticmethod
    def upper_teeth(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = path(X, [(0.042, -0.232, 1.2), (0.042, -0.24, 1.166)], [0.011, 0.002])
        for x, y in ((0.0, -0.236), (0.021, -0.235)):
            d = np.minimum(d, path(X, [(x, y, 1.2), (x, y, 1.177)], [0.0105, 0.008]))
        return d

    @classmethod
    def eyes(cls, P):
        return eyeball(P, cls.EYE, cls.R)

    @classmethod
    def eye_paint(cls, P):
        return gaze(P, cls.EYE, cls.R, (0.05, -1, -0.02), cls.IRIS)

    @classmethod
    def lids(cls, P):
        """เปลือกบนเฉียงลงหาสันจมูก: ตาโตแต่ดุ"""
        return eyelid(P, cls.EYE, cls.R, *cls.LID, low=0.68)

    @staticmethod
    def hair_cap(P):
        d = ell(P, (0, -0.035, 1.35), (0.18, 0.18, 0.165))
        return smax(d, -(P[1] + 0.155 + 0.85 * (1.43 - P[2])) * 0.75, 0.02)

    @staticmethod
    def mane():
        """ผมหยิกฟูหวีไปข้างหลังเป็นกระจุก + จอนข้างแก้ม"""
        g = np.random.default_rng(4)
        groups = []
        for _ in range(88):
            a, h = g.uniform(-2.0, 2.0), g.uniform(-0.55, 1.0)
            rad = math.sqrt(1 - min(1, h * h) * 0.95)
            d = np.array([math.sin(a) * rad, math.cos(a) * rad * 0.95 + 0.05, h])
            c = np.array([0, -0.035, 1.35]) + d * np.array([0.172, 0.172, 0.158])
            if c[1] < -0.15 or c[2] > 1.475 or (abs(c[0]) > 0.12 and c[2] < 1.3 and c[1] < 0.02):
                continue
            out = d * np.array([1.0, 0.8, 0.75]) + np.array([0, 0.75, 0.32 * h])
            out /= np.linalg.norm(out)
            size = g.uniform(0.13, 0.21)
            n, m = 26, 9
            s = np.linspace(0, 1, m)[None, :, None]
            spread = g.normal(size=(n, 1, 3)) * 0.02
            twist = g.uniform(0, 6.28)
            wave = np.stack([np.sin(s[..., 0] * 7 + twist), np.cos(s[..., 0] * 6 + twist), np.sin(s[..., 0] * 5 + twist * 2)], -1) * 0.014 * s
            q = c + spread * (1 - s) ** 0.7 + out * size * g.uniform(0.75, 1.1, (n, 1, 1)) * s + wave + np.array([0, 0.02, -0.07]) * s**2.2
            groups.append((q, 0.0052, np.clip(0.55 + 0.75 * s[..., 0] + g.normal(size=(n, 1)) * 0.12, 0.3, 1.5) * np.ones((n, m))))
        for _ in range(16):  # มวยกลางหัว ปลายบานเหนือรัดเกล้า
            a = g.uniform(0, 6.28)
            d = np.array([math.cos(a), math.sin(a), 0])
            n, m = 22, 9
            s = np.linspace(0, 1, m)[None, :, None]
            root = np.array([0, 0.0, 1.49]) + d * 0.045 + g.normal(size=(n, 1, 3)) * 0.012
            q = root + np.array([0, 0.02, 0.2]) * s * g.uniform(0.75, 1.1, (n, 1, 1)) + d * (0.1 * s**2.4 - 0.03 * np.sin(s * 3.1)) + np.array([0, 0.05, -0.05]) * s**3
            groups.append((q, 0.0052, np.clip(0.55 + 0.75 * s[..., 0] + g.normal(size=(n, 1)) * 0.12, 0.3, 1.5) * np.ones((n, m))))
        return groups

    @staticmethod
    def brows(P):
        """คิ้วหนาปลายตวัดขึ้น"""
        X = (np.abs(P[0]), P[1], P[2])
        return path(X, *curve([(0.022, -0.248, 1.374), (0.072, -0.266, 1.408), (0.13, -0.222, 1.436), (0.182, -0.15, 1.462)], [0.011, 0.0165, 0.0135, 0.002]))

    # --- ผ้านุ่งและเครื่องประดับ ---
    @classmethod
    def cloth(cls, P):
        """โจงกระเบนผ้าทอ จับจีบ ขาพองเหนือเข่า"""
        X = (np.abs(P[0]), P[1], P[2])
        d = smin(smin(cls.hips(P), smin(cls.belly(P), cls.chest(P), 0.035) + 0.012, 0.05), cap(X, cls.HIP, (0.2, -0.015, 0.33), 0.135, 0.128), 0.05)
        a = np.arctan2(P[1] - 0.02, X[0] - 0.17)
        d = d - 0.016 - 0.005 * np.sin(a * 13 + P[2] * 14) * smoothstep(0.56, 0.44, P[2])
        top = P[2] - (0.6 - 0.15 * smoothstep(0.0, -0.25, P[1]))
        return smax(smax(d, top, 0.012), 0.315 - P[2], 0.02)

    @staticmethod
    def cloth_mask(P):
        return np.maximum(smoothstep(0.012, 0.004, np.abs(P[2] - 0.352)), smoothstep(0.006, 0.003, np.abs(P[2] - 0.378)))

    @classmethod
    def waist(cls, P):
        """แกนเข็มขัด: ห่างจากผิวลำตัว + ความสูงที่ลดลงใต้พุง"""
        body = smin(cls.hips(P), smin(cls.belly(P), cls.chest(P), 0.035) + 0.004, 0.05)
        return body, P[2] - (0.592 - 0.15 * smoothstep(0.02, -0.26, P[1]))

    @classmethod
    def belt(cls, P):
        body, h = cls.waist(P)
        return length(np.maximum(np.abs(h) - 0.018, 0), body - 0.022) - 0.013

    @classmethod
    def buckle(cls, P):
        c = (0, cls.front_y() - 0.036, 0.452)
        r = length(P[0], P[2] - c[2])
        d = smax(r - 0.062, np.abs(P[1] - c[1] - 0.9 * r * r) - 0.014, 0.008)
        d = np.minimum(d, length(r - 0.054, P[1] - c[1] + 0.012) - 0.011)
        return np.minimum(d, ell(P, (0, c[1] - 0.012, c[2]), (0.024, 0.018, 0.024)))

    @classmethod
    def front_y(cls):
        if "FRONT" not in cls.__dict__:
            cls.FRONT = skin_y(lambda P: cls.waist(P)[0], 0.0, 0.452)
        return cls.FRONT

    @classmethod
    def panel(cls, P):
        """ชายไหวหน้า"""
        y = cls.front_y() - 0.026 + 0.03 * smoothstep(0.42, 0.26, P[2]) + 0.007 * np.sin(P[0] * 70)
        w = 0.085 - 0.02 * smoothstep(0.4, 0.2, P[2])
        d = smax(np.abs(P[1] - y) - 0.007, np.abs(P[0]) - w, 0.006)
        return smax(smax(d, P[2] - 0.46, 0.006), 0.2 + 0.5 * np.abs(P[0]) - P[2], 0.006)

    @staticmethod
    def panel_mask(P):
        edge = np.minimum(0.085 - 0.02 * smoothstep(0.4, 0.2, P[2]) - np.abs(P[0]), P[2] - 0.2 - 0.5 * np.abs(P[0]))
        return smoothstep(0.02, 0.014, edge)

    @staticmethod
    def back_tail(P):
        """หางกระเบนเหน็บหลัง"""
        return smax(path(P, *curve([(0, 0.215, 0.6), (0, 0.275, 0.53), (0, 0.27, 0.42), (0, 0.255, 0.33)], [0.035, 0.05, 0.04, 0.022])) - 0.004 * np.sin(P[0] * 130), np.abs(P[0]) - 0.055, 0.01)

    @classmethod
    def ring(cls, P, a, b, t, shape, wide=0.02, thick=0.013, k=0.0):
        """ปลอกรัดท่อนแขน/ขาที่สัดส่วน t ของท่อน a→b"""
        a, b = Vector(a), Vector(b)
        w = (b - a).normalized()
        o = a.lerp(b, t)
        h = sum((p - q) * v for p, q, v in zip(P, o, w))
        near = length(*[p - q for p, q in zip(P, o)]) - 0.17
        return smax(length(np.maximum(np.abs(h) - wide, 0), shape(P) - k) - thick, near, 0.01)

    @classmethod
    def bronze(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = cls.ring(X, cls.SHOULDER, cls.ELBOW, 0.52, cls.upper_arm, 0.017)
        d = np.minimum(d, cls.ring(X, cls.KNEE, cls.ANKLE, 0.86, cls.shin, 0.014))
        d = np.minimum(d, length(length(X[0] - 0.206, X[2] - 1.166) - 0.032, X[1] - 0.004) - 0.0085)  # ต่างหู
        return d

    @classmethod
    def wrap(cls, P):
        """หนังพันข้อมือ"""
        s = sum((p - q) * v for p, q, v in zip(P, cls.WRIST, (cls.ELBOW - cls.WRIST).normalized()))
        d = smax(cls.forearm(P) - 0.012 - 0.004 * np.abs(np.sin(s * 95 + P[0] * 18)), np.abs(s - 0.065) - 0.055, 0.006)
        return d

    @classmethod
    def collar_at(cls, P):
        """กรองคอ → (ผิวลำตัวที่รองรับ, ระยะจากคอตามผิว, มุมรอบคอ)"""
        body = smin(cls.chest(P), cap(P, (0, 0.05, 1.1), (0, 0.0, 1.2), 0.15, 0.13), 0.05)
        q = (P[0], P[1] - 0.01, (P[2] - 1.13) * 0.9)
        return body, length(*q), np.arctan2(P[0], -(P[1] - 0.01))

    @classmethod
    def collar(cls, P):
        """กรองคอสำริดขอบกลีบบัว"""
        body, rho, a = cls.collar_at(P)
        edge = 0.262 + 0.02 * np.abs(np.cos(a * 5.5)) ** 0.7
        d = smax(np.abs(body - 0.012) - 0.006, np.maximum(rho - edge, 0.176 - rho), 0.006)
        rim = np.minimum(length(rho - edge + 0.006, body - 0.018), length(rho - 0.186, body - 0.018)) - 0.0085
        mid = length(rho - 0.225, body - 0.018) - 0.006
        return np.minimum(d, np.minimum(rim, mid))

    @classmethod
    def collar_mask(cls, P):
        _, rho, a = cls.collar_at(P)
        return smoothstep(0.235, 0.24, rho) * smoothstep(0.266, 0.26, rho + 0.012 - 0.02 * np.abs(np.cos(a * 5.5)) ** 0.7)

    @classmethod
    def charms(cls):
        """เขี้ยวห้อยใต้กรองคอ → [(โคน, ปลาย, รัศมี)]"""
        if "CHARMS" not in cls.__dict__:
            cls.CHARMS = []
            for i in range(-2, 3):
                x, z = i * 0.055, 0.955 + 0.012 * i * i
                y = skin_y(cls.chest, x, z)
                cls.CHARMS.append(((x, y - 0.012, z), (x * 1.04, min(y, skin_y(cls.chest, x, z - 0.06)) - 0.02, z - (0.085 if i % 2 == 0 else 0.062)), 0.018 if i % 2 == 0 else 0.0145))
        return cls.CHARMS

    @classmethod
    def fangs(cls, P):
        d = None
        for a, b, r in cls.charms():
            m = tuple((p + q) / 2 for p, q in zip(a, b))
            e = path(P, [a, m, b], [r, r * 0.8, 0.002])
            d = e if d is None else np.minimum(d, e)
        return d

    @classmethod
    def crown(cls, P):
        """รัดเกล้า: แถบสำริดเหนือหน้าผาก กลีบกลางแหลม และปลอกรัดมวย"""
        skull = ell(P, (0, -0.06, 1.335), (0.17, 0.185, 0.165))
        h = P[2] - 1.442 + 0.42 * (P[1] + 0.2)
        d = length(np.maximum(np.abs(h) - 0.011, 0), skull - 0.012) - 0.0085
        d = smax(d, P[1] - 0.05, 0.004)
        y = -0.212 + 0.5 * np.maximum(P[2] - 1.45, 0)
        leaf = np.maximum(S.ogive(P[0], P[2] - 1.432, 0.045, 0.1), np.abs(P[1] - y) - 0.009)
        side = np.maximum(S.ogive(np.abs(P[0]) - 0.075, P[2] - 1.436, 0.026, 0.06), np.abs(P[1] - y - 0.03) - 0.009)
        knot = length(length(P[0], P[1]) - 0.052, np.maximum(np.abs(P[2] - 1.525) - 0.014, 0)) - 0.0105
        return np.minimum(np.minimum(d, knot), smin(leaf, side, 0.004))

    @staticmethod
    def jewel(P):
        return np.minimum(ell(P, (0, -0.215, 1.46), (0.014, 0.014, 0.02)), 9)

    # --- กระบอง: ในท่าพักชี้ไปหน้า (-Y) จากกำปั้นขวา ---
    @classmethod
    def club_local(cls, P):
        return P[0] + cls.FIST.x, P[2] - cls.FIST.z, -(P[1] - cls.FIST.y)  # u, v, ตามด้าม

    @classmethod
    def club(cls, P):
        u, v, w = cls.club_local(P)
        r = np.interp(w, [-0.17, -0.15, -0.1, 0.12, 0.34, 0.52, 0.72, 0.8, 0.83], [0.02, 0.034, 0.026, 0.028, 0.055, 0.085, 0.1, 0.085, 0.05]).astype(np.float32)
        a = np.arctan2(v, u)
        rough = 0.006 * np.sin(a * 5 + w * 9) + 0.004 * np.sin(a * 9 - w * 23)
        d = (length(u + 0.012 * np.sin(w * 6), v) - r * (1 + rough * 9)) * 0.85
        d = smax(d, np.abs(w - 0.33) - 0.5, 0.03)
        return smin(d, ell((u, v, w), (0.075, 0.03, 0.47), (0.035, 0.03, 0.04)), 0.03)  # ตาไม้

    @classmethod
    def club_paint(cls, P):
        u, v, w = cls.club_local(P)
        a = np.arctan2(v, u)
        g = np.sin(a * 11 + 2.2 * np.sin(w * 13) + w * 7)
        p = Paint(P, "#6b452a").mix("#3a2416", 0.65 * smoothstep(0.2, 0.9, g)).mix("#94683f", 0.5 * smoothstep(0.3, 0.9, -g))
        return p.mix("#c39a66", 0.6 * smoothstep(0.76, 0.81, w)).c

    @classmethod
    def iron(cls, P):
        u, v, w = cls.club_local(P)
        r = np.interp(w, [0.34, 0.52, 0.72, 0.8], [0.055, 0.085, 0.1, 0.085]).astype(np.float32)
        rho, d = length(u + 0.012 * np.sin(w * 6), v), None
        for c in (0.42, 0.69):
            e = length(np.maximum(np.abs(w - c) - 0.02, 0), np.maximum(rho - r - 0.006, 0) + np.maximum(r - 0.02 - rho, 0)) - 0.007
            d = e if d is None else np.minimum(d, e)
        for c, n, ph in ((0.555, 6, 0.0), (0.69, 6, 0.5)):
            q = np.interp(c, [0.34, 0.52, 0.72, 0.8], [0.055, 0.085, 0.1, 0.085])
            for k in range(n):
                a = (k + ph) * math.tau / n
                x, y = math.cos(a), math.sin(a)
                d = np.minimum(d, path((u, v, w), [(x * q, y * q, c), (x * (q + 0.055), y * (q + 0.055), c)], [0.021, 0.003]))
        return d

    @classmethod
    def grip(cls, P):
        u, v, w = cls.club_local(P)
        return smax(length(u + 0.012 * np.sin(w * 6), v) - 0.033 - 0.003 * np.abs(np.sin(w * 80 + np.arctan2(v, u) / 2)), np.abs(w - 0.01) - 0.12, 0.006)

    @staticmethod
    def materials():
        S.material("skin", ("#5c8071", 0.5, 0.0), tint=True, sss=0.1, grain=0.35, grain_scale=95, dirt=0.4, gloss=0.42)
        S.material("eye", ("#f0ebe4", 0.08, 0.0), tint=True, gloss=0.6, coat=0.6)
        S.material("bone", ("#e9ddb8", 0.38, 0.0), grain=0.1, dirt=0.45, coat=0.15)
        S.material("nail", ("#3b3022", 0.4, 0.0), dirt=0.4)
        S.material("scalp", ("#24100b", 0.85, 0.0), gloss=0.1)
        S.material("strand", ("#5a2414", 0.5, 0.0), gloss=0.3)
        nt = S.MATS["strand"].node_tree  # สีผม × ความสว่างตามเส้น
        at, mul = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeMix")
        at.attribute_name = "tint"
        mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
        mul.inputs[0].default_value, mul.inputs[6].default_value = 1, S.rgb("#8a3a1e")
        nt.links.new(at.outputs["Color"], mul.inputs[7])
        nt.links.new(mul.outputs[2], nt.nodes["Principled BSDF"].inputs["Base Color"])
        S.material("cloth", ("#7c1f1c", 0.82, 0.0), ("#d39a3c", 0.5, 0.35), sheen=0.15, grain=0.4, grain_scale=220, dirt=0.6)
        S.material("leather", ("#4a2c1a", 0.6, 0.0), grain=0.4, grain_scale=110, dirt=0.65)
        S.material("bronze", ("#d0963c", 0.34, 1.0), ("#7d1f1c", 0.4, 0.1), dirt=0.7, grain=0.15)
        S.material("ruby", ("#b01420", 0.12, 0.0), coat=0.9, emit=0.15)
        S.material("iron", ("#767b80", 0.42, 0.9), grain=0.25, grain_scale=130, dirt=0.6)
        S.material("wood", ("#6b452a", 0.7, 0.0), tint=True, grain=0.5, grain_scale=60, dirt=0.6)

    @classmethod
    def parts(cls, f):
        """[(ชื่อ, SDF, กล่องล่าง, กล่องบน, ช่องตาข่าย, วัสดุ, กระดูก, ตัวเลือก)]"""
        trunk = {"hips": cls.hips, "belly": cls.belly, "chest": cls.chest}
        limbs = {"upper_arm.L": cls.upper_arm, "forearm.L": cls.forearm, "thigh.L": cls.thigh, "shin.L": cls.shin, "foot.L": cls.foot}
        legs = {"hips": lambda P: cls.hips(P) - 0.02, "belly": lambda P: cls.belly(P) + 0.03, "thigh.L": lambda P: cap(P, cls.HIP, cls.KNEE, 0.12)}
        m = {"mirror": True}
        return [
            ("skin", cls.skin, (-0.7, -0.45, -0.01), (0.7, 0.4, 1.3), 0.005 * f, "skin", soft(trunk | limbs), {"paint": cls.skin_paint}),
            ("fist", lambda P: cls.fist(flip(P)), (-0.68, -0.17, 0.36), (-0.45, 0.08, 0.6), 0.003 * f, "skin", "hand.R", {"paint": cls.skin_paint}),
            ("claw_hand", cls.claw_hand, (0.44, -0.2, 0.26), (0.68, 0.1, 0.6), 0.003 * f, "skin", "hand.L", {"paint": cls.skin_paint}),
            ("claws", cls.claws, (0.44, -0.2, 0.2), (0.68, 0.1, 0.45), 0.002 * f, "nail", "hand.L", {}),
            ("toe_claws", cls.toe_claws, (0.14, -0.31, -0.01), (0.34, -0.15, 0.08), 0.002 * f, "nail", "foot.L", m),
            ("head", cls.head, (-0.24, -0.38, 0.95), (0.24, 0.24, 1.53), 0.0035 * f, "skin", "head", {"paint": cls.head_paint}),
            ("jaw", cls.jaw, (-0.24, -0.36, 1.0), (0.24, 0.1, 1.2), 0.0035 * f, "skin", "jaw", {"paint": cls.head_paint}),
            ("ear", cls.ear, (0.1, -0.12, 1.16), (0.33, 0.12, 1.45), 0.003 * f, "skin", "head", m | {"paint": cls.head_paint}),
            ("lids", cls.lids, *eyebox(cls.EYE, cls.R), 0.002 * f, "skin", "head", {"paint": cls.head_paint}),
            ("eyes", cls.eyes, *eyebox(cls.EYE, cls.R), 0.0017 * f, "eye", "head", {"paint": cls.eye_paint}),
            ("tusks", cls.tusks, (-0.14, -0.32, 1.1), (0.14, -0.2, 1.29), 0.0022 * f, "bone", "jaw", {}),
            ("upper_teeth", cls.upper_teeth, (-0.12, -0.28, 1.13), (0.12, -0.19, 1.22), 0.002 * f, "bone", "head", {}),
            ("hair_cap", cls.hair_cap, (-0.22, -0.25, 1.15), (0.22, 0.18, 1.54), 0.005 * f, "scalp", "head", {}),
            ("brows", cls.brows, (-0.21, -0.31, 1.34), (0.21, -0.12, 1.49), 0.0025 * f, "scalp", "head", {}),
            ("cloth", cls.cloth, (-0.42, -0.4, 0.28), (0.42, 0.34, 0.64), 0.0045 * f, "cloth", soft(legs, 0.03), {"mask": cls.cloth_mask}),
            ("panel", cls.panel, (-0.11, -0.34, 0.18), (0.11, -0.1, 0.48), 0.003 * f, "cloth", "front", {"mask": cls.panel_mask}),
            ("back_tail", cls.back_tail, (-0.08, 0.14, 0.29), (0.08, 0.35, 0.66), 0.004 * f, "cloth", "tail", {}),
            ("belt", cls.belt, (-0.36, -0.42, 0.38), (0.36, 0.34, 0.66), 0.0035 * f, "leather", soft({"hips": cls.hips, "belly": lambda P: cls.belly(P) + 0.03}), {}),
            ("buckle", cls.buckle, (-0.08, -0.38, 0.37), (0.08, -0.1, 0.54), 0.0025 * f, "bronze", {"hips": None}, {}),
            ("bronze", cls.bronze, (-0.52, -0.2, 0.05), (0.52, 0.2, 1.25), 0.003 * f, "bronze", soft({"upper_arm.L": cls.upper_arm, "shin.L": cls.shin, "head": lambda P: length(np.abs(P[0]) - 0.206, P[1], P[2] - 1.166) - 0.045}, 0.004), {}),
            ("wrap", cls.wrap, (0.4, -0.13, 0.5), (0.64, 0.12, 0.72), 0.003 * f, "leather", "forearm.L", m),
            ("collar", cls.collar, (-0.34, -0.32, 0.85), (0.34, 0.32, 1.3), 0.003 * f, "bronze", "chest", {"mask": cls.collar_mask}),
            ("crown", cls.crown, (-0.22, -0.27, 1.36), (0.22, 0.08, 1.56), 0.0025 * f, "bronze", "head", {}),
            ("jewel", cls.jewel, (-0.03, -0.24, 1.43), (0.03, -0.18, 1.49), 0.0015 * f, "ruby", "head", {}),
            ("fangs", cls.fangs, (-0.2, -0.32, 0.82), (0.2, -0.05, 1.08), 0.0022 * f, "bone", "chest", {}),
            ("club", cls.club, (-0.7, -0.92, 0.32), (-0.42, 0.16, 0.6), 0.0035 * f, "wood", "hand.R", {"paint": cls.club_paint}),
            ("iron", cls.iron, (-0.73, -0.8, 0.28), (-0.37, -0.36, 0.64), 0.0028 * f, "iron", "hand.R", {}),
            ("grip", cls.grip, (-0.6, -0.2, 0.4), (-0.5, 0.1, 0.51), 0.0025 * f, "leather", "hand.R", {}),
        ]  # fmt: skip

    @classmethod
    def strands(cls):
        return [("mane", cls.mane(), "strand", lambda P: {"mane": smoothstep(0.02, 0.2, P[1]), "head": 1 - smoothstep(0.02, 0.2, P[1])})]

    # --- ท่า ---
    @classmethod
    def apply(cls, po, p):
        po.begin()
        po.offset = Vector(p["off"])
        for b in ("hips", "chest", "head"):
            po.turn(b, *p[b])
        po.turn("jaw", max(p["jaw"] - 4, 0))
        po.turn("belly", *p["belly"])
        po.size["belly"] = p["breath"]
        po.turn("mane", p["mane"])
        po.turn("front", p["front"])
        po.turn("tail", -p["front"] * 0.6)
        for s, m, wr, pole in ((".L", 1, p["hl"], p["el"]), (".R", -1, p["hr"], p["er"])):
            f = Vector((m, 1, 1))
            up, lo = S.two_bone(po.head("upper_arm" + s), wr, (cls.ELBOW - cls.SHOULDER).length, (cls.WRIST - cls.ELBOW).length, pole)
            po.aim("upper_arm" + s, up, pole, (cls.ELBOW - cls.SHOULDER) * f, BACK)
            rest = (cls.WRIST - cls.ELBOW) * f
            if s == ".R":
                club = Vector(p["club"]).normalized()
                po.aim("forearm.R", lo, club, rest, FWD)
                po.aim("hand.R", club, lo, FWD, rest)
            else:
                po.aim("forearm.L", lo, p["palm"], rest, FWD)
                po.turn("hand.L", *p["wl"])
        for s, m, ank, rot in ((".L", 1, p["fl"], p["pl"]), (".R", -1, p["fr"], p["pr"])):
            yaw = math.radians(rot[1])
            knee = Vector((math.sin(yaw) + 0.25 * m, -math.cos(yaw), 0)) if p["lie"] < 0.5 else Vector((0.4 * m, -0.4, 1))
            f = Vector((m, 1, 1))
            up, lo = S.two_bone(po.head("thigh" + s), ank, (cls.KNEE - cls.HIP).length, (cls.ANKLE - cls.KNEE).length, knee)
            po.aim("thigh" + s, up, knee, (cls.KNEE - cls.HIP) * f, FWD)
            po.aim("shin" + s, lo, knee, (cls.ANKLE - cls.KNEE) * f, FWD)
            po.G["foot" + s] = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(math.radians(rot[0]), 3, "X")


# ท่าตั้งหลัก: ย่อเข่า หลังค่อม กระบองพาดเฉียงข้างตัว
K_GUARD = {
    "off": (0, 0, -0.035), "hips": (6, 0, -8), "chest": (10, 0, -4), "head": (-24, 0, 10), "jaw": 5.0, "belly": (0, 0, 0), "breath": 1.0, "mane": 0.0, "front": -8.0, "lie": 0.0,
    "hr": (-0.52, -0.2, 0.72), "er": (-0.8, 0.6, -0.1), "club": (-0.5, -0.36, 0.8), "hl": (0.55, -0.16, 0.6), "el": (0.8, 0.6, -0.1), "palm": (-0.3, -1, 0), "wl": (0, 0, 0),
    "fl": (0.235, -0.09, 0.085), "fr": (-0.235, 0.08, 0.085), "pl": (0, 10), "pr": (0, -22),
}  # fmt: skip
K_WIND = dict(K_GUARD, off=(-0.02, 0.07, -0.02), hips=(-8, 0, -20), chest=(-20, 0, -16), head=(8, 0, 22), jaw=16.0, belly=(-6, 0, 0), mane=12.0, front=10.0,
              hr=(-0.24, 0.02, 1.5), er=(-1, 0.1, 0.1), club=(0.1, 0.8, 0.45), hl=(0.42, -0.36, 1.0), wl=(-20, 0, 0), fl=(0.24, -0.2, 0.1), pl=(-12, 8))  # fmt: skip
K_HIT = dict(K_GUARD, off=(0.02, -0.16, -0.11), hips=(24, 0, 10), chest=(30, 0, 12), head=(-40, 0, -14), jaw=22.0, belly=(10, 0, 0), mane=-22.0, front=-26.0,
             hr=(-0.1, -0.62, 0.52), er=(-1, 0.2, 0.3), club=(0.12, -0.93, -0.33), hl=(0.5, 0.02, 0.66), wl=(16, 0, 0), fl=(0.24, -0.3, 0.085), fr=(-0.235, 0.14, 0.11), pr=(22, -22))  # fmt: skip
K_REST = dict(
    K_HIT, off=(0.02, -0.13, -0.09), hips=(20, 0, 8), chest=(26, 0, 8), head=(-20, 0, -8), jaw=10.0, belly=(-5, 0, 0), mane=8.0, front=-8.0, hr=(-0.14, -0.56, 0.54), club=(0.06, -0.94, -0.28)
)
K_HURT = dict(K_GUARD, off=(0.03, 0.1, -0.03), hips=(-10, 0, -14), chest=(-16, 0, -12), head=(-20, 6, 16), jaw=24.0, belly=(9, 0, 0), mane=-20.0, front=16.0,
              hr=(-0.6, 0.0, 0.66), club=(-0.5, -0.5, 0.5), hl=(0.6, -0.08, 0.84), wl=(-25, 0, 0), fl=(0.235, -0.13, 0.1), pl=(-14, 10))  # fmt: skip
K_KNEEL = dict(K_HURT, off=(0.0, 0.05, -0.2), hips=(-4, 0, -4), chest=(12, 0, 0), head=(20, 0, 6), jaw=12.0, belly=(4, 0, 0), hr=(-0.62, -0.06, 0.36), club=(-0.55, -0.8, -0.1), hl=(0.56, -0.12, 0.42),
               fl=(0.26, -0.14, 0.085), fr=(-0.26, 0.06, 0.085), pl=(0, 24), pr=(0, -30))  # fmt: skip
K_DOWN = dict(K_GUARD, off=(0, 0.12, -0.31), hips=(-84, 0, 0), chest=(-2, 0, 0), head=(4, 0, 24), jaw=20.0, belly=(5, 0, 0), mane=4.0, front=6.0, lie=1.0,
              hr=(-0.62, 0.46, 0.1), er=(-0.6, 0, 1), club=(-0.75, -0.66, -0.02), hl=(0.66, 0.5, 0.1), el=(0.6, 0, 1), palm=(0.2, 0, 1), wl=(0, 0, 0),
              fl=(0.3, -0.24, 0.12), fr=(-0.31, -0.2, 0.11), pl=(-62, 28), pr=(-66, -34))  # fmt: skip


def k_idle(i):
    s = math.sin(i / 6 * math.tau)
    c = math.cos(i / 6 * math.tau)
    g = K_GUARD
    return dict(g, off=(0, 0, -0.035 + 0.007 * s), chest=(10 - 2 * s, 0, -4), head=(-24 + 1.5 * c, 0, 10), breath=1 + 0.028 * s, jaw=5 + 2 * s, front=-8 + 2 * c, mane=2 * c,
                hr=(-0.52, -0.2, 0.72 + 0.012 * s), hl=(0.55, -0.16, 0.6 + 0.014 * s), club=(-0.5, -0.36 + 0.02 * c, 0.8))  # fmt: skip


def k_walk(i):
    """เดินโยกตัว ท้องเด้งตามก้าว"""
    t = i / 8
    s, c, c2 = math.sin(t * math.tau), math.cos(t * math.tau), math.cos(2 * t * math.tau)
    fl, al = step(t, 0.2, 0.17, 0.09, 0.085)
    fr, ar = step(t + 0.5, -0.2, 0.17, 0.09, 0.085)
    return dict(K_GUARD, off=(0.035 * s, 0, -0.04 - 0.018 * c2), hips=(8, 6 * s, -12 * c), chest=(10, -7 * s, 16 * c), head=(-25 + 2 * c2, 3 * s, -4 * c), belly=(5 * math.cos(2 * t * math.tau - 1.2), 0, 0), jaw=5.0,
                mane=7 * math.cos(2 * t * math.tau - 1), front=-12 + 12 * math.cos(2 * t * math.tau - 0.6),
                hr=(-0.5, -0.2 - 0.09 * c, 0.76 + 0.02 * c2), club=(-0.48, -0.32 - 0.12 * c, 0.82), hl=(0.52, -0.1 + 0.17 * c, 0.62 + 0.03 * abs(c)), wl=(-10 * c, 0, 0),
                fl=fl, fr=fr, pl=(al, 10), pr=(ar, -10))  # fmt: skip


def k_atk(i):  # 15 เฟรม/วินาที: 3 = ง้างสุด, 4 = กระบองถึงพื้นพร้อมดาเมจ (260 ms)
    return keyed(i, [(0, K_GUARD), (2.2, K_WIND), (4, K_HIT, 2.2), (6, K_REST), (10, K_GUARD)])


def k_die(i):
    return keyed(i, [(0, K_HURT), (1.8, K_KNEEL), (5, K_DOWN, 1.2), (7, K_DOWN)])


def k_hit(i):
    return mix(K_GUARD, K_HURT, at_frame(i, (0.8, 1.0, 0.4)))


Kumbhan.ANIMS = [("idle", 6, 5, k_idle), ("walk", 8, 2, k_walk), ("atk", 10, 2, k_atk), ("die", 7, 3, k_die), ("hit", 3, 2, k_hit)]


# ---------- ลูกนาค: งูเทพตัวน้อย หงอนเปลว ครีบหู แม่เบี้ย ขดตัวชูคอ ----------
class Naga:
    """ปั้นตัวตรงตามแกน +Y (คออยู่ที่ y = 0 หางไปทาง +Y หลังหันขึ้น) แล้วให้กระดูกสันหลัง N ท่อนวิ่งตามเส้นของแต่ละท่า"""
    FLOW: ClassVar = {"crest": ((0, 0.13, 0.22), 0.1, 14)}

    N, H = 26, 0.11  # จำนวนท่อน ความยาวต่อท่อน
    EYE, R, LID, GAZE = (0.082, -0.19, 0.05), 0.058, (0.42, 0.3, 0.1), Vector((0.66, -0.74, 0.1)).normalized()
    BONES: ClassVar = {"s0": ((0, 0, 0), (0, 0.11, 0), None)}
    for _i in range(1, N):
        BONES[f"s{_i}"] = ((0, _i * 0.11, 0), (0, (_i + 1) * 0.11, 0), f"s{_i - 1}")
    BONES |= {"head": ((0, 0, 0), (0, -0.3, 0.02), "s0"), "jaw": ((0, -0.08, -0.03), (0, -0.3, -0.05), "head"), "crest": ((0, -0.1, 0.1), (0, 0.03, 0.32), "head")}

    # --- รูปทรง ---
    @staticmethod
    def girth(y):
        """ครึ่งกว้าง ครึ่งหนา ของลำตัวที่ระยะ y จากคอ"""
        at = [-0.1, 0, 0.1, 0.22, 0.34, 0.46, 0.9, 1.5, 2.1, 2.5, 2.75, 2.86]
        return np.interp(y, at, [0.07, 0.075, 0.115, 0.155, 0.125, 0.09, 0.104, 0.1, 0.072, 0.044, 0.024, 0.012]), np.interp(
            y, at, [0.066, 0.068, 0.062, 0.058, 0.066, 0.082, 0.098, 0.094, 0.066, 0.04, 0.022, 0.012]
        )

    @classmethod
    def body(cls, P):
        x, y, z = P
        w, h = cls.girth(y)
        d = (length(x / w, z / h) - 1) * np.minimum(w, h)
        a = np.arctan2(x, z)
        back = smoothstep(2.1, 1.7, np.abs(a))
        d = d - 0.0035 * back * np.abs(np.sin(a * 7 + y * 62) * np.sin(a * 7 - y * 62)) ** 0.6  # เกล็ดข้าวหลามตัด
        d = d - 0.005 * (1 - back) * np.abs(np.sin(y * 52)) ** 0.5  # แผ่นท้อง
        return smax(smax(d, -0.08 - y, 0.02), y - 2.87, 0.01)

    @classmethod
    def head(cls, P):
        x, y, z = P
        X = (np.abs(x), y, z)
        d = smin(ell(P, (0, -0.11, 0.035), (0.122, 0.145, 0.1)), ell(P, (0, -0.255, 0.008), (0.082, 0.105, 0.056)), 0.05)
        d = smin(d, ell(X, (0.082, -0.11, -0.012), (0.06, 0.09, 0.05)), 0.04)  # แก้ม
        d = smin(d, cap(P, (0, 0.06, 0), (0, -0.08, 0.0), 0.062, 0.075), 0.05)
        d = smin(d, path(X, *curve([(0.03, -0.285, 0.055), (0.07, -0.25, 0.093), (0.115, -0.185, 0.104), (0.135, -0.11, 0.098)], [0.014, 0.022, 0.022, 0.006])), 0.022)  # สันคิ้ว
        d = smax(d, -(eyeball(P, cls.EYE, cls.R) - 0.003), 0.01)
        d = smin(d, ell(X, (0.028, -0.345, 0.028), (0.024, 0.024, 0.02)), 0.014)
        d = smax(d, -ell(X, (0.032, -0.366, 0.034), (0.01, 0.014, 0.009)), 0.005)
        d = d - 0.0035 * np.abs(np.sin(x * 78 + y * 60) * np.sin(x * 78 - y * 60)) ** 0.6 * smoothstep(-0.29, -0.2, y) * smoothstep(0.0, 0.04, z)  # เกล็ดหัว
        return smax(d, -np.maximum(z + 0.03 - 0.12 * np.maximum(0, -y - 0.2), y + 0.085), 0.008)

    @staticmethod
    def jaw(P):
        d = smin(ell(P, (0, -0.2, -0.05), (0.082, 0.14, 0.038)), ell(P, (0, -0.09, -0.04), (0.095, 0.07, 0.04)), 0.03)
        return smax(d, P[2] + 0.034 - 0.12 * np.maximum(0, -P[1] - 0.2), 0.008)

    @classmethod
    def skin_paint(cls, P):
        x, y, z = P
        w, h = cls.girth(y)
        a = np.abs(np.arctan2(x / w, z / h))  # 0 = กลางหลัง, π = กลางท้อง
        p = Paint(P, "#2a9a92")
        p.mix("#74bfa0", 0.55 * smoothstep(1.0, 1.9, a))
        p.mix("#0d5f78", 0.85 * smoothstep(0.95, 0.35, a))
        band = np.sin(y * math.tau / 0.24) + 0.7 * np.cos(a * 2.2)
        p.mix("#1b7d80", 0.45 * smoothstep(0.1, 0.8, blotch(P, 15, 1)))
        p.mix("#0b4a66", 0.75 * smoothstep(0.75, 1.1, band) * smoothstep(0.4, 0.5, y) * smoothstep(2.0, 1.7, a))
        p.mix("#f2c65a", 0.8 * smoothstep(0.62, 0.75, band) * smoothstep(0.95, 0.8, band) * smoothstep(0.4, 0.5, y) * smoothstep(1.9, 1.6, a))
        scale = np.abs(np.sin(np.arctan2(x, z) * 7 + y * 62) * np.sin(np.arctan2(x, z) * 7 - y * 62)) ** 0.6
        p.mix("#0a4450", 0.35 * smoothstep(0.3, 0.05, scale) * smoothstep(2.1, 1.8, a))
        belly = smoothstep(1.95, 2.2, a)
        p.mix("#f4e2ae", 0.95 * belly).mix("#c98f52", 0.5 * belly * smoothstep(0.35, 0.08, np.abs(np.sin(y * 52))))
        hood = smoothstep(0.06, 0.14, y) * smoothstep(0.4, 0.3, y)
        p.mix("#e0563a", 0.85 * hood * smoothstep(0.75, 0.93, np.abs(x) / w))
        ring = np.abs(length(np.abs(x) - 0.062, (y - 0.22) * 0.8) - 0.03)
        p.mix("#f7cf66", hood * smoothstep(0.013, 0.008, ring) * (z > 0))
        return p.c

    @classmethod
    def head_paint(cls, P):
        x, y, z = P
        X = np.abs(x)
        p = Paint(P, "#2f9f95")
        p.mix("#0d5f78", 0.8 * smoothstep(0.05, 0.12, z + 0.02 * blotch(P, 30)))
        p.mix("#7cc5a6", 0.6 * smoothstep(0.03, -0.01, z))
        p.mix("#1b7d80", 0.45 * smoothstep(0.1, 0.8, blotch(P, 26, 2)))
        p.mix("#f4e2ae", 0.95 * smoothstep(-0.018, -0.032, z))
        p.mix("#f2c65a", 0.75 * smoothstep(0.022, 0.008, length(X - 0.095, y + 0.2, z - 0.1) - 0.012))
        lashes(p, P, cls.EYE, cls.R, *cls.LID)
        p.mix("#f08a5c", 0.5 * spot(P, (0.115, -0.12, -0.005), 0.035))  # แก้มแดง
        return p.mix("#4a1420", smoothstep(-0.026, -0.031, z) * smoothstep(-0.09, -0.11, y) * smoothstep(0.0, 0.012, -(cls.head(P) + ell(P, (0, -0.2, -0.03), (0.075, 0.14, 0.03))))).c

    @classmethod
    def eyes(cls, P):
        return eyeball(P, cls.EYE, cls.R)

    @classmethod
    def eye_paint(cls, P):
        return gaze(P, cls.EYE, cls.R, cls.GAZE, ("#5a1e08", "#e08a1c", "#ffd873"), slit=True)

    @classmethod
    def lids(cls, P):
        return eyelid(P, cls.EYE, cls.R, *cls.LID)

    @staticmethod
    def fangs(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = path(X, *curve([(0.043, -0.315, -0.012), (0.046, -0.325, -0.045), (0.044, -0.312, -0.078)], [0.0125, 0.01, 0.0015]))
        return np.minimum(d, path(X, [(0.066, -0.26, -0.015), (0.066, -0.262, -0.046)], [0.008, 0.0015]))

    @staticmethod
    def tongue(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = path(P, *curve([(0, -0.2, -0.036), (0, -0.32, -0.026), (0, -0.4, -0.046)], [0.014, 0.011, 0.009]))
        return smin(d, path(X, [(0, -0.395, -0.045), (0.018, -0.43, -0.052), (0.03, -0.46, -0.044)], [0.008, 0.006, 0.002]), 0.006)

    @staticmethod
    def blade(P, y, z, w, h, lean, thick=0.021):
        """กลีบเปลวเอนไปข้างหลัง"""
        v = P[2] - z
        u = P[1] - y - lean * v - 0.014 * np.sin(v * 26)
        return smax(S.ogive(u, v, w, h), np.abs(P[0]) - thick * np.clip(1.15 - v / h, 0.25, 1), 0.006)

    @classmethod
    def crest(cls, P):
        d = smin(cls.blade(P, -0.105, 0.085, 0.055, 0.29, 0.42), cls.blade(P, -0.18, 0.085, 0.036, 0.15, 0.25), 0.012)
        return smin(d, cls.blade(P, -0.03, 0.07, 0.045, 0.2, 0.75), 0.012)

    @staticmethod
    def ear(P):
        d = None
        for tip, bend in (((0.27, 0.05, 0.17), (0.2, -0.03, 0.09)), ((0.285, 0.08, 0.07), (0.2, -0.01, 0.045)), ((0.23, 0.09, -0.02), (0.17, 0.01, 0.005))):
            e = path(P, *curve([(0.095, -0.065, 0.02), bend, tip], [0.03, 0.02, 0.003]))
            d = e if d is None else smin(d, e, 0.028)
        return d

    @classmethod
    def ridge(cls, P):
        """ครีบเปลวตลอดแนวหลัง เล็กลงไปหาหาง"""
        gap = 0.1
        y0 = np.round(P[1] / gap) * gap
        _, top = cls.girth(y0)
        k = np.interp(y0, [0.0, 0.1, 0.5, 1.5, 2.5, 2.8], [0.6, 0.8, 1.0, 1.0, 0.6, 0.4])
        v = P[2] - top + 0.014
        u = P[1] - y0 - 0.65 * v
        d = smax(S.ogive(u / k, v / k, 0.045, 0.085) * k, np.abs(P[0]) - 0.0095, 0.006)
        return smax(smax(d, 0.05 - P[1], 0.004), P[1] - 2.68, 0.004)

    @classmethod
    def tail_fin(cls, P):
        """ปลายหางเป็นเปลวกนก"""
        d = path(P, *curve([(0, 2.72, 0.0), (0, 2.86, 0.015), (0, 3.0, 0.0), (0, 3.12, 0.05)], [0.022, 0.05, 0.034, 0.003]))
        d = smin(d, path(P, *curve([(0, 2.8, 0.02), (0, 2.9, 0.09), (0, 3.0, 0.13)], [0.02, 0.022, 0.003])), 0.02)
        d = smin(d, path(P, *curve([(0, 2.8, -0.02), (0, 2.88, -0.065), (0, 2.96, -0.085)], [0.018, 0.018, 0.003])), 0.02)
        return smax(d, np.abs(P[0]) - 0.016, 0.01)

    @staticmethod
    def flame_paint(axis, lo, hi):
        def paint(P):
            k = axis(P)
            return Paint(P, "#b8322c").mix("#ef7a35", smoothstep(lo, (lo + hi) / 2, k)).mix("#ffd76a", smoothstep((lo + hi) / 2, hi, k)).c

        return paint

    @classmethod
    def collar(cls, P):
        """ปลอกคอทองใต้แม่เบี้ย"""
        w, h = cls.girth(P[1])
        d = (length(P[0] / w, P[2] / h) - 1) * np.minimum(w, h)
        ring = length(np.maximum(np.abs(P[1] - 0.47) - 0.017, 0), d - 0.007) - 0.011
        return np.minimum(ring, np.minimum(length(P[1] - 0.447, d - 0.014), length(P[1] - 0.493, d - 0.014)) - 0.009)

    @staticmethod
    def gem(P):
        return ell(P, (0, 0.47, -0.103), (0.024, 0.03, 0.02))

    @staticmethod
    def materials():
        S.material("skin", ("#22a8a2", 0.48, 0.0), tint=True, sss=0.06, grain=0.3, grain_scale=110, dirt=0.6, gloss=0.42, coat=0.06)
        S.material("eye", ("#f0ebe4", 0.08, 0.0), tint=True, gloss=0.6, coat=0.6)
        S.material("bone", ("#fff4d8", 0.35, 0.0), coat=0.2)
        S.material("fin", ("#ef7a35", 0.5, 0.0), tint=True, sss=0.1, grain=0.3, grain_scale=70, dirt=0.5)
        S.material("tongue", ("#d8324a", 0.35, 0.0), coat=0.3)
        S.material("gold", ("#e2ab45", 0.3, 1.0), dirt=0.6)
        S.material("ruby", ("#c01626", 0.12, 0.0), coat=0.9, emit=0.2)

    @classmethod
    def spine(cls, P):
        """น้ำหนักตามระยะจากคอ: คาบเกี่ยวท่อนข้างเคียง ตัวจึงโค้งเรียบ"""
        y = P[1]
        e = {f"s{i}": np.exp(-(((y - (i + 0.5) * cls.H) / (0.62 * cls.H)) ** 2)) for i in range(cls.N)}
        e[f"s{cls.N - 1}"] = np.where(y > (cls.N - 0.5) * cls.H, 1.0, e[f"s{cls.N - 1}"])
        total = sum(e.values()) + 1e-12
        k = smoothstep(0.06, -0.05, y)
        out = {n: w / total * (1 - k) for n, w in e.items()}
        out["head"] = k
        return out

    @classmethod
    def parts(cls, f):
        return [
            ("body", cls.body, (-0.18, -0.1, -0.13), (0.18, 2.9, 0.13), 0.0045 * f, "skin", cls.spine, {"paint": cls.skin_paint}),
            ("head", cls.head, (-0.17, -0.4, -0.1), (0.17, 0.08, 0.17), 0.003 * f, "skin", "head", {"paint": cls.head_paint}),
            ("jaw", cls.jaw, (-0.13, -0.37, -0.11), (0.13, 0.0, 0.01), 0.003 * f, "skin", "jaw", {"paint": cls.head_paint}),
            ("eyes", cls.eyes, *eyebox(cls.EYE, cls.R), 0.0016 * f, "eye", "head", {"paint": cls.eye_paint}),
            ("lids", cls.lids, *eyebox(cls.EYE, cls.R), 0.002 * f, "skin", "head", {"paint": lambda P: lashes(Paint(P, "#23808a"), P, cls.EYE, cls.R, *cls.LID).c}),
            ("fangs", cls.fangs, (-0.09, -0.35, -0.09), (0.09, -0.23, 0.01), 0.0018 * f, "bone", "head", {}),
            ("tongue", cls.tongue, (-0.05, -0.48, -0.07), (0.05, -0.17, 0.0), 0.002 * f, "tongue", "jaw", {}),
            ("crest", cls.crest, (-0.03, -0.25, 0.05), (0.03, 0.2, 0.42), 0.003 * f, "fin", "crest", {"paint": cls.flame_paint(lambda P: P[2], 0.1, 0.33)}),
            ("ear", cls.ear, (0.05, -0.13, -0.06), (0.32, 0.14, 0.21), 0.003 * f, "fin", "head", {"mirror": True, "paint": cls.flame_paint(lambda P: np.abs(P[0]), 0.1, 0.26)}),
            ("ridge", cls.ridge, (-0.02, 0.0, -0.02), (0.02, 2.75, 0.19), 0.0035 * f, "fin", cls.spine, {"paint": cls.flame_paint(lambda P: P[2] - cls.girth(P[1])[1], -0.005, 0.055)}),
            ("tail_fin", cls.tail_fin, (-0.03, 2.68, -0.11), (0.03, 3.15, 0.16), 0.0035 * f, "fin", f"s{cls.N - 1}", {"paint": cls.flame_paint(lambda P: P[1], 2.75, 3.05)}),
            ("collar", cls.collar, (-0.14, 0.42, -0.13), (0.14, 0.52, 0.13), 0.003 * f, "gold", "s4", {}),
            ("gem", cls.gem, (-0.04, 0.42, -0.14), (0.04, 0.52, -0.07), 0.0018 * f, "ruby", "s4", {}),
        ]  # fmt: skip

    @staticmethod
    def strands():
        return []

    # --- ท่า: เส้นกลางตัว → กระดูก ---
    @classmethod
    def line(cls, p):
        """จุดต่อกระดูก N+1 จุด จากคอไปหาง ห่างเท่ากันตามเส้น + น้ำหนักว่าอยู่ช่วงคอแค่ไหน"""
        pts = [p[k] for k in ("n0", "n1", "n2", "n3")]
        r, cx, cy = p["r"], p["c"][0], p["c"][1]
        t = np.linspace(0, 1, 400)
        if p["wave"]:  # เลื้อย: ลำตัวตามรอยคลื่นเดิมบนพื้น
            y = pts[-1][1] + 0.12 + 1.9 * t
            low = np.stack((0.2 * np.minimum(1, t * 4) * np.sin((y / 0.5 - p["ph"]) * math.tau) * (1 - 0.35 * t), y, np.full_like(y, 0.1) - 0.05 * t), -1)
        else:
            a = t * 4.2 * math.pi
            rad = r + p["g"] * a / math.tau
            ang = math.pi - a
            low = np.stack((cx + rad * np.cos(ang), cy + rad * np.sin(ang) * 0.94, 0.092 + p["rise"] * np.exp(-a / 1.5)), -1)
        top = np.array(curve([*pts, tuple(low[0])], [1] * 5, 24)[0])
        q = np.concatenate((top, low[1:]))
        for _ in range(60):  # ลบมุมตรงรอยต่อคอกับขด
            q[1:-1] += 0.5 * ((q[:-2] + q[2:]) / 2 - q[1:-1])
        s = np.concatenate(([0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))))
        want = np.arange(cls.N + 1) * cls.H
        out = np.stack([np.interp(want, s, q[:, i]) for i in range(3)], -1)
        k = np.clip((want - 2.0) / 0.86, 0, 1)
        out[:, 2] = np.maximum(out[:, 2], 0.0) + p["tip"] * k**2 - 0.055 * k * (1 - k)  # ปลายหางกระดก
        out[:, 0] += p["wag"] * k**2
        return [Vector(v) for v in out], np.clip(1 - want / max(s[len(top) - 1], 0.1), 0, 1)

    @classmethod
    def apply(cls, po, p):
        po.begin()
        q, neck = cls.line(p)
        po.offset = q[0]
        for i in range(cls.N):
            d = (q[i + 1] - q[i]).normalized()
            z = max(0.0, -d.z)  # ชูขึ้นแค่ไหน: หลังหันจากฟ้าไปข้างหลัง
            up = UP * (1 - z) + BACK * z
            roll = Matrix.Rotation(math.radians(p["roll"] * neck[i] ** 0.6), 3, d)
            po.aim(f"s{i}", d, roll @ (up - d * up.dot(d)), BACK, UP)
        look = Vector(p["look"]).normalized()
        po.aim("head", look, Matrix.Rotation(math.radians(p["tilt"]), 3, look) @ UP, FWD, UP)
        po.turn("jaw", p["jaw"])
        po.turn("crest", p["crest"])


N_GUARD = {
    "n0": (0.0, -0.17, 0.83), "n1": (0.0, -0.05, 0.78), "n2": (0.0, 0.03, 0.6), "n3": (-0.02, -0.05, 0.36), "c": (0.09, 0.06), "r": 0.15, "g": 0.2, "rise": 0.1, "tip": 0.16, "wag": 0.0,
    "look": (0.0, -1.0, -0.14), "tilt": 0.0, "roll": 0.0, "jaw": 4.0, "crest": 0.0, "wave": 0.0, "ph": 0.0,
}  # fmt: skip
N_WIND = dict(N_GUARD, n0=(0.03, 0.12, 0.93), n1=(0.02, 0.2, 0.8), n2=(0.0, 0.17, 0.58), n3=(-0.02, 0.02, 0.36), look=(0.0, -1.0, 0.05), jaw=20.0, crest=-12.0, tip=0.26, wag=0.05, g=0.17)
N_HIT = dict(N_GUARD, n0=(0.0, -0.74, 0.4), n1=(0.0, -0.6, 0.42), n2=(0.0, -0.36, 0.46), n3=(-0.02, -0.14, 0.32), look=(0.0, -1.0, -0.12), jaw=42.0, crest=22.0, tip=0.08, g=0.22, rise=0.06)
N_REST = dict(N_HIT, n0=(0.0, -0.6, 0.42), n1=(0.0, -0.48, 0.45), n2=(0.0, -0.27, 0.48), jaw=8.0, crest=-6.0)
N_HURT = dict(N_GUARD, n0=(0.14, 0.06, 0.78), n1=(0.1, 0.14, 0.68), n2=(0.03, 0.12, 0.52), n3=(-0.03, 0.0, 0.34), look=(0.35, -1.0, 0.3), tilt=22.0, jaw=30.0, crest=16.0, tip=0.3, wag=-0.08)
N_SINK = dict(
    N_GUARD, n0=(0.16, -0.34, 0.42), n1=(0.1, -0.24, 0.46), n2=(0.0, -0.12, 0.42), n3=(-0.03, -0.06, 0.28), look=(0.4, -1.0, -0.5), tilt=18.0, roll=25.0, jaw=18.0, crest=12.0, tip=0.05, g=0.23
)
N_DOWN = dict(N_GUARD, n0=(0.28, -0.55, 0.135), n1=(0.16, -0.54, 0.105), n2=(-0.03, -0.42, 0.085), n3=(-0.1, -0.24, 0.09), c=(0.09, 0.08), r=0.18, g=0.24, rise=0.0, tip=0.0,
              look=(1.0, -0.45, -0.03), tilt=62.0, roll=95.0, jaw=26.0, crest=8.0)  # fmt: skip


def n_idle(i):
    s, c = math.sin(i / 6 * math.tau), math.cos(i / 6 * math.tau)
    return dict(
        N_GUARD,
        n0=(0.035 * s, -0.17, 0.83 + 0.012 * c),
        n1=(0.03 * s, -0.05, 0.78 + 0.01 * c),
        n2=(-0.012 * s, 0.03, 0.6),
        look=(0.05 * s, -1.0, -0.14),
        tilt=-4 * s,
        crest=4 * c,
        wag=0.07 * c,
        tip=0.16 + 0.03 * s,
    )


def n_walk(i):
    """เลื้อย: คลื่นวิ่งไปหางหนึ่งลูกต่อรอบ หัวนิ่งกว่าตัว"""
    t = i / 8
    s = math.sin(t * math.tau)
    return dict(
        N_GUARD,
        n0=(0.03 * s, -0.62, 0.62),
        n1=(0.025 * s, -0.51, 0.6),
        n2=(-0.02 * s, -0.4, 0.45),
        n3=(-0.05 * s, -0.36, 0.25),
        look=(0.04 * s, -1.0, -0.12),
        tilt=-3 * s,
        wave=1.0,
        ph=t,
        tip=0.05,
        crest=5 * math.cos(2 * t * math.tau),
    )


def n_atk(i):  # จังหวะเดียวกับกุมภัณฑ์: 3 = ง้างสุด, 4 = ฉกถึงตัวพร้อมดาเมจ (260 ms)
    return keyed(i, [(0, N_GUARD), (2.4, N_WIND), (4, N_HIT, 2.2), (5.5, N_REST), (10, N_GUARD)])


def n_die(i):
    return keyed(i, [(0, N_HURT), (2, N_SINK), (5, N_DOWN, 1.3), (7, N_DOWN)])


def n_hit(i):
    return mix(N_GUARD, N_HURT, at_frame(i, (0.8, 1.0, 0.4)))


Naga.ANIMS = [("idle", 6, 5, n_idle), ("walk", 8, 2, n_walk), ("atk", 10, 2, n_atk), ("die", 7, 3, n_die), ("hit", 3, 2, n_hit)]


# ---------- เปรต: สูงโย่ง ผอมซี่โครงบาน พุงป่อง มือเท่าใบลาน ปากเท่ารูเข็ม ----------
class Pret:
    FLOW: ClassVar = {"hair": ((0, 0.06, -0.42), 0.07, 22)}
    SHOULDER, ELBOW, WRIST = Vector((0.2, 0.03, 1.62)), Vector((0.3, 0.06, 1.2)), Vector((0.345, -0.03, 0.79))
    HIP, KNEE, ANKLE = Vector((0.1, 0.03, 1.04)), Vector((0.13, -0.02, 0.57)), Vector((0.135, 0.03, 0.1))
    PALM = Vector((0.355, -0.04, 0.59))
    NECK, BIG = (0, -0.01, 1.93), 1.36  # หัวปั้นขนาดจริงแล้วขยายรอบจุดนี้
    EYE, R, LID = (0.05, -0.15, 2.075), 0.039, (0.3, -0.35, 0.1)
    BONES: ClassVar = {
        "hips": ((0, 0.03, 1.06), (0, 0.04, 1.25), None),
        "chest": ((0, 0.05, 1.3), (0, 0.04, 1.62), "hips"),
        "neck": ((0, 0.04, 1.66), (0, -0.01, 1.92), "chest"),
        "head": ((0, -0.01, 1.94), (0, -0.05, 2.32), "neck"),
        "hair": ((0, 0.1, 2.12), (0, 0.16, 1.7), "head"),
        "bowl": ((0.2, -0.1, 1.08), (0.24, -0.12, 0.88), "hips"),
    }
    for _s, _f in ((".L", Vector((1, 1, 1))), (".R", Vector((-1, 1, 1)))):
        BONES |= {
            "upper_arm" + _s: (tuple(SHOULDER * _f), tuple(ELBOW * _f), "chest"),
            "forearm" + _s: (tuple(ELBOW * _f), tuple(WRIST * _f), "upper_arm" + _s),
            "hand" + _s: (tuple(WRIST * _f), tuple(PALM * _f), "forearm" + _s),
            "fingers" + _s: (tuple(PALM * _f), tuple(Vector((0.355, -0.04, 0.33)) * _f), "hand" + _s),
            "thigh" + _s: (tuple(HIP * _f), tuple(KNEE * _f), "hips"),
            "shin" + _s: (tuple(KNEE * _f), tuple(ANKLE * _f), "thigh" + _s),
            "foot" + _s: (tuple(ANKLE * _f), tuple(Vector((0.15, -0.2, 0.03)) * _f), "shin" + _s),
        }

    # --- ลำตัวและแขนขา ---
    @staticmethod
    def hips(P):
        return smin(ell(P, (0, 0.035, 1.07), (0.14, 0.1, 0.11)), ell(P, (0, -0.055, 1.19), (0.165, 0.175, 0.14)), 0.05)  # พุงป่อง

    @staticmethod
    def chest(P):
        x, y, z = P
        X = (np.abs(x), y, z)
        d = smin(ell(P, (0, 0.04, 1.5), (0.18, 0.13, 0.2)), cap(P, (0, 0.06, 1.24), (0, 0.06, 1.4), 0.085, 0.1), 0.04)
        rib = np.sin((z + 0.32 * X[0] + 0.12 * (y + 0.1)) * math.tau / 0.056)
        zone = smoothstep(1.3, 1.36, z) * smoothstep(1.6, 1.55, z) * smoothstep(0.012, 0.045, X[0])
        d = d - 0.0085 * rib * zone
        d = smin(d, cap(X, (0.03, 0.05, 1.63), (0.2, 0.035, 1.625), 0.055, 0.056), 0.045)
        d = smin(d, path(X, [(0.018, -0.07, 1.6), (0.09, -0.075, 1.635), (0.185, -0.02, 1.665)], [0.015, 0.014, 0.016]), 0.016)  # ไหปลาร้า
        return d - 0.013 * np.exp(-((x / 0.017) ** 2)) * np.abs(np.cos(z * math.pi / 0.062)) * smoothstep(0.06, 0.1, y)  # ข้อกระดูกสันหลัง

    @staticmethod
    def neck(P):
        d = cap(P, (0, 0.045, 1.62), (0, -0.01, 1.98), 0.058, 0.05)
        X = (np.abs(P[0]), P[1], P[2])
        d = smin(d, cap(X, (0.02, -0.06, 1.61), (0.045, -0.02, 1.95), 0.012, 0.014), 0.014)  # เอ็นคอ
        return smin(d, ell(P, (0, -0.062, 1.79), (0.018, 0.02, 0.026)), 0.014)

    @classmethod
    def upper_arm(cls, P):
        return smin(cap(P, cls.SHOULDER, cls.ELBOW, 0.052, 0.036), ell(P, tuple(cls.ELBOW), (0.046, 0.048, 0.05)), 0.02)

    @classmethod
    def forearm(cls, P):
        return smin(cap(P, cls.ELBOW, cls.WRIST, 0.038, 0.032), ell(P, (0.318, 0.035, 1.07), (0.044, 0.046, 0.1)), 0.025)

    @classmethod
    def thigh(cls, P):
        return smin(cap(P, cls.HIP, cls.KNEE, 0.074, 0.046), ell(P, (cls.KNEE.x, cls.KNEE.y - 0.008, cls.KNEE.z), (0.056, 0.06, 0.06)), 0.02)

    @classmethod
    def shin(cls, P):
        return smin(cap(P, cls.KNEE, cls.ANKLE, 0.044, 0.036), ell(P, (0.133, 0.035, 0.42), (0.047, 0.05, 0.12)), 0.025)

    TOES = ((0.098, -0.225, 0.024), (0.134, -0.24, 0.021), (0.166, -0.23, 0.02), (0.195, -0.205, 0.018), (0.22, -0.172, 0.016))

    @classmethod
    def foot(cls, P):
        d = smin(ell(P, (0.137, 0.045, 0.045), (0.05, 0.068, 0.05)), ell(P, (0.15, -0.085, 0.04), (0.07, 0.13, 0.04)), 0.04)
        for x, y, r in cls.TOES:
            d = smin(d, cap(P, (0.15 + (x - 0.15) * 0.7, -0.12, 0.035), (x, y, r), r * 0.85, r), 0.012)
        return smax(d, 0.004 - P[2], 0.008)

    @classmethod
    def toe_nails(cls, P):
        d = None
        for x, y, r in cls.TOES:
            e = path(P, [(x, y - r * 0.4, r * 1.25), (x, y - r * 1.5, r * 1.1), (x, y - r * 2.4, r * 0.4)], [r * 0.7, r * 0.55, 0.002])
            d = e if d is None else np.minimum(d, e)
        return d

    # นิ้วเรียงตามแกน Y ฝ่ามือหันเข้าหาตัว
    FINGERS = (((0.36, -0.115, 0.6), (0.378, -0.15, 0.47), (0.362, -0.168, 0.35)), ((0.36, -0.065, 0.585), (0.382, -0.078, 0.435), (0.364, -0.086, 0.3)),
               ((0.36, -0.015, 0.585), (0.382, -0.006, 0.44), (0.364, -0.002, 0.31)), ((0.358, 0.03, 0.6), (0.376, 0.06, 0.48), (0.36, 0.076, 0.37)))  # fmt: skip
    THUMB = ((0.35, -0.1, 0.71), (0.335, -0.175, 0.62), (0.32, -0.2, 0.52))

    @classmethod
    def palm(cls, P):
        d = smin(ell(P, (0.355, -0.04, 0.66), (0.034, 0.098, 0.105)), cap(P, cls.WRIST, (0.352, -0.035, 0.7), 0.033, 0.042), 0.035)
        return smin(d, path(P, cls.THUMB, [0.028, 0.024, 0.017]), 0.018)

    @classmethod
    def fingers(cls, P):
        d = None
        for a, b, c in cls.FINGERS:
            e = smin(path(P, [a, b, c], [0.024, 0.02, 0.0155]), length(*[p - q for p, q in zip(P, b)]) - 0.0245, 0.012)
            d = e if d is None else smin(d, e, 0.006)
        return d

    @classmethod
    def hand(cls, P):
        return smin(cls.palm(P), cls.fingers(P), 0.016)

    @classmethod
    def nails(cls, P):
        d = None
        for _, b, c in (*cls.FINGERS, cls.THUMB):
            b, c = Vector(b), Vector(c)
            u = (c - b).normalized()
            e = path(P, [tuple(c - u * 0.006), tuple(c + u * 0.035 + Vector((-0.004, 0, 0))), tuple(c + u * 0.07 + Vector((-0.016, 0, 0)))], [0.0145, 0.0105, 0.002])
            d = e if d is None else np.minimum(d, e)
        return d

    @classmethod
    def skin(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = smin(cls.hips(P), cls.chest(P), 0.045)
        d = smin(d, cls.neck(P), 0.04)
        d = smin(d, smin(cls.upper_arm(X), cls.forearm(X), 0.014), 0.03)
        d = smin(d, smin(smin(cls.thigh(X), cls.shin(X), 0.014), cls.foot(X), 0.025), 0.035)
        return d + 0.012 * np.exp(-((P[0] / 0.013) ** 2) - ((P[2] - 1.185) / 0.018) ** 2) * (P[1] < 0)  # สะดือ

    @classmethod
    def skin_paint(cls, P):
        x, y, z = P
        X = np.abs(x)
        p = Paint(P, "#93899c")
        b = blotch(P, 11, 2)
        p.mix("#665b79", 0.6 * smoothstep(0.1, 0.8, b)).mix("#b3a7ac", 0.45 * smoothstep(0, 0.8, -b))
        p.mix("#5f5672", 0.7 * smoothstep(0.02, 0.15, y) * smoothstep(1.0, 1.25, z) * (X < 0.24))
        p.mix("#c2ae9f", 0.75 * smoothstep(-0.08, -0.19, y) * smoothstep(1.02, 1.1, z) * smoothstep(1.36, 1.26, z))
        rib = np.sin((z + 0.32 * X + 0.12 * (y + 0.1)) * math.tau / 0.056)
        p.mix("#5a4f6b", 0.7 * smoothstep(0.1, -0.8, rib) * smoothstep(1.3, 1.36, z) * smoothstep(1.6, 1.55, z) * smoothstep(0.012, 0.045, X) * (X < 0.19))
        for c, r in ((cls.ELBOW, 0.06), (cls.KNEE + Vector((0, -0.05, 0)), 0.07), (cls.SHOULDER + Vector((0.03, 0, 0.03)), 0.06)):
            p.mix("#8f5f6c", 0.55 * spot(P, c, r))
        dark = np.maximum(smoothstep(0.42, 0.06, z), smoothstep(1.0, 0.62, z) * smoothstep(0.25, 0.29, X))
        p.mix("#4b425f", 0.85 * dark)
        return p.mix("#8a7f9c", 0.5 * dark * smoothstep(0.2, 0.9, -b)).c

    # --- หัว ---
    @classmethod
    def big(cls, fn):
        """ปั้นหัวในพิกัดขนาดจริง แล้วขยายรอบโคนคอ"""
        return lambda P: fn(tuple((p - c) / cls.BIG + c for p, c in zip(P, cls.NECK)))

    @classmethod
    def grow(cls, fn):
        g = cls.big(fn)
        return lambda P: g(P) * cls.BIG

    @classmethod
    def at(cls, p):
        return tuple((a - c) * cls.BIG + c for a, c in zip(p, cls.NECK))

    @classmethod
    def head(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, -0.045, 2.115), (0.112, 0.138, 0.118))
        d = smin(d, ell(P, (0, -0.105, 2.01), (0.074, 0.08, 0.09)), 0.04)
        d = smin(d, ell(P, (0, -0.14, 1.94), (0.036, 0.036, 0.032)), 0.03)  # คางแหลม
        d = smin(d, cap(P, (0, -0.01, 1.93), (0, -0.03, 2.03), 0.036, 0.06), 0.04)
        d = smin(d, ell(X, (0.05, -0.122, 2.03), (0.022, 0.04, 0.022)), 0.045)  # โหนกแก้ม
        d = smax(d, -ell(X, (0.09, -0.135, 1.98), (0.022, 0.04, 0.026)), 0.035)  # แก้มตอบ
        d = smin(d, path(X, [(0.012, -0.188, 2.128), (0.05, -0.182, 2.118), (0.088, -0.135, 2.092)], [0.011, 0.013, 0.008]), 0.03)  # คิ้วตกแบบเศร้า
        d = smax(d, -(eyeball(P, cls.EYE, cls.R) - 0.002), 0.01)
        d = smin(d, path(P, [(0, -0.183, 2.09), (0, -0.2, 2.045), (0, -0.206, 2.022)], [0.01, 0.013, 0.016]), 0.012)
        d = smax(d, -ell(X, (0.008, -0.215, 2.012), (0.005, 0.012, 0.007)), 0.004)
        r = length(P[0], P[2] - 1.968)
        lip = length(r - 0.0125, P[1] + 0.172) - 0.0065
        d = smin(d, lip - 0.0022 * np.cos(np.arctan2(P[0], P[2] - 1.968) * 9), 0.014)  # ปากจู๋เท่ารูเข็ม
        return smax(d, -np.maximum(r - 0.007, P[1] + 0.13), 0.004)

    @classmethod
    def head_paint(cls, P):
        x, y, z = P
        X = np.abs(x)
        p = Paint(P, "#a097a4")
        b = blotch(P, 19, 5)
        p.mix("#6d6180", 0.6 * smoothstep(0.1, 0.8, b)).mix("#bdb0b0", 0.45 * smoothstep(0, 0.8, -b))
        p.mix("#5f5672", 0.65 * smoothstep(-0.06, 0.03, y))
        p.mix("#5a4a66", 0.55 * smoothstep(0.065, 0.042, eyeball(P, cls.EYE, 0)))
        p.mix("#6a5876", 0.7 * spot(P, (0.082, -0.13, 1.985), 0.032))
        r = length(x, z - 1.968)
        p.mix("#5a4560", 0.75 * smoothstep(0.034, 0.014, r) * (y < -0.12)).mix("#180a12", smoothstep(0.0095, 0.007, r) * (y < -0.1))
        return p.mix("#2a1d2e", smoothstep(0.009, 0.006, length(X - 0.008, z - 2.012)) * (y < -0.18)).c

    @staticmethod
    def ear(P):
        d = path(P, *curve([(0.1, -0.03, 2.05), (0.128, -0.005, 2.09), (0.165, 0.03, 2.15)], [0.02, 0.023, 0.003]))
        d = smin(d, path(P, [(0.106, -0.03, 2.05), (0.116, -0.022, 1.975)], [0.016, 0.011]), 0.014)
        return smax(d, -path(P, *curve([(0.112, -0.05, 2.06), (0.134, -0.03, 2.09), (0.156, 0.01, 2.13)], [0.012, 0.013, 0.002])), 0.005)

    @classmethod
    def eyes(cls, P):
        return eyeball(P, cls.EYE, cls.R)

    @classmethod
    def eye_paint(cls, P):
        return gaze(P, cls.EYE, cls.R, (0.05, -1, -0.08), ("#4a1c12", "#c8661e", "#ffcf6a"))

    @classmethod
    def lids(cls, P):
        """เปลือกตาบนตกไปทางหางตา"""
        return eyelid(P, cls.EYE, cls.R, *cls.LID)

    @classmethod
    def scalp(cls, P):
        d = ell(P, (0, -0.04, 2.118), (0.115, 0.14, 0.119))
        return smax(d, -(P[1] + 0.158 + 0.6 * (2.19 - P[2]) - 0.5 * np.maximum(0, 0.03 - np.abs(P[0]))) * 0.8, 0.012)

    @classmethod
    def locks(cls):
        """ผมยาวรุ่ยร่ายแสกกลาง ทิ้งตัวตามน้ำหนัก ไม่ทะลุกะโหลก คอ และบ่า"""
        g = np.random.default_rng(11)
        c0, rad = np.array(cls.at((0, -0.045, 2.115))), np.array([0.112, 0.138, 0.118]) * cls.BIG
        groups = []
        for _ in range(230):
            a, h = g.uniform(-math.pi, math.pi), g.uniform(0.0, 1.0)
            k = math.sqrt(1 - h * h)
            d = np.array([math.sin(a) * k, math.cos(a) * k, h])
            root = c0 + d * rad
            if root[1] < -0.222 - 0.02 * h or (root[1] < -0.12 and h < 0.36) or (root[1] < -0.17 and h < 0.6):
                continue
            n, m = 16, 15
            size = g.uniform(0.34, 0.74) * (0.62 if root[1] < -0.02 else 1)
            v = d * 0.12 + np.array([np.sign(root[0]) * 0.75 * smoothstep(0.06, -0.06, root[1]) + root[0] * 1.5, 0.35, 0.0])  # แสกเฉพาะด้านหน้า ท้ายทอยทิ้งตัวตรง
            v = v / np.linalg.norm(v) + g.normal(size=(n, 3)) * 0.08
            p = root + g.normal(size=(n, 3)) * 0.013
            clump = g.normal(size=3) * np.array([0.5, 0.5, 0])
            pts = [p]
            for i in range(m - 1):
                v = v * 0.62 + np.array([0, 0.02, -0.62]) + clump * 0.1 * math.sin(i * 0.9 + a * 3)
                p = p + v / np.linalg.norm(v, axis=1, keepdims=True) * size / m * g.uniform(0.9, 1.08, (n, 1))
                q = (p - c0) / (rad * 1.05)
                r = np.linalg.norm(q, axis=1, keepdims=True)
                p = np.where(r < 1, c0 + q / np.maximum(r, 1e-6) * rad * 1.05, p)
                for (x, y), w, z0 in (((0, 0.03), 0.075, 1.66), ((0, 0.045), 0.0, 0)):
                    o = p[:, :2] - np.array([x, y])
                    r = np.linalg.norm(o, axis=1, keepdims=True)
                    p[:, :2] = np.where((r < w) & (p[:, 2:] > z0), np.array([x, y]) + o / np.maximum(r, 1e-6) * w, p[:, :2])
                low = p[:, 2] < 1.7
                p[:, 1] = np.where(low & (np.abs(p[:, 0]) < 0.23) & (p[:, 1] > 0), np.maximum(p[:, 1], 0.17), p[:, 1])
                p[:, 1] = np.where(low & (np.abs(p[:, 0]) < 0.23) & (p[:, 1] <= 0), np.minimum(p[:, 1], -0.13), p[:, 1])
                pts.append(p)
            q = np.stack(pts, 1)
            q[:, 1:-1] = (q[:, :-2] + 2 * q[:, 1:-1] + q[:, 2:]) / 4
            s = np.linspace(0, 1, m)[None]
            groups.append((q, 0.0052, np.clip(0.6 + 0.8 * s + g.normal(size=(n, 1)) * 0.15, 0.3, 1.7) * np.ones((n, m))))
        return groups

    # --- ผ้าขาดและของติดตัว ---
    @staticmethod
    def skirt_at(P):
        """ผิวผ้านุ่ง (ระยะ) และมุมรอบเอว"""
        x, y, z = P
        k = np.clip(1.12 - z, 0, 0.6)
        a = np.arctan2(x, -(y - 0.02))
        fold = 0.012 * np.sin(a * 11 + 3 * np.sin(z * 7)) * smoothstep(0.02, 0.25, k)
        rx, ry = 0.158 + 0.17 * k, 0.128 + 0.13 * k
        return (length(x / rx, (y - 0.025) / ry) - 1) * np.minimum(rx, ry) - fold, a

    @classmethod
    def hem(cls, a):
        return 0.67 + 0.05 * np.sin(a * 3 + 1) + 0.045 * np.abs(np.sin(a * 6.5 + 0.6)) + 0.025 * np.sin(a * 17)

    @classmethod
    def skirt(cls, P):
        d, a = cls.skirt_at(P)
        z = P[2]
        d = smax(np.abs(d) - 0.0075, np.maximum(z - 1.1, (cls.hem(a) - z) * 0.6), 0.005)
        for t, top, w in ((0.75, 0.86, 0.11), (-0.5, 0.8, 0.09), (2.5, 0.88, 0.1), (-2.2, 0.82, 0.12)):  # รอยขาดจากชายผ้า
            d = smax(d, -((np.abs(a - t) - w * np.clip((top - z) / 0.2, 0, 1)) * 0.17), 0.004)
        return d

    @classmethod
    def skirt_mask(cls, P):
        _, a = cls.skirt_at(P)
        h = P[2] - cls.hem(a)
        return np.maximum(smoothstep(0.012, 0.006, np.abs(h - 0.07)), smoothstep(0.01, 0.005, np.abs(h - 0.1))) * 0.9

    @staticmethod
    def skirt_bones(P):
        k = 0.88 * smoothstep(1.06, 0.72, P[2])
        side = smoothstep(-0.11, 0.11, P[0])
        return {"hips": 1 - k, "thigh.L": k * side, "thigh.R": k * (1 - side)}

    @classmethod
    def rope(cls, P):
        """เชือกฟั่นสองเกลียวรัดเอว + ปมและปลายเชือก"""
        d, a = cls.skirt_at((P[0], P[1], np.minimum(P[2], 1.12)))
        h = P[2] - 1.075
        out = None
        for ph in (0, math.pi):
            t = a * 14 + ph
            e = length(d - 0.018 - 0.0095 * np.cos(t), h - 0.0095 * np.sin(t)) - 0.0125
            out = e if out is None else np.minimum(out, e)
        y = -0.125
        out = np.minimum(out, ell(P, (-0.05, y - 0.02, 1.07), (0.03, 0.024, 0.026)))
        for x, z in ((-0.075, 0.87), (-0.035, 0.91)):
            out = np.minimum(out, path(P, *curve([(-0.05, y - 0.03, 1.06), (x, y - 0.045, 0.98), (x - 0.006, y - 0.05, z)], [0.0105, 0.01, 0.015])))
        return out

    BOWL = (0.235, -0.125, 0.9)

    @classmethod
    def bowl(cls, P):
        """กะลาขอส่วนบุญ ห้อยเชือกข้างเอว"""
        q = [p - c for p, c in zip(P, cls.BOWL)]
        d = smax(np.abs(ell(q, (0, 0, 0), (0.075, 0.075, 0.07))) - 0.006, q[2] - 0.018 - 0.004 * np.sin(np.arctan2(q[0], q[1]) * 5), 0.004)
        return d

    @classmethod
    def cord(cls, P):
        x, y, z = cls.BOWL
        d = None
        for a in (0.3, 2.4, 4.5):
            e = path(P, [(x + 0.074 * math.cos(a), y + 0.074 * math.sin(a), z + 0.005), (x - 0.01, y + 0.01, 1.03), (0.17, -0.09, 1.075)], [0.0055, 0.0055, 0.0065])
            d = e if d is None else np.minimum(d, e)
        return d

    @classmethod
    def beads(cls, P):
        """ประคำกระดูกคล้องคอ"""
        if "BEADS" not in cls.__dict__:
            cls.BEADS = []
            for i in range(-6, 7):
                x = i * 0.021
                z = 1.475 + 0.17 * (abs(i) / 6) ** 1.7
                cls.BEADS.append((x, skin_y(lambda q: smin(cls.chest(q), cls.neck(q), 0.04), x, z) - 0.01, z, 0.0165 if i else 0.026))
        d = None
        for x, y, z, r in cls.BEADS:
            e = length(P[0] - x, P[1] - y, P[2] - z) - r
            d = e if d is None else np.minimum(d, e)
        return d

    @staticmethod
    def materials():
        S.material("skin", ("#aca4b0", 0.6, 0.0), tint=True, sss=0.08, grain=0.35, grain_scale=95, dirt=0.65, gloss=0.35)
        S.material("eye", ("#ffc25a", 0.2, 0.0), tint=True, emit=0.12, coat=0.4)
        S.material("nail", ("#2b2233", 0.4, 0.0), dirt=0.4)
        S.material("scalp", ("#2a2430", 0.85, 0.0), gloss=0.1)
        S.material("strand", ("#5a5060", 0.55, 0.0), gloss=0.3)
        nt = S.MATS["strand"].node_tree  # สีผม × ความสว่างตามเส้น
        at, mul = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeMix")
        at.attribute_name = "tint"
        mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
        mul.inputs[0].default_value, mul.inputs[6].default_value = 1, S.rgb("#4c4254")
        nt.links.new(at.outputs["Color"], mul.inputs[7])
        nt.links.new(mul.outputs[2], nt.nodes["Principled BSDF"].inputs["Base Color"])
        S.material("cloth", ("#6e2a3a", 0.88, 0.0), ("#c09a5a", 0.7, 0.1), sheen=0.12, grain=0.45, grain_scale=200, dirt=0.65)
        S.material("rope", ("#b39464", 0.8, 0.0), grain=0.4, grain_scale=160, dirt=0.6)
        S.material("shell", ("#5d3b22", 0.5, 0.0), grain=0.4, grain_scale=90, dirt=0.6, coat=0.1)
        S.material("bone", ("#e6dabb", 0.45, 0.0), grain=0.15, dirt=0.5)

    @classmethod
    def parts(cls, f):
        body = {"hips": cls.hips, "chest": cls.chest, "neck": cls.neck, "upper_arm.L": cls.upper_arm, "forearm.L": cls.forearm, "thigh.L": cls.thigh, "shin.L": cls.shin, "foot.L": cls.foot}
        m = {"mirror": True}

        def grip(P):
            k = smoothstep(0.62, 0.56, P[2]) * smoothstep(0.06, 0.03, np.minimum(cls.fingers(P), 0.1))
            return {"hand.L": 1 - k, "fingers.L": k}

        def tips(P):
            k = 1.0 * (P[2] < 0.47)
            return {"hand.L": 1 - k, "fingers.L": k}

        return [
            ("skin", cls.skin, (-0.42, -0.31, -0.01), (0.42, 0.24, 2.03), 0.0045 * f, "skin", soft(body, 0.02), {"paint": cls.skin_paint}),
            ("hand", cls.hand, (0.28, -0.25, 0.27), (0.42, 0.12, 0.83), 0.003 * f, "skin", grip, m | {"paint": cls.skin_paint}),
            ("nails", cls.nails, (0.27, -0.27, 0.2), (0.42, 0.13, 0.55), 0.002 * f, "nail", tips, m),
            ("toe_nails", cls.toe_nails, (0.06, -0.32, 0.0), (0.26, -0.14, 0.06), 0.002 * f, "nail", "foot.L", m),
            ("head", cls.grow(cls.head), (-0.18, -0.32, 1.85), (0.18, 0.15, 2.36), 0.003 * f, "skin", "head", {"paint": cls.big(cls.head_paint)}),
            ("ear", cls.grow(cls.ear), (0.1, -0.11, 1.95), (0.25, 0.08, 2.26), 0.0025 * f, "skin", "head", m | {"paint": cls.big(cls.head_paint)}),
            ("eyes", cls.grow(cls.eyes), *eyebox(cls.EYE, cls.R, cls.at), 0.0016 * f, "eye", "head", {"paint": cls.big(cls.eye_paint)}),
            ("lids", cls.grow(cls.lids), *eyebox(cls.EYE, cls.R, cls.at), 0.0018 * f, "skin", "head", {"paint": cls.big(lambda P: lashes(Paint(P, "#857890"), P, cls.EYE, cls.R, *cls.LID).c)}),
            ("scalp", cls.grow(cls.scalp), (-0.18, -0.26, 1.98), (0.18, 0.15, 2.36), 0.004 * f, "scalp", "head", {}),
            ("skirt", cls.skirt, (-0.3, -0.26, 0.56), (0.3, 0.29, 1.13), 0.0035 * f, "cloth", cls.skirt_bones, {"mask": cls.skirt_mask}),
            ("rope", cls.rope, (-0.24, -0.22, 0.83), (0.24, 0.21, 1.12), 0.0028 * f, "rope", "hips", {}),
            ("bowl", cls.bowl, (0.14, -0.22, 0.81), (0.33, -0.03, 0.94), 0.0025 * f, "shell", "bowl", {}),
            ("cord", cls.cord, (0.13, -0.22, 0.88), (0.33, -0.03, 1.09), 0.002 * f, "rope", "bowl", {}),
            ("beads", cls.beads, (-0.17, -0.2, 1.42), (0.17, 0.05, 1.7), 0.0025 * f, "bone", "chest", {}),
        ]  # fmt: skip

    @classmethod
    def strands(cls):
        def bones(P):
            k = smoothstep(2.05, 1.85, P[2])
            return {"hair": k, "head": 1 - k}

        return [("locks", cls.locks(), "strand", bones)]

    # --- ท่า ---
    @classmethod
    def apply(cls, po, p):
        po.begin()
        po.offset = Vector(p["off"])
        for b in ("hips", "chest", "neck", "head", "hair", "bowl"):
            po.turn(b, *p[b])
        for s, m in ((".L", 1), (".R", -1)):
            k = s[1].lower()
            f = Vector((m, 1, 1))
            pole = Vector(p["e" + k])
            up, lo = S.two_bone(po.head("upper_arm" + s), p["h" + k], (cls.ELBOW - cls.SHOULDER).length, (cls.WRIST - cls.ELBOW).length, pole)
            po.aim("upper_arm" + s, up, pole, (cls.ELBOW - cls.SHOULDER) * f, BACK)
            po.aim("forearm" + s, lo, pole, (cls.WRIST - cls.ELBOW) * f, BACK)
            po.aim("hand" + s, p["d" + k], p["n" + k], (cls.PALM - cls.WRIST) * f, Vector((-m, 0, 0)))
            po.turn("fingers" + s, 0, p["c" + k] * m, 0)
            ank, rot = p["f" + k], p["p" + k]
            yaw = math.radians(rot[1])
            knee = Vector((math.sin(yaw) + 0.15 * m, -math.cos(yaw), -1.5 * p["lie"]))
            up, lo = S.two_bone(po.head("thigh" + s), ank, (cls.KNEE - cls.HIP).length, (cls.ANKLE - cls.KNEE).length, knee)
            po.aim("thigh" + s, up, knee, (cls.KNEE - cls.HIP) * f, FWD)
            po.aim("shin" + s, lo, knee, (cls.ANKLE - cls.KNEE) * f, FWD)
            po.G["foot" + s] = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(math.radians(rot[0]), 3, "X")


# ท่าตั้งหลัก: หลังงุ้ม คอยื่น มือใหญ่ห้อยข้างหน้า
P_GUARD = {
    "off": (0, 0.06, -0.06), "hips": (8, 0, -5), "chest": (24, 0, -4), "neck": (20, 0, 4), "head": (-46, 0, 8), "hair": (8, 0, 0), "bowl": (-6, 0, 0), "lie": 0.0,
    "hl": (0.36, -0.4, 0.98), "el": (0.7, 0.7, -0.2), "dl": (0.05, -0.35, -1), "nl": (-0.5, 1, -0.3), "cl": 24.0,
    "hr": (-0.36, -0.3, 0.92), "er": (-0.7, 0.7, -0.2), "dr": (-0.05, -0.25, -1), "nr": (0.6, 1, -0.2), "cr": 18.0,
    "fl": (0.15, -0.1, 0.1), "fr": (-0.15, 0.16, 0.1), "pl": (0, 8), "pr": (0, -16),
}  # fmt: skip
P_WIND = dict(P_GUARD, off=(0, 0.14, -0.03), hips=(-8, 0, 0), chest=(-10, 0, 0), neck=(-4, 0, 0), head=(4, 0, 0), hair=(-14, 0, 0), bowl=(8, 0, 0),
              hl=(0.36, 0.02, 2.2), el=(1, 0.2, 0), dl=(0.1, 0.25, 1), nl=(0, -1, 0.3), cl=18.0, hr=(-0.36, 0.02, 2.2), er=(-1, 0.2, 0), dr=(-0.1, 0.25, 1), nr=(0, -1, 0.3), cr=18.0,
              fl=(0.16, -0.2, 0.12), pl=(-10, 6))  # fmt: skip
P_HIT = dict(P_GUARD, off=(0, -0.14, -0.2), hips=(30, 0, 0), chest=(36, 0, 0), neck=(4, 0, 0), head=(-62, 0, 0), hair=(26, 0, 0), bowl=(-30, 0, 0),
             hl=(0.2, -1.12, 0.62), el=(1, 0, 0.5), dl=(-0.05, -0.75, -0.66), nl=(0, 0.66, -0.75), cl=34.0, hr=(-0.2, -1.12, 0.62), er=(-1, 0, 0.5), dr=(0.05, -0.75, -0.66), nr=(0, 0.66, -0.75), cr=34.0,
             fl=(0.17, -0.38, 0.1), fr=(-0.16, 0.24, 0.13), pr=(24, -14))  # fmt: skip
P_REST = dict(P_HIT, off=(0, -0.1, -0.16), hips=(24, 0, 0), chest=(32, 0, 0), head=(-46, 0, 0), hair=(4, 0, 0), bowl=(-12, 0, 0), hl=(0.22, -0.98, 0.52), hr=(-0.22, -0.98, 0.52), cl=48.0, cr=48.0)
P_HURT = dict(P_GUARD, off=(0.02, 0.17, -0.06), hips=(-8, 0, -10), chest=(-6, 0, -14), neck=(-8, 0, -6), head=(-14, 8, 16), hair=(20, 0, 0), bowl=(-18, 0, 0),
              hl=(0.5, -0.36, 1.36), dl=(0.3, -0.5, 0.8), nl=(-0.2, -1, -0.3), cl=8.0, hr=(-0.52, -0.1, 1.12), dr=(-0.7, -0.5, -0.4), nr=(0.4, 0.6, -1), cr=6.0,
              fl=(0.16, -0.16, 0.12), pl=(-14, 10))  # fmt: skip
P_KNEEL = dict(P_GUARD, off=(0, 0.16, -0.5), hips=(14, 0, 0), chest=(26, 0, -6), neck=(24, 0, 0), head=(-14, 0, 10), hair=(-10, 0, 0),
               hl=(0.38, -0.3, 0.5), cl=30.0, hr=(-0.38, -0.2, 0.46), cr=30.0, fl=(0.16, 0.6, 0.1), fr=(-0.17, 0.62, 0.1), pl=(105, 4), pr=(105, -6), lie=0.3)  # fmt: skip
P_DOWN = dict(P_GUARD, off=(0, 0.36, -0.88), hips=(84, 0, 0), chest=(4, 0, 0), neck=(-6, 0, 10), head=(-8, 0, 46), hair=(-4, 0, 0), bowl=(-60, 0, 0),
              hl=(0.46, -0.72, 0.09), el=(1, 0.3, 0.4), dl=(0.1, -1, -0.04), nl=(0, 0, -1), cl=6.0, hr=(-0.52, 0.1, 0.09), er=(-1, -0.4, 0.3), dr=(-0.35, 1, -0.04), nr=(0, 0, -1), cr=10.0,
              fl=(0.2, 1.26, 0.09), fr=(-0.24, 1.16, 0.09), pl=(150, 6), pr=(150, -14), lie=1.0)  # fmt: skip


def p_idle(i):
    """โงนเงนช้าๆ มือแกว่งตาม"""
    s, c = math.sin(i / 6 * math.tau), math.cos(i / 6 * math.tau)
    return dict(P_GUARD, off=(0.02 * s, 0.06, -0.06 + 0.006 * c), chest=(24 - 2 * c, 2 * s, -4), neck=(20 + 1.5 * c, 0, 4), head=(-46 + 1.5 * c, 4 * s, 8), hair=(8 + 3 * c, 2 * s, 0), bowl=(-6 + 3 * c, 0, 0),
                hl=(0.36 + 0.02 * s, -0.4 + 0.02 * c, 0.98 + 0.012 * c), hr=(-0.36 + 0.02 * s, -0.3 - 0.02 * c, 0.92 + 0.012 * c), cl=24 + 7 * s, cr=18 - 7 * s)  # fmt: skip


def p_walk(i):
    """ก้าวยาวเนิบ ตัวโยน มือลากแกว่ง"""
    t = i / 8
    s, c, c2 = math.sin(t * math.tau), math.cos(t * math.tau), math.cos(2 * t * math.tau)
    fl, al = step(t, 0.13, 0.27, 0.13, 0.1)
    fr, ar = step(t + 0.5, -0.13, 0.27, 0.13, 0.1)
    lag = math.cos(t * math.tau - 0.7)
    return dict(P_GUARD, off=(0.03 * s, 0.02, -0.08 - 0.022 * c2), hips=(10, 4 * s, -9 * c), chest=(24, -5 * s, 13 * c), neck=(20, 0, -3 * c), head=(-48 + 2 * c2, 3 * s, -2 * c), hair=(10 + 5 * c2, 0, 0), bowl=(-8 - 14 * lag, 0, 0),
                hl=(0.35, -0.38 + 0.2 * c, 0.86 - 0.08 * c), hr=(-0.35, -0.38 - 0.2 * c, 0.86 + 0.08 * c), dl=(0.05, -0.3 + 0.4 * lag, -1), dr=(-0.05, -0.3 - 0.4 * lag, -1),
                fl=fl, fr=fr, pl=(al, 5), pr=(ar, -5))  # fmt: skip


def p_atk(i):  # จังหวะเดียวกับตัวอื่น: 3 = ชูมือสุด, 4 = ฟาดถึงตัวพร้อมดาเมจ (260 ms)
    return keyed(i, [(0, P_GUARD), (2.4, P_WIND), (4, P_HIT, 2.0), (6, P_REST), (10, P_GUARD)])


def p_die(i):
    return keyed(i, [(0, P_HURT), (2, P_KNEEL), (5, P_DOWN, 1.3), (7, P_DOWN)])


def p_hit(i):
    return mix(P_GUARD, P_HURT, at_frame(i, (0.8, 1.0, 0.4)))


Pret.ANIMS = [("idle", 6, 5, p_idle), ("walk", 8, 2, p_walk), ("atk", 10, 2, p_atk), ("die", 7, 3, p_die), ("hit", 3, 2, p_hit)]


# ---------- สัตว์สี่ขา: เครื่องมือร่วม ----------
def swarm(P, items, pad=0.03, along=False):
    """รวมเส้นเปลว/ฟัน/เล็บจำนวนมากเป็นชิ้นเดียว: แต่ละอันคำนวณเฉพาะจุดใกล้ตัวเอง · items = [(จุด, รัศมี)]
    along = คืนสัดส่วน 0–1 จากโคนถึงปลายของเส้นที่ใกล้ที่สุดแทนระยะ (ไว้ไล่สีตามกลีบ)"""
    x, y, z = (np.ravel(q) for q in np.broadcast_arrays(*P))
    d, k = np.full(x.shape, pad, np.float32), np.zeros(x.shape, np.float32)
    for pts, radii in items:
        lo, hi, r = np.min(pts, 0), np.max(pts, 0), max(radii) + pad
        m = np.nonzero((x > lo[0] - r) & (x < hi[0] + r) & (y > lo[1] - r) & (y < hi[1] + r) & (z > lo[2] - r) & (z < hi[2] + r))[0]
        if not len(m):
            continue
        Q = (x[m], y[m], z[m])
        if not along:
            d[m] = np.minimum(d[m], path(Q, pts, radii))
            continue
        for n, (a, b) in enumerate(pairwise(pts)):
            e = cap(Q, a, b, radii[n], radii[n + 1])
            u = [j - i for i, j in zip(a, b)]
            t = (n + np.clip(sum((q - i) * v for q, i, v in zip(Q, a, u)) / (sum(v * v for v in u) or 1e-9), 0, 1)) / (len(pts) - 1)
            near = e < d[m]
            d[m[near]], k[m[near]] = e[near], t[near]
    return (k if along else d).reshape(np.broadcast_shapes(*(np.shape(q) for q in P)))


def ember(P, items, a="#8e2018", b="#dd5a22", c="#ffc44e"):
    """สีเปลวกนก: โคนเข้ม กลางสด ปลายทอง ขอบโคนมีเงา"""
    k = swarm(P, items, along=True)
    return Paint(P, a).mix(b, smoothstep(0.15, 0.5, k)).mix(c, smoothstep(0.55, 0.9, k)).c


def hit(fn, a, u, far=0.6):
    """ยิงเส้นจาก a ไปทาง u จนพ้นผิว → จุดบนผิว (ไว้ปักครีบ เกล็ด เครื่องประดับ)"""
    t = np.linspace(0, far, 500)
    d = np.broadcast_to(fn(tuple(p + t * q for p, q in zip(a, u))), 500)
    inside = np.nonzero(d < 0)[0]
    return Vector(a) + Vector(u) * float(t[inside[-1]] if len(inside) else 0)


def flame(root, out, back, size, r, lift=0.35, n=4):
    """เปลวกนกหนึ่งกลีบ: พุ่งออกแล้วโค้งไปข้างหลัง ปลายสะบัดขึ้น"""
    o, b = Vector(out).normalized(), Vector(back).normalized()
    p = Vector(root)
    pts = [p - o * r * 0.6, p + (o * 0.36 + b * 0.16) * size, p + (o * 0.46 + b * 0.62) * size, p + (o * (0.46 + lift) + b * 0.95) * size]
    return curve([tuple(q) for q in pts], [r * 0.8, r, r * 0.68, 0.003], n)


class Quad:
    """ขาสี่ข้าง: LEGS = {ชื่อขา: (จุดข้อ…, ทิศข้อพับ)} ข้อสุดท้ายคือข้อเท้าที่ท่าทางสั่ง (ตำแหน่ง, มุมปลายเท้า)"""

    LEGS: ClassVar = {}

    @classmethod
    def leg_bones(cls):
        out = {}
        for s, m in ((".L", 1), (".R", -1)):
            f = Vector((m, 1, 1))
            for leg, (parent, names, pts, _) in cls.LEGS.items():
                up = parent
                for n, a, b in zip(names, pts, pts[1:]):
                    out[leg + n + s] = (tuple(Vector(a) * f), tuple(Vector(b) * f), up)
                    up = leg + n + s
        return out

    @classmethod
    def legs(cls, po, p):
        for s, m in ((".L", 1), (".R", -1)):
            f = Vector((m, 1, 1))
            for leg, (_, names, pts, pole) in cls.LEGS.items():
                target, pitch = p[leg + s[1].lower()]
                lie = Matrix.Rotation(math.radians(p["roll"]), 3, "Y")
                pole_w = lie @ (Vector(pole) * f)
                q = [Vector(a) * f for a in pts]
                goal = Vector(target)
                if len(names) == 4:  # มีท่อนข้อเท้าหลัง: ยกส้นตามมุมปลายเท้า
                    turn = lie @ Matrix.Rotation(math.radians(pitch * 0.55), 3, "X")
                    goal = goal - turn @ (q[3] - q[2])
                    po.G[leg + names[2] + s] = turn
                up, lo = S.two_bone(po.head(leg + names[0] + s), goal, (q[1] - q[0]).length, (q[2] - q[1]).length, pole_w)
                po.aim(leg + names[0] + s, up, pole_w, q[1] - q[0], Vector(pole) * f)
                po.aim(leg + names[1] + s, lo, pole_w, q[2] - q[1], Vector(pole) * f)
                po.G[leg + names[-1] + s] = lie @ Matrix.Rotation(math.radians(pitch), 3, "X")


# ---------- คชสีห์: ตัวสิงห์ หัวช้าง งาวงอน แผงคอเปลวกนก ----------
class Kochasi(Quad):
    FLOW: ClassVar = {
        "mane_t": ((0, 0.4, 0.15), 0.08, 20),
        "mane_s.L": ((0.28, 0.3, -0.45), 0.07, 24),
        "mane_s.R": ((-0.28, 0.3, -0.45), 0.07, 24),
        "mane_b": ((0, 0.1, -0.45), 0.07, 24),
        "tuft": ((0, 0.4, 0), 0.08, 26),
    }
    LEGS: ClassVar = {
        "f": ("chest", ("upper", "fore", "paw"), ((0.22, -0.36, 0.98), (0.25, -0.26, 0.57), (0.245, -0.36, 0.13), (0.245, -0.5, 0.05)), (0, 1, 0)),
        "h": ("hips", ("thigh", "shin", "meta", "paw"), ((0.17, 0.46, 0.96), (0.235, 0.28, 0.58), (0.22, 0.6, 0.31), (0.22, 0.51, 0.07), (0.22, 0.36, 0.04)), (0, -1, 0)),
    }
    TRUNK: ClassVar = [Vector((0, -0.98 - 0.018 * i, 1.33 - 0.125 * i)) for i in range(7)]
    TAIL: ClassVar = [Vector((0, 0.62 + 0.13 * i, 1.08)) for i in range(6)]
    EYE, R, LID, LOOK = (0.132, -0.862, 1.47), 0.066, (0.36, 0.12, 0.2), (0.5, -0.86, 0.0)
    IRIS = ("#4a1a0a", "#b4541c", "#f5b45a")
    MANE_COLOR = ("#6b2416", "#b8522a", "#e8a866")
    BONES: ClassVar = {
        "hips": ((0, 0.46, 0.98), (0, 0.1, 1.0), None),
        "chest": ((0, 0.06, 1.0), (0, -0.4, 1.02), "hips"),
        "neck": ((0, -0.36, 1.12), (0, -0.66, 1.38), "chest"),
        "mane": ((0, -0.4, 1.2), (0, -0.3, 1.6), "neck"),
        "head": ((0, -0.66, 1.4), (0, -0.95, 1.45), "neck"),
        "mane_t": ((0, -0.4, 1.5), (0, 0.0, 1.65), "mane"),
        "mane_s.L": ((0.22, -0.55, 1.2), (0.5, -0.25, 0.75), "mane"),
        "mane_s.R": ((-0.22, -0.55, 1.2), (-0.5, -0.25, 0.75), "mane"),
        "mane_b": ((0, -0.75, 1.15), (0, -0.65, 0.7), "mane"),
        "jaw": ((0, -0.78, 1.26), (0, -0.98, 1.16), "head"),
        "ear.L": ((0.16, -0.72, 1.5), (0.44, -0.6, 1.52), "head"),
        "ear.R": ((-0.16, -0.72, 1.5), (-0.44, -0.6, 1.52), "head"),
    }
    for _i in range(6):
        BONES[f"t{_i}"] = (tuple(TRUNK[_i]), tuple(TRUNK[_i + 1]), f"t{_i - 1}" if _i else "head")
    for _i in range(5):
        BONES[f"u{_i}"] = (tuple(TAIL[_i]), tuple(TAIL[_i + 1]), f"u{_i - 1}" if _i else "hips")
    BONES["tuft"] = ((0, 1.22, 1.08), (0, 1.62, 1.08), "u4")

    # --- รูปทรง ---
    @staticmethod
    def rump(P):
        d = ell(P, (0, 0.4, 1.0), (0.235, 0.29, 0.235))
        return smin(d, ell(P, (0, 0.12, 0.97), (0.2, 0.3, 0.2)), 0.08)

    @staticmethod
    def ribs(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, -0.24, 0.99), (0.265, 0.34, 0.275))
        d = smin(d, ell(P, (0, -0.45, 0.96), (0.19, 0.16, 0.2)), 0.08)  # อกนูนแบบสิงห์
        return smin(d, ell(X, (0.18, -0.34, 1.05), (0.1, 0.17, 0.2)), 0.05)

    @staticmethod
    def nape(P):
        return cap(P, (0, -0.32, 1.12), (0, -0.68, 1.4), 0.235, 0.175)

    @classmethod
    def seg(cls, leg, i, r0, r1, bulge=None):
        a, b = cls.LEGS[leg][2][i : i + 2]

        def fn(P):
            d = cap(P, a, b, r0, r1)
            return smin(d, ell(P, *bulge), 0.04) if bulge else d

        return fn

    @staticmethod
    def paw(x, y, r=1.0):
        """อุ้งเท้าสิงห์ใหญ่ นิ้วสี่"""

        def fn(P):
            d = ell(P, (x, y - 0.045, 0.062), (0.098 * r, 0.125 * r, 0.066))
            for k, (dx, dy) in enumerate(((-0.066, -0.115), (-0.023, -0.145), (0.023, -0.145), (0.066, -0.115))):
                d = smin(d, ell(P, (x + dx * r, y + dy * r, 0.048), (0.033, 0.052, 0.045)), 0.012)
            return smax(d, 0.004 - P[2], 0.01)

        return fn

    @classmethod
    def shapes(cls):
        if "SHAPES" not in cls.__dict__:
            cls.SHAPES = {
                "hips": cls.rump,
                "chest": cls.ribs,
                "neck": cls.nape,
                "fupper.L": cls.seg("f", 0, 0.13, 0.09, ((0.245, -0.32, 0.8), (0.1, 0.12, 0.17))),
                "ffore.L": cls.seg("f", 1, 0.088, 0.066, ((0.25, -0.29, 0.44), (0.082, 0.085, 0.13))),
                "fpaw.L": cls.paw(0.245, -0.38),
                "hthigh.L": cls.seg("h", 0, 0.16, 0.098, ((0.2, 0.42, 0.78), (0.115, 0.17, 0.2))),
                "hshin.L": cls.seg("h", 1, 0.09, 0.056, ((0.23, 0.4, 0.5), (0.07, 0.1, 0.085))),
                "hmeta.L": cls.seg("h", 2, 0.058, 0.054),
                "hpaw.L": cls.paw(0.22, 0.49, 0.95),
            }
        return cls.SHAPES

    @classmethod
    def skin(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = None
        for n, fn in cls.shapes().items():
            e = fn(X if n.endswith(".L") else P)
            d = e if d is None else smin(d, e, 0.05 if "paw" not in n else 0.03)
        return d

    @classmethod
    def skin_paint(cls, P):
        x, y, z = P
        X = np.abs(x)
        b = blotch(P, 7, 1)
        p = Paint(P, "#b87a3a").mix("#94531f", 0.6 * smoothstep(0.1, 0.8, b)).mix("#d09a56", 0.4 * smoothstep(0, 0.8, -b))
        p.mix("#5e2816", 0.85 * smoothstep(1.02, 1.2, z) * smoothstep(-0.6, -0.3, y))
        p.mix("#f0d9a8", 0.85 * smoothstep(0.88, 0.76, z) * smoothstep(0.19, 0.1, X) * (np.abs(y) < 0.6))
        p.mix("#f0d9a8", 0.7 * smoothstep(-0.5, -0.6, y) * smoothstep(1.15, 1.0, z) * smoothstep(0.2, 0.1, X))
        p.mix("#5e2816", 0.85 * smoothstep(0.4, 0.1, z))
        side = np.sin(y * 21 + 2.5 * np.sin(z * 9)) * np.sin(z * 24 + 2 * np.sin(y * 7))
        p.mix("#6b2f18", 0.75 * smoothstep(0.5, 0.72, side) * smoothstep(0.15, 0.22, X) * smoothstep(0.72, 0.85, z))
        return p.c

    # --- หัวช้าง ---
    @classmethod
    def head(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = ell(P, (0, -0.76, 1.47), (0.185, 0.215, 0.2))
        d = smin(d, ell(X, (0.075, -0.79, 1.6), (0.1, 0.13, 0.1)), 0.04)  # โหนกหัวคู่
        d = smin(d, ell(P, (0, -0.92, 1.38), (0.125, 0.12, 0.15)), 0.06)
        d = smin(d, ell(X, (0.1, -0.88, 1.31), (0.07, 0.1, 0.075)), 0.04)  # โคนงา
        d = smin(d, cap(P, (0, -0.55, 1.33), (0, -0.7, 1.42), 0.18, 0.175), 0.06)
        d = smin(d, path(X, *curve([(0.06, -0.965, 1.5), (0.12, -0.935, 1.535), (0.175, -0.85, 1.53), (0.185, -0.77, 1.5)], [0.018, 0.03, 0.028, 0.008])), 0.03)  # สันคิ้ว
        d = smax(d, -(eyeball(P, cls.EYE, cls.R) - 0.003), 0.014)
        return smin(d, cls.trunk(P), 0.05)

    @classmethod
    def trunk(cls, P):
        a, b = cls.TRUNK[0], cls.TRUNK[-1]
        u = (b - a).normalized()
        s = sum((p - q) * v for p, q, v in zip(P, a, u)) / (b - a).length
        r = np.interp(s, [-0.1, 0, 0.3, 0.7, 1.0], [0.105, 0.1, 0.075, 0.052, 0.042])
        near = np.clip(s, -0.1, 1.0) * (b - a).length
        d = length(*(p - q - near * v for p, q, v in zip(P, a, u))) - r
        d = d - 0.0045 * np.abs(np.sin(s * 44)) ** 0.6 * smoothstep(0.02, 0.15, s)  # ปล้องงวง
        lip = ell(P, tuple(b + Vector((0, -0.03, -0.02))), (0.026, 0.034, 0.026))
        d = smin(d, lip, 0.015)
        return smax(d, -ell(P, tuple(b + Vector((0, 0.004, -0.035))), (0.02, 0.018, 0.03)), 0.006)

    @staticmethod
    def jaw(P):
        d = smin(ell(P, (0, -0.86, 1.215), (0.082, 0.11, 0.05)), ell(P, (0, -0.95, 1.185), (0.042, 0.055, 0.032)), 0.04)
        return smin(d, cap(P, (0, -0.72, 1.27), (0, -0.84, 1.22), 0.08, 0.07), 0.04)

    @classmethod
    def head_paint(cls, P):
        x, y, z = P
        X = np.abs(x)
        b = blotch(P, 12, 3)
        p = Paint(P, "#cfae84").mix("#a87848", 0.5 * smoothstep(0.1, 0.8, b)).mix("#e6d0ab", 0.4 * smoothstep(0, 0.8, -b))
        p.mix("#8a4524", 0.7 * smoothstep(1.55, 1.7, z))
        p.mix("#f2ddb0", 0.75 * smoothstep(-0.95, -1.0, y) * smoothstep(1.45, 1.3, z))
        p.mix("#8a4524", 0.55 * smoothstep(0.9, 0.62, z))
        p.mix("#a5492b", 0.65 * smoothstep(0.075, 0.03, length(X, (z - 1.56) * 0.6)) * (y < -0.8))  # แต้มหน้าผาก
        p.mix("#d08a6a", 0.5 * spot(P, (0.16, -0.89, 1.37), 0.05))
        return p.c

    @classmethod
    def eyes(cls, P):
        return eyeball(P, cls.EYE, cls.R)

    @classmethod
    def eye_paint(cls, P):
        return gaze(P, cls.EYE, cls.R, cls.LOOK, cls.IRIS)

    @classmethod
    def lids(cls, P):
        return eyelid(P, cls.EYE, cls.R, *cls.LID)

    @classmethod
    def lid_paint(cls, color):
        return lambda P: lashes(Paint(P, color), P, cls.EYE, cls.R, *cls.LID).c

    @staticmethod
    def ear(P):
        """ใบหูช้างบานไปข้างหลัง ขอบบนแหลมเป็นกนก"""
        x, y, z = P
        u, v = x - 0.31, z - 1.47
        plane = y + 0.71 - 0.55 * (x - 0.15) + 0.25 * v * v - 0.02 * np.sin(u * 22)
        flat = smin(length(u / 0.17, v / 0.2) * 0.18 - 0.18, S.ogive(u - 0.07 - 0.25 * (v - 0.05), v - 0.02, 0.09, 0.32), 0.04)
        flat = smin(flat, length((u + 0.05) / 0.09, (v + 0.15) / 0.13) * 0.1 - 0.1, 0.04)
        return smax(flat, np.abs(plane) * 0.85 - 0.014, 0.014)

    @staticmethod
    def ear_paint(P):
        u, v = P[0] - 0.31, P[2] - 1.47
        k = length(u / 0.16, v / 0.2)
        p = Paint(P, "#c98a45").mix("#d9694a", 0.75 * smoothstep(0.85, 0.5, k) * (P[1] + 0.71 - 0.55 * (P[0] - 0.15) < 0))
        return p.mix("#7a3a20", 0.8 * smoothstep(0.9, 1.15, k)).c

    TUSK = ((0.098, -0.93, 1.3), (0.135, -1.09, 1.215), (0.165, -1.25, 1.235), (0.165, -1.345, 1.34), (0.145, -1.37, 1.45))

    @classmethod
    def tusks(cls, P):
        return path((np.abs(P[0]), P[1], P[2]), *curve(cls.TUSK, [0.046, 0.043, 0.036, 0.024, 0.003]))

    @classmethod
    def claws(cls, P):
        items = []
        for x, y, r in ((0.245, -0.38, 1.0), (0.22, 0.49, 0.95)):
            for dx, dy in ((-0.066, -0.115), (-0.023, -0.145), (0.023, -0.145), (0.066, -0.115)):
                a = Vector((x + dx * r, y + dy * r - 0.036, 0.06))
                items.append(([tuple(a), tuple(a + Vector((0, -0.036, -0.008))), tuple(a + Vector((0, -0.054, -0.044)))], [0.017, 0.013, 0.002]))
        return swarm((np.abs(P[0]), P[1], P[2]), items)

    # --- แผงคอ หาง และเปลวตามข้อ ---
    @classmethod
    def mane_items(cls):
        if "MANE" not in cls.__dict__:
            g = np.random.default_rng(3)
            axis = Vector((0, -0.36, 0.28)).normalized()
            side, up = Vector((1, 0, 0)), Vector((1, 0, 0)).cross(axis).normalized()
            if up.z < 0:
                up = -up
            cls.MANE = []
            for row, (t, n, size, r) in enumerate(((1.0, 15, 0.22, 0.04), (0.76, 17, 0.27, 0.043), (0.5, 17, 0.31, 0.046), (0.24, 17, 0.33, 0.046), (0.0, 15, 0.33, 0.046))):
                for i in range(n):
                    a = ((i + 0.5 * (row % 2)) / n - 0.5) * math.tau * (0.98 if row else 0.86) + g.uniform(-0.05, 0.05)
                    o = side * math.sin(a) + up * math.cos(a)
                    c = Vector((0, -0.34, 1.13)).lerp(Vector((0, -0.7, 1.41)), t)
                    root = hit(lambda P: smin(cls.nape(P), cls.ribs(P), 0.05), c, o)
                    low = 0.5 - 0.5 * math.cos(a)  # ใต้คอ: กลีบทิ้งตัวลง
                    back = -axis * (1 - 0.45 * low) + Vector((0, 0, -0.75 * low))
                    cls.MANE.append(flame(root, o, back, size * g.uniform(0.88, 1.12) * (1 - 0.28 * low), r, 0.42 * (1 - 0.7 * low)))
        return cls.MANE





    @classmethod
    def mane_bones(cls, P):
        """โคนติดคอ ปลายพลิ้วแยกบน ข้าง ใต้คาง"""
        k = smoothstep(-0.3, -0.5, P[1])
        tip = 0.9 * smoothstep(0.03, 0.3, smin(cls.nape(P), cls.ribs(P), 0.05)) * k
        top = smoothstep(1.4, 1.65, P[2])
        side = smoothstep(0.08, 0.26, np.abs(P[0])) * (1 - top)
        return {"mane": k - tip, "chest": 1 - k, "mane_t": tip * top, "mane_s.L": tip * side * (P[0] > 0), "mane_s.R": tip * side * (P[0] <= 0), "mane_b": tip * (1 - top - side)}

    @classmethod
    def tail(cls, P):
        return path(P, [tuple(q) for q in cls.TAIL[:5]] + [tuple(cls.TAIL[5])], [0.062, 0.043, 0.036, 0.033, 0.03, 0.028])

    @staticmethod
    def tuft_items():
        """พู่หางเป็นเปลวกนก"""
        items = [flame((0, 1.12 + 0.014 * i, 1.08), (math.cos(i * 2.4), 0, math.sin(i * 2.4)), (0, 1, 0), 0.3 - 0.008 * i, 0.036, 0.0) for i in range(12)]
        return [*items, curve([(0, 1.18, 1.08), (0, 1.36, 1.1), (0, 1.5, 1.07), (0, 1.62, 1.11)], [0.04, 0.048, 0.03, 0.003])]

    @classmethod
    def chain(cls, name, pts, width=0.6):
        c = [((a + b) / 2) for a, b in pairwise(pts)]
        u = (pts[-1] - pts[0]).normalized()
        h = (pts[1] - pts[0]).length

        def weights(P):
            s = sum(p * v for p, v in zip(P, u))
            e = {f"{name}{i}": np.exp(-(np.clip((s - q.dot(u)) / (width * h), -6, 6) ** 2)) for i, q in enumerate(c)}
            total = sum(e.values()) + 1e-12
            return {n: w / total for n, w in e.items()}

        return weights

    @classmethod
    def head_bones(cls, P):
        """งวงต่อเนื่องกับใบหน้า"""
        along = cls.chain("t", cls.TRUNK)(P)
        k = smoothstep(1.34, 1.24, P[2]) * smoothstep(-0.93, -0.965, P[1])
        return {n: w * k for n, w in along.items()} | {"head": 1 - k}

    @staticmethod
    def spur_items():
        """เปลวกนกหลังข้อศอกและข้อเท้าหลัง"""
        spots = (((0.27, -0.2, 0.62), 0.2), ((0.265, -0.21, 0.52), 0.16), ((0.265, -0.22, 0.43), 0.12), ((0.225, 0.65, 0.36), 0.17), ((0.225, 0.62, 0.28), 0.12))
        return [flame(root, (0.2, 0.75, 0.1), (0.05, 0.5, 0.75), size, 0.034, 0.1) for root, size in spots]

    # --- เครื่องทอง ---
    @classmethod
    def gold(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = length(np.maximum(np.abs(P[2] - 0.2) - 0.022, 0), cls.shapes()["ffore.L"](X) - 0.006) - 0.012  # กำไลเท้าหน้า
        d = np.maximum(d, np.abs(P[1] + 0.35) - 0.2)
        h = length(X[0] - 0.22, P[1] - 0.545, P[2] - 0.17)
        d = np.minimum(d, np.maximum(length(np.maximum(np.abs(P[2] - 0.17) - 0.018, 0), cls.shapes()["hmeta.L"](X) - 0.006) - 0.011, h - 0.13))
        a, b = Vector(cls.TUSK[1]), Vector(cls.TUSK[2])  # ปลอกงา
        for t in (0.0, 0.42):
            o = a.lerp(b, t)
            s = sum((p - q) * v for p, q, v in zip(X, o, (b - a).normalized()))
            rad = length(*[p - q for p, q in zip(X, o)])
            d = np.minimum(d, length(np.maximum(np.abs(s) - 0.012, 0), np.sqrt(np.maximum(rad**2 - s**2, 0)) - 0.044) - 0.009)
        return d

    @classmethod
    def gold_bones(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        return (
            soft(
                {
                    "ffore.L": lambda Q: length(Q[0] - 0.245, Q[1] + 0.35, Q[2] - 0.2),
                    "hmeta.L": lambda Q: length(Q[0] - 0.22, Q[1] - 0.545, Q[2] - 0.17),
                    "head": lambda Q: length(np.abs(Q[0]) - 0.15, Q[1] + 1.15, Q[2] - 1.22),
                },
                0.01,
            )(P)
            if X
            else {}
        )

    @classmethod
    def crown(cls, P):
        """กระบังหน้าทอง กลีบกลางสูง"""
        x, y, z = P
        X = np.abs(x)
        h = z - 1.585 - 0.35 * (y + 0.95) + 0.25 * X
        band = smax(np.abs(cls.head(P) - 0.012) - 0.009, np.maximum(np.abs(h) - 0.024, y + 0.74), 0.005)
        face = -0.972 + 0.3 * np.maximum(z - 1.6, 0) + 1.3 * X * X
        leaf = np.maximum(S.ogive(x, z - 1.565, 0.056, 0.24), np.abs(y - face) - 0.016)
        side = np.maximum(S.ogive(X - 0.082, z - 1.565, 0.036, 0.14), np.abs(y - face - 0.004) - 0.015)
        return smin(np.minimum(leaf, side), band, 0.008)

    @staticmethod
    def ruby(P):
        return np.minimum(ell(P, (0, -0.985, 1.61), (0.021, 0.018, 0.032)), ell((np.abs(P[0]), P[1], P[2]), (0.082, -0.978, 1.595), (0.013, 0.014, 0.019)))

    @staticmethod
    def materials():
        S.material("skin", ("#c98a45", 0.6, 0.0), tint=True, sss=0.05, grain=0.4, grain_scale=130, dirt=0.6, gloss=0.35)
        S.material("eye", ("#f0ebe4", 0.08, 0.0), tint=True, gloss=0.6, coat=0.6)
        S.material("hair", ("#b8522a", 0.55, 0.0), tint=True, gloss=0.3)
        S.material("bone", ("#f3e6c4", 0.35, 0.0), grain=0.1, dirt=0.4, coat=0.2)
        S.material("nail", ("#3b2a1c", 0.4, 0.0), dirt=0.4)
        S.material("gold", ("#e2ab45", 0.3, 1.0), dirt=0.6)
        S.material("ruby", ("#c01626", 0.12, 0.0), coat=0.9, emit=0.2)

    @classmethod
    def parts(cls, f):
        m = {"mirror": True}
        tail = cls.chain("u", cls.TAIL)
        return [
            ("skin", cls.skin, (-0.42, -0.72, -0.01), (0.42, 0.8, 1.66), 0.006 * f, "skin", soft(cls.shapes(), 0.028), {"paint": cls.skin_paint}),
            ("head", cls.head, (-0.24, -1.2, 0.5), (0.24, -0.36, 1.74), 0.0045 * f, "skin", cls.head_bones, {"paint": cls.head_paint}),
            ("jaw", cls.jaw, (-0.13, -1.03, 1.12), (0.13, -0.6, 1.38), 0.004 * f, "skin", "jaw", {"paint": cls.head_paint}),
            ("ear", cls.ear, (0.1, -0.85, 1.14), (0.56, -0.42, 1.86), 0.004 * f, "skin", "ear.L", m | {"paint": cls.ear_paint}),
            ("eyes", cls.eyes, *eyebox(cls.EYE, cls.R), 0.002 * f, "eye", "head", {"paint": cls.eye_paint}),
            ("lids", cls.lids, *eyebox(cls.EYE, cls.R), 0.0024 * f, "skin", "head", {"paint": cls.lid_paint("#b98a5e")}),
            ("tusks", cls.tusks, (-0.23, -1.42, 1.14), (0.23, -0.86, 1.48), 0.0032 * f, "bone", "head", {}),
            ("claws", cls.claws, (-0.36, -0.64, -0.01), (0.36, 0.42, 0.1), 0.003 * f, "nail", soft({"fpaw.L": lambda P: length(P[0] - 0.24, P[1] + 0.5), "hpaw.L": lambda P: length(P[0] - 0.22, P[1] - 0.36)}, 0.01), {}),
            ("tail", cls.tail, (-0.08, 0.54, 1.0), (0.08, 1.32, 1.16), 0.004 * f, "skin", tail, {"paint": lambda P: Paint(P, "#b8763a").c}),
            ("gold", cls.gold, (-0.36, -1.32, 0.12), (0.36, 0.68, 1.3), 0.0045 * f, "gold", cls.gold_bones, {}),
            ("crown", cls.crown, (-0.24, -1.02, 1.48), (0.24, -0.7, 1.82), 0.003 * f, "gold", "head", {}),
            ("ruby", cls.ruby, (-0.11, -1.02, 1.56), (0.11, -0.94, 1.66), 0.002 * f, "ruby", "head", {}),
        ]  # fmt: skip

    @classmethod
    def tail_bones(cls):
        """พู่: โคนตามหาง ปลายพลิ้วเอง"""
        fn, end = cls.chain("u", cls.TAIL), cls.TAIL[-1].y

        def weights(P):
            k = 0.9 * smoothstep(end - 0.06, end + 0.3, P[1])
            return {n: w * (1 - k) for n, w in fn((P[0], np.minimum(P[1], end), P[2])).items()} | {"tuft": k}

        return weights

    SPUR_BONES: ClassVar = {"ffore.L": lambda P: length(P[0] - 0.26, P[1] + 0.2), "hmeta.L": lambda P: length(P[0] - 0.22, P[1] - 0.65)}

    @classmethod
    def strands(cls):
        """แผงคอ พู่หาง ขนข้อเท้า เป็นเส้นผมจริงแบบผมตัวผู้เล่น"""
        c = cls.MANE_COLOR
        return [
            ("mane", tress(cls.mane_items(), c, 1), "hair", cls.mane_bones),
            ("tuft", tress(cls.tuft_items(), c, 2), "hair", cls.tail_bones()),
            ("spurs", tress(both(cls.spur_items()), c, 3, 44), "hair", soft(cls.SPUR_BONES, 0.02)),
        ]

    @classmethod
    def apply(cls, po, p):
        po.begin()
        po.offset = Vector(p["off"])
        x, y, z = p["hips"]
        po.turn("hips", x, y + p["roll"], z)
        for b in ("chest", "neck", "head"):
            po.turn(b, *p[b])
        po.turn("mane", p["mane"])
        po.turn("jaw", p["jaw"])
        po.turn("ear.L", 0, 0, p["ear"])
        po.turn("ear.R", 0, 0, -p["ear"])
        for i, a in enumerate(p["trunk"]):
            po.turn(f"t{i}", a, 0, p["sway"])
        for i, a in enumerate(p["tail"]):
            po.turn(f"u{i}", a, 0, p["wag"])
        cls.legs(po, p)


C_GUARD = {
    "off": (0, 0, -0.04), "hips": (0, 0, 0), "chest": (0, 0, 0), "neck": (0, 0, 0), "head": (6, 0, 0), "mane": 0.0, "jaw": 4.0, "ear": 0.0, "roll": 0.0, "sway": 0.0, "wag": 0.0,
    "trunk": (4.0, 8.0, -6.0, -26.0, -38.0, -42.0), "tail": (48.0, 18.0, -22.0, -26.0, -14.0),
    "fl": ((0.245, -0.44, 0.13), 0.0), "fr": ((-0.245, -0.28, 0.13), 0.0), "hl": ((0.22, 0.43, 0.07), 0.0), "hr": ((-0.22, 0.6, 0.07), 0.0),
}  # fmt: skip
C_WIND = dict(C_GUARD, off=(0, 0.1, -0.12), hips=(-34, 0, 0), chest=(-8, 0, 0), neck=(-4, 0, 0), head=(14, 0, 0), mane=-8.0, jaw=20.0, ear=-22.0, trunk=(-30.0, -34.0, -30.0, -26.0, -22.0, -18.0), tail=(20.0, 10.0, -10.0, -20.0, -20.0),
              fl=((0.27, -0.7, 0.95), 50.0), fr=((-0.27, -0.6, 0.82), 60.0), hl=((0.24, 0.42, 0.07), 0.0), hr=((-0.24, 0.55, 0.07), 0.0))  # fmt: skip
C_HIT = dict(C_GUARD, off=(0, -0.2, -0.12), hips=(10, 0, 0), chest=(8, 0, 0), neck=(16, 0, 0), head=(-22, 0, 0), mane=14.0, jaw=26.0, ear=26.0, trunk=(-26.0, -20.0, -10.0, 6.0, 14.0, 20.0), tail=(62.0, 26.0, -8.0, -14.0, -10.0),
             fl=((0.27, -0.76, 0.13), 0.0), fr=((-0.27, -0.7, 0.13), 0.0), hl=((0.22, 0.42, 0.09), 20.0), hr=((-0.22, 0.56, 0.1), 26.0))  # fmt: skip
C_REST = dict(C_HIT, off=(0, -0.16, -0.1), neck=(10, 0, 0), head=(-10, 0, 0), mane=-4.0, jaw=10.0, ear=6.0, trunk=(-8.0, -6.0, -8.0, -14.0, -16.0, -18.0))
C_HURT = dict(C_GUARD, off=(0, 0.1, -0.08), hips=(-8, 0, 6), chest=(-6, 0, 8), neck=(-14, 0, 10), head=(-6, 8, 10), mane=-12.0, jaw=24.0, ear=-26.0, trunk=(-20.0, -26.0, -24.0, -10.0, 10.0, 24.0), wag=10.0,
              fl=((0.25, -0.46, 0.2), 20.0))  # fmt: skip
C_KNEEL = dict(C_GUARD, off=(0, 0.04, -0.2), hips=(18, 0, 0), chest=(8, 0, 0), neck=(16, 6, 0), head=(10, 0, 8), jaw=12.0, ear=12.0, trunk=(-10.0, 0.0, 6.0, 0.0, -10.0, -10.0), tail=(20.0, 0.0, -20.0, -20.0, -10.0),
               fl=((0.27, -0.2, 0.09), 70.0), fr=((-0.27, -0.14, 0.09), 70.0))  # fmt: skip
C_DOWN = dict(C_GUARD, off=(-0.05, 0.02, -0.72), hips=(0, 0, 0), chest=(4, 0, 0), neck=(20, 0, 0), head=(12, 0, 0), jaw=16.0, ear=18.0, roll=82.0, trunk=(4.0, -4.0, -12.0, -18.0, -22.0, -26.0), tail=(-14.0, -14.0, -8.0, 10.0, 16.0),
              fl=((-0.62, -0.62, 0.12), 30.0), fr=((-0.6, -0.34, 0.42), 40.0), hl=((-0.62, 0.42, 0.12), 30.0), hr=((-0.6, 0.62, 0.38), 40.0))  # fmt: skip


def gait(t, base, x, reach, lift, ground):
    (px, py, pz), a = step(t, x, reach, lift, ground)
    return ((px, base + py, pz), a)


def c_idle(i):
    s, c = math.sin(i / 6 * math.tau), math.cos(i / 6 * math.tau)
    return dict(C_GUARD, off=(0, 0, -0.04 + 0.006 * s), neck=(2 * s, 0, 0), head=(6 - 1.5 * c, 0, 4 * s), mane=2.5 * c, ear=8 * s, sway=5 * s, wag=9 * c, jaw=4 + 2 * s)


def c_walk(i):
    """เดินย่องแบบสิงห์ ขาทแยงคู่"""
    t = i / 8
    s, c, c2 = math.sin(t * math.tau), math.cos(t * math.tau), math.cos(2 * t * math.tau)
    return dict(C_GUARD, off=(0.015 * s, 0, -0.06 - 0.014 * c2), hips=(1.5 * c2, 0, -4 * c), chest=(-1.5 * c2, 0, 8 * c), neck=(3 * math.cos(2 * t * math.tau - 0.6), 0, -3 * c), head=(6 - 2 * c2, 0, -2 * c), mane=5 * math.cos(2 * t * math.tau - 1), ear=7 * c2,
                sway=6 * math.cos(t * math.tau - 0.8), wag=10 * math.cos(t * math.tau - 0.5),
                fl=gait(t, -0.36, 0.22, 0.2, 0.12, 0.13), fr=gait(t + 0.5, -0.36, -0.22, 0.2, 0.12, 0.13), hr=gait(t + 0.06, 0.5, -0.2, 0.19, 0.1, 0.07), hl=gait(t + 0.56, 0.5, 0.2, 0.19, 0.1, 0.07))  # fmt: skip


def c_atk(i):  # 3 = ผงาดสุด, 4 = ตะปบพร้อมแทงงา (260 ms)
    return keyed(i, [(0, C_GUARD), (2.4, C_WIND), (4, C_HIT, 2.0), (6, C_REST), (10, C_GUARD)])


def c_die(i):
    return keyed(i, [(0, C_HURT), (2, C_KNEEL), (5, C_DOWN, 1.3), (7, C_DOWN)])


def c_hit(i):
    return mix(C_GUARD, C_HURT, at_frame(i, (0.8, 1.0, 0.4)))


Kochasi.BONES |= Kochasi.leg_bones()
Kochasi.ANIMS = [("idle", 6, 5, c_idle), ("walk", 8, 2, c_walk), ("atk", 10, 2, c_atk), ("die", 7, 3, c_die), ("hit", 3, 2, c_hit)]


# ---------- เหรา: ครึ่งนาคครึ่งจระเข้ สี่ขากางเตี้ย ปากยาวเขี้ยวเรียง หลังเกล็ดหนาม ----------
class Hera(Quad):
    """ฐานของทั้งสามสี: สีอยู่ใน PAL ของคลาสลูก รูปทรงและท่าใช้ร่วมกัน"""
    FLOW: ClassVar = {"crest": ((0, 0.12, 0.24), 0.1, 14)}

    PAL: ClassVar = {}
    LEGS: ClassVar = {
        "f": ("chest", ("upper", "fore", "paw"), ((0.13, -0.3, 0.34), (0.35, -0.2, 0.4), (0.4, -0.36, 0.07), (0.43, -0.5, 0.03)), (0.55, 0.35, 0.75)),
        "h": ("hips", ("upper", "fore", "paw"), ((0.12, 0.34, 0.33), (0.36, 0.22, 0.42), (0.4, 0.4, 0.07), (0.45, 0.27, 0.03)), (0.6, -0.4, 0.7)),
    }
    THROAT: ClassVar = [Vector((0, -0.34, 0.38)), Vector((0, -0.52, 0.52)), Vector((0, -0.62, 0.7)), Vector((0, -0.74, 0.84))]
    TAIL: ClassVar = [Vector((0, 0.5 + 0.145 * i, 0.31 - 0.031 * i)) for i in range(9)]
    J, BIG = (0, -0.74, 0.86), 1.22  # หัวปั้นรอบข้อคอแล้วขยาย
    EYE, R, LID, LOOK = (0.068, -0.122, 0.066), 0.05, (0.42, 0.3, 0.2), (0.66, -0.74, 0.12)
    BONES: ClassVar = {
        "hips": ((0, 0.32, 0.33), (0, 0.02, 0.35), None),
        "chest": ((0, 0.0, 0.35), (0, -0.34, 0.37), "hips"),
        "n0": (tuple(THROAT[0]), tuple(THROAT[1]), "chest"),
        "n1": (tuple(THROAT[1]), tuple(THROAT[2]), "n0"),
        "n2": (tuple(THROAT[2]), tuple(THROAT[3]), "n1"),
        "head": (J, (0, -1.2, 0.86), "n2"),
        "jaw": ((0, -0.8, 0.82), (0, -1.2, 0.8), "head"),
        "crest": ((0, -0.8, 0.96), (0, -0.68, 1.2), "head"),
    }
    for _i in range(8):
        BONES[f"u{_i}"] = (tuple(TAIL[_i]), tuple(TAIL[_i + 1]), f"u{_i - 1}" if _i else "hips")

    # --- รูปทรง ---
    @staticmethod
    def rump(P):
        return smin(ell(P, (0, 0.32, 0.325), (0.175, 0.27, 0.135)), ell(P, (0, 0.08, 0.32), (0.195, 0.28, 0.14)), 0.06)

    @staticmethod
    def ribs(P):
        return smin(ell(P, (0, -0.16, 0.335), (0.2, 0.26, 0.15)), ell(P, (0, -0.33, 0.35), (0.16, 0.15, 0.145)), 0.06)

    @classmethod
    def seg(cls, leg, i, r0, r1, bulge=None):
        a, b = cls.LEGS[leg][2][i : i + 2]

        def fn(P):
            d = cap(P, a, b, r0, r1)
            return smin(d, ell(P, *bulge), 0.03) if bulge else d

        return fn

    TOES: ClassVar = {"f": ((0.355, -0.5), (0.43, -0.535), (0.505, -0.5), (0.545, -0.42)), "h": ((0.37, 0.25), (0.45, 0.225), (0.53, 0.27), (0.565, 0.355))}

    @classmethod
    def paw(cls, leg):
        x, y, _ = cls.LEGS[leg][2][2]

        def fn(P):
            d = ell(P, (x + 0.015, y - 0.03, 0.045), (0.06, 0.07, 0.042))
            for tx, ty in cls.TOES[leg]:
                d = smin(d, cap(P, (x + 0.01, y - 0.03, 0.04), (tx, ty, 0.022), 0.027, 0.021), 0.012)
            return smax(d, 0.003 - P[2], 0.008)

        return fn

    @classmethod
    def shapes(cls):
        if "SHAPES" not in cls.__dict__:
            n, u = [tuple(q) for q in cls.THROAT], [tuple(q) for q in cls.TAIL]
            r = [0.135, 0.112, 0.093, 0.077, 0.062, 0.048, 0.035, 0.024, 0.013]
            cls.SHAPES = {
                "hips": cls.rump,
                "chest": cls.ribs,
                "n0": lambda P: cap(P, n[0], n[1], 0.135, 0.108),
                "n1": lambda P: cap(P, n[1], n[2], 0.108, 0.09),
                "n2": lambda P: cap(P, n[2], n[3], 0.09, 0.08),
                "fupper.L": cls.seg("f", 0, 0.085, 0.06),
                "ffore.L": cls.seg("f", 1, 0.062, 0.043, ((0.365, -0.24, 0.28), (0.062, 0.062, 0.08))),
                "fpaw.L": cls.paw("f"),
                "hupper.L": cls.seg("h", 0, 0.1, 0.068, ((0.25, 0.28, 0.37), (0.12, 0.085, 0.08))),
                "hfore.L": cls.seg("h", 1, 0.066, 0.045, ((0.375, 0.29, 0.28), (0.062, 0.066, 0.08))),
                "hpaw.L": cls.paw("h"),
            } | {f"u{i}": (lambda P, i=i: cap(P, u[i], u[i + 1], r[i], r[i + 1])) for i in range(8)}
        return cls.SHAPES

    @classmethod
    def trunk(cls, P):
        """ลำตัว คอ หาง ไม่รวมขา"""
        d = None
        for n, fn in cls.shapes().items():
            if not n.endswith(".L"):
                e = fn(P)
                d = e if d is None else smin(d, e, 0.045)
        return d

    @staticmethod
    def scale(P):
        """เกล็ดเหลื่อมบนหลังและข้าง 0..1"""
        x, y, z = P
        a = np.abs(x) * 0.9 + (0.5 - z) * 0.9
        s = y - 0.6 * z
        return np.abs(np.sin(a * 38 + s * 40) * np.sin(a * 38 - s * 40)) ** 0.6

    @classmethod
    def under(cls, P):
        """ใต้ท้องและหน้าคอ 0..1"""
        x, y, z = P
        belly = smoothstep(0.27, 0.23, z) * smoothstep(0.18, 0.13, np.abs(x)) * smoothstep(0.62, 0.5, y)
        front = -(y + 0.52) * 0.86 - (z - 0.52) * 0.55
        return np.maximum(belly, smoothstep(0.03, 0.06, front) * smoothstep(0.1, 0.07, np.abs(x)) * smoothstep(-0.36, -0.42, y))

    @classmethod
    def skin(cls, P):
        X = (np.abs(P[0]), P[1], P[2])
        d = cls.trunk(P)
        for leg in "fh":
            s = cls.shapes()
            d = smin(d, smin(smin(s[leg + "upper.L"](X), s[leg + "fore.L"](X), 0.025), s[leg + "paw.L"](X), 0.02), 0.045)
        k = cls.under(P)
        d = d - 0.0045 * cls.scale(P) * (1 - k) * smoothstep(0.08, 0.16, P[2])
        return d - 0.005 * k * np.abs(np.sin((P[1] - 0.8 * P[2]) * 46)) ** 0.5

    @classmethod
    def skin_paint(cls, P):
        x, y, z = P
        c = cls.PAL
        X = np.abs(x)
        p = Paint(P, c["skin"]).mix(c["shade"], 0.55 * smoothstep(0.1, 0.8, blotch(P, 11, 4)))
        k = cls.under(P)
        up = np.where(y > 0.5, 0.31 - 0.214 * (y - 0.5), np.where(y < -0.4, 9, 0.34))
        back = np.maximum(smoothstep(0.03, 0.11, z - up) * smoothstep(0.2, 0.1, X), smoothstep(-0.4, -0.46, y) * smoothstep(0.0, 0.07, (y + 0.52) * 0.86 + (z - 0.52) * 0.55))
        p.mix(c["back"], 0.85 * back)
        band = np.sin(y * math.tau / 0.23 + 1.4 * np.cos(X * 14))
        p.mix(c["back"], 0.7 * smoothstep(0.45, 0.7, band) * (1 - k) * smoothstep(-0.45, -0.3, y))
        p.mix(c["glow"], 0.85 * smoothstep(0.3, 0.42, band) * smoothstep(0.55, 0.45, band) * (1 - k) * smoothstep(-0.45, -0.3, y))
        p.mix(c["back"], 0.4 * smoothstep(0.3, 0.05, cls.scale(P)) * (1 - k))
        p.mix(c["back"], 0.75 * smoothstep(0.16, 0.04, z) * smoothstep(0.27, 0.33, X))
        return p.mix(c["belly"], 0.95 * k).mix(c["shade"], 0.55 * k * smoothstep(0.35, 0.08, np.abs(np.sin((y - 0.8 * z) * 46)))).c

    # --- หัว (พิกัดรอบข้อคอ หน้าไป -Y) ---
    @classmethod
    def local(cls, fn):
        return lambda P: fn(tuple((p - c) / cls.BIG for p, c in zip(P, cls.J)))

    @classmethod
    def grow(cls, fn):
        g = cls.local(fn)
        return lambda P: g(P) * cls.BIG

    @classmethod
    def skull(cls, P):
        x, y, z = P
        X = (np.abs(x), y, z)
        d = smin(ell(P, (0, -0.08, 0.025), (0.108, 0.13, 0.085)), cap(P, (0, 0.03, -0.02), (0, -0.08, 0), 0.07, 0.075), 0.04)
        d = smin(d, ell(P, (0, -0.25, 0.0), (0.068, 0.17, 0.042)), 0.05)
        d = smin(d, ell(P, (0, -0.38, 0.012), (0.056, 0.052, 0.04)), 0.03)  # จมูกโป่ง
        d = smin(d, ell(X, (0.082, -0.08, -0.02), (0.045, 0.08, 0.04)), 0.03)
        d = smin(d, path(X, *curve([(0.026, -0.24, 0.045), (0.056, -0.19, 0.086), (0.092, -0.13, 0.118), (0.11, -0.05, 0.112)], [0.01, 0.02, 0.022, 0.005])), 0.018)
        d = smax(d, -(eyeball(P, cls.EYE, cls.R) - 0.003), 0.01)
        d = smin(d, ell(X, (0.026, -0.4, 0.042), (0.02, 0.022, 0.018)), 0.012)
        d = smax(d, -ell(X, (0.03, -0.416, 0.05), (0.009, 0.013, 0.009)), 0.005)
        d = d - 0.003 * np.abs(np.sin(x * 88 + y * 66) * np.sin(x * 88 - y * 66)) ** 0.6 * smoothstep(0.0, 0.03, z)
        wave = 0.008 * np.sin((y + 0.1) * 34)
        return smax(d, -np.maximum(z + 0.026 + wave, y + 0.05), 0.007)

    @staticmethod
    def jaw(P):
        d = smin(ell(P, (0, -0.24, -0.045), (0.062, 0.165, 0.03)), ell(P, (0, -0.08, -0.04), (0.084, 0.08, 0.036)), 0.03)
        return smax(d, P[2] + 0.034 + 0.008 * np.sin((P[1] + 0.1) * 34), 0.007)

    @classmethod
    def head_paint(cls, P):
        x, y, z = P
        c = cls.PAL
        X = np.abs(x)
        p = Paint(P, c["skin"]).mix(c["shade"], 0.5 * smoothstep(0.1, 0.8, blotch(P, 24, 2)))
        p.mix(c["back"], 0.85 * smoothstep(0.045, 0.1, z)).mix(c["back"], 0.6 * smoothstep(0.028, 0.012, X) * smoothstep(0.02, 0.035, z))
        p.mix(c["belly"], 0.95 * smoothstep(-0.02, -0.036, z) * smoothstep(0.03, -0.03, y))
        p.mix(c["back"], 0.85 * smoothstep(-0.01, 0.04, y) * smoothstep(-0.05, 0.0, z))
        p.mix(c["glow"], 0.85 * smoothstep(0.018, 0.009, length(X - 0.073 + 0.12 * (y + 0.2), z - 0.012) * 1.0) * smoothstep(-0.36, -0.3, y) * smoothstep(-0.02, -0.08, y))
        lashes(p, P, cls.EYE, cls.R, *cls.LID)
        gum = smoothstep(-0.036, -0.03, z) * smoothstep(-0.018, -0.026, z) * smoothstep(0.075, 0.055, X)
        return p.mix("#5a1a2c", 0.9 * gum * (y < -0.06)).c

    @classmethod
    def eyes(cls, P):
        return eyeball(P, cls.EYE, cls.R)

    @classmethod
    def eye_paint(cls, P):
        return gaze(P, cls.EYE, cls.R, cls.LOOK, cls.PAL["eye"][:2] + (cls.PAL["eye"][1],), slit=True)

    @classmethod
    def lids(cls, P):
        return eyelid(P, cls.EYE, cls.R, *cls.LID)

    @staticmethod
    def teeth(upper):
        """เขี้ยวจระเข้เรียงสลับ ซี่หน้าใหญ่"""
        items = []
        for i in range(7):
            y = -0.4 + 0.045 * i + (0 if upper else 0.022)
            x = float(np.interp(y, [-0.42, -0.38, -0.3, -0.2, -0.1], [0.026, 0.05, 0.053, 0.056, 0.074]))
            big = i in (1, 4)
            h = (0.056 if big else 0.03) * (1 if upper else 0.8)
            items.append(fang((x, y, -0.024 if upper else -0.043), -h if upper else h, 0.0092 if big else 0.0072, (0.1, 0.25)))
        return lambda P: swarm((np.abs(P[0]), P[1], P[2]), items, 0.02)

    @staticmethod
    def tongue(P):
        X = (np.abs(P[0]), P[1], P[2])
        d = path(P, *curve([(0, -0.12, -0.036), (0, -0.3, -0.03), (0, -0.42, -0.034), (0, -0.48, -0.05)], [0.018, 0.014, 0.009, 0.007]))
        return smin(d, path(X, [(0, -0.475, -0.048), (0.014, -0.51, -0.052), (0.024, -0.54, -0.044)], [0.0065, 0.005, 0.0015]), 0.005)

    # --- หงอน ครีบ หนามหลัง ---
    @staticmethod
    def crest_items():
        up = (0, 0.05, 1)
        items = [flame((0, -0.1 + 0.055 * i, 0.09 - 0.012 * i), up, (0, 1, 0.25), s, 0.026, 0.45) for i, s in enumerate((0.2, 0.25, 0.2, 0.14))]
        return [*items, flame((0, -0.385, 0.045), up, (0, 1, 0.3), 0.1, 0.018, 0.5)]

    @staticmethod
    def ear_items():
        return [flame((0.09, -0.02, z), (1, 0.1, u), (0.35, 1, u), s, 0.022, 0.1) for z, u, s in ((0.04, 0.55, 0.2), (0.012, 0.15, 0.21), (-0.018, -0.25, 0.16))]

    @classmethod
    def spine_items(cls):
        """แถวเปลวกลางหลังจากท้ายทอยถึงปลายหาง + หนามข้างสองแถว"""
        if "SPINES" not in cls.__dict__:
            items = []
            for t, s in ((0.15, 0.11), (0.45, 0.13), (0.75, 0.14)):
                for a, b in zip(cls.THROAT, cls.THROAT[1:]):
                    c = a.lerp(b, t)
                    o = Vector((0, 0.8, 0.45)) if b.z < 0.8 else Vector((0, 1, 0.3))
                    items.append(flame(hit(cls.trunk, c, o.normalized()), o, (0, 0.35, -0.4) if b.z > 0.6 else (0, 1, 0), s * 0.85, 0.021, 0.3))
            for i in range(24):
                y = -0.2 + 0.078 * i
                z = 0.33 if y < 0.5 else 0.31 - 0.214 * (y - 0.5)
                s = float(np.interp(y, [-0.2, 0.1, 0.6, 1.3, 1.6], [0.14, 0.16, 0.13, 0.085, 0.06]))
                items.append(flame(hit(cls.trunk, (0, y, z), (0, 0, 1)), (0, 0.2, 1), (0, 1, 0.1), s, s * 0.17, 0.35, 3))
                if y < 1.15:
                    for x in (-1, 1):
                        o = Vector((x * 0.62, 0.05, 0.8)).normalized()
                        items.append(flame(hit(cls.trunk, (0, y + 0.035, z), o), o, (0, 1, 0), s * 0.52, s * 0.15, 0.25, 2))
            cls.SPINES = items
        return cls.SPINES

    @staticmethod
    def fin_items():
        """ปลายหางเปลวกนก"""
        items = [curve([(0, 1.56, 0.08), (0, 1.7, 0.09), (0, 1.84, 0.08), (0, 1.97, 0.13)], [0.016, 0.042, 0.027, 0.002])]
        for i, (m, s) in enumerate(((1, 0.2), (-1, 0.15), (1, 0.15))):
            items.append(flame((0, 1.58 + 0.05 * i, 0.08), (0, 0.25, m), (0, 1, 0.1 * m), s, 0.021, 0.1))
        return items

    @staticmethod
    def spur_items():
        spots = (((0.37, -0.17, 0.42), 0.15), ((0.385, -0.2, 0.3), 0.11), ((0.385, 0.25, 0.44), 0.16), ((0.4, 0.31, 0.32), 0.12))
        return [flame(root, (0.6, 0.6, 0.35), (0.1, 1, 0.3), size, 0.023, 0.15) for root, size in spots]

    @classmethod
    def claws(cls, P):
        items = []
        for leg in "fh":
            x, y, _ = cls.LEGS[leg][2][2]
            for tx, ty in cls.TOES[leg]:
                a = Vector((tx, ty, 0.028))
                u = (a - Vector((x + 0.01, y - 0.03, 0.028))).normalized()
                items.append(([tuple(a), tuple(a + u * 0.032 + Vector((0, 0, 0.004))), tuple(a + u * 0.06 + Vector((0, 0, -0.022)))], [0.0165, 0.011, 0.002]))
        return swarm((np.abs(P[0]), P[1], P[2]), items)

    @staticmethod
    def materials():
        S.material("skin", ("#22a8a2", 0.5, 0.0), tint=True, sss=0.05, grain=0.35, grain_scale=110, dirt=0.65, gloss=0.42, coat=0.06)
        S.material("eye", ("#f0ebe4", 0.08, 0.0), tint=True, gloss=0.6, coat=0.6)
        S.material("fin", ("#ef7a35", 0.5, 0.0), tint=True, sss=0.08, grain=0.3, grain_scale=70, dirt=0.5)
        S.material("bone", ("#fff4d8", 0.35, 0.0), coat=0.2)
        S.material("nail", ("#2a2320", 0.35, 0.0), dirt=0.3)
        S.material("tongue", ("#d8324a", 0.35, 0.0), coat=0.3)

    @classmethod
    def parts(cls, f):
        fire = cls.PAL["fin"]

        def fins(items, side=False):
            def q(P):
                return (np.abs(P[0]), P[1], P[2]) if side else P

            return (lambda P: swarm(q(P), items(), 0.02)), (lambda P: ember(q(P), items(), *fire))

        body = {n: fn for n, fn in cls.shapes().items() if not n.endswith(".L")}
        bones = soft(cls.shapes(), 0.02)
        w = cls.J
        crest, ear, spine, fin, spur = (fins(i, s) for i, s in ((cls.crest_items, False), (cls.ear_items, False), (cls.spine_items, False), (cls.fin_items, False), (cls.spur_items, True)))

        def at(lo, hi):
            return tuple(c + v * cls.BIG for c, v in zip(w, lo)), tuple(c + v * cls.BIG for c, v in zip(w, hi))

        return [
            ("skin", cls.skin, (-0.62, -0.88, -0.01), (0.62, 1.7, 0.96), 0.005 * f, "skin", bones, {"paint": cls.skin_paint}),
            ("skull", cls.grow(cls.skull), *at((-0.15, -0.45, -0.12), (0.15, 0.12, 0.16)), 0.003 * f, "skin", "head", {"paint": cls.local(cls.head_paint)}),
            ("jaw", cls.grow(cls.jaw), *at((-0.12, -0.43, -0.1), (0.12, 0.02, 0.0)), 0.003 * f, "skin", "jaw", {"paint": cls.local(cls.head_paint)}),
            ("eyes", cls.grow(cls.eyes), *(at(*eyebox(cls.EYE, cls.R))), 0.0017 * f, "eye", "head", {"paint": cls.local(cls.eye_paint)}),
            ("lids", cls.grow(cls.lids), *(at(*eyebox(cls.EYE, cls.R))), 0.002 * f, "skin", "head", {"paint": cls.local(lambda P: lashes(Paint(P, cls.PAL["back"]), P, cls.EYE, cls.R, *cls.LID).c)}),
            ("teeth_up", cls.grow(cls.teeth(True)), *at((-0.1, -0.43, -0.09), (0.1, -0.1, 0.0)), 0.0018 * f, "bone", "head", {}),
            ("teeth_low", cls.grow(cls.teeth(False)), *at((-0.1, -0.43, -0.07), (0.1, -0.06, 0.02)), 0.0018 * f, "bone", "jaw", {}),
            ("tongue", cls.grow(cls.tongue), *at((-0.04, -0.56, -0.07), (0.04, -0.1, 0.0)), 0.002 * f, "tongue", "jaw", {}),
            ("crest", cls.grow(crest[0]), *at((-0.05, -0.43, 0.0), (0.05, 0.36, 0.42)), 0.003 * f, "fin", "crest", {"paint": cls.local(crest[1])}),
            ("ear", cls.grow(ear[0]), *at((0.05, -0.08, -0.16), (0.34, 0.24, 0.28)), 0.003 * f, "fin", "head", {"mirror": True, "paint": cls.local(ear[1])}),
            ("spines", spine[0], (-0.24, -0.86, 0.02), (0.24, 1.72, 1.02), 0.0036 * f, "fin", soft(body, 0.02), {"paint": spine[1]}),
            ("tail_fin", fin[0], (-0.06, 1.5, -0.12), (0.06, 2.0, 0.3), 0.003 * f, "fin", "u7", {"paint": fin[1]}),
            ("spurs", spur[0], (-0.56, -0.24, 0.22), (0.56, 0.52, 0.62), 0.003 * f, "fin", bones, {"paint": spur[1]}),
            ("claws", cls.claws, (-0.68, -0.64, -0.01), (0.68, 0.42, 0.07), 0.0025 * f, "nail", soft({"fpaw.L": lambda P: length(P[0] - 0.45, P[1] + 0.5), "hpaw.L": lambda P: length(P[0] - 0.47, P[1] - 0.28)}, 0.02), {}),
        ]  # fmt: skip

    @staticmethod
    def strands():
        return []

    @classmethod
    def apply(cls, po, p):
        po.begin()
        po.offset = Vector(p["off"])
        x, y, z = p["hips"]
        po.turn("hips", x, y + p["roll"], z)
        for b in ("chest", "n0", "n1", "n2", "head"):
            po.turn(b, *p[b])
        po.turn("jaw", p["jaw"])
        po.turn("crest", p["crest"])
        for i, (a, b) in enumerate(zip(p["bend"], p["wag"])):
            po.turn(f"u{i}", a, 0, b)
        cls.legs(po, p)


H_GUARD = {
    "off": (0, 0, 0), "hips": (0, 0, 0), "chest": (0, 0, 0), "n0": (0, 0, 0), "n1": (0, 0, 0), "n2": (0, 0, 0), "head": (8, 0, 0), "jaw": 6.0, "crest": 0.0, "roll": 0.0,
    "bend": (0.0,) * 8, "wag": (-10.0, -14.0, -16.0, -14.0, -8.0, 6.0, 20.0, 28.0),
    "fl": ((0.4, -0.42, 0.07), 0.0), "fr": ((-0.4, -0.28, 0.07), 0.0), "hl": ((0.4, 0.34, 0.07), 0.0), "hr": ((-0.4, 0.46, 0.07), 0.0),
}  # fmt: skip
H_WIND = dict(
    H_GUARD,
    off=(0, 0.14, -0.02),
    hips=(-6, 0, 0),
    chest=(-10, 0, 0),
    n0=(-20, 0, 0),
    n1=(-14, 0, 0),
    n2=(20, 0, 0),
    head=(18, 0, 0),
    jaw=26.0,
    crest=-14.0,
    wag=(-16.0, -20.0, -22.0, -18.0, -8.0, 12.0, 28.0, 34.0),
)
H_HIT = dict(H_GUARD, off=(0, -0.36, -0.01), hips=(2, 0, 0), chest=(6, 0, 0), n0=(28, 0, 0), n1=(24, 0, 0), n2=(-10, 0, 0), head=(-34, 0, 0), jaw=40.0, crest=20.0, wag=(4.0, 4.0, 2.0, -2.0, -6.0, -10.0, -10.0, -8.0),
             fl=((0.42, -0.72, 0.07), 0.0), fr=((-0.42, -0.62, 0.07), 0.0), hl=((0.38, 0.2, 0.09), 20.0), hr=((-0.38, 0.3, 0.1), 28.0))  # fmt: skip
H_REST = dict(H_HIT, off=(0, -0.28, 0), n0=(20, 0, 0), n1=(18, 0, 0), head=(-26, 0, 0), jaw=5.0, crest=-6.0, wag=(-4.0, -4.0, -6.0, -8.0, -4.0, 4.0, 10.0, 12.0))
H_HURT = dict(H_GUARD, off=(0, -0.08, 0.02), hips=(-4, 0, 8), chest=(-8, 6, 10), n0=(-16, 0, 14), n1=(-10, 0, 12), n2=(4, 0, 8), head=(-10, 14, 6), jaw=34.0, crest=18.0, wag=(18.0, 24.0, 24.0, 18.0, 4.0, -16.0, -28.0, -30.0), bend=(-4.0, 6.0, 4.0, 2.0, 0.0, 0.0, 0.0, 0.0),
              fl=((0.42, -0.5, 0.17), 24.0), fr=((-0.4, -0.38, 0.07), 0.0), hl=((0.4, 0.28, 0.07), 0.0), hr=((-0.4, 0.38, 0.07), 0.0))  # fmt: skip
H_SINK = dict(H_GUARD, off=(0, 0.02, -0.12), hips=(2, 14, 0), chest=(4, 0, 0), n0=(24, 0, 8), n1=(22, 0, 6), n2=(0, 0, 0), head=(-14, 10, 10), jaw=20.0, crest=8.0)
H_DOWN = dict(H_GUARD, off=(0.02, -0.06, -0.14), n0=(30, 0, 0), n1=(26, 0, 0), n2=(4, 0, 0), head=(-8, 0, 0), jaw=30.0, crest=10.0, roll=98.0, bend=(-14.0, -16.0, -16.0, -14.0, -8.0, 4.0, 16.0, 22.0), wag=(-6.0, -4.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
              fl=((-0.36, -0.5, 0.08), 40.0), fr=((-0.34, -0.34, 0.36), 60.0), hl=((-0.4, 0.2, 0.08), 50.0), hr=((-0.34, 0.42, 0.34), 30.0))  # fmt: skip


def h_idle(i):
    s, c = math.sin(i / 6 * math.tau), math.cos(i / 6 * math.tau)
    tail = tuple(w + 7 * math.sin(i / 6 * math.tau - 0.5 * k) for k, w in enumerate(H_GUARD["wag"]))
    return dict(H_GUARD, off=(0, 0, 0.006 * s), n0=(1.5 * s, 0, 3 * c), n1=(-1.5 * s, 0, 3 * c), head=(8 - 1.5 * s, 0, -4 * c), jaw=6 + 4 * s, crest=4 * c, wag=tail)


def h_walk(i):
    """คลานแบบจระเข้: ตัวส่ายเป็นคลื่นต่อเนื่องถึงหาง ขาทแยงคู่"""
    t = i / 8
    s, c, c2 = math.sin(t * math.tau), math.cos(t * math.tau), math.cos(2 * t * math.tau)
    tail = tuple(13 * (1 + 0.12 * k) * math.sin(t * math.tau - 0.75 * k - 0.4) for k in range(8))
    return dict(H_GUARD, off=(0.03 * s, 0, 0.012 * c2), hips=(0, 2 * s, -11 * c), chest=(0, -3 * s, 18 * c), n0=(0, 0, -5 * c), n1=(0, 0, -5 * c), n2=(0, 0, -3 * c), head=(8 + c2, 0, 5 * c), jaw=8 + 3 * c2, crest=5 * c2, wag=tail,
                fl=gait(t, -0.36, 0.4, 0.17, 0.09, 0.07), fr=gait(t + 0.5, -0.36, -0.4, 0.17, 0.09, 0.07), hr=gait(t + 0.05, 0.4, -0.4, 0.17, 0.09, 0.07), hl=gait(t + 0.55, 0.4, 0.4, 0.17, 0.09, 0.07))  # fmt: skip


def h_atk(i):  # 3 = ง้างสุด, 4 = งับถึงตัว (260 ms)
    return keyed(i, [(0, H_GUARD), (2.4, H_WIND), (4, H_HIT, 2.2), (5.5, H_REST), (10, H_GUARD)])


def h_die(i):
    return keyed(i, [(0, H_HURT), (1.8, H_SINK), (5, H_DOWN, 1.2), (7, H_DOWN)])


def h_hit(i):
    return mix(H_GUARD, H_HURT, at_frame(i, (0.8, 1.0, 0.4)))


Hera.BONES |= Hera.leg_bones()
Hera.ANIMS = [("idle", 6, 5, h_idle), ("walk", 8, 2, h_walk), ("atk", 10, 2, h_atk), ("die", 7, 3, h_die), ("hit", 3, 2, h_hit)]


class HeraDusk(Hera):  # ป่าและหนอง: ดำอมเขียว ลายฟ้า ครีบม่วง
    PAL: ClassVar = {
        "skin": "#4a7468",
        "shade": "#2f5049",
        "back": "#1b2628",
        "belly": "#b9c4a2",
        "glow": "#3fe0d2",
        "fin": ("#4a1f78", "#a044cf", "#f09be8"),
        "eye": ("#8a1408", "#ff6a2a", "#ffe2b0"),
    }


class HeraGold(Hera):  # ทะเลทราย: ทองส้ม ครีบเขียวหยก
    PAL: ClassVar = {
        "skin": "#cf9440",
        "shade": "#a8662a",
        "back": "#6e3318",
        "belly": "#f6e4b4",
        "glow": "#ffe07a",
        "fin": ("#0c4d58", "#1f9f94", "#a6f0cf"),
        "eye": ("#7a2a08", "#ffd21e", "#fff3cf"),
    }


class HeraFrost(Hera):  # หิมะ: ฟ้าน้ำแข็ง ครีบน้ำเงินปลายขาว
    PAL: ClassVar = {
        "skin": "#78afcb",
        "shade": "#5488ae",
        "back": "#264f7c",
        "belly": "#eff7f8",
        "glow": "#e6fbff",
        "fin": ("#23408f", "#5c9bea", "#f4fdff"),
        "eye": ("#0c3a7a", "#7ff0ff", "#f0fbff"),
    }


KINDS = {"kumbhan": Kumbhan, "naga": Naga, "pret": Pret, "kochasi": Kochasi, "hera0": HeraDusk, "hera1": HeraGold, "hera2": HeraFrost}


SUB = 4  # ช่วงย่อยต่อเฟรมของการคำนวณแรงเฉื่อย


def sway(po, flow, state):
    """ขน ผม ปีก ชายผ้า ตามตัวช้ากว่าและแกว่งเลยเล็กน้อยก่อนนิ่ง · flow = {กระดูก: (ทิศปลาย, สปริง, มุมสูงสุด)}"""
    for b, (tip, k, most) in flow.items():
        po.G[b] = po.G.get(b, po.parent(b)).copy()
        a, u = po.head(b), po.G[b] @ Vector(tip)
        goal = a + u
        x, v = state.get(b, (goal, Vector()))
        v = v * 0.76 + (goal - x) * k
        x = a + (x + v - a).normalized() * u.length
        state[b] = x, v
        q = u.rotation_difference(x - a)
        if q.angle > math.radians(most):
            q = Quaternion(q.axis, math.radians(most))
            state[b] = a + q @ u, v * 0.5
        turn = q.to_matrix()
        for n in po.G:  # กระดูกลูกหมุนตามไปด้วย
            up = n
            while up and up != b:
                up = po.bones[up][2]
            if up:
                po.G[n] = turn @ po.G[n]


def animate(rig, K):
    """อบท่าเป็นแอ็กชันแยกชื่อ เฟรมที่ render_sprites.py ใช้ = 1, 1+ก้าว, 1+2×ก้าว, …"""
    po = S.Poser(rig, K.BONES)
    rig.animation_data_create()
    for name, n, gap, fn in K.ANIMS:
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        state = {}
        for i in range(-2 * n * SUB if name in ("idle", "walk") else 0, (n - 1) * SUB + 1):  # ท่าวนเริ่มก่อนสองรอบ ต้นกับท้ายจึงต่อกันเนียน
            K.apply(po, fn(i / SUB))
            sway(po, K.FLOW, state)
            if i >= 0 and i % SUB == 0:
                po.key(1 + i // SUB * gap)
    rig.animation_data.action = bpy.data.actions["idle"]
    rig["himavanta_anims"] = json.dumps([[a, n, gap] for a, n, gap, _ in K.ANIMS])


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--kind", required=True, choices=sorted(KINDS))
    ap.add_argument("--out", default="", help="ค่าเริ่มต้น E:/rpg-build/models/<ตัว>.blend")
    ap.add_argument("--coarse", type=float, default=1.0, help="คูณขนาดช่องตาข่าย (2 = ร่างเร็ว)")
    a = ap.parse_args(argv)
    K = KINDS[a.kind]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    coll = bpy.data.collections.new(a.kind)
    bpy.context.scene.collection.children.link(coll)
    K.materials()
    theme()
    rig = S.armature(a.kind + "_rig", K.BONES, coll)
    with ThreadPoolExecutor(6) as pool:  # numpy ปล่อย GIL ระหว่างคำนวณ
        made = list(pool.map(lambda j: S.Part(*j[:7], **j[7]), K.parts(a.coarse)))
    made += [S.Strands(name, groups, material, bones, carry=True) for name, groups, material, bones in K.strands()]
    for part in made:
        part.build(rig, K.BONES, coll)
    S.finish(rig)
    animate(rig, K)
    out = Path(a.out or f"E:/rpg-build/models/{a.kind}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    total = sum(len(o.data.polygons) for o in rig.children)
    print(f"{a.kind}: {len(rig.children)} ชิ้น · {total:,} หน้า · {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
