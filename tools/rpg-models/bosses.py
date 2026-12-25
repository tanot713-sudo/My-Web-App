"""ปั้นบอสโลกของ Himavanta: ต่อยอดโครงกระดูกและท่าจาก monsters.py ให้มีรูปร่างของตัวเอง (Blender 5.x)

ใช้:  blender -b --factory-startup -P tools/rpg-models/bosses.py -- --kind boss_snow [--coarse 2]
      blender -b E:/rpg-build/models/boss_snow.blend -P tools/rpg-models/render_sprites.py -- --kind boss_snow --frame 256 --span 3.9 --center 0.78 --quality 75 --out assets/rpg/sprites/mon

span/center/quality: snow 3.9/0.78/75 · north 4.2/1.07/74 · desert 4.6/0.4/70 · swamp 3.2/0.5/82 · badlands 3.9/1.05/76

ขนาดปั้นเท่ามอนธรรมดา เกมขยายบอส 1.6 เท่าเอง · ชื่อตัว = boss_<รหัสบอส> ลงทะเบียนใน KINDS ท้ายไฟล์
"""

import math
import sys
from pathlib import Path
from typing import ClassVar

import bpy  # noqa: F401 — ต้องรันใน Blender
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import monsters as M
import sculpt as S
from monsters import BACK, UP, Paint, blotch, ember, flame, hexa, hit, keyed, smoothstep, soft, step, swarm
from sculpt import cap, curve, ell, length, path, smax, smin


# ---------- ใช้ร่วมกัน ----------
def dye(paint, *stops, keep=0.18):
    """ย้อมสีชุดใหม่ตามความสว่างของลายเดิม (มืด → สว่าง) ลวดลายจึงอยู่ครบ"""
    ramp = np.array([np.ravel(hexa(s))[:3] for s in stops])

    def fn(P):
        c = np.asarray(paint(P))
        t = np.clip(c[..., :3] @ np.array([0.3, 0.59, 0.11]), 0, 1) ** 0.45
        at = np.linspace(0.25, 0.92, len(ramp))
        new = np.stack([np.interp(t, at, ramp[:, i]) for i in range(3)], -1)
        out = c.copy()
        out[..., :3] = new * (1 - keep) + c[..., :3] * keep
        return out

    return fn


def strand_material(name, color):
    """ขน/ผม: สี × ความสว่างตามเส้น"""
    S.material(name, (color, 0.6, 0.0), gloss=0.25)
    nt = S.MATS[name].node_tree
    at, mul = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeMix")
    at.attribute_name = "tint"
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs[0].default_value, mul.inputs[6].default_value = 1, S.rgb(color)
    nt.links.new(at.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], nt.nodes["Principled BSDF"].inputs["Base Color"])


def mirror(P):
    return (np.abs(P[0]), P[1], P[2])


def redo(parts, drop=(), dyed=None, **new):
    """รายการชิ้นของตัวแม่ → ตัดบางชิ้น ย้อมสี หรือแทนค่าบางช่อง {ชื่อ: {ลำดับช่อง: ค่า}}"""
    out = []
    for p in parts:
        if p[0] in drop:
            continue
        p = list(p)
        if dyed and p[5] == "skin" and "paint" in p[7]:
            p[7] = p[7] | {"paint": dye(p[7]["paint"], *dyed)}
        for i, v in new.get(p[0], {}).items():
            p[i] = v
        out.append(tuple(p))
    return out


def ellipse(c, rx, ry, r, n=28, tilt=0.0):
    """ห่วงรีเป็นเส้นปิด ใช้กับ swarm"""
    pts = [(c[0] + rx * math.sin(a), c[1] - ry * math.cos(a), c[2] + tilt * math.cos(a)) for a in np.linspace(0, math.tau, n + 1)]
    return pts, [r] * (n + 1)


# ---------- Kumbhan Chieftain: หัวหน้ากุมภัณฑ์แดนหิมะ เขาควายยักษ์ ผ้าคลุมขน กระบองน้ำแข็ง ----------
class Chieftain(M.Kumbhan):
    CLUB = 1.28
    HORN: ClassVar = curve([(0.1, -0.03, 1.44), (0.25, 0.0, 1.5), (0.42, 0.0, 1.55), (0.53, -0.04, 1.7), (0.5, -0.1, 1.88), (0.42, -0.13, 1.98)], [0.062, 0.066, 0.056, 0.042, 0.022, 0.003])

    @classmethod
    def club_local(cls, P):
        return tuple(q / cls.CLUB for q in (P[0] + cls.FIST.x, P[2] - cls.FIST.z, -(P[1] - cls.FIST.y)))

    @classmethod
    def horns(cls, P):
        k = swarm(mirror(P), [cls.HORN], 0.02, along=True)
        return swarm(mirror(P), [cls.HORN], 0.02) + 0.0035 * np.sin(k * 95) * smoothstep(0.75, 0.55, k)

    @classmethod
    def horn_paint(cls, P):
        k = swarm(mirror(P), [cls.HORN], 0.02, along=True)
        return Paint(P, "#4b3a30").mix("#8d7760", smoothstep(0.2, 0.5, k)).mix("#efe3c6", smoothstep(0.5, 0.85, k)).c

    @classmethod
    def bands(cls, P):
        """ปลอกทองรัดเขา และบ่าเหล็กหุ้มหนาม"""
        pts, rad = cls.HORN
        items = []
        for i in (6, 8, 17):
            a, b = Vector(pts[i]), Vector(pts[i + 1])
            items.append(([tuple(a), tuple(a.lerp(b, 0.5))], [rad[i] + 0.012] * 2))
        d = swarm(mirror(P), items)
        X = mirror(P)
        dome = smax(np.abs(ell(X, (0.33, 0.03, 1.07), (0.15, 0.145, 0.13))) - 0.01, 1.04 + 0.35 * (X[0] - 0.33) - X[2], 0.008)
        return np.minimum(d, dome)

    @staticmethod
    def spikes(P):
        items = []
        for a, b, r in (
            ((0.3, -0.02, 1.17), (0.33, -0.05, 1.36), 0.034),
            ((0.39, 0.03, 1.15), (0.5, 0.03, 1.31), 0.034),
            ((0.45, 0.04, 1.08), (0.6, 0.05, 1.15), 0.03),
            ((0.31, 0.11, 1.14), (0.36, 0.22, 1.29), 0.03),
        ):
            items.append(([a, b], [r, 0.002]))
        return swarm(mirror(P), items)

    @classmethod
    def ice(cls, P):
        """ผลึกน้ำแข็งแทงออกจากหัวกระบอง"""
        u, v, w = cls.club_local(P)
        d = None
        for i in range(11):
            a, c = i * 2.4, 0.47 + 0.032 * i
            x, y = math.cos(a), math.sin(a)
            s = 0.13 + 0.05 * (i % 3)
            p, q = Vector((x * 0.06, y * 0.06, c)), Vector((x * (0.07 + s), y * (0.07 + s), c + 0.09))
            n = (q - p).normalized()
            t = (u - p.x) * n.x + (v - p.y) * n.y + (w - p.z) * n.z
            e1 = n.cross(UP).normalized()
            e2 = n.cross(e1)
            g = [(u - p.x) * e.x + (v - p.y) * e.y + (w - p.z) * e.z for e in (e1, e2)]
            hx = np.maximum(np.abs(g[0]), 0.5 * np.abs(g[0]) + 0.866 * np.abs(g[1]))  # หน้าตัดหกเหลี่ยม
            L = (q - p).length
            e = np.maximum(hx - 0.036 * np.clip((L - t) / (L * 0.45), 0, 1), np.maximum(-t, t - L)) * 0.8
            d = e if d is None else np.minimum(d, e)
        return d * cls.CLUB

    @classmethod
    def mantle(cls):
        """ผ้าคลุมบ่าขนสัตว์หนา แหวกด้านหน้า"""
        g = np.random.default_rng(9)

        def body(P):
            return smin(cls.chest(P), cls.upper_arm(mirror(P)), 0.05)

        c, groups = Vector((0, 0.05, 1.0)), []
        for _ in range(300):
            a, h = g.uniform(-2.5, 2.5), g.uniform(-0.15, 0.95)
            u = Vector((math.sin(a), math.cos(a) * 0.9, h)).normalized()
            r = np.array(hit(body, c, u))
            if r[1] < -0.02 and abs(r[0]) < 0.17:
                continue
            o = np.array([u.x, u.y, 0.0])
            n, m = 24, 8
            s = np.linspace(0, 1, m)[None, :, None]
            size = g.uniform(0.15, 0.25)
            q = (
                r
                + g.normal(size=(n, 1, 3)) * 0.02 * (1 - 0.6 * s)
                + (o * (0.35 * s + 0.12 * np.sin(s * 3)) + np.array([0, 0, 0.16]) * np.sin(s * 3.1) - np.array([0, 0, 0.95]) * s**1.6) * size * g.uniform(0.75, 1.1, (n, 1, 1))
            )
            tone = np.clip(0.45 + 0.75 * s[..., 0] + g.normal(size=(n, 1)) * 0.12, 0.25, 1.5)
            groups.append((q, 0.0056, tone * np.ones((n, m))))
        return groups

    @classmethod
    def materials(cls):
        super().materials()
        S.material("cloth", ("#20305c", 0.82, 0.0), ("#d9a441", 0.5, 0.35), sheen=0.15, grain=0.4, grain_scale=220, dirt=0.6)
        S.material("horn", ("#8d7760", 0.42, 0.0), tint=True, grain=0.35, grain_scale=60, dirt=0.6, coat=0.1)
        S.material("steel", ("#c9973f", 0.35, 1.0), grain=0.2, dirt=0.7)
        S.material("ice", ("#9fe4ff", 0.08, 0.0), coat=0.8, emit=0.18)
        strand_material("fur", "#d6d3cc")
        strand_material("strand", "#c9d3dc")

    @classmethod
    def parts(cls, f):
        k = cls.CLUB
        big = {2: (-0.8, -0.05 - 0.9 * k, 0.24), 3: (-0.3, 0.2, 0.68)}
        base = redo(
            super().parts(f),
            dyed=("#142036", "#3f6388", "#b4c9d6"),
            club=big,
            grip={2: (-0.62, -0.24, 0.39), 3: (-0.48, 0.14, 0.52)},
            iron={2: (-0.8, -1.1, 0.2), 3: (-0.3, -0.36, 0.72)},
        )
        return [
            *base,
            ("horns", cls.horns, (-0.62, -0.2, 1.36), (0.62, 0.09, 2.0), 0.0038 * f, "horn", "head", {"paint": cls.horn_paint}),
            ("bands", cls.bands, (-0.6, -0.2, 0.96), (0.6, 0.22, 1.8), 0.0035 * f, "steel", soft({"head": lambda P: 1.32 - P[2], "upper_arm.L": lambda P: P[2] - 1.32}, 0.01), {}),
            ("spikes", cls.spikes, (-0.62, -0.09, 1.02), (0.62, 0.24, 1.38), 0.003 * f, "bone", soft({"upper_arm.L": lambda P: P[0] * 0}, 0.01), {}),
            ("ice", cls.ice, (-0.95, -1.25, 0.05), (-0.15, -0.5, 0.88), 0.004 * f, "ice", "hand.R", {}),
        ]  # fmt: skip

    @classmethod
    def strands(cls):
        def bones(P):
            k = smoothstep(0.24, 0.4, np.abs(P[0])) * 0.75
            left = P[0] > 0
            return {"chest": 1 - k, "upper_arm.L": k * left, "upper_arm.R": k * ~left}

        return [*super().strands(), ("mantle", cls.mantle(), "fur", bones)]


# ---------- Pret Lord: จ้าวเปรต สี่แขนประคองไฟวิญญาณ มงกุฎกระดูก ผ้าคลุมขาด ----------
class PretLord(M.Pret):
    D = Vector((-0.02, 0.05, -0.16))  # แขนคู่ที่สองอยู่ใต้คู่แรก
    BONES: ClassVar = dict(M.Pret.BONES) | {"cape0": ((0, 0.16, 1.62), (0, 0.24, 1.1), "chest"), "cape1": ((0, 0.24, 1.1), (0, 0.34, 0.5), "cape0")}
    for _s, _m in ((".L", 1), (".R", -1)):
        _f = Vector((_m, 1, 1))
        _j = (tuple((M.Pret.SHOULDER + D) * _f), tuple((M.Pret.ELBOW + D) * _f), tuple((M.Pret.WRIST + D) * _f), tuple((M.Pret.PALM + D) * _f))
        BONES |= {
            "upper_arm2" + _s: (_j[0], _j[1], "chest"),
            "forearm2" + _s: (_j[1], _j[2], "upper_arm2" + _s),
            "hand2" + _s: (_j[2], _j[3], "forearm2" + _s),
            "soul" + _s: (_j[3], tuple(Vector(_j[3]) + Vector((-0.3 * _m, 0, 0))), "hand2" + _s),
        }

    @classmethod
    def low(cls, fn, two=True):
        """รูปทรงแขนคู่แรก เลื่อนไปเป็นคู่ที่สอง"""
        return lambda P: fn(tuple(p - d for p, d in zip(mirror(P) if two else P, cls.D)))

    @classmethod
    def soul_items(cls):
        c = cls.PALM + cls.D
        items = [curve([(c.x - 0.05, c.y, c.z), (c.x - 0.13, c.y, c.z + 0.01), (c.x - 0.24, c.y + 0.02, c.z - 0.02), (c.x - 0.36, c.y, c.z + 0.02)], [0.05, 0.075, 0.04, 0.003])]
        for i in range(6):
            a = i * math.tau / 6
            o = Vector((0, math.cos(a), math.sin(a)))
            items.append(flame(c + Vector((-0.06, 0, 0)) + o * 0.03, o, (-1, 0, 0), 0.16 + 0.04 * (i % 2), 0.03, -0.12))
        return items

    @classmethod
    def soul(cls, P):
        return swarm(mirror(P), cls.soul_items())

    CROWN = Vector((0, -0.058, 2.27))

    @classmethod
    def crown_items(cls):
        c, items = cls.CROWN, []
        for i in range(13):
            a = i / 13 * math.tau
            s, k = math.sin(a), -math.cos(a)
            h = 0.36 if i == 0 else (0.3 if i % 2 == 0 else 0.19)
            p = c + Vector((s * 0.145, k * 0.175, 0))
            items.append(
                curve(
                    [tuple(p - UP * 0.03), tuple(p + Vector((s * 0.05, k * 0.05, h * 0.4))), tuple(p + Vector((s * 0.045, k * 0.045, h * 0.75))), tuple(p + Vector((s * 0.015, k * 0.01, h)))],
                    [0.026, 0.024, 0.016, 0.002],
                )
            )
        return items

    @classmethod
    def crown(cls, P):
        return swarm(P, cls.crown_items())

    @classmethod
    def circlet(cls, P):
        c = cls.CROWN
        return swarm(P, [ellipse(c, 0.153, 0.185, 0.02), ellipse(c - UP * 0.032, 0.158, 0.19, 0.012), ellipse(c + UP * 0.03, 0.15, 0.182, 0.011)])

    @classmethod
    def gem(cls, P):
        return ell(P, (0, cls.CROWN.y - 0.2, cls.CROWN.z), (0.024, 0.018, 0.034))

    @staticmethod
    def cape_at(P):
        x, y, z = P
        k = np.clip(1.68 - z, 0, 1.3)
        a = np.arctan2(x, y - 0.02)  # 0 = กลางหลัง
        rx, ry = 0.27 + 0.13 * k, 0.17 + 0.17 * k
        fold = 0.02 * np.sin(a * 9 + 2 * np.sin(z * 5)) * smoothstep(0.05, 0.5, k)
        return (length(x / rx, (y - 0.02) / ry) - 1) * np.minimum(rx, ry) - fold, a

    @staticmethod
    def cape_hem(a):
        return 0.42 + 0.07 * np.sin(a * 4 + 1) + 0.09 * np.abs(np.sin(a * 5.5)) + 0.03 * np.sin(a * 19)

    @classmethod
    def cape(cls, P):
        d, a = cls.cape_at(P)
        z = P[2]
        d = smax(np.abs(d) - 0.0085, np.maximum(z - 1.69, (cls.cape_hem(a) - z) * 0.6), 0.005)
        d = smax(d, (np.abs(a) - 1.5 + 0.15 * smoothstep(1.4, 0.6, z)) * 0.25, 0.006)
        for t, top, w in ((0.35, 0.95, 0.1), (-0.6, 0.85, 0.12), (1.05, 0.8, 0.1), (-1.15, 1.0, 0.08)):
            d = smax(d, -((np.abs(a - t) - w * np.clip((top - z) / 0.35, 0, 1)) * 0.25), 0.004)
        return d

    @classmethod
    def cape_mask(cls, P):
        _, a = cls.cape_at(P)
        h = P[2] - cls.cape_hem(a)
        return np.maximum(smoothstep(0.022, 0.014, np.abs(h - 0.1)), smoothstep(0.012, 0.006, np.abs(h - 0.15)))

    @staticmethod
    def cape_bones(P):
        k, j = smoothstep(1.66, 1.45, P[2]), smoothstep(1.25, 0.95, P[2])
        return {"chest": 1 - k, "cape0": k * (1 - j), "cape1": k * j}

    @staticmethod
    def pauldron(P):
        """กระดูกซี่โครงซ้อนเป็นเกราะบ่า"""
        items = []
        for i in range(4):
            y = -0.05 + 0.055 * i
            items.append(curve([(0.13, y, 1.69), (0.24, y - 0.01, 1.76), (0.34, y, 1.76), (0.43, y + 0.02, 1.84 + 0.03 * (i % 2))], [0.022, 0.027, 0.02, 0.002]))
        return swarm(mirror(P), items)

    @classmethod
    def materials(cls):
        super().materials()
        S.material("cloth", ("#241a33", 0.88, 0.0), ("#c9a04a", 0.5, 0.4), sheen=0.12, grain=0.45, grain_scale=200, dirt=0.6)
        S.material("eye", ("#ff5a3a", 0.2, 0.0), tint=True, emit=0.2, coat=0.4)
        S.material("soul", ("#3fe8c0", 0.4, 0.0), tint=True, emit=0.25, sss=0.1)
        S.material("gold", ("#d9a441", 0.32, 1.0), dirt=0.65)
        S.material("ruby", ("#c01626", 0.12, 0.0), coat=0.9, emit=0.2)
        strand_material("strand", "#d8d2dc")

    @classmethod
    def parts(cls, f):
        arm = {n + "2.L": cls.low(getattr(cls, n), False) for n in ("upper_arm", "forearm")}
        base = redo(super().parts(f), drop=("bowl", "cord"), dyed=("#1d2a2c", "#5f7f78", "#d5dccb"))
        skin = dye(cls.skin_paint, "#1d2a2c", "#5f7f78", "#d5dccb")
        dx, dy, dz = cls.D
        return [
            *base,
            ("arms2", cls.low(lambda P: smin(cls.upper_arm(P), cls.forearm(P), 0.014)), (-0.42, -0.1, 0.55), (0.42, 0.2, 1.55), 0.004 * f, "skin", soft(arm, 0.02), {"paint": skin}),
            ("hand2", cls.low(cls.hand, False), (0.28 + dx, -0.25 + dy, 0.27 + dz), (0.42, 0.12 + dy, 0.83 + dz), 0.003 * f, "skin", "hand2.L", {"mirror": True, "paint": skin}),
            ("nails2", cls.low(cls.nails, False), (0.25, -0.27 + dy, 0.2 + dz), (0.42, 0.13 + dy, 0.55 + dz), 0.002 * f, "nail", "hand2.L", {"mirror": True}),
            ("soul", cls.soul, (0.0, -0.24, 0.18), (0.34, 0.24, 0.68), 0.004 * f, "soul", "soul.L", {"mirror": True, "paint": lambda P: ember(mirror(P), cls.soul_items(), "#f2fff0", "#4ff0c4", "#0f8fa0")}),
            ("crown", cls.crown, (-0.25, -0.33, 2.2), (0.25, 0.2, 2.66), 0.003 * f, "bone", "head", {}),
            ("circlet", cls.circlet, (-0.19, -0.27, 2.2), (0.19, 0.15, 2.33), 0.0028 * f, "gold", "head", {}),
            ("gem", cls.gem, (-0.04, -0.29, 2.22), (0.04, -0.23, 2.32), 0.0018 * f, "ruby", "head", {}),
            ("cape", cls.cape, (-0.5, -0.06, 0.28), (0.5, 0.5, 1.72), 0.0045 * f, "cloth", cls.cape_bones, {"mask": cls.cape_mask}),
            ("pauldron", cls.pauldron, (-0.46, -0.1, 1.62), (0.46, 0.17, 1.92), 0.003 * f, "bone", "chest", {}),
        ]  # fmt: skip

    @classmethod
    def apply(cls, po, p):
        super().apply(po, p)
        up, lie = 1 - p["lie"], p["lie"]
        po.turn("cape0", -(p["hips"][0] + p["chest"][0]) * 0.75 * up + p["hair"][0] * 0.3, 0, 0)
        po.turn("cape1", p["hair"][0] * 0.7, p["bowl"][0] * 0.4, 0)
        for s, m in ((".L", 1), (".R", -1)):
            f = Vector((m, 1, 1))
            a = po.head("upper_arm2" + s)
            goal = a + Vector((0.5 * m, -0.3 + 0.004 * p["hair"][0], 0.12 + 0.05 * math.sin(math.radians(p["bowl"][0] * 6 * m)))) * (1 - 0.3 * lie)
            goal.z = max(goal.z - 0.3 * lie, 0.1)
            pole = Vector((0.6 * m, 0.5, -0.8))
            hi, lo = S.two_bone(a, goal, (cls.ELBOW - cls.SHOULDER).length, (cls.WRIST - cls.ELBOW).length, pole)
            po.aim("upper_arm2" + s, hi, pole, (cls.ELBOW - cls.SHOULDER) * f, BACK)
            po.aim("forearm2" + s, lo, pole, (cls.WRIST - cls.ELBOW) * f, BACK)
            po.aim("hand2" + s, Vector((0.75 * m, -0.6, 0.12)), UP, (cls.PALM - cls.WRIST) * f, Vector((-m, 0, 0)))
            po.size["soul" + s] = max(0.02, 1 - 1.6 * lie + 0.06 * math.sin(p["bowl"][0]))


# ---------- Golden Hera Queen: ราชินีเหราทอง แผงคอรำแพน หางพัด มงกุฎและเครื่องทอง ----------
class HeraQueen(M.Hera):
    PAL: ClassVar = {
        "skin": "#e2a838",
        "shade": "#b8741f",
        "back": "#7c3a14",
        "belly": "#fff0c8",
        "glow": "#fff3a8",
        "fin": ("#6d0d2c", "#dc2f4c", "#ffcf6a"),
        "eye": ("#0b5a3c", "#4dffa0", "#effff0"),
    }
    BONES: ClassVar = dict(M.Hera.BONES) | {"frill": ((0, -0.66, 0.78), (0, -0.6, 1.2), "n2")}

    @staticmethod
    def frill_items():
        """แผงคอรำแพนสองชั้นรอบท้ายทอย"""
        items = []
        for n, size, r, y in ((17, 0.5, 0.043, -0.62), (14, 0.36, 0.038, -0.68)):
            for i in range(n):
                a = (i / (n - 1) - 0.5) * 4.3
                o = Vector((math.sin(a), 0.1, math.cos(a)))
                items.append(flame(Vector((0, y, 0.78)) + o * 0.08, o, o * 0.6 + Vector((0, 0.7, 0)), size * (1 - 0.22 * abs(a) / 2.15), r, 0.35))
        return items

    @staticmethod
    def fin_items():
        """หางพัดแบบนกยูง"""
        items = [curve([(0, 1.56, 0.08), (0, 1.72, 0.1), (0, 1.9, 0.12), (0, 2.1, 0.2)], [0.02, 0.048, 0.032, 0.002])]
        for i in range(1, 4):
            for m in (-1, 1):
                a = m * i * 0.42
                items.append(flame((0, 1.6, 0.08), (math.sin(a), math.cos(a) * 0.9, 0.12), (math.sin(a) * 0.3, 1, 0.25), 0.44 - 0.05 * i, 0.034, 0.1))
        return items

    @classmethod
    def crown(cls, P):
        """มงกุฎ (พิกัดหัว): แถบรอบกะโหลก กลีบแหลมห้ากลีบ"""
        _, y, z = P
        h = z - 0.09 + 0.25 * (y + 0.1)
        band = smax(np.abs(cls.skull(P) - 0.01) - 0.008, np.maximum(np.abs(h) - 0.02, np.maximum(y - 0.02, -0.2 - y)), 0.004)
        items = []
        for i in range(-2, 3):
            a = i * 0.62
            p = Vector((0.085 * math.sin(a), -0.07 - 0.085 * math.cos(a), 0.095 + 0.02 * math.cos(a)))
            s = 0.2 - 0.035 * abs(i)
            items.append(
                curve([tuple(p), tuple(p + Vector((0.02 * i, -0.02, s * 0.4))), tuple(p + Vector((0.022 * i, 0.0, s * 0.75))), tuple(p + Vector((0.018 * i, 0.03, s)))], [0.018, 0.024, 0.014, 0.002])
            )
        return np.minimum(band, swarm(P, items, 0.02))

    @classmethod
    def gold(cls, P):
        """แผงอก ปลอกหาง และกำไลเท้า"""
        _, y, z = P
        X = mirror(P)
        body = cls.trunk(P)
        d = None
        for y0, w in ((0.6, 0.026), (0.68, 0.014), (0.98, 0.022), (1.3, 0.018), (0.02, 0.026)):
            e = length(np.maximum(np.abs(y - y0) - w, 0), body - 0.006) - 0.012
            d = e if d is None else np.minimum(d, e)
        s = (z - 0.56) * 0.87 - (y + 0.55) * 0.48  # ตามแนวคอ
        for s0, w in ((0.0, 0.016), (0.075, 0.03), (0.15, 0.016)):
            d = np.minimum(d, np.maximum(length(np.maximum(np.abs(s - s0) - w, 0), body - 0.006) - 0.012, y + 0.3))
        for leg, cy in (("f", -0.33), ("h", 0.37)):
            fore = cls.shapes()[leg + "fore.L"](X)
            d = np.minimum(d, np.maximum(length(np.maximum(np.abs(z - 0.14) - 0.018, 0), fore - 0.005) - 0.011, length(X[0] - 0.4, y - cy) - 0.12))
        return d

    @classmethod
    def gems(cls, P):
        items = []
        for x in (-0.055, 0.0, 0.055):
            o = Vector((x * 7, -0.87, -0.48)).normalized()
            p = Vector(hit(cls.trunk, (0, -0.55 - 0.48 * 0.075, 0.56 + 0.87 * 0.075), o))
            items.append(([tuple(p), tuple(p + o * 0.014)], [0.024 if x else 0.034] * 2))
        return swarm(P, items)

    @classmethod
    def materials(cls):
        super().materials()
        S.material("skin", ("#e2a838", 0.36, 0.25), tint=True, sss=0.03, grain=0.3, grain_scale=110, dirt=0.65, gloss=0.5, coat=0.15)
        S.material("gold", ("#ffcf55", 0.25, 1.0), dirt=0.55)
        S.material("ruby", ("#d01434", 0.1, 0.0), coat=0.9, emit=0.25)

    @classmethod
    def parts(cls, f):
        fire = cls.PAL["fin"]
        w, b = cls.J, cls.BIG
        gold_bones = {n: fn for n, fn in cls.shapes().items() if "upper" not in n and "paw" not in n}
        base = redo(super().parts(f), drop=("crest",), tail_fin={2: (-0.5, 1.5, -0.1), 3: (0.5, 2.2, 0.36)})
        return [
            *base,
            ("frill", lambda P: swarm(P, cls.frill_items(), 0.02), (-0.72, -0.8, 0.3), (0.72, 0.1, 1.5), 0.0045 * f, "fin", "frill", {"paint": lambda P: ember(P, cls.frill_items(), *fire)}),
            ("crown", cls.grow(cls.crown), tuple(c + v * b for c, v in zip(w, (-0.18, -0.24, 0.02))), tuple(c + v * b for c, v in zip(w, (0.18, 0.06, 0.34))), 0.003 * f, "gold", "head", {}),
            ("gold", cls.gold, (-0.52, -0.8, 0.08), (0.52, 1.36, 0.72), 0.004 * f, "gold", soft(gold_bones, 0.01), {}),
            ("gems", cls.gems, (-0.16, -0.9, 0.3), (0.16, -0.4, 0.8), 0.002 * f, "ruby", "n0", {}),
        ]  # fmt: skip

    @classmethod
    def apply(cls, po, p):
        super().apply(po, p)
        po.turn("frill", p["crest"] * 1.1 - 4)


# ---------- Mire Naga King: พญานาคห้าเศียร แม่เบี้ยกว้าง ชฎาทอง ----------
class NagaKing(M.Naga):
    SIDE = ((1, (0.215, 0.1, 0.004), 0.84, 17), (2, (0.375, 0.225, -0.004), 0.7, 33))  # (ลำดับ, จุดคอ, ขนาด, กางออกกี่องศา)
    BONES: ClassVar = dict(M.Naga.BONES)
    for _i, _c, _k, _ in SIDE:
        for _s, _m in ((".L", 1), (".R", -1)):
            _p = Vector((_c[0] * _m, _c[1], _c[2]))
            BONES[f"hd{_i}{_s}"] = (tuple(_p), tuple(_p + Vector((0, -0.3 * _k, 0))), f"s{_i}")
            BONES[f"jw{_i}{_s}"] = (tuple(_p + Vector((0, -0.08, -0.03)) * _k), tuple(_p + Vector((0, -0.3, -0.05)) * _k), f"hd{_i}{_s}")

    @staticmethod
    def girth(y):
        at = [-0.1, 0, 0.1, 0.2, 0.3, 0.42, 0.55, 0.9, 1.5, 2.1, 2.5, 2.75, 2.86]
        return np.interp(y, at, [0.07, 0.085, 0.2, 0.3, 0.32, 0.23, 0.125, 0.115, 0.108, 0.078, 0.048, 0.026, 0.012]), np.interp(
            y, at, [0.066, 0.068, 0.058, 0.052, 0.052, 0.064, 0.092, 0.108, 0.102, 0.072, 0.044, 0.024, 0.012]
        )

    @classmethod
    def side_necks(cls, P):
        X, d = mirror(P), None
        for i, c, k, _ in cls.SIDE:
            e = path(X, *curve([(0.05 * i, 0.5, 0.01), (c[0] * 0.8, c[1] + 0.2, 0.03), (c[0], c[1] + 0.06, 0.012), (c[0], c[1] - 0.05, c[2])], [0.06, 0.066 * k + 0.012, 0.068 * k, 0.066 * k]))
            d = e if d is None else np.minimum(d, e)
        return d - 0.003 * np.abs(np.sin(X[0] * 60 + P[1] * 55) * np.sin(X[0] * 60 - P[1] * 55)) ** 0.6

    @classmethod
    def body(cls, P):
        return smin(super().body(P), cls.side_necks(P), 0.02)

    @classmethod
    def spine(cls, P):
        """คอเศียรข้างตามกระดูกสันหลัง ไม่ตามเศียรกลาง"""
        w = super().spine((P[0], np.where(np.abs(P[0]) > 0.1, np.maximum(P[1], 0.07), P[1]), P[2]))
        return w

    @classmethod
    def collar(cls, P):
        """ปลอกคอทองซ้อนชั้นใต้แม่เบี้ย"""
        w, h = cls.girth(P[1])
        d = (length(P[0] / w, P[2] / h) - 1) * np.minimum(w, h)
        out = None
        for y, k in ((0.62, 0.02), (0.68, 0.012), (0.73, 0.02)):
            e = length(np.maximum(np.abs(P[1] - y) - k, 0), d - 0.008) - 0.012
            out = e if out is None else np.minimum(out, e)
        return out

    @staticmethod
    def gem(P):
        return ell(P, (0, 0.675, -0.115), (0.03, 0.045, 0.024))

    @staticmethod
    def chada(P):
        """ชฎาทรงบัวซ้อนชั้น ยอดแหลมเอนหลัง"""
        x, y, z = P
        v = z - 0.085
        r = np.interp(v, [0, 0.03, 0.045, 0.075, 0.09, 0.12, 0.135, 0.16, 0.18, 0.3, 0.42], [0.1, 0.108, 0.078, 0.084, 0.058, 0.064, 0.042, 0.046, 0.028, 0.014, 0.002]).astype(np.float32)
        a = np.arctan2(x, -(y + 0.09 - 0.28 * v))
        d = (length(x, y + 0.09 - 0.28 * v) - r * (1 + 0.05 * np.cos(a * 10))) * 0.7
        d = smax(d, np.maximum(-0.02 - v, v - 0.42), 0.004)
        leaf = np.maximum(S.ogive(x, v + 0.01, 0.045, 0.16), np.abs(y + 0.2 - 0.35 * v) - 0.012)
        return np.minimum(d, leaf)

    @staticmethod
    def chada_gem(P):
        return ell(P, (0, -0.205, 0.125), (0.017, 0.014, 0.026))

    @staticmethod
    def materials():
        M.Naga.materials()
        S.material("skin", ("#2c4a9c", 0.42, 0.0), tint=True, sss=0.05, grain=0.3, grain_scale=110, dirt=0.6, gloss=0.5, coat=0.12)

    @classmethod
    def parts(cls, f):
        tone = ("#080f2e", "#27479e", "#f6e2ac")
        src = {p[0]: p for p in super().parts(f)}
        base = redo(
            super().parts(f),
            drop=("crest", "lids"),
            dyed=tone,
            body={2: (-0.48, -0.1, -0.14), 3: (0.48, 2.9, 0.14)},
            collar={2: (-0.16, 0.57, -0.15), 3: (0.16, 0.78, 0.15), 6: cls.spine},
            gem={2: (-0.05, 0.6, -0.16), 3: (0.05, 0.75, -0.07), 6: "s6"},
        )
        lid = {"paint": lambda P: Paint(P, "#0a1540").c}
        out = [
            *base,
            (*src["lids"][:7], lid),
            ("chada", cls.chada, (-0.12, -0.24, 0.05), (0.12, 0.08, 0.52), 0.0026 * f, "gold", "head", {}),
            ("chada_gem", cls.chada_gem, (-0.03, -0.23, 0.09), (0.03, -0.18, 0.16), 0.0016 * f, "ruby", "head", {}),
        ]
        for i, c, k, _ in cls.SIDE:

            def at(fn, c=c, k=k):
                return lambda P: fn(tuple((p - q) / k for p, q in zip(P, c)))

            def sdf(fn, at=at, k=k):
                g = at(fn)
                return lambda P: g(P) * k

            for n in ("head", "jaw", "eyes", "lids", "fangs", "crest", "ear"):
                name, fn, lo, hi, vox, mat, _, opt = src[n]
                paint = lid["paint"] if n == "lids" else opt.get("paint")
                if n in ("head", "jaw"):
                    paint = dye(paint, *tone)
                o = {"mirror": True} | ({"paint": at(paint)} if paint else {})
                if n == "ear":  # หูสองข้างของเศียรเดียว ปั้นพร้อมกันแล้วค่อยสะท้อนทั้งเศียร
                    fn, lo = (lambda P, fn=fn: fn(mirror(P))), (-hi[0], lo[1], lo[2])
                out.append((f"{name}{i}", sdf(fn), tuple(q + v * k for q, v in zip(c, lo)), tuple(q + v * k for q, v in zip(c, hi)), vox * k, mat, f"{'jw' if n == 'jaw' else 'hd'}{i}.L", o))
        return out

    @classmethod
    def apply(cls, po, p):
        p = p | {n: (p[n][0], p[n][1], p[n][2] * k) for n, k in (("n0", 1.3), ("n1", 1.3), ("n2", 1.26), ("n3", 1.12))}  # ชูคอสูงกว่าลูกนาค
        super().apply(po, p)
        look = Vector(p["look"]).normalized()
        for i, _, _, spread in cls.SIDE:
            for s, m in ((".L", 1), (".R", -1)):
                turn = Matrix.Rotation(math.radians(spread * m), 3, "Z")
                d = (turn @ look + UP * 0.04 * i).normalized()
                roll = Matrix.Rotation(math.radians(p["tilt"] + 7 * i * m), 3, d)
                po.aim(f"hd{i}{s}", d, roll @ UP, Vector((0, -1, 0)), UP)
                po.turn(f"jw{i}{s}", p["jaw"] * 0.8 + 3)


# ---------- Red Cliff Yaksha: ยักษ์ทวารบาลผิวแดง ชฎาสูง อินทรธนู ถือคทาทอง ----------
class Yaksha(M.Kumbhan):
    SHOULDER, ELBOW, WRIST = Vector((0.33, 0.03, 1.58)), Vector((0.49, 0.08, 1.2)), Vector((0.53, -0.04, 0.86))
    HIP, KNEE, ANKLE = Vector((0.14, 0.03, 0.96)), Vector((0.195, -0.03, 0.53)), Vector((0.215, 0.02, 0.085))
    FIST = Vector((0.55, -0.055, 0.77))
    HZ, HS = 1.68, 0.94  # หัวใช้โครงหน้ากุมภัณฑ์ ย้ายขึ้นและย่อ
    BONES: ClassVar = {
        "hips": ((0, 0.03, 0.96), (0, 0.03, 1.12), None),
        "belly": ((0, 0.02, 1.15), (0, -0.16, 1.14), "hips"),
        "chest": ((0, 0.04, 1.2), (0, 0.04, 1.6), "hips"),
        "head": ((0, 0.0, 1.68), (0, -0.05, 2.0), "chest"),
        "jaw": ((0, -0.075, 1.755), (0, -0.235, 1.7), "head"),
        "mane": ((0, 0.04, 1.94), (0, 0.2, 1.9), "head"),
        "front": ((0, -0.17, 1.02), (0, -0.2, 0.45), "hips"),
        "tail": ((0, 0.19, 1.0), (0, 0.24, 0.5), "hips"),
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

    # --- ลำตัวบึกบึน ---
    @staticmethod
    def hips(P):
        return smin(ell(P, (0, 0.04, 0.98), (0.215, 0.165, 0.14)), ell(mirror(P), (0.09, 0.11, 0.94), (0.11, 0.1, 0.12)), 0.05)

    @staticmethod
    def belly(P):
        X = mirror(P)
        d = ell(P, (0, 0.015, 1.17), (0.205, 0.15, 0.19))
        for z in (1.1, 1.18, 1.26):
            d = smin(d, ell(X, (0.052, -0.115, z), (0.05, 0.035, 0.036)), 0.018)  # กล้ามท้อง
        return d

    @staticmethod
    def chest(P):
        X = mirror(P)
        d = ell(P, (0, 0.04, 1.45), (0.27, 0.165, 0.21))
        d = smin(d, ell(X, (0.12, -0.085, 1.485), (0.135, 0.075, 0.095)), 0.03)
        d = smin(d, ell(X, (0.2, 0.05, 1.38), (0.1, 0.12, 0.17)), 0.05)  # ปีกหลัง
        return smin(d, cap(X, (0.05, 0.05, 1.68), (0.29, 0.035, 1.6), 0.085, 0.09), 0.06)

    @classmethod
    def upper_arm(cls, P):
        d = smin(cap(P, cls.SHOULDER, cls.ELBOW, 0.105, 0.068), ell(P, (0.355, 0.02, 1.55), (0.115, 0.115, 0.12)), 0.04)
        return smin(d, ell(P, (0.42, 0.0, 1.38), (0.075, 0.08, 0.12)), 0.03)

    @classmethod
    def forearm(cls, P):
        return smin(cap(P, cls.ELBOW, cls.WRIST, 0.068, 0.05), ell(P, (0.505, 0.055, 1.1), (0.082, 0.082, 0.13)), 0.03)

    @classmethod
    def thigh(cls, P):
        return smin(cap(P, cls.HIP, cls.KNEE, 0.125, 0.082), ell(P, (0.175, -0.015, 0.78), (0.115, 0.115, 0.18)), 0.04)

    @classmethod
    def shin(cls, P):
        return smin(cap(P, cls.KNEE, cls.ANKLE, 0.078, 0.058), ell(P, (0.21, 0.045, 0.38), (0.085, 0.088, 0.14)), 0.03)

    @classmethod
    def skin(cls, P):
        X = mirror(P)
        d = smin(smin(cls.belly(P), cls.chest(P), 0.035), cls.hips(P), 0.05)
        d = smin(d, cap(P, (0, 0.04, 1.62), (0, 0.0, 1.8), 0.125, 0.115), 0.05)
        d = smin(d, smin(cls.upper_arm(X), cls.forearm(X), 0.02), 0.03)
        return smin(d, smin(smin(cls.thigh(X), cls.shin(X), 0.02), cls.foot(X), 0.03), 0.04)

    @classmethod
    def skin_paint(cls, P):
        _, y, z = P
        b = blotch(P, 9, 4)
        p = Paint(P, "#b23a26").mix("#7f2018", 0.55 * smoothstep(0.1, 0.8, b)).mix("#d4613c", 0.45 * smoothstep(0, 0.8, -b))
        p.mix("#5c1414", 0.7 * smoothstep(0.02, 0.18, y) * smoothstep(1.1, 1.35, z))
        p.mix("#e08a5a", 0.45 * smoothstep(-0.08, -0.17, y) * smoothstep(1.02, 1.1, z) * smoothstep(1.62, 1.5, z))
        return p.mix("#4a1012", 0.65 * smoothstep(0.35, 0.05, z)).c

    @classmethod
    def up(cls, fn):
        """พิกัดหัวกุมภัณฑ์ → หัวยักษ์"""
        return lambda P: fn((P[0] / cls.HS, P[1] / cls.HS, (P[2] - cls.HZ) / cls.HS + 1.12))

    @classmethod
    def grow(cls, fn):
        g = cls.up(fn)
        return lambda P: g(P) * cls.HS

    @classmethod
    def at(cls, p):
        return p[0] * cls.HS, p[1] * cls.HS, (p[2] - 1.12) * cls.HS + cls.HZ

    # --- ชฎาและเครื่องทอง ---
    @staticmethod
    def chada(P):
        """ชฎายอดแหลมซ้อนชั้น + กรอบหน้ากลีบสูง (พิกัดหัวกุมภัณฑ์)"""
        x, y, z = P
        v = z - 1.42
        r = np.interp(
            v, [-0.02, 0.0, 0.035, 0.05, 0.09, 0.105, 0.15, 0.165, 0.205, 0.22, 0.26, 0.28, 0.42, 0.56], [0.185, 0.195, 0.19, 0.15, 0.155, 0.116, 0.122, 0.085, 0.09, 0.058, 0.062, 0.036, 0.02, 0.002]
        ).astype(np.float32)
        a = np.arctan2(x, -(y + 0.035))
        d = (length(x, y + 0.035) - r * (1 + 0.035 * np.abs(np.cos(a * 8)))) * 0.75
        d = smax(d, np.maximum(-0.03 - v + 0.28 * np.minimum(y + 0.1, 0), v - 0.56), 0.005)
        face = -0.225 + 0.32 * np.maximum(v, 0) + 1.1 * x * x
        for c, w, h in ((0.0, 0.062, 0.24), (0.095, 0.042, 0.16)):
            d = np.minimum(d, np.maximum(S.ogive(np.abs(x) - c if c else x, v + 0.015, w, h), np.abs(y - face) - 0.014))
        return d

    @staticmethod
    def wings_items():
        """กรรเจียกข้างหู"""
        return [flame((0.19, 0.0, 1.27 + 0.055 * i), (1, 0.1, 0.35 + 0.25 * i), (0.15, 0.35, 1), 0.2 - 0.02 * i, 0.027, 0.3) for i in range(3)]

    @staticmethod
    def epaulette_items():
        """อินทรธนู งอนขึ้นจากบ่า"""
        items = [curve([(0.24, 0.03, 1.68), (0.4, 0.03, 1.72), (0.52, 0.03, 1.79), (0.58, 0.04, 1.97)], [0.045, 0.062, 0.045, 0.003])]
        items += [curve([(0.28, y, 1.66), (0.42, y * 1.3, 1.68), (0.53, y * 1.5, 1.72), (0.585, y * 1.6, 1.84)], [0.035, 0.045, 0.032, 0.003]) for y in (-0.055, 0.11)]
        return items

    @classmethod
    def armor(cls, P):
        """กรองคอ สังวาลไขว้ เข็มขัด กำไล"""
        x, y, z = P
        X = mirror(P)
        body = smin(cls.chest(P), cls.belly(P), 0.035)
        rho = length(x, y - 0.02, (z - 1.68) * 0.95)
        a = np.arctan2(x, -(y - 0.02))
        edge = 0.29 + 0.022 * np.abs(np.cos(a * 5.5)) ** 0.7
        d = smax(np.abs(body - 0.014) - 0.008, np.maximum(rho - edge, 0.13 - rho), 0.006)
        for r in (0.2, 0.245, 0.28):
            d = np.minimum(d, length(rho - r, body - 0.022) - 0.0085)
        strap = np.abs(X[0] * 0.8 - (z - 1.27) * 0.6)  # สังวาลไขว้กลางอก
        d = np.minimum(d, smax(np.abs(body - 0.012) - 0.009, np.maximum(strap - 0.02, np.maximum(z - 1.56, 1.16 - z)), 0.005))
        d = np.minimum(d, np.maximum(length(x, z - 1.27) - 0.05, np.abs(body - 0.022) - 0.016))
        waist = smin(cls.hips(P), cls.belly(P), 0.05)
        for h, w, t in ((1.05, 0.03, 0.03), (1.09, 0.006, 0.036), (1.01, 0.006, 0.036)):
            d = np.minimum(d, length(np.maximum(np.abs(z - h) - w, 0), waist - t) - 0.012)
        for A, B, t, fn, w in (
            (cls.SHOULDER, cls.ELBOW, 0.6, cls.upper_arm, 0.024),
            (cls.ELBOW, cls.WRIST, 0.86, cls.forearm, 0.035),
            (cls.KNEE, cls.ANKLE, 0.84, cls.shin, 0.035),
            (cls.KNEE, cls.ANKLE, 0.12, cls.shin, 0.02),
        ):
            d = np.minimum(d, cls.ring(X, A, B, t, fn, w, 0.014, 0.004))
        return d

    @staticmethod
    def gems(P):
        d = np.minimum(ell(P, (0, -0.235, 1.33), (0.02, 0.02, 0.028)), 9)
        return d

    @classmethod
    def buckle(cls, P):
        q = (P[0], P[1] + 0.2, P[2] - 1.05)
        d = np.maximum(S.ogive(q[0], q[2] + 0.075, 0.075, 0.15), np.abs(q[1]) - 0.02)
        return np.minimum(d, np.maximum(S.ogive(q[0], 0.045 - q[2], 0.06, 0.13), np.abs(q[1]) - 0.018))

    # --- ผ้านุ่ง ---
    @classmethod
    def cloth(cls, P):
        X = mirror(P)
        d = smin(cls.hips(P), smin(cls.belly(P) + 0.01, cap(X, cls.HIP, (0.2, -0.02, 0.6), 0.15, 0.145), 0.05), 0.04)
        a = np.arctan2(P[1] - 0.02, X[0] - 0.17)
        d = d - 0.014 - 0.007 * np.sin(a * 14 + P[2] * 9) * smoothstep(0.98, 0.8, P[2])
        return smax(smax(d, P[2] - 1.08, 0.01), 0.56 - 0.03 * np.cos(a * 2) - P[2], 0.018)

    @staticmethod
    def cloth_mask(P):
        z = P[2]
        a = np.arctan2(P[1] - 0.02, np.abs(P[0]) - 0.17)
        lotus = smoothstep(0.62, 0.74, np.cos(a * 9) * np.cos((z - 0.75) * 52)) * smoothstep(0.66, 0.69, z)
        return np.maximum(np.maximum(smoothstep(0.02, 0.013, np.abs(z - 0.605)), smoothstep(0.009, 0.005, np.abs(z - 0.645))), lotus)

    @staticmethod
    def flap(P, front=True):
        """ชายไหวชายแครง หน้าและหลัง"""
        x, y, z = P
        t = 1.06 - z
        y0 = (-0.195 - 0.02 * t) if front else (0.205 + 0.03 * t)
        w = 0.085 + 0.05 * t
        d = smax(np.abs(y - y0 - 0.008 * np.sin(x * 62)) - 0.009, np.abs(x) - w, 0.006)
        return smax(smax(d, -t, 0.006), 0.3 + 0.9 * np.abs(x) - z, 0.006)

    @staticmethod
    def flap_mask(P):
        x, z = np.abs(P[0]), P[2]
        edge = np.minimum(0.085 + 0.05 * (1.06 - z) - x, (z - 0.3 - 0.9 * x) * 0.75)
        rows = smoothstep(0.35, 0.6, np.sin(z * 58)) * smoothstep(0.03, 0.035, edge)
        return np.maximum(smoothstep(0.026, 0.02, edge), 0.9 * rows)

    # --- คทา ---
    @classmethod
    def club(cls, P):
        """คทาทองหัวบัวซ้อนชั้น"""
        u, v, w = cls.club_local(P)
        r = np.interp(
            w,
            [-0.2, -0.17, -0.13, -0.11, 0.3, 0.32, 0.35, 0.37, 0.42, 0.5, 0.6, 0.66, 0.68, 0.71, 0.73, 0.8, 0.86],
            [0.01, 0.04, 0.042, 0.022, 0.024, 0.05, 0.05, 0.034, 0.075, 0.115, 0.112, 0.075, 0.08, 0.078, 0.05, 0.03, 0.002],
        ).astype(np.float32)
        a = np.arctan2(v, u)
        rib = 1 + 0.1 * np.abs(np.cos(a * 4)) * smoothstep(0.4, 0.46, w) * smoothstep(0.68, 0.62, w)
        return smax((length(u, v) - r * rib) * 0.7, np.abs(w - 0.33) - 0.54, 0.004)

    @classmethod
    def club_gems(cls, P):
        u, v, w = cls.club_local(P)
        d = None
        for i in range(8):
            a = (i + 0.5) * math.tau / 8
            e = ell((u, v, w), (0.113 * math.cos(a), 0.113 * math.sin(a), 0.55), (0.02, 0.02, 0.03))
            d = e if d is None else np.minimum(d, e)
        return d

    @staticmethod
    def materials():
        M.Kumbhan.materials()
        S.material("cloth", ("#14543f", 0.75, 0.0), ("#e0ab45", 0.4, 0.7), sheen=0.2, grain=0.35, grain_scale=220, dirt=0.55)
        S.material("gold", ("#e6ae46", 0.28, 1.0), dirt=0.7, grain=0.1)

    @classmethod
    def parts(cls, f):
        trunk = {"hips": cls.hips, "belly": cls.belly, "chest": cls.chest}
        limbs = {n + ".L": getattr(cls, n) for n in ("upper_arm", "forearm", "thigh", "shin", "foot")}
        legs = {"hips": lambda P: cls.hips(P) - 0.02, "thigh.L": lambda P: cap(P, cls.HIP, cls.KNEE, 0.12)}
        red = ("#3a0a10", "#b03424", "#f0b080")
        m = {"mirror": True}
        out = [
            ("skin", cls.skin, (-0.68, -0.35, -0.01), (0.68, 0.32, 1.84), 0.0055 * f, "skin", soft(trunk | limbs), {"paint": cls.skin_paint}),
            ("fist", cls.fist, (0.44, -0.2, 0.67), (0.68, 0.08, 0.93), 0.0032 * f, "skin", "hand.L", m | {"paint": cls.skin_paint}),
            ("toe_claws", cls.toe_claws, (0.14, -0.31, -0.01), (0.34, -0.15, 0.08), 0.002 * f, "nail", "foot.L", m),
            ("cloth", cls.cloth, (-0.42, -0.28, 0.5), (0.42, 0.3, 1.1), 0.0045 * f, "cloth", soft(legs, 0.04), {"mask": cls.cloth_mask}),
            ("flap", cls.flap, (-0.17, -0.27, 0.28), (0.17, -0.17, 1.08), 0.0035 * f, "cloth", "front", {"mask": cls.flap_mask}),
            ("flap_back", lambda P: cls.flap(P, False), (-0.17, 0.18, 0.28), (0.17, 0.3, 1.08), 0.0035 * f, "cloth", "tail", {"mask": cls.flap_mask}),
            ("armor", cls.armor, (-0.66, -0.3, 0.1), (0.66, 0.32, 1.78), 0.004 * f, "gold", soft(trunk | limbs, 0.008), {}),
            ("epaulette", lambda P: swarm(mirror(P), cls.epaulette_items()), (-0.64, -0.16, 1.58), (0.64, 0.24, 2.0), 0.0035 * f, "gold", "chest", {}),
            ("gems", cls.gems, (-0.05, -0.27, 1.28), (0.05, -0.2, 1.38), 0.002 * f, "ruby", "chest", {}),
            ("buckle", cls.buckle, (-0.09, -0.24, 0.85), (0.09, -0.16, 1.2), 0.003 * f, "gold", "hips", {}),
            ("club", cls.club, (-0.7, -1.0, 0.62), (-0.4, 0.2, 0.92), 0.0035 * f, "gold", "hand.R", {}),
            ("club_gems", cls.club_gems, (-0.7, -0.7, 0.62), (-0.4, -0.5, 0.92), 0.0025 * f, "ruby", "hand.R", {}),
            ("chada", cls.grow(cls.chada), cls.at((-0.22, -0.27, 1.35)), cls.at((0.22, 0.18, 2.0)), 0.0032 * f, "gold", "head", {}),
            ("wings", cls.grow(lambda P: swarm(mirror(P), cls.wings_items())), cls.at((-0.42, -0.08, 1.2)), cls.at((0.42, 0.2, 1.7)), 0.003 * f, "gold", "head", {}),
        ]  # fmt: skip
        for name, fn, lo, hi, vox, mat, bone, opt in M.Kumbhan.parts(f):
            if name in ("head", "jaw", "ear", "lids", "eyes", "tusks", "upper_teeth", "brows"):
                paint = opt.get("paint")
                if paint:
                    paint = cls.up(paint if name == "eyes" else dye(paint, *red))
                out.append((name, cls.grow(fn), cls.at(lo), cls.at(hi), vox, mat, bone, opt | ({"paint": paint} if paint else {})))
        return out

    @staticmethod
    def strands():
        return []


# ท่าตั้งหลัก: ยืนตระหง่าน คทาตั้งพื้นตรงหน้า สองมือกุม
Y_GUARD = {
    "off": (0, 0, -0.03), "hips": (0, 0, 0), "chest": (4, 0, 0), "head": (-8, 0, 0), "jaw": 5.0, "belly": (0, 0, 0), "breath": 1.0, "mane": 0.0, "front": 0.0, "lie": 0.0,
    "hr": (-0.05, -0.42, 1.14), "er": (-1, 0.3, -0.35), "club": (0.0, -0.1, -1), "hl": (0.06, -0.42, 1.24), "el": (1, 0.3, -0.35), "palm": (-0.3, -1, 0), "wl": (0, 0, 0),
    "fl": (0.27, -0.03, 0.085), "fr": (-0.27, 0.03, 0.085), "pl": (0, 24), "pr": (0, -24),
}  # fmt: skip
Y_WIND = dict(Y_GUARD, off=(-0.02, 0.1, -0.05), hips=(-6, 0, -22), chest=(-14, 0, -18), head=(4, 0, 26), jaw=20.0, front=10.0,
              hr=(-0.3, 0.02, 2.05), er=(-1, 0.3, 0.1), club=(0.15, 0.75, 0.6), hl=(0.35, -0.55, 1.6), el=(1, 0.2, -0.3), fl=(0.25, -0.24, 0.11), pl=(-12, 10))  # fmt: skip
Y_HIT = dict(Y_GUARD, off=(0.02, -0.2, -0.2), hips=(26, 0, 10), chest=(26, 0, 14), head=(-38, 0, -14), jaw=26.0, front=-26.0,
             hr=(-0.12, -0.92, 0.95), er=(-1, 0.2, 0.3), club=(0.1, -0.86, -0.5), hl=(0.6, 0.1, 1.15), el=(0.8, 0.6, 0), fl=(0.25, -0.44, 0.085), fr=(-0.25, 0.3, 0.12), pl=(0, 8), pr=(26, -20))  # fmt: skip
Y_REST = dict(Y_HIT, off=(0.02, -0.16, -0.17), hips=(20, 0, 8), chest=(22, 0, 10), head=(-26, 0, -8), jaw=10.0, front=-12.0, hr=(-0.14, -0.86, 0.94))
Y_HURT = dict(
    Y_GUARD,
    off=(0.03, 0.14, -0.05),
    hips=(-8, 0, -12),
    chest=(-14, 0, -10),
    head=(-14, 6, 16),
    jaw=26.0,
    front=16.0,
    hr=(-0.62, -0.1, 1.12),
    club=(-0.4, -0.6, -0.4),
    hl=(0.6, -0.3, 1.5),
    fl=(0.26, -0.16, 0.12),
    pl=(-14, 14),
)
Y_KNEEL = dict(Y_GUARD, off=(0, 0.1, -0.42), hips=(8, 0, 0), chest=(20, 0, -6), head=(18, 0, 8), jaw=12.0, front=8.0, hr=(-0.3, -0.5, 0.72), club=(0.05, -0.5, -0.85), hl=(0.42, -0.36, 0.62),
               fl=(0.27, -0.2, 0.085), fr=(-0.2, 0.6, 0.12), pr=(70, -8))  # fmt: skip
Y_DOWN = dict(Y_GUARD, off=(0, 0.2, -0.76), hips=(-86, 0, 0), chest=(-2, 0, 0), head=(6, 0, 22), jaw=20.0, front=4.0, lie=1.0,
              hr=(-0.72, 0.5, 0.12), er=(-0.6, 0, 1), club=(-0.6, -0.8, -0.02), hl=(0.78, 0.55, 0.12), el=(0.6, 0, 1), palm=(0.2, 0, 1), fl=(0.3, -0.62, 0.12), fr=(-0.32, -0.56, 0.11), pl=(-66, 24), pr=(-70, -30))  # fmt: skip


def y_idle(i):
    s, c = math.sin(i / 6 * math.tau), math.cos(i / 6 * math.tau)
    return dict(Y_GUARD, off=(0, 0, -0.03 + 0.006 * s), chest=(4 - 2 * s, 0, 0), head=(-8 + 1.5 * c, 0, 3 * s), jaw=5 + 3 * s, breath=1 + 0.02 * s, front=2 * c)


def y_walk(i):
    """เดินสง่า คทาพาดเฉียงข้างตัว"""
    t = i / 8
    s, c, c2 = math.sin(t * math.tau), math.cos(t * math.tau), math.cos(2 * t * math.tau)
    fl, al = step(t, 0.2, 0.26, 0.13, 0.085)
    fr, ar = step(t + 0.5, -0.2, 0.26, 0.13, 0.085)
    return dict(Y_GUARD, off=(0.025 * s, 0, -0.07 - 0.02 * c2), hips=(5, 3 * s, -10 * c), chest=(5, -4 * s, 15 * c), head=(-10 + c2, 0, -4 * c), front=-8 + 12 * math.cos(2 * t * math.tau - 0.6),
                hr=(-0.55, -0.2 - 0.12 * c, 1.12 + 0.02 * c2), er=(-0.8, 0.7, -0.2), club=(-0.25, -0.5 - 0.1 * c, 0.8), hl=(0.52, -0.08 + 0.24 * c, 1.0 + 0.05 * abs(c)), el=(0.8, 0.7, -0.2), wl=(-10 * c, 0, 0),
                fl=fl, fr=fr, pl=(al, 8), pr=(ar, -8))  # fmt: skip


def y_atk(i):
    return keyed(i, [(0, Y_GUARD), (2.4, Y_WIND), (4, Y_HIT, 2.2), (6, Y_REST), (10, Y_GUARD)])


def y_die(i):
    return keyed(i, [(0, Y_HURT), (2, Y_KNEEL), (5, Y_DOWN, 1.3), (7, Y_DOWN)])


Yaksha.ANIMS = [("idle", 6, 5, y_idle), ("walk", 8, 2, y_walk), ("atk", 10, 2, y_atk), ("die", 7, 3, y_die)]

KINDS = {"boss_snow": Chieftain, "boss_north": PretLord, "boss_desert": HeraQueen, "boss_swamp": NagaKing, "boss_badlands": Yaksha}
for _k in KINDS.values():  # เกมไม่เล่นท่าโดนตีกับบอส
    _k.ANIMS = [a for a in _k.ANIMS if a[0] != "hit"]

if __name__ == "__main__":
    M.KINDS = KINDS
    M.main()
