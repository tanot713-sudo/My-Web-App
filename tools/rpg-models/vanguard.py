"""ปั้น Vanguard ด้วยโค้ดทั้งหมด: ตัวฐานชาย/หญิงจาก body.py + ของสวมที่เปิด/ปิดได้เป็นชุด

ใช้:  blender -b --factory-startup -P tools/rpg-models/vanguard.py -- --sex m [--coarse 2]

หนึ่งไฟล์ .blend ต่อเพศ ข้างในมีคอลเลกชันต่อชุด เลือกตอนเรนเดอร์ด้วย render_sprites.py --wear
  body, hair, cloth                ตัวฐาน (ตัวละครใหม่ที่ยังไม่มีของสวม)
  sword, body_ev, belt_leather, gloves_ev, boots_ev   ชุดเริ่มต้น ชื่อ = รหัสไอเทมใน rpg-core.js
  axe, staff, bow, dagger          อาวุธอื่น ปั้นใน items.py (ถือทีละชิ้น)
  helm_ar, body_ar, gloves_ar, boots_ar, belt_chain   ชุดเหล็ก (items.py)
  helm_ev, helm_es, body_es        หมวกหนัง ผ้าโพกเวท ชุดคลุมเวท (items.py)
  hair_under                       ผมใต้หมวก render_sprites.py สลับให้เองเมื่อมี helm_*
  royal, royal_arms                ชุดลงรักทองขั้นสูง + ดาบใหญ่และโล่ (ชายใส่คู่กับ body · หญิงใส่ทับ body,hair,cloth)
ออกแบบเอง ไม่อิงตัวละครของเกมอื่น
"""

import argparse
import math
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import body as B
import hair as H
import hands
import items
import outfit_f
import sculpt as S
from items import (
    cuff_base,
    glove_weights,
    hem_cones,
    hip_cone,
    scales,
    sword_local,
    tasset_weights,
    vest_base,
)
from sculpt import (
    Part,
    cap,
    ell,
    lathe,
    ogive,
    path,
    shell,
    smax,
    smin,
    smoothstep,
    torus,
    union,
)


# ---------- เกราะ ----------
def front_at(fn, z):
    """ตำแหน่ง y ของผิวด้านหน้าตรงกลางตัวที่ความสูง z"""
    y = np.linspace(-0.3, 0, 601, dtype=np.float32)
    return float(y[np.argmax(fn((y * 0, y, y * 0 + z)) < 0)])


def chest_region(P):
    if B.SEX == "f":
        return items.cuirass_region(P)
    ax = np.abs(P[0])
    arm_hole = 0.096 - np.sqrt((ax - 0.235) ** 2 + ((P[2] - 1.42) * 0.8) ** 2)
    neck_hole = 0.102 - S.length(P[0], P[1] - 0.01, (P[2] - 1.54) * 1.05)
    low = 1.2 + 0.03 * np.cos(np.arctan2(P[0], -P[1]) * 1) - P[2]
    return smax(smax(arm_hole, neck_hole, 0.02), smax(low, P[2] - 1.52, 0.02), 0.02)


def chest_base(P):
    """อกเกราะ: อกคนที่เรียบลง + สันกลาง"""
    if B.SEX == "f":
        return items.cuirass_base(P) - 0.0035
    ax = (np.abs(P[0]), P[1], P[2])
    d = union(0.09, ell(P, (0, 0.012, 1.34), (0.17, 0.122, 0.2)), cap(ax, (0.03, 0.03, 1.5), (0.16, 0.018, 1.462), 0.05, 0.05))
    d = smin(d, ell(ax, (0.07, -0.07, 1.375), (0.092, 0.056, 0.082)), 0.05)
    return smin(d, ell(P, (0, 0.005, 1.13), (0.15, 0.108, 0.14)), 0.08)


def chest_mask(P):
    """ลายกลีบบัวแผ่จากกลางอก + เส้นคู่ขนานขอบ"""
    x, z = P[0], P[2] - 1.335
    rho, th = np.sqrt(x * x + z * z), np.arctan2(x, z)
    rays = np.abs(S.cell(th / (2 * math.pi) + 0.5 / 12, 12)) * rho * 2 * math.pi / 12
    out = 0.0
    for r0, r1, w in ((0.03, 0.075, 0.017), (0.06, 0.112, 0.024)):
        d = np.abs(rays) - w * np.sqrt(np.clip((r1 - rho) / (r1 - r0), 0, 1))
        d = np.maximum(d, np.maximum(r0 - rho, rho - r1))
        out = np.maximum(out, smoothstep(0.0042, 0.0022, np.abs(d)))
    front = smoothstep(-0.02, -0.05, P[1])
    line = smoothstep(0.0035, 0.002, np.abs(chest_region(P) + 0.026))
    return np.maximum(out * front, line)


def breast(P):
    d = chest_base(P)
    return smax(shell(d, 0.006, 0.02 + 0.0018 * chest_mask(P)), chest_region(P), 0.004)


def breast_trim(P):
    r = chest_region(P)
    return smax(shell(chest_base(P), 0.004, 0.0275), np.maximum(r - 0.002, -(r + 0.0125)), 0.006)


def lame_z(P):
    return P[2] + 0.02 * np.cos(np.arctan2(P[0], -P[1]))


def waist_base(P):
    if B.SEX == "f":
        return vest_base(P) - 0.002
    return union(0.08, ell(P, (0, 0.005, 1.12), (0.147, 0.106, 0.17)), ell(P, (0, 0.012, 0.99), (0.172, 0.126, 0.12)), ell(P, (0, 0.012, 1.33), (0.165, 0.12, 0.2)))


def lames(P, rim=False):
    z, d, out = lame_z(P), waist_base(P), None
    for i in range(5):
        z0 = 1.035 + i * 0.047
        lift = 0.012 * (1 - np.clip((z - z0) / 0.062, 0, 1))
        top = z0 + (0.0105 if rim else 0.062)
        e = smax(shell(d - lift, 0.004, 0.0145 if rim else 0.011), np.maximum(z0 - z, z - top), 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def collar(P):
    """กรองศอ: แผงคอทองขอบกลีบ"""
    s = B.mf(1.0, 0.84)
    x, y = P[0] / s, (P[1] - 0.012) / s
    rho, th = np.sqrt(x * x + (y * 1.12) ** 2), np.arctan2(x, -y)
    edge = 0.142 + 0.012 * np.abs(np.cos(th * 9)) + 0.022 * np.clip(np.cos(th), 0, 1) ** 6
    d = smin(chest_base(P), cap(P, (0, 0.024, 1.47), (0, 0.006, 1.6), B.mf(0.062, 0.047), B.mf(0.06, 0.045)), B.mf(0.06, 0.04))
    step = 0.005 * smoothstep(0.116, 0.112, rho) + 0.005 * smoothstep(0.09, 0.086, rho)  # สามชั้นซ้อนเข้าหาคอ
    petals = 0.0035 * np.abs(np.cos(th * 9)) * smoothstep(0.112, 0.122, rho)
    return smax(shell(d, 0.012, B.mf(0.024, 0.033) + step + petals), np.maximum(rho - edge, np.maximum(1.38 - P[2], P[2] - B.mf(9, 1.532))), 0.006)


def collar_mask(P):
    """แถบลงยาแดงคั่นชั้นของกรองศอ"""
    return smoothstep(0.0095, 0.007, np.abs(1 / B.mf(1.0, 0.84) * np.sqrt(P[0] ** 2 + ((P[1] - 0.012) * 1.12) ** 2) - 0.1015))


def gem_spots():
    """จุดกลางของฐานพลอยที่อกกับหัวเข็มขัด (หญิงวัดจากผิวเกราะ)"""
    if B.SEX == "m":
        return (0, -0.152, 1.418), (0, -0.15, 1.0)
    return (0, front_at(lambda P: np.minimum(collar(P), breast(P)), 1.452) - 0.001, 1.452), (0, front_at(belt, 1.012) - 0.001, 1.012)


def gems(P):
    (_, y0, z0), (_, y1, z1) = gem_spots()
    d = ell(P, (0, y0 - 0.006, z0), (0.017, 0.011, 0.021))
    d = np.minimum(d, ell(P, (0, y1 - 0.013, z1), (0.021, 0.016, 0.021)))
    return np.minimum(d, ell(P, (0, B.HEAD.y - 0.103, B.HEAD.z + 0.098), (0.011, 0.009, 0.016)))


def gem_seats(P):
    out = None
    for c, r, n in zip(gem_spots(), (0.027, B.mf(0.046, 0.038)), (8, 10)):
        x, z = P[0], P[2] - c[2]
        th = np.arctan2(x, z)
        rr = r * (1 + 0.16 * np.abs(np.cos(th * n / 2)))
        d = smax(np.sqrt(x * x + z * z) - rr, np.abs(P[1] - c[1]) - 0.011 + 0.1 * np.sqrt(x * x + z * z), 0.008)
        out = d if out is None else np.minimum(out, d)
    return out


def belt(P):
    d, z = waist_base(P), P[2] + 0.012 * np.cos(np.arctan2(P[0], -P[1]))
    band = smax(shell(d, 0.004, 0.024), np.abs(z - 1.01) - 0.026, 0.008)
    th = np.arctan2(P[0], -P[1])
    beads = np.sqrt((S.cell(th / (2 * math.pi), 26) * 0.04) ** 2 + (z - 1.01) ** 2) - 0.012
    return np.minimum(band, smin(band, smax(beads, shell(d, 0.01, 0.031), 0.004), 0.004))


# แผ่นเกราะสะโพก: กลีบบัวสองชั้นรอบเอว (มุมกลาง, ครึ่งกว้าง, บน, ปลายล่าง, ระยะยก)
TASSETS = [(0.98, 0.125, 1.0, 0.615, 0.0), (1.98, 0.13, 1.0, 0.63, 0.0), (0.98, 0.1, 1.0, 0.775, 0.017), (1.98, 0.105, 1.0, 0.785, 0.017)]


def tasset(P, t, rim):
    th0, w, top, tip, lift = t
    arc = (np.arctan2(P[0], -(P[1] - 0.012)) - th0) * (0.165 + 0.19 * np.clip(1 - P[2], 0, 1))
    region = ogive(arc, top - P[2], w, top - tip, 2.6)
    d = B.mf(hip_cone(P, lift), items.hip_fit(P) - lift * smoothstep(1.03, 0.97, P[2])) - B.mf(0.012, 0.006) * smoothstep(0.35, 0, np.abs(arc) / w)
    if rim:
        return smax(shell(d, -0.003, 0.0125), np.maximum(region - 0.001, -(region + 0.0115)), 0.005)
    return smax(shell(d, 0, 0.008), region, 0.004)


def tasset_mask(P):
    th = np.arctan2(P[0], -(P[1] - 0.012))
    return scales(th * 0.26, 1.02 - P[2], 13, 0.075)[1]


def pauldron_base(P, grow=0.0):
    s, L = B.mf(1.0, 0.88), B.ARM.local(P)
    L = (L[0] / s, L[1] / s, L[2])
    return ell(L, (0.012, 0, 0.025), (0.082 + grow, 0.088 + grow, 0.115 + grow)) * s, L


def pauldron(P, rim=False):
    out = None
    for i, (top, low) in enumerate(((-0.12, 0.05), (0.03, 0.098), (0.078, 0.146))):
        d, (u, v, w) = pauldron_base(P, 0.02 - i * 0.005)
        d = np.maximum(d, -0.05) if i == 0 else S.length(np.maximum(np.abs(u - 0.004) - 0.03, 0), v) * 1.0 - (0.076 - 0.006 * i) - 0.2 * (w - low)
        a = np.arctan2(v, u)
        edge = w - low - 0.016 * np.cos(a * 1) - 0.008 * np.abs(np.cos(a * 4))
        region = np.maximum(np.maximum(edge, top - w), -u - 0.035)
        e = smax(shell(d, -0.004, 0.011), np.maximum(region, -(edge + 0.012)), 0.004) if rim else smax(shell(d, 0, 0.007), region, 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def pauldron_mask(P):
    u, v, w = B.ARM.local(P)
    a = np.arctan2(v, u) / (2 * math.pi)
    return scales(a, 0.4 - w, 10, 0.06)[1] * (w < 0.05)


def flame(P, pts, radii, flat=0.45, n=None):
    """เปลวกนก: เขาเรียวงอนแบน (n = แกนที่แบน)"""
    Q = list(P)
    if n is not None:
        Q[n[0]] = (P[n[0]] - n[1]) / flat + n[1]
    return path(tuple(Q), *S.curve(pts, radii)) * (flat if n is not None else 1) ** 0.5


def epaulette(P):
    """อินทรธนู: กลีบทองกว้างแนบบ่า ปลายงอนขึ้น (แบนตามแนวหน้า-หลัง มองจากหน้าเห็นเป็นเส้นโค้งบาง)"""
    s = B.SHOULDER
    if B.SEX == "f":  # ย่อรอบหัวไหล่
        return epaulette_at([(p - q) / 0.86 + q for p, q in zip(P, s)], s) * 0.86
    return epaulette_at(P, s)


def epaulette_at(P, s):
    c = s.y + 0.004
    Q = (P[0], (P[1] - c) / 2.7 + c, P[2])
    d = path(
        Q,
        *S.curve(
            [(s.x - 0.04, c, s.z + 0.098), (s.x + 0.03, c, s.z + 0.107), (s.x + 0.08, c, s.z + 0.098), (s.x + 0.115, c, s.z + 0.112), (s.x + 0.132, c, s.z + 0.142), (s.x + 0.131, c, s.z + 0.172)],
            [0.011, 0.017, 0.02, 0.0165, 0.0095, 0.001],
        ),
    )
    ridge = 0.0025 * smoothstep(0.008, 0.003, np.abs(np.abs(P[1] - c) - 0.022))
    return d - ridge


def armlet(P):
    u, v, w = B.ARM.local(P)
    u, v = u / B.mf(1.0, 0.92), v / B.mf(1.0, 0.92)
    a = np.arctan2(v, u - 0.002)
    rho = S.length(u, v)
    petal = 0.012 * np.abs(np.cos(a * 4))
    d = smax(np.abs(rho - 0.053) - 0.006, np.maximum(0.182 - petal - w, w - 0.214), 0.006)
    return np.minimum(d, torus(rho, w - 0.212, 0.053, 0.0085))


def bracer_base(P):
    s, L = B.mf(1.0, 0.87), B.ARM.local(P)
    L = (L[0] / s, L[1] / s, L[2])
    return s * cap(L, (0, 0, B.ELBOW_AT + 0.02), (0, 0, B.WRIST_AT), 0.054, 0.035) - 0.004 * smoothstep(0.02, 0, np.abs(L[1])), L


def bracer_region(L):
    a = np.arctan2(L[1], L[0])
    return np.maximum(B.ELBOW_AT + 0.045 - 0.05 * np.clip(np.cos(a), 0, 1) ** 2 - L[2], L[2] - B.WRIST_AT + 0.012)


def bracer(P):
    d, L = bracer_base(P)
    return smax(shell(d, -0.002, 0.006), bracer_region(L), 0.004)


def bracer_trim(P):
    d, L = bracer_base(P)
    r = bracer_region(L)
    mid = np.abs(L[2] - B.ELBOW_AT - 0.13) - 0.007
    return smax(shell(d, 0, 0.0115), np.maximum(r - 0.002, np.minimum(-(r + 0.012), mid)), 0.005)


def hand_plate(P):
    u, v, w = B.ARM.local(P)
    d = ell((u, v, w), (0.004, 0, B.WRIST_AT + 0.052), (0.028, 0.045, 0.05))
    return smax(shell(d, 0, 0.006), np.maximum(0.008 - u, w - B.WRIST_AT - 0.088), 0.005)


# ---------- ขา ----------


def greave_base(P):
    s, N = B.mf(1.0, 0.92), B.SHIN.local(P)
    u, v, _ = N = (N[0] / s, N[1] / s, N[2])
    return s * union(0.04, cap(N, (0, 0, 0.0), (0, 0, B.SHIN_LEN), 0.063, 0.044), ell(N, (0, -0.02, 0.14), (0.058, 0.058, 0.13))) - 0.007 * smoothstep(0.03, 0, np.abs(u)) * (v > 0), N


def greave_region(N):
    return np.maximum(0.062 - B.mf(0.055, 0.02) * np.clip(np.cos(np.arctan2(N[0], N[1])), 0, 1) ** 3 - N[2], N[2] - B.SHIN_LEN + B.mf(0.035, 0.024))


def greave(P):
    d, N = greave_base(P)
    return smax(shell(d, -0.004, 0.006), greave_region(N), 0.004)


def greave_trim(P):
    d, N = greave_base(P)
    r = greave_region(N)
    return smax(shell(d, 0, 0.0125), np.maximum(r - 0.002, -(r + 0.0125)), 0.005)


def greave_mask(P):
    u, v, w = B.SHIN.local(P)
    line = smoothstep(0.0045, 0.002, np.abs(ogive(u, 0.3 - w, 0.034, 0.21, 1.6)))
    return line * (v > 0.02)


def kneecop(P):
    u, v, w = B.SHIN.local(P)
    d = shell(ell((u, v, w), (0, 0.012, -0.01), (0.068, 0.078, 0.066)), 0, 0.009)
    a, rho = np.arctan2(u, w + 0.01), S.length(u, w + 0.01)
    d = smax(d - 0.003 * np.abs(np.cos(a * 4)), np.maximum(0.03 - v, rho - 0.062 - 0.008 * np.abs(np.cos(a * 4))), 0.005)
    return smin(d, ell((u, v, w), (0, 0.092, -0.01), (0.02, 0.012, 0.02)), 0.008)


def boot(P):
    a = B.ANKLE
    q = (P[0] - a.x, P[1] - a.y, P[2])
    toe = np.clip(-(q[1] + 0.0) / 0.2, 0, 1)
    s = (q[0] - 0.02 * toe, q[1], q[2])
    d = union(0.045, cap(s, (0, 0.002, 0.12), (0, 0.004, 0.07), 0.04, 0.044), cap(s, (0, 0.035, 0.045), (0, -0.05, 0.05), 0.042, 0.047), cap(s, (0, -0.05, 0.045), (0, -0.15, 0.034), 0.046, 0.034))
    d = smin(d, path(s, [(0, -0.15, 0.034), (0, -0.19, 0.045), (0, -0.205, 0.07)], [0.028, 0.014, 0.004], 0.01), 0.02)
    if B.SEX == "f":  # หุ้มนิ้วเท้าและข้อเท้าของตัวฐานมิด
        foot = smin(B.foot_shape(P)[1], cap(s, (-0.018, -0.142, 0.021), (0.032, -0.128, 0.018), 0.03, 0.026), 0.03) - 0.009
        d = smin(d, smax(foot, P[2] - 0.145, 0.006), 0.012)
        return np.minimum(smax(d, 0.004 - q[2], 0.006), items.iron_sole(P))
    sole = smax(union(0.05, cap(s, (0, 0.03, 0.02), (0, -0.05, 0.02), 0.047, 0.052), cap(s, (0, -0.05, 0.02), (0, -0.155, 0.02), 0.052, 0.037)), np.abs(q[2] - 0.009) - 0.009, 0.004)
    return np.minimum(smax(d, 0.004 - q[2], 0.006), sole)


def boot_trim(P):
    a = B.ANKLE
    q = (P[0] - a.x, P[1] - a.y, P[2])
    rho = S.length(q[0], q[1] - 0.002)
    d = torus(rho, q[2] - B.mf(0.112, 0.128) - 0.1 * q[1], 0.05, 0.008)
    s = (q[0] - 0.013, q[1], q[2])
    top = cap(s, (0, -0.05, 0.045), (0, -0.15, 0.034), 0.046, 0.034)
    plate = smax(shell(top, 0.002, 0.009), np.maximum(np.maximum(0.035 - s[2], s[1] + 0.055 + 0.3 * np.abs(s[0])), -s[1] - 0.15), 0.004)
    return np.minimum(d, plate)


# ---------- ผ้า ----------
def front_panel(P):
    x, y, z = P
    t = np.clip((0.99 - z) / 0.56, 0, 1)
    if B.SEX == "f":  # ผ้าหน้าแนบผ้านุ่ง ขยับด้วยกัน
        d = smin(outfit_f.skirt_face(P), outfit_f.skirt_base(P) - 0.007, 0.006) - 0.002 * np.sin(x * 62 + 2 * t) * t
        return smax(shell(d, 0.004, 0.0125), np.maximum(np.maximum(np.abs(x) - 0.062 - 0.04 * t, y), np.maximum(0.44 + 0.6 * np.abs(x) - z, z - 1.03)), 0.002)
    y0 = -0.152 - 0.075 * np.sqrt(t) - 0.02 * t + 0.35 * x * x + 0.007 * np.sin(x * 62 + 2 * t) * (0.25 + t)
    w = 0.062 + 0.04 * t
    tip = 0.44 + 0.6 * np.abs(x)
    d = np.maximum(np.abs(y - y0) - 0.004, np.maximum(np.abs(x) - w, np.maximum(tip - z, z - 1.0)))
    return d * 0.8


def front_mask(P):
    x, z = np.abs(P[0]), P[2]
    t = np.clip((0.99 - z) / 0.56, 0, 1)
    w = 0.062 + 0.04 * t
    edge = np.minimum(w - x, (z - 0.44 - 0.6 * x) * 0.85)
    border = np.maximum(smoothstep(0.017, 0.014, edge), smoothstep(0.003, 0.0015, np.abs(edge - 0.024)))
    cones = hem_cones(P[0], z - 0.5 - 0.6 * x, 18, 0.12) * (edge > 0.026)
    dots = smoothstep(0.012, 0.01, x + np.abs(S.cell(z, 11)) / 11) * (z > 0.68)
    return np.maximum(np.maximum(border, dots), cones)


def cape_shape(x, z):
    """ผ้าคลุม: จีบบานจากบ่าลงชาย ขอบโอบมาข้างหน้า → (ระยะ y ของผิว, ครึ่งกว้าง, ความสูง 0..1 จากบนลงล่าง)"""
    t = np.clip((1.49 - z) / 1.14, 0, 1)
    w = B.mf(0.165, 0.128) + B.mf(0.2, 0.19) * t**0.8
    k = np.clip(x / w, -1.15, 1.15)
    y0 = 0.128 + 0.1 * np.sqrt(t) - (0.055 + 0.075 * t) * np.abs(k) ** 2.6
    if B.SEX == "f":  # พ้นกลีบเกราะสะโพกด้านหลังตอนบิดเอว
        y0 = y0 + 0.05 * smoothstep(1.2, 0.95, z)
    amp = 0.007 + 0.036 * smoothstep(0.02, 0.9, t)
    y0 = y0 + amp * (0.8 + 0.4 * np.sin(k * 3 + 1.7)) * (np.abs(np.sin(k * 6.4 + 0.9 * np.sin(z * 3.5 + 1) + 0.7 * k * k)) ** 0.8 * 1.6 - 0.75) + 0.007 * t * np.sin(k * 19 + z * 7)
    return y0, w, k


def cape_hem(x, z):
    return z - 0.34 - 0.075 * smoothstep(0.1, 0.0, np.abs(x)) - 0.55 * x * x - 0.012 * np.sin(x * 21 + 1)


def cape(P):
    x, y, z = P
    y0, w, _ = cape_shape(x, z)
    slope = (cape_shape(x + 0.002, z)[0] - cape_shape(x - 0.002, z)[0]) / 0.004
    d = (np.abs(y - y0) - 0.0055) / np.sqrt(1.15 + slope**2)
    return np.maximum(d, np.maximum(np.abs(x) - w, np.maximum(-cape_hem(x, z), z - 1.487)) * 0.8)


def cape_mask(P):
    x, z = P[0], P[2]
    _, w, k = cape_shape(x, z)
    v = cape_hem(x, z)
    edge = np.minimum((1 - np.abs(k)) * w * 1.05, v)
    border = np.maximum(smoothstep(0.019, 0.016, edge), smoothstep(0.0035, 0.002, np.abs(edge - 0.028)))
    cones = hem_cones(k * 0.3, v - 0.034, 15, 0.13) * ((1 - np.abs(k)) * w > 0.034)
    a, b = S.cell(k, 3), S.cell(z, 8)
    motif = smoothstep(0.09, 0.06, np.abs(a) * 1.3 + np.abs(b)) * (v > 0.2) * (np.abs(k) < 0.85) * 0.9
    return np.maximum(np.maximum(border, cones), motif)


def brooch(P):
    """เข็มกลัดบัวยึดผ้าคลุมกับบ่า"""
    x, y, z = np.abs(P[0]) - B.mf(0.15, 0.108), P[1] - B.mf(0.112, 0.118), P[2] - 1.468
    rho = S.length(x, z)
    rr = 0.03 * (1 + 0.15 * np.abs(np.cos(np.arctan2(x, z) * 4)))
    return smin(smax(rho - rr, np.abs(y) - 0.014 + 0.15 * rho, 0.008), ell((x, y, z), (0, 0.014, 0), (0.013, 0.01, 0.013)), 0.004)


# ---------- หมวก ----------
def helm_base(P):
    x, y, z = [p - c for p, c in zip(P, B.HEAD)]
    d = union(0.04, ell((x, y, z), (0, 0.012, 0.04), (0.096, 0.114, 0.108)), cap((np.abs(x), y, z), (0.05, 0.02, 0.0), (0.05, 0.02, -0.07), 0.042, 0.042))
    return d, (x, y, z)


def helm_region(Q):
    x, y, z = Q
    ax = np.abs(x)
    face = np.maximum(ax - B.mf(0.05, 0.069) - B.mf(0.25, 0.05) * np.clip(-z - 0.02, 0, 1), np.maximum(z - 0.036, y + 0.02))  # ช่องหน้า
    low = -0.085 + 0.5 * np.clip(-y - 0.02, 0, 0.06) - z
    return smax(-face, low, 0.012)


def helm(P):
    d, Q = helm_base(P)
    return smax(shell(d, 0, 0.008), helm_region(Q), 0.004)


def helm_mask(P):
    x, y, z = [p - c for p, c in zip(P, B.HEAD)]
    th = np.arctan2(x, -y) / (2 * math.pi)
    return scales(th, 0.2 - z, 12, 0.05)[1]


def helm_trim(P):
    d, Q = helm_base(P)
    x, y, z = Q
    r = helm_region(Q)
    rim = smax(shell(d, -0.002, 0.0135), np.maximum(r - 0.002, -(r + 0.0095)), 0.005)
    th = np.arctan2(x, -(y - 0.012))
    # กระบังหน้า: แถบทองรอบหน้าผาก กลีบสูงสุดตรงกลาง
    tall = 0.022 + 0.05 * np.clip(np.cos(th), 0, 1) ** 4 + 0.012 * np.abs(np.cos(th * 8))
    band = smax(shell(d, 0.002, 0.0165), np.maximum(0.036 - z, z - 0.05 - tall), 0.006)
    # ยอดบัวซ้อนชั้น
    rho = S.length(x, y - 0.012)
    crown = [
        (0.132, 0.062),
        (0.142, 0.066),
        (0.15, 0.05),
        (0.166, 0.048),
        (0.174, 0.036),
        (0.19, 0.037),
        (0.197, 0.025),
        (0.212, 0.027),
        (0.222, 0.015),
        (0.245, 0.02),
        (0.27, 0.012),
        (0.31, 0.005),
        (0.345, 0.001),
    ]
    spire = lathe(rho, z, crown)
    return np.minimum(np.minimum(rim, band), spire)


def ear_flame(P):
    """กรรเจียก: เปลวทองงอนขึ้นข้างหู"""
    x0 = 0.112
    Q = (P[0], P[1] - B.HEAD.y, P[2] - B.HEAD.z)
    a = [(x0, -0.01, -0.035), (x0 + 0.012, 0.018, 0.02), (x0 + 0.026, 0.05, 0.075), (x0 + 0.03, 0.055, 0.125), (x0 + 0.022, 0.035, 0.165)]
    b = [(x0 + 0.004, -0.004, -0.01), (x0 + 0.014, -0.012, 0.035), (x0 + 0.018, -0.004, 0.07)]
    d = np.minimum(flame(Q, a, [0.022, 0.024, 0.019, 0.011, 0.002], 0.5, (0, x0 + 0.018)), flame(Q, b, [0.018, 0.013, 0.002], 0.5, (0, x0 + 0.01)))
    return smin(d, ell(Q, (x0, -0.008, -0.03), (0.014, 0.026, 0.026)), 0.01)


def plume(P):
    x, y, z = P
    pts = [(0, 0.035, 1.905), (0, 0.075, 1.955), (0, 0.13, 1.95), (0, 0.18, 1.89), (0, 0.205, 1.79), (0, 0.2, 1.7)]
    d = path(P, *S.curve(pts, [0.014, 0.03, 0.04, 0.04, 0.028, 0.003]))
    a = np.arctan2(x, z - 1.86)
    return d - 0.004 * np.sin(a * 11 + y * 30) - 0.003 * np.sin(x * 300)


# ---------- อาวุธ ----------
def blade_shape(s):
    k = np.clip((s - 0.09) / 0.8, 0, 1)
    return -0.085 * k**2.2, (0.027 + 0.012 * k) * np.sqrt(np.clip((1 - k) / 0.16, 0, 1)) + 0.0005


def blade(P):
    n, s, e = sword_local(P)
    c, half = blade_shape(s)
    q = e - c
    tip = np.maximum(0.085 - s, s - 0.885)
    wedge = np.abs(n) - 0.0062 * np.clip((half - q) / (2 * half + 1e-6), 0.2, 1) ** 0.7
    wedge = wedge + 0.0022 * smoothstep(0.006, 0.002, np.abs(q + half * 0.35)) * (s > 0.13) * (s < 0.72)
    return np.maximum(np.maximum(np.abs(q) - half, tip) * 0.8, wedge * 0.8)


def blade_mask(P):
    _, s, e = sword_local(P)
    c, half = blade_shape(s)
    return np.maximum(smoothstep(0.004, 0.0015, np.abs(e - c + half * 0.35)) * (s < 0.72), (s < 0.12))


def hilt(P):
    n, s, e = sword_local(P)
    rho = S.length(n, e)
    guard = lathe(rho, s, [(0.066, 0.02), (0.072, 0.047), (0.08, 0.05), (0.085, 0.03), (0.1, 0.022)])
    pommel = lathe(rho, -s, [(0.09, 0.016), (0.1, 0.024), (0.112, 0.017), (0.13, 0.026), (0.15, 0.014), (0.175, 0.001)])
    return np.minimum(guard, pommel)


def handle(P):
    n, s, e = sword_local(P)
    return smax(S.length(n, e) - 0.0165 - 0.0018 * np.sin(s * 420 + np.arctan2(n, e)), np.abs(s + 0.012) - 0.085, 0.004)


SHIELD_C = (0.082, 0.0, B.ELBOW_AT + 0.15)


def shield_at():
    """กลางโล่ในแกนแขน: หญิงเลื่อนไปทางข้อมือ ขอบบนไม่ชนต้นแขน"""
    return B.mf(SHIELD_C, (0.09, 0.0, B.ELBOW_AT + 0.21))


def shield_polar(P):
    u, v, w = [(q - c) / shield_size() for q, c in zip(B.ARM.local(P), shield_at())]
    return u, S.length(v, w), np.arctan2(v, w)


def shield_size():
    """โล่หญิงย่อตามตัว"""
    return B.mf(1.0, 0.86)


def shield_mask(P):
    _, rho, a = shield_polar(P)
    out = 0.0
    for r0, r1, n, off in ((0.075, 0.165, 8, 0), (0.12, 0.262, 8, 0.5), (0.2, 0.268, 24, 0)):
        c = np.abs(S.cell(a / (2 * math.pi) + off / n, n)) * 2 * math.pi / n * rho
        d = np.maximum(c - (math.pi * r1 / n * 0.86) * np.sqrt(np.clip((r1 - rho) / (r1 - r0), 0, 1)), r0 - rho)
        if n == 24:
            d = np.maximum(d, 0.232 - rho)
        out = np.maximum(out, smoothstep(0.0055, 0.003, np.abs(d)))
    return np.maximum(out, smoothstep(0.012, 0.01, np.abs(rho - 0.278)))


def shield(P):
    h, rho, _ = shield_polar(P)
    top = 0.05 * np.sqrt(np.clip(1 - (rho / 0.31) ** 2, 0, 1))
    return smax((np.abs(h - top) - 0.006 - 0.003 * shield_mask(P)) * 0.85, rho - 0.292, 0.004) * shield_size()


def shield_trim(P):
    h, rho, a = shield_polar(P)
    rim = torus(rho, h - 0.014, 0.292, 0.0135 + 0.003 * np.abs(np.cos(a * 16)))
    boss = lathe(rho, h, [(0.045, 0.072), (0.058, 0.07), (0.064, 0.056), (0.078, 0.05), (0.092, 0.036), (0.1, 0.03)])
    grip = smax(np.abs(h + 0.028) - 0.004, np.maximum(rho - 0.09, np.abs(rho * np.sin(a)) - 0.02), 0.004)
    return np.minimum(np.minimum(rim, boss), grip) * shield_size()


def shield_gem(P):
    k, at = shield_size(), shield_at()
    return ell(B.ARM.local(P), (at[0] + 0.1 * k, 0, at[2]), (0.02 * k, 0.029 * k, 0.029 * k))


# ---------- sword: ดาบสั้น ----------
def short_shape(s):
    k = np.clip((s - 0.085) / 0.56, 0, 1)
    return -0.036 * k**2, (0.0215 + 0.0065 * k) * np.sqrt(np.clip((1 - k) / 0.2, 0, 1)) + 0.0005


def short_blade(P):
    n, s, e = sword_local(P)
    c, half = short_shape(s)
    q = e - c
    wedge = np.abs(n) - 0.0058 * np.clip((half - q) / (2 * half + 1e-6), 0.2, 1) ** 0.7
    return np.maximum(np.maximum(np.abs(q) - half, np.maximum(0.08 - s, s - 0.645)) * 0.8, wedge * 0.8)


def short_blade_mask(P):
    """เหล็กดำด้านสันดาบ คมขัดขาว"""
    _, s, e = sword_local(P)
    c, half = short_shape(s)
    return smoothstep(0.25, -0.05, (e - c) / (half + 1e-6) + 0.12 * np.sin(s * 60) + 0.06 * np.sin(s * 151))


def short_guard(P):
    n, s, e = sword_local(P)
    rho = S.length(n, e)
    return np.minimum(
        lathe(rho, s, [(0.066, 0.02), (0.07, 0.036), (0.077, 0.038), (0.083, 0.022), (0.094, 0.019)]), lathe(rho, -s, [(0.09, 0.0165), (0.094, 0.021), (0.108, 0.022), (0.118, 0.014), (0.121, 0.001)])
    )


def short_grip(P):
    """ด้ามไม้พันเชือกครึ่งบน"""
    n, s, e = sword_local(P)
    rho = S.length(n, e)
    cord = 0.0016 * np.abs(np.sin(s * 330 + 0.5 * np.arctan2(n, e)))
    return smax(rho - 0.0155 - cord, np.abs(s + 0.012) - 0.085, 0.004)


# ---------- ชุดหนังเริ่มต้น: body_ev เสื้อหนังเบา · belt_leather · gloves_ev · boots_ev ----------
def vest_region(P):
    """คอวีตื้น วงแขนกว้าง ชายเสื้อผ่าหน้า-ข้าง"""
    x, y, z = P
    ax = np.abs(x)
    sx = B.SHOULDER.x
    hole = 0.088 - np.sqrt((ax - sx - 0.026) ** 2 + ((z - B.SHOULDER.z + 0.04) * 0.78) ** 2)
    neck = np.where(y < 0.01, 0.075 - np.sqrt(x * x + ((z - 1.52) * 0.72) ** 2), 0.075 - S.length(x, (z - 1.56) * 1.0))
    return smax(smax(hole, neck, 0.015), smax(1.055 - z, z - 1.53, 0.015), 0.015)


def vest_seam(P):
    """แนวตะเข็บ: กลางหน้า ข้างอก และแนวขวางใต้อก"""
    x, _, z = P
    ax = np.abs(x)
    side_seam = ax - 0.082 - 0.12 * np.clip(z - 1.15, 0, 1) ** 1.2
    yoke = (z - 1.3 - 0.16 * ax) * 0.95
    return np.minimum(np.abs(side_seam) + 10 * (z > 1.3 + 0.16 * ax), np.abs(yoke))


def vest(P):
    s = vest_seam(P)
    puff = 0.0045 * smoothstep(0.0, 0.03, s) - 0.003 * smoothstep(0.004, 0.0015, s)
    split = 0.005 - np.abs(P[0]) - 1.0 * (P[1] > 0)
    d = shell(vest_base(P), 0.004, 0.0125 + puff)
    return smax(smax(d, vest_region(P), 0.004), split * (P[1] < 0) - 1.0 * (P[1] >= 0), 0.003)


def vest_mask(P):
    """ด้ายเดินสองข้างตะเข็บและรอบขอบ"""
    s, r = vest_seam(P), vest_region(P)
    dash = np.abs(S.cell(P[2] + 0.7 * np.abs(P[0]) + 0.35 * P[1], 95)) < 0.33
    return np.maximum(smoothstep(0.0022, 0.0012, np.abs(s - 0.0085)), smoothstep(0.0022, 0.0012, np.abs(r + 0.0215))) * dash


def vest_trim(P):
    """ขอบกุ๊นผ้าคราม"""
    r = vest_region(P)
    return smax(shell(vest_base(P), 0.002, 0.0175), np.maximum(r - 0.002, -(r + 0.0145)), 0.005)


def vest_lace(P):
    """เชือกร้อยหน้าอกไขว้กันเป็นกากบาท"""
    x, y, z = P
    k = S.cell(z, 26) / 26
    cross = np.minimum(np.abs(k - 0.75 * x), np.abs(k + 0.75 * x)) * 0.8
    rope = S.length(cross, vest_base(P) - 0.0185) - 0.0036
    return np.maximum(np.maximum(rope, np.abs(x) - 0.024), np.maximum(np.maximum(1.075 - z, z - 1.415), y))


# กลีบหนังคลุมสะโพก (มุมกลาง, ครึ่งกว้าง, ปลายล่าง, ระยะยก)
FLAPS = [(0.62, 0.07, 0.83, 0.006), (1.32, 0.074, 0.8, 0.0), (2.02, 0.074, 0.8, 0.006), (2.72, 0.07, 0.82, 0.0)]


def flap_region(P, t):
    th0, w, tip, _ = t
    arc = (np.arctan2(np.abs(P[0]), -(P[1] - 0.012)) - th0) * 0.185
    return np.maximum(ogive(arc, 1.05 - P[2], w, 1.05 - tip, 4.5), P[2] - 1.05)


def flaps(P, rim=False):
    out, d0 = None, smin(hip_cone(P, -0.004), B.clothed(P), 0.03) - 0.008
    for t in FLAPS:
        r = flap_region(P, t)
        e = smax(shell(d0 - t[3], -0.002, 0.0085), np.maximum(r - 0.001, -(r + 0.0075)), 0.003) if rim else smax(shell(d0 - t[3], -0.001, 0.006), r, 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def flaps_mask(P):
    r = np.min([flap_region(P, t) for t in FLAPS], axis=0)
    dash = np.abs(S.cell(P[2], 80)) < 0.33
    return smoothstep(0.002, 0.001, np.abs(r + 0.0135)) * dash


def shoulder_guard(P, rim=False):
    """แผ่นหนังปิดบ่าสองชั้น"""
    out = None
    s = B.mf(1.0, 0.88)
    L = B.ARM.local(P)
    u, v, w = L[0] / s, L[1] / s, L[2]
    for i, (top, low) in enumerate(((-0.07, 0.045), (0.02, 0.1))):
        g = 0.008 - 0.007 * i
        d = ell((u, v, w), (0.008, 0, 0.03), (0.072 + g, 0.077 + g, 0.115 + g)) * s
        a = np.arctan2(v, u)
        edge = w - low - 0.02 * np.cos(a)
        front = B.mf(0, 0.05) * smoothstep(0.0, 0.03, v) * smoothstep(0.06, 0.0, w)  # หญิงเล็มชายหน้า ผิวรักแร้ไม่กลืนแผ่นตอนง้างแขน
        region = smax(np.maximum(edge, top - w), -u - 0.028 + front + 0.2 * np.clip(-w, 0, 1), 0.01)
        e = smax(shell(d, -0.002, 0.0105), np.maximum(region - 0.001, -(region + 0.008)), 0.004) if rim else smax(shell(d, 0, 0.0072), region, 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def under_vest(P):
    """ผิวและเสื้อผ้าใต้เสื้อหนังหญิง เว้นช่องร้อยเชือกกลางอก ไม่รวมแขน"""
    return np.maximum(np.maximum(vest_region(P) + 0.026, np.abs(P[0]) - 0.145), np.where(P[1] < 0, 0.03 - np.abs(P[0]), -1.0))


def trunk_weights(P):
    """เสื้อหนังหญิง: ชายเสื้อขยับตามสะโพกเหมือนเข็มขัดและผ้านุ่ง"""
    k = smoothstep(1.17, 1.09, P[2])
    out = {b: w * (1 - k) for b, w in S.near_bones(np.stack(P, axis=1), ["chest", "spine", "hips"], B.BONES).items()}
    out["hips"] = out["hips"] + k
    return out


def baldric(P):
    """สายหนังพาดเฉียงยึดแผ่นบ่า"""
    x, _, z = P
    r = (x - 0.118) * 0.862 - (z - 1.5) * 0.507
    return smax(shell(vest_base(P), 0.013, 0.0215), np.maximum(np.abs(r) - 0.0165, np.maximum(1.075 - z, z - 1.53)), 0.004)


def studs(P):
    """หมุดเหล็กบนสายพาดและแผ่นบ่า"""
    x, _, z = P
    r = (x - 0.118) * 0.862 - (z - 1.5) * 0.507
    t = S.cell((x - 0.118) * 0.507 + (z - 1.5) * 0.862, 15) / 15
    return np.maximum(S.length(r, t, vest_base(P) - 0.0205) - 0.0068, np.maximum(1.09 - z, z - 1.5))


def tongue_lane(P):
    """ปลายสายเข็มขัดหญิง: ระยะจากแนวกลางสาย"""
    return np.abs(P[0] - np.interp(P[2], (0.9, 0.975, 1.01), (-0.068, -0.062, -0.03)))


def under_tongue(P):
    """กลีบหนังใต้เข็มขัดและปลายสาย (หญิง)"""
    return np.minimum(np.maximum(np.maximum(tongue_lane(P) - 0.0145, P[1]), 0.9 - P[2]), 1.01 - P[2])


def leather_belt(P):
    x, y, z = P
    th = np.arctan2(x, -y)
    h = z - 1.035 + 0.02 * np.cos(th + 0.25)
    d = vest_base(P)
    band = smax(shell(d, 0.014, 0.0235), np.abs(h) - 0.0205, 0.004)
    tongue = path(P, [(-0.03, -0.168, 1.01), (-0.062, -0.166, 0.975), (-0.068, -0.168, 0.9)], [0.0165, 0.0165, 0.014])
    if B.SEX == "f":  # ปลายสายแนบกลีบหนัง ไม่จมตอนยกขา
        k = smoothstep(0.985, 1.015, z)
        base = (smin(hip_cone(P, -0.004), B.clothed(P), 0.03) - 0.0225) * (1 - k) + (d - 0.0145) * k
        lane = tongue_lane(P)
        return np.minimum(band, smax(shell(base, 0.0, 0.0068), np.maximum(np.maximum(lane * 0.85 - 0.0155, y), np.maximum(z - 1.02, 0.888 + 12 * lane**2 - z)), 0.003))
    return np.minimum(band, smax(tongue, np.abs(y + 0.168 - 0.12 * np.abs(x + 0.03)) - 0.0035, 0.003))


def belt_mask(P):
    h = P[2] - 1.035 + 0.02 * np.cos(np.arctan2(P[0], -P[1]) + 0.25)
    return smoothstep(0.0022, 0.0012, np.abs(np.abs(h) - 0.0145)) * (np.abs(S.cell(np.arctan2(P[0], -P[1]) * 0.17, 80)) < 0.33)


def buckle(P):
    """หัวเข็มขัดเหล็กรูปกลีบบัว"""
    x, z = P[0], P[2] - 1.0155
    a, rho = np.arctan2(x, z), S.length(x, z)
    d = vest_base(P) - 0.0265
    r = 0.031 * (1 + 0.1 * np.abs(np.cos(a * 3)))
    ring = smax(np.abs(rho - r) - 0.0062, np.abs(d) - 0.0052, 0.003)
    bar = smax(np.abs(x) - 0.0035, np.maximum(np.abs(d - 0.002) - 0.004, rho - 0.032), 0.002)
    return np.maximum(np.minimum(ring, bar), P[1])


def glove(P):
    """ถุงมือหนังเปิดนิ้ว + ปลอกแขนหนังสอบ"""
    d, (u, v, w) = cuff_base(P)
    a = np.arctan2(v, u)
    cuff = smax(shell(d, -0.002, 0.0062 + 0.0022 * smoothstep(0.35, 0.0, np.abs(S.cell(w, 24)))), np.maximum(B.ELBOW_AT + 0.09 - 0.03 * np.cos(a) - w, w - B.WRIST_AT - 0.01), 0.004)
    palm = smax(B.hand(P) - 0.004, np.maximum(hands.glove_edge(P) if B.SEX == "f" else w - B.WRIST_AT - 0.094, B.WRIST_AT - 0.02 - w), 0.003)
    return np.minimum(cuff, palm)


def glove_lace(P):
    """เชือกหนังพันปลอกแขนเป็นเกลียว"""
    d, (u, v, w) = cuff_base(P)
    t = S.cell(w * 1.0 + np.arctan2(v, u) / (2 * math.pi) * 0.036, 1 / 0.036) * 0.036
    return np.maximum(S.length(t, d - 0.0075) - 0.0034, np.maximum(B.ELBOW_AT + 0.115 - w, w - B.WRIST_AT + 0.005))


def shoe(P):
    """รองเท้าหนังหุ้มข้อ พื้นหนา"""
    s, foot = B.foot_shape(P)
    foot = smin(foot, cap(s, (-0.018, -0.142, 0.022), (0.022, -0.125, 0.02), 0.03, 0.025), 0.03)  # หัวรองเท้าคลุมนิ้วเท้า
    up = smax(foot - 0.0075, np.maximum(s[2] - B.mf(0.15, 0.14) - 0.12 * s[1], 0.006 - s[2]), 0.006)
    up = up - 0.002 * np.sin(s[2] * 170 + s[1] * 40) * smoothstep(0.07, 0.1, s[2])
    sole = smax(union(0.05, cap(s, (0, 0.036, 0.02), (0, -0.04, 0.02), 0.043, 0.048), cap(s, (0, -0.04, 0.02), (0.002, -0.145, 0.02), 0.048, 0.042)), np.abs(P[2] - 0.0085) - 0.0085, 0.004)
    return np.minimum(up, sole)


def shin_wrap(P):
    """ผ้าพันแข้ง: แถบซ้อนเฉียง"""
    s = B.mf(1.0, 0.9)
    N = B.SHIN.local(P)
    u, v, w = N[0] / s, N[1] / s, N[2]
    d = smin(cap((u, v, w), (0, 0, 0), (0, 0, B.SHIN_LEN), 0.052, 0.037), ell((u, v, w), (0, -0.026, 0.12), (0.05, 0.048, 0.12)), 0.04) * s
    t = w * 21 + 0.5 * np.arctan2(v, u) / math.pi + 0.3 * np.sin(np.arctan2(v, u) * 2)
    lap = 0.0065 * (t - np.floor(t))
    return smax(shell(d, 0.0, 0.004 + lap), np.maximum(0.045 - w, w - B.SHIN_LEN + B.mf(0.04, 0.02)), 0.004)


def shoe_strap(P):
    s, foot = B.foot_shape(P)
    bands = np.minimum(np.abs(s[2] - 0.108 - 0.12 * s[1]), np.abs(s[1] + 0.052 - 0.35 * (s[2] - 0.05)) + 0.05 * (s[2] < 0.03))
    return smax(shell(foot, 0.005, 0.0135), np.maximum(np.maximum(bands - 0.0085, s[2] - B.mf(9, 0.122) - 0.12 * s[1]), 0.02 - s[2]), 0.004)


# ---------- ประกอบ ----------
def headband_weights(P):
    k = smoothstep(0.098, 0.118, P[1]) * smoothstep(0.0, -0.04, P[2] - B.HEAD.z - B.mf(0.052, 0.02))
    return {"head": 1 - k, "tail": k}


def sash_weights(P):
    k = smoothstep(-0.135, -0.155, P[1]) * smoothstep(1.0, 0.94, P[2])
    return {"hips": 1 - k, "front1": k}


def plume_weights(P):
    k = smoothstep(0.12, 0.2, P[1])
    return {"plume1": 1 - k, "plume2": k}


def under(P):
    """เสื้อในสีเข้มใต้เกราะลงรัก"""
    return union(0.07, B.torso(P), ell(P, (0, 0.005, 1.12), (0.138, 0.097, 0.15))) - 0.001


def tint_strands(dark, light, brow, brow_light, brow_most):
    """สีผมต่างกันนิดๆ ทีละเส้น จึงเห็นเป็นเส้น ไม่เป็นแผ่นดำ · คิ้วส่วนมากเข้ม มีเส้นรับแสงแซม"""
    for name, a, b in (("strand", dark, light), ("brow_hair", brow, brow_light)):
        nt = S.MATS[name].node_tree
        geo, ramp = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = S.rgb(a), S.rgb(b)
        if name == "brow_hair":
            ramp.color_ramp.elements.new(0.88).color = S.rgb(brow_most)
        nt.links.new(geo.outputs["Random Per Island"], ramp.inputs[0])
        src = ramp.outputs[0]
        if name == "strand" or B.SEX == "f":  # คูณความสว่างตามแนวเส้นจาก hair.strands
            at, mul = nt.nodes.new("ShaderNodeAttribute"), nt.nodes.new("ShaderNodeVectorMath")
            at.attribute_name, mul.operation = "tint", "MULTIPLY"
            nt.links.new(src, mul.inputs[0])
            nt.links.new(at.outputs["Color"], mul.inputs[1])
            src = mul.outputs[0]
        nt.links.new(src, nt.nodes["Principled BSDF"].inputs["Base Color"])


def materials():
    navy, gold, red = ("#13435e", 0.36, 0.3), ("#d99b3e", 0.36, 1.0), ("#8f121a", 0.72, 0.0)
    tone = "#" + "".join(f"{round(c * 255):02x}" for c in B.skin_tone())
    S.material("skin", (tone, B.mf(0.46, 0.5), 0.0), sss=B.mf(0.09, 0.18), grain=B.mf(0.16, 0.04), grain_scale=B.mf(1700, 260), dirt=B.mf(0.08, 0.25), gloss=B.mf(0.44, 0.4), crease=B.mf(0.2, 0))
    if B.SEX == "f":
        S.material("torso_skin", (tone, 0.4, 0.0), tint=True, sss=0.18, grain=0.095, grain_scale=1500, dirt=0.12, gloss=0.5)  # ค่าเดียวกับ face คอจึงไม่มีรอยต่อ
    S.material("face", (tone, B.mf(0.42, 0.4), 0.0), tint=True, sss=B.mf(0.07, 0.18), grain=B.mf(0.15, 0.095), grain_scale=1500, dirt=0.12, gloss=B.mf(0.42, 0.5), crease=B.mf(0.3, 0))
    S.material("eye", ("#f0ebe4", 0.1, 0.0), tint=True, gloss=B.mf(0.0, 0.02))
    S.material("strand", ("#15120f", B.mf(0.38, 0.3), 0.0), gloss=B.mf(0.3, 0.45))
    S.material("brow_hair", ("#1b120d", 0.75, 0.0), gloss=0.08)
    if B.SEX == "f":
        S.material("lip", (tone, 0.5, 0.0), (tone, 0.42, 0.0), tint=True, sss=0.12, grain=0.05, grain_scale=1700, dirt=0.1, gloss=0.42)
        tint_strands("#4c4a47", "#7c7a75", "#2c2522", "#7a6b62", "#463a34")
    if B.SEX == "m":
        S.material("lip", (tone, 0.42, 0.0), (tone, 0.34, 0.0), tint=True, sss=0.09, grain=0.16, grain_scale=1700, dirt=0.12, gloss=0.42, crease=0.2)  # เงาเฉพาะเนื้อปาก (mask) ขอบแผ่นจึงกลืนกับหน้า
        S.material("torso_skin", (tone, 0.45, 0.0), tint=True, sss=0.07, grain=0.16, grain_scale=1400, dirt=0.08, gloss=0.46, crease=0.35)
        tint_strands("#3e434e", "#88806c", "#070708", "#575049", "#0f0e0f")
    S.material("brow", (B.mf("#1b120d", "#150f0c"), B.mf(0.62, 0.8), 0.0), grain=B.mf(0.1, 0.5), grain_scale=700, gloss=B.mf(0.18, 0.2))
    S.material("hair", (B.mf("#060505", "#0b0b0b"), B.mf(0.95, 0.85), 0.0), grain=0.1, grain_scale=300, dirt=0.15, gloss=B.mf(0.02, 0.2))
    S.material("linen", ("#c4aa80", 0.88, 0.0), sheen=0.1, grain=0.35, grain_scale=220, dirt=0.6)
    S.material("check", ("#d8c39a", 0.85, 0.0), ("#8e2a22", 0.85, 0.0), sheen=0.1, grain=0.3, grain_scale=260, dirt=0.5)
    S.material("wrap", ("#9b4a30", 0.85, 0.0), sheen=0.12, grain=0.3, grain_scale=260, dirt=0.55)
    S.material("band", ("#98262a", 0.88, 0.0), ("#c4703f", 0.85, 0.0), sheen=0.1, grain=0.45, grain_scale=B.mf(900, 420), dirt=0.35, tint=True)
    S.material("twine", ("#4a2d1c", 0.9, 0.0), grain=0.4, grain_scale=300, dirt=0.5)
    S.material("hide", ("#4a2b1b", 0.5, 0.0), ("#e0c48c", 0.8, 0.0), grain=0.35, grain_scale=90, dirt=0.7)
    S.material("strap", ("#261610", 0.5, 0.0), ("#c9a874", 0.8, 0.0), grain=0.35, grain_scale=110, dirt=0.55)
    S.material("indigo", ("#2f6394", 0.82, 0.0), sheen=0.12, grain=0.35, grain_scale=240, dirt=0.5)
    S.material("cord", ("#cdb486", 0.85, 0.0), grain=0.4, grain_scale=260, dirt=0.6)
    S.material("puttee", ("#8d7b5c", 0.88, 0.0), grain=0.35, grain_scale=220, dirt=0.7)
    S.material("iron", ("#8c9196", 0.42, 0.9), grain=0.25, grain_scale=130, dirt=0.6)
    S.material("edge", ("#dfe5e8", 0.38, 0.6), ("#5b6268", 0.5, 0.7), grain=0.08, dirt=0.4)
    S.material("lacquer", navy, gold, dirt=0.6, coat=0.5, grain=0.08)
    S.material("gold", gold, ("#6e1518", 0.35, 0.2), dirt=0.75, grain=0.2, grain_scale=110)
    S.material("cloth", red, ("#d9a044", 0.42, 0.75), sheen=0.12, grain=0.3, grain_scale=260, dirt=0.45)
    S.material("under", ("#241a22", 0.8, 0.0), grain=0.4, grain_scale=240)
    S.material("leather", ("#3a2014", 0.55, 0.0), grain=0.4, grain_scale=120, dirt=0.5)
    S.material("steel", ("#eef2f4", 0.42, 0.55), gold, grain=0.05, dirt=0.4)
    S.material("jade", ("#0d9468", 0.1, 0.0), coat=0.9, emit=0.12)
    items.materials()
    if B.SEX == "f":
        outfit_f.materials()
    S.material("plume", ("#8f0f16", 0.75, 0.0), sheen=0.1, grain=0.9, grain_scale=140, dirt=0.7)


def build(coarse, only):
    f, jobs, group = coarse, [], ""

    def wear(name):
        nonlocal group
        group = name

    def add(name, *args, **kw):
        if not only or name in only or group in only:
            jobs.append((group, name, args, kw))

    def strands(name, make, material="strand"):
        if not only or name in only or group in only:
            jobs.append((group, name, ([(q + np.array(B.HEAD), *r) for q, *r in make()], material, "head"), {"thick": f**0.5, "carry": B.SEX == "f"}))

    up = B.HEAD.z - 1.672  # กล่องของชิ้นบนหัววัดไว้ที่ระดับตา 1.672

    def high(*box):
        return [(x, y, z + up) for x, y, z in box]

    upper = ["chest", "spine", "hips", "neck"]
    arm_box, shin_box = ((0.2, -0.1, 0.82), (0.6, 0.12, 1.28)), ((0.03, -0.12, 0.08), (0.23, 0.14, 0.62))
    foot_box = ((0.04, -0.2, -0.01), (0.22, 0.12, 0.26))
    c = B.ARM.world(*B.GRIP)
    sx = (-c.x - 0.07, -c.x + 0.07)

    wear("body")
    add("skin", B.skin_open, (-0.58, -0.17, 0.86), (0.58, 0.18, B.mf(1.7, 1.64)), 0.003 * f, "torso_skin", B.skin_weights, ratio=0.4, paint=B.body_paint)
    add("leg", B.leg, (0.03, -0.18, -0.01), (0.23, 0.14, 0.56), B.mf(0.0024, 0.0016) * f, B.mf("skin", "torso_skin"), ["shin.L", "foot.L"], mirror=True, ratio=0.4, paint=B.mf(None, B.leg_paint))
    add(
        "hand",
        B.hand,
        (0.32, -0.08, 0.8),
        (0.62, 0.1, 1.04),
        B.mf(0.0022, 0.0011) * f,
        B.mf("skin", "torso_skin"),
        B.mf("hand.L", hands.weights),
        mirror=True,
        ratio=0.4,
        paint=B.mf(None, hands.paint),
    )
    add("face", B.face, *high((-0.14, -0.16, B.mf(1.54, 1.53)), (0.14, 0.15, 1.83)), 0.0008 * f, "face", B.mf("head", B.face_weights), paint=B.face_paint, smooth=1, ratio=0.5, exact=B.face_skin)
    add("eyes", B.eyes, *high((-0.068, -0.1, 1.64), (0.068, -0.02, 1.705)), 0.0004 * f, "eye", "head", paint=B.eye_paint, smooth=1)
    add("brows", B.brows, *high((-0.075, -0.12, 1.65), (0.075, -0.03, 1.715)), 0.0006 * f, "brow", "head", smooth=1)
    add(
        "lids",
        B.lids_patch,
        *high((B.mf(-0.076, -0.084), -0.12, B.mf(1.66, 1.638)), (B.mf(0.076, 0.084), -0.02, B.mf(1.722, 1.708))),
        0.0004 * f,
        "face",
        "head",
        paint=B.face_paint,
        smooth=1,
        exact=B.head,
    )
    add(
        "lips",
        B.lips_patch,
        *high((B.mf(-0.048, -0.046), -0.125, B.mf(1.564, 1.576)), (B.mf(0.048, 0.046), -0.03, B.mf(1.64, 1.626))),
        0.0004 * f,
        "lip",
        "head",
        mask=lambda P: B.lips(P)[1],
        paint=B.face_paint,
        smooth=1,
        exact=B.head,
    )
    strands("face_hair", H.face_hair, "brow_hair")

    wear("hair")
    add("hair", B.hair, *high((-0.12, -0.13, 1.54), (0.12, 0.2, 1.9)), 0.0012 * f, "hair", "head", smooth=1, ratio=0.4)
    strands("strands", H.strands)
    add(
        "headband",
        B.headband,
        *high((-0.12, -0.13, 1.52), (0.12, 0.24, 1.78)),
        B.mf(0.00042, 0.00046) * f,
        "band",
        headband_weights,
        mask=B.headband_mask,
        smooth=0,
        paint=B.headband_paint,
    )
    add("knot_cord", B.knot_cord, *high((-0.045, 0.0, 1.75), (0.045, 0.11, 1.85)), 0.0008 * f, B.mf("twine", "band"), "head", smooth=1, paint=B.mf(None, B.cord_paint))

    if B.SEX == "f":
        outfit_f.build(wear, add, f)
    else:
        wear("cloth")
        add("trousers", B.trousers, (-0.28, -0.18, 0.43), (0.28, 0.2, 1.09), 0.0036 * f, "linen", B.trouser_weights, ratio=0.3)
        add("sash", B.sash, (-0.24, -0.27, 0.68), (0.24, 0.2, 1.1), 0.0022 * f, "check", sash_weights, mask=B.sash_mask, ratio=0.5)

    # ---------- ของสวม: ชื่อชุด = รหัสไอเทมใน rpg-core.js ----------
    wear("body_ev")
    trunk, hip_w, shoulder_w = ["chest", "spine", "hips"], tasset_weights, "pauldron.L"
    if B.SEX == "f":
        trunk, hip_w, shoulder_w = trunk_weights, items.hip_weights, items.guard_weights
        items.UNDER["belt_leather"] = {**items.BELT, "flaps.R": (under_tongue, 0.0), "flaps_trim.R": (under_tongue, 0.0)}
        items.UNDER["body_ev"] = {**items.BELT, "breast_cloth": (under_vest, 0.0), "skin": (lambda P: np.minimum(under_vest(P), items.under_guard(P)), 0.0)}
    vest_box = ((-0.26, -0.2, 1.02), (0.26, 0.2, 1.56))
    add("vest", vest, *vest_box, 0.0021 * f, "hide", trunk, mask=vest_mask, ratio=0.5)
    add("vest_trim", vest_trim, *vest_box, 0.0024 * f, "indigo", trunk, ratio=0.4)
    add("vest_lace", vest_lace, (-0.04, -0.2, 1.05), (0.04, -0.06, 1.44), 0.0014 * f, "cord", trunk, smooth=1, ratio=0.5)
    add("baldric", baldric, *vest_box, 0.0024 * f, "strap", trunk, ratio=0.4)
    add("studs", studs, *vest_box, 0.0018 * f, "iron", trunk, smooth=1)
    flap_box = ((0.0, -0.26, 0.76), (0.3, 0.27, 1.07))
    add("flaps", flaps, *flap_box, 0.0024 * f, "hide", hip_w, mask=flaps_mask, mirror=True, ratio=0.5)
    add("flaps_trim", lambda P: flaps(P, True), *flap_box, 0.0026 * f, "strap", hip_w, mirror=True, ratio=0.4)
    guard_box = ((0.08, -0.13, 1.27), (0.38, 0.15, 1.6))
    add("shoulder_guard", shoulder_guard, *guard_box, 0.0022 * f, "hide", shoulder_w, mirror=True, ratio=0.45)
    add("shoulder_guard_trim", lambda P: shoulder_guard(P, True), *guard_box, 0.0024 * f, "strap", shoulder_w, mirror=True, ratio=0.4)

    wear("belt_leather")
    add(
        "leather_belt",
        leather_belt,
        (-0.24, -0.2, 0.88),
        (0.24, 0.2, 1.09),
        0.0021 * f,
        "strap",
        B.mf("hips", lambda P: {b.replace(".L", ".R"): w for b, w in items.hip_weights(P).items()}),
        mask=belt_mask,
        ratio=0.5,
    )
    add("buckle", buckle, (-0.05, -0.2, 0.96), (0.05, -0.1, 1.07), 0.0015 * f, "iron", "hips", smooth=1)

    wear("gloves_ev")
    add("glove", glove, *arm_box, 0.0021 * f, "strap", glove_weights, mirror=True, ratio=0.4)
    add("glove_lace", glove_lace, *arm_box, 0.0016 * f, "cord", "forearm.L", mirror=True, smooth=1, ratio=0.5)

    wear("boots_ev")
    add("shoe", shoe, *foot_box, 0.0024 * f, "hide", ["foot.L", "shin.L"], mirror=True, ratio=0.4)
    add("shoe_strap", shoe_strap, *foot_box, 0.002 * f, "strap", ["foot.L", "shin.L"], mirror=True, ratio=0.5)
    add("shin_wrap", shin_wrap, *shin_box, 0.0021 * f, "puttee", "shin.L", mirror=True, ratio=0.5)

    wear("sword")
    add("short_blade", short_blade, (sx[0], -0.7, c.z - 0.06), (sx[1], -0.07, c.z + 0.09), 0.0013 * f, "edge", "hand.R", mask=short_blade_mask, smooth=3, ratio=0.4)
    add("short_guard", short_guard, (sx[0], -0.11, c.z - 0.06), (sx[1], 0.14, c.z + 0.06), 0.0018 * f, "iron", "hand.R", smooth=1)
    add("short_grip", short_grip, (sx[0], -0.09, c.z - 0.05), (sx[1], 0.12, c.z + 0.05), 0.0014 * f, "cord", "hand.R", smooth=1)
    items.build(wear, add, f)
    if B.SEX == "f":
        wear("hair_under")
        strands("plaits", H.plaits)

    wear("royal")
    man = B.SEX == "m"  # หญิงสวมทับผ้านุ่ง: ไม่มีกางเกงและสนับเข่า แผ่นสะโพกกับผ้าหน้าขยับตามผ้านุ่ง
    if man:
        add("under", under, (-0.27, -0.17, 0.86), (0.27, 0.18, 1.62), 0.005 * f, "under", upper, ratio=0.28)
    else:
        add("under", items.padded, (-0.42, -0.17, 1.05), (0.42, 0.18, 1.6), 0.0021 * f, "under", items.fitted_weights, ratio=0.4)
    add("breastplate", breast, (-0.24, -0.19, 1.16), (0.24, 0.2, 1.56), 0.0022 * f, "lacquer", ["chest", "spine"], mask=chest_mask, ratio=0.4)
    add("breastplate_trim", breast_trim, (-0.24, -0.2, 1.16), (0.24, 0.2, 1.56), 0.003 * f, "gold", ["chest", "spine"], ratio=0.3)
    add("lames", lames, (-0.24, -0.2, 0.99), (0.24, 0.2, 1.33), 0.0024 * f, "lacquer", ["chest", "spine", "hips"], ratio=0.3)
    add("lames_trim", lambda P: lames(P, True), (-0.24, -0.2, 0.99), (0.24, 0.2, 1.33), 0.0026 * f, "gold", ["chest", "spine", "hips"], ratio=0.5)
    add(B.mf("collar", "royal_collar"), collar, (-0.2, -0.22, 1.36), (0.2, 0.2, 1.6), 0.0028 * f, "gold", "chest", mask=collar_mask, ratio=0.33)
    add("gem_seats", gem_seats, (-0.07, -0.2, 0.93), (0.07, -0.11, 1.47), 0.0022 * f, "gold", B.blend("chest", "hips", 1.3, 1.1))
    add("gems", gems, (-0.04, -0.2, 0.96), (0.04, -0.1, 1.81), 0.002 * f, "jade", lambda P: {"head": 1.0 * (P[2] > 1.6), "chest": 1.0 * ((P[2] > 1.2) & (P[2] <= 1.6)), "hips": 1.0 * (P[2] <= 1.2)})
    add("belt", belt, (-0.24, -0.2, 0.95), (0.24, 0.2, 1.07), 0.0026 * f, "gold", "hips", ratio=0.33)
    for i, t in enumerate(TASSETS):
        box = ((-0.02, -0.33, 0.58), (0.36, 0.33, 1.02))
        add(f"tasset{i}", lambda P, t=t: tasset(P, t, False), *box, 0.0028 * f, "lacquer", hip_w, mask=tasset_mask, mirror=True, ratio=0.45)
        add(f"tasset{i}_trim", lambda P, t=t: tasset(P, t, True), *box, 0.0032 * f, "gold", hip_w, mirror=True, ratio=0.28)
    shoulder_box = ((B.mf(0.12, 0.04), -0.15, 1.2), (0.42, 0.17, 1.62))
    add("pauldron", pauldron, *shoulder_box, 0.0022 * f, "lacquer", shoulder_w, mask=pauldron_mask, mirror=True, ratio=0.4)
    add("pauldron_trim", lambda P: pauldron(P, True), *shoulder_box, 0.0028 * f, "gold", shoulder_w, mirror=True, ratio=0.3)
    add("epaulette", epaulette, (B.mf(0.12, 0.06), -0.06, 1.5), (0.42, 0.08, 1.75), 0.0026 * f, "gold", "pauldron.L", mirror=True)
    add("armlet", armlet, (B.mf(0.2, 0.14), -0.09, 1.2), (0.42, 0.11, 1.36), 0.0024 * f, "gold", "upper_arm.L", mirror=True)
    add("bracer", bracer, (B.mf(0.27, 0.2), -0.09, B.mf(0.96, 0.93)), (0.56, 0.11, B.mf(1.27, 1.3)), 0.0026 * f, "lacquer", "forearm.L", mirror=True, ratio=0.33)
    add("bracer_trim", bracer_trim, (B.mf(0.27, 0.2), -0.09, B.mf(0.96, 0.93)), (0.56, 0.11, B.mf(1.27, 1.3)), 0.0026 * f, "gold", "forearm.L", mirror=True, ratio=0.33)
    add("gauntlet", lambda P: B.hand(P) - 0.0015, (B.mf(0.36, 0.3), -0.08, 0.8), (0.62, 0.1, 1.04), B.mf(0.0024, 0.0013) * f, "leather", B.mf("hand.L", hands.weights), mirror=True, ratio=0.33)
    add("hand_plate", B.mf(hand_plate, hands.plate), (B.mf(0.36, 0.3), -0.08, 0.8), (0.62, 0.1, 1.04), B.mf(0.0024, 0.0014) * f, "gold", "hand.L", mirror=True)
    if man:
        add("royal_trousers", B.trousers, (-0.28, -0.18, 0.43), (0.28, 0.2, 1.07), 0.004 * f, "linen", B.trouser_weights, ratio=0.28)
    add("greave", greave, *shin_box, 0.0024 * f, "lacquer", "shin.L", mask=greave_mask, mirror=True, ratio=0.5)
    add("greave_trim", greave_trim, *shin_box, 0.0028 * f, "gold", "shin.L", mirror=True, ratio=0.3)
    if man:
        add("kneecop", kneecop, (0.03, -0.14, 0.42), (0.22, 0.05, 0.62), 0.0024 * f, "gold", "shin.L", mirror=True, ratio=0.33)
    add("boot", boot, (0.05, -0.22, -0.01), (0.24, 0.12, 0.23), 0.003 * f, "leather", ["foot.L", "shin.L"], mirror=True, ratio=0.33)
    add("boot_trim", boot_trim, (0.05, -0.22, 0.01), (0.24, 0.12, 0.16), 0.0024 * f, "gold", B.mf("foot.L", ["foot.L", "shin.L"]), mirror=True, ratio=0.39)
    add(
        "front_panel",
        front_panel,
        (-0.12, -0.3, 0.42),
        (0.12, B.mf(-0.12, -0.05), B.mf(1.01, 1.04)),
        B.mf(0.0028, 0.0018) * f,
        "cloth",
        B.mf(B.chain(["front1", "front2"], [0.72]), outfit_f.skirt_weights),
        mask=front_mask,
        smooth=3,
    )
    add("brooch", brooch, (-0.2, 0.08, 1.42), (0.2, 0.15, 1.51), 0.0024 * f, "gold", "chest")
    add("cape", cape, (-0.4, 0.0, 0.31), (0.4, B.mf(0.31, 0.36), 1.5), 0.0036 * f, "cloth", B.chain(["cape1", "cape2", "cape3"], [1.12, 0.76]), mask=cape_mask, smooth=4, ratio=0.5)
    helm_box = ((-0.16, -0.17, 1.55), (0.16, 0.17, 1.84))
    add("helm", helm, *helm_box, 0.002 * f, "lacquer", "head", mask=helm_mask, ratio=0.4)
    add("helm_trim", helm_trim, (-0.16, -0.17, 1.55), (0.16, 0.17, 2.04), 0.0022 * f, "gold", "head", ratio=0.33)
    add("ear_flame", ear_flame, (0.08, -0.08, 1.58), (0.18, 0.1, 1.86), 0.0022 * f, "gold", "head", mirror=True)
    add("plume", plume, (-0.07, -0.0, 1.67), (0.07, 0.27, 2.01), 0.0026 * f, "plume", plume_weights, smooth=1)
    wear("royal_arms")
    add("sword_blade", blade, (sx[0], -0.93, c.z - 0.08), (sx[1], -0.07, c.z + 0.14), 0.0015 * f, "steel", "hand.R", mask=blade_mask, smooth=4, ratio=0.4)
    add("sword_hilt", hilt, (sx[0], -0.12, c.z - 0.07), (sx[1], 0.19, c.z + 0.07), 0.002 * f, "gold", "hand.R", smooth=1)
    add("sword_handle", handle, (sx[0], -0.09, c.z - 0.05), (sx[1], 0.12, c.z + 0.05), 0.002 * f, "cloth", "hand.R", smooth=1)
    sh, strapped = B.ARM.world(*shield_at()), B.mf("forearm.L", "shield.L")
    sbox = ((sh.x - 0.2, -0.33, sh.z - 0.32), (sh.x + 0.28, 0.35, sh.z + 0.32))
    add("shield", shield, *sbox, 0.0028 * f, "lacquer", strapped, mask=shield_mask, ratio=0.4)
    add("shield_trim", shield_trim, *sbox, 0.0034 * f, "gold", strapped, ratio=0.33)
    add("shield_gem", shield_gem, (sh.x, -0.05, sh.z - 0.05), (sh.x + 0.15, 0.07, sh.z + 0.12), 0.0024 * f, "jade", strapped)
    return run(jobs)


STARTER = ("body", "hair", "cloth", "body_ev", "belt_leather", "gloves_ev", "boots_ev", "sword")  # ชุดที่เปิดไว้ในไฟล์ .blend


def run(jobs):
    with ThreadPoolExecutor(6) as pool:  # numpy ปล่อย GIL ระหว่างคำนวณ
        return list(pool.map(lambda j: (j[0], (S.Strands if j[1] in ("strands", "face_hair", "plaits") else Part)(j[1], *j[2], **j[3])), jobs))


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sex", default="m", choices=("m", "f"))
    ap.add_argument("--out", default="", help="ค่าเริ่มต้น E:/rpg-build/models/vanguard_<เพศ>.blend")
    ap.add_argument("--coarse", type=float, default=1.0, help="คูณขนาดช่องตาข่าย (2 = ร่างเร็ว)")
    ap.add_argument("--only", default="", help="ชื่อชุดหรือชื่อชิ้น คั่นด้วยจุลภาค (ไว้ปั้นบางส่วน)")
    a = ap.parse_args(argv)
    B.shape(a.sex)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    root = bpy.data.collections.new("vanguard")
    bpy.context.scene.collection.children.link(root)
    materials()
    rig = S.armature("vanguard_rig", B.BONES, root)
    for group, part in build(a.coarse, [x for x in a.only.split(",") if x]):
        coll = bpy.data.collections.get(group)
        if not coll:
            coll = bpy.data.collections.new(group)
            root.children.link(coll)
            coll.hide_viewport = coll.hide_render = group not in STARTER
        part.build(rig, B.BONES, coll, items.hide_under)
    S.finish(rig)
    B.animate(rig)
    rig.scale = [B.SCALE[a.sex]] * 3
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, 31
    out = Path(a.out or f"E:/rpg-build/models/vanguard_{a.sex}.blend")
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    total = sum(len(o.data.polygons) for o in rig.children)
    print(f"vanguard {a.sex}: {len(rig.children)} ชิ้น · {total:,} หน้า · {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
