"""ปั้น Vanguard (นักรบแห่งหิมพานต์) ด้วยโค้ดทั้งหมด พร้อมกระดูกและท่า idle / walk / atk / die / hit

ใช้:  blender -b --factory-startup -P tools/rpg-models/vanguard.py -- --out E:/rpg-build/models/vanguard.blend [--coarse 2]

ชุดออกแบบเอง ไม่อิงตัวละครของเกมอื่น: เกราะลงรักสีครามขอบทอง กลีบบัวซ้อน อินทรธนูงอน กรองศอ
หมวกยอดบัวมีกรรเจียก ผ้าห้อยหน้าและผ้าคลุมแดงชาด ดาบไทยใบโค้ง โล่กลมลายบัว
"""

import argparse
import json
import math
import sys
from concurrent.futures import ThreadPoolExecutor
from itertools import pairwise
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))
import sculpt as S
from sculpt import (
    Frame,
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

# ---------- โครง ----------
SHOULDER, ELBOW_AT, WRIST_AT = Vector((0.208, 0.012, 1.462)), 0.292, 0.548
ARM_DIR = Vector((math.sin(math.radians(30)), 0, -math.cos(math.radians(30))))
HIP, KNEE, ANKLE = Vector((0.098, 0.005, 0.95)), Vector((0.122, -0.012, 0.515)), Vector((0.132, 0.022, 0.095))
FWD, BACK = Vector((0, -1, 0)), Vector((0, 1, 0))
ARM = Frame(SHOULDER, ARM_DIR, FWD)
THIGH, SHIN = Frame(HIP, KNEE - HIP, FWD), Frame(KNEE, ANKLE - KNEE, FWD)
THIGH_LEN, SHIN_LEN = (KNEE - HIP).length, (ANKLE - KNEE).length
GRIP = (-0.022, 0.0, WRIST_AT + 0.082)  # จุดกำในแกนแขน (u, v, w)


def side(bones):
    out = {}
    for n, (a, b, p) in bones.items():
        out[n] = (tuple(a), tuple(b), p)
        if n.endswith(".L"):
            m = [(-v[0], v[1], v[2]) for v in (a, b)]
            out[n[:-1] + "R"] = (*m, p.replace(".L", ".R") if p else p)
    return out


elbow, wrist = ARM.world(0, 0, ELBOW_AT), ARM.world(0, 0, WRIST_AT)
BONES = side(
    {
        "hips": ((0, 0.01, 0.97), (0, 0.01, 1.08), None),
        "spine": ((0, 0.01, 1.08), (0, 0.012, 1.24), "hips"),
        "chest": ((0, 0.012, 1.24), (0, 0.015, 1.49), "spine"),
        "neck": ((0, 0.018, 1.5), (0, 0.005, 1.585), "chest"),
        "head": ((0, 0.005, 1.585), (0, 0.005, 1.82), "neck"),
        "plume1": ((0, 0.05, 1.93), (0, 0.16, 1.93), "head"),
        "plume2": ((0, 0.16, 1.93), (0, 0.2, 1.76), "plume1"),
        "pauldron.L": (SHOULDER, SHOULDER + Vector((0.12, 0, 0.02)), "chest"),
        "upper_arm.L": (SHOULDER, elbow, "chest"),
        "forearm.L": (elbow, wrist, "upper_arm.L"),
        "hand.L": (wrist, ARM.world(0, 0, WRIST_AT + 0.13), "forearm.L"),
        "tasset.L": ((0.13, 0, 1.0), (0.2, 0, 0.72), "hips"),
        "thigh.L": (HIP, KNEE, "hips"),
        "shin.L": (KNEE, ANKLE, "thigh.L"),
        "foot.L": (ANKLE, ANKLE + Vector((0.02, -0.17, -0.06)), "shin.L"),
        "front1": ((0, -0.15, 0.98), (0, -0.2, 0.72), "hips"),
        "front2": ((0, -0.2, 0.72), (0, -0.215, 0.44), "front1"),
        "cape1": ((0, 0.125, 1.46), (0, 0.17, 1.12), "chest"),
        "cape2": ((0, 0.17, 1.12), (0, 0.2, 0.76), "cape1"),
        "cape3": ((0, 0.2, 0.76), (0, 0.215, 0.34), "cape2"),
    }
)


# ---------- ตัวคน ----------
def torso(P):
    ax = (np.abs(P[0]), P[1], P[2])
    d = union(
        0.07,
        ell(P, (0, 0.012, 1.33), (0.165, 0.118, 0.205)),
        ell(P, (0, 0.005, 1.12), (0.14, 0.098, 0.15)),
        ell(P, (0, 0.012, 0.985), (0.165, 0.118, 0.11)),
        cap(ax, (0.03, 0.03, 1.5), (0.17, 0.018, 1.468), 0.05, 0.058),
    )
    d = smin(d, ell(ax, (0.078, -0.074, 1.385), (0.086, 0.045, 0.066)), 0.05)
    return smin(d, cap(P, (0, 0.024, 1.47), (0, 0.006, 1.6), 0.058, 0.055), 0.05)


def arm(P):
    L = ARM.local(P)
    d = union(0.05, ell(L, (0.006, 0, 0.02), (0.062, 0.066, 0.085)), cap(L, (0, 0, 0.02), (0, 0, ELBOW_AT), 0.047, 0.036))
    d = smin(d, ell(L, (-0.004, 0.02, 0.165), (0.037, 0.036, 0.085)), 0.03)
    d = smin(d, ell(L, (0.006, -0.018, 0.15), (0.034, 0.034, 0.1)), 0.03)
    return smin(d, union(0.04, ell(L, (0, 0, 0.36), (0.045, 0.043, 0.11)), cap(L, (0, 0, ELBOW_AT), (0, 0, WRIST_AT), 0.036, 0.026)), 0.03)


def leg(P):
    T, N = THIGH.local(P), SHIN.local(P)
    d = union(0.05, cap(T, (0, 0, 0), (0, 0, THIGH_LEN), 0.088, 0.055), cap(N, (0, 0, 0), (0, 0, SHIN_LEN), 0.05, 0.036))
    return smin(d, ell(N, (0, -0.026, 0.12), (0.048, 0.046, 0.12)), 0.04)


HEAD = Vector((0, -0.012, 1.672))


def head(P):
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    ax = np.abs(x)
    A, Q = (ax, y, z), (x, y, z)
    d = union(0.045, ell(Q, (0, 0.018, 0.03), (0.076, 0.096, 0.098)), ell(Q, (0, -0.028, -0.045), (0.059, 0.068, 0.076)))
    d = smin(d, ell(Q, (0, -0.074, -0.098), (0.026, 0.02, 0.019)), 0.03)
    d = smin(d, cap(A, (0.056, 0.0, -0.066), (0.022, -0.07, -0.103), 0.015, 0.012), 0.022)
    d = smin(d, ell(A, (0.046, -0.06, -0.022), (0.021, 0.02, 0.013)), 0.018)
    d = smin(d, cap(A, (0.012, -0.091, 0.021), (0.05, -0.074, 0.025), 0.009, 0.008), 0.016)
    d = smax(d, -ell(A, (0.031, -0.1, 0.001), (0.02, 0.018, 0.011)), 0.01)
    d = smax(d, -cap(A, (0.017, -0.106, -0.036), (0.035, -0.092, -0.066), 0.004, 0.003), 0.012)  # ร่องแก้ม
    d = smin(d, path(Q, [(0, -0.088, 0.012), (0, -0.103, -0.014), (0, -0.112, -0.034)], [0.0075, 0.0085, 0.0115]), 0.013)
    d = smin(d, ell(A, (0.0115, -0.1, -0.037), (0.009, 0.011, 0.008)), 0.008)
    d = smin(d, cap(A, (0, -0.0965, -0.0625), (0.02, -0.087, -0.0645), 0.0058, 0.003), 0.005)
    d = smin(d, cap(A, (0, -0.0945, -0.0745), (0.017, -0.086, -0.0725), 0.0072, 0.004), 0.005)
    d = smin(d, shell(ell(A, (0.031, -0.0765, 0.0), (0.0165, 0.0165, 0.0165)), 0, 0.0025) + np.where(np.abs(z + 0.0022 + 0.06 * (ax - 0.031)) < 0.0043, 0.004, 0), 0.004)
    return d


def eyes(P):
    return ell((np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z), (0.031, -0.0765, 0.0), (0.0158, 0.0158, 0.0158))


def iris(P):
    return smoothstep(0.0064, 0.0056, np.sqrt((np.abs(P[0]) - 0.0305) ** 2 + (P[2] - HEAD.z + 0.0015) ** 2))


def brows(P):
    A = (np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z)
    return path(A, [(0.013, -0.0985, 0.0175), (0.032, -0.0935, 0.0235), (0.052, -0.0765, 0.0195)], [0.003, 0.0036, 0.0015])


def face_mask(P):
    """สีผิวเข้มขึ้นที่ริมฝีปาก รอบตา และไรหนวดเครา"""
    x, y, z = np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z
    lips = smoothstep(0.0095, 0.006, np.abs(z + 0.0685)) * smoothstep(0.026, 0.018, x) * (y < -0.07)
    beard = 0.5 * smoothstep(-0.03, -0.055, z) * smoothstep(0.03, -0.03, y)
    lids = 0.75 * smoothstep(0.013, 0.008, np.sqrt((x - 0.031) ** 2 * 0.4 + (z + 0.001) ** 2)) * (y < -0.05)
    return np.maximum(np.maximum(lips * 0.8, beard), lids)


# ---------- เกราะ ----------
def scales(u, v, n, h):
    """เกล็ดกลีบบัวซ้อนเหลื่อม: คืน (ระดับนูน 0..1, เส้นขอบ 0..1)"""
    row = np.floor(v / h)
    a, b = S.cell(u + (row % 2) * 0.5 / n, n), v / h - row
    edge = np.abs(a) - 0.5 * np.sqrt(np.clip(b * 1.35, 0, 1))
    return smoothstep(0.02, -0.16, edge) * (1 - 0.6 * b), smoothstep(0.06, 0.03, np.abs(edge + 0.05))


def chest_region(P):
    ax = np.abs(P[0])
    arm_hole = 0.096 - np.sqrt((ax - 0.235) ** 2 + ((P[2] - 1.42) * 0.8) ** 2)
    neck_hole = 0.102 - S.length(P[0], P[1] - 0.01, (P[2] - 1.54) * 1.05)
    low = 1.2 + 0.03 * np.cos(np.arctan2(P[0], -P[1]) * 1) - P[2]
    return smax(smax(arm_hole, neck_hole, 0.02), smax(low, P[2] - 1.52, 0.02), 0.02)


def chest_base(P):
    """อกเกราะ: อกคนที่เรียบลง + สันกลาง"""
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
    x, y = P[0], P[1] - 0.012
    rho, th = np.sqrt(x * x + (y * 1.12) ** 2), np.arctan2(x, -y)
    edge = 0.142 + 0.012 * np.abs(np.cos(th * 9)) + 0.022 * np.clip(np.cos(th), 0, 1) ** 6
    d = smin(chest_base(P), cap(P, (0, 0.024, 1.47), (0, 0.006, 1.6), 0.062, 0.06), 0.06)
    step = 0.005 * smoothstep(0.116, 0.112, rho) + 0.005 * smoothstep(0.09, 0.086, rho)  # สามชั้นซ้อนเข้าหาคอ
    petals = 0.0035 * np.abs(np.cos(th * 9)) * smoothstep(0.112, 0.122, rho)
    return smax(shell(d, 0.012, 0.024 + step + petals), np.maximum(rho - edge, 1.38 - P[2]), 0.006)


def collar_mask(P):
    """แถบลงยาแดงคั่นชั้นของกรองศอ"""
    return smoothstep(0.0095, 0.007, np.abs(np.sqrt(P[0] ** 2 + ((P[1] - 0.012) * 1.12) ** 2) - 0.1015))


def gems(P):
    d = ell(P, (0, -0.158, 1.418), (0.017, 0.011, 0.021))
    d = np.minimum(d, ell(P, (0, -0.163, 1.0), (0.021, 0.016, 0.021)))
    return np.minimum(d, ell(P, (0, HEAD.y - 0.103, HEAD.z + 0.098), (0.011, 0.009, 0.016)))


def gem_seats(P):
    out = None
    for c, r, n in (((0, -0.152, 1.418), 0.027, 8), ((0, -0.15, 1.0), 0.046, 10)):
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


def hip_cone(P, lift):
    z = np.clip(1.0 - P[2], 0, 1)
    rx, ry = 0.186 + 0.2 * z + lift, 0.142 + 0.2 * z + lift
    return (np.sqrt((P[0] / rx) ** 2 + ((P[1] - 0.012) / ry) ** 2) - 1) * np.minimum(rx, ry) * 1.1


def tasset(P, t, rim):
    th0, w, top, tip, lift = t
    arc = (np.arctan2(P[0], -(P[1] - 0.012)) - th0) * (0.165 + 0.19 * np.clip(1 - P[2], 0, 1))
    region = ogive(arc, top - P[2], w, top - tip, 2.6)
    d = hip_cone(P, lift) - 0.012 * smoothstep(0.35, 0, np.abs(arc) / w)
    if rim:
        return smax(shell(d, -0.003, 0.0125), np.maximum(region - 0.001, -(region + 0.0115)), 0.005)
    return smax(shell(d, 0, 0.008), region, 0.004)


def tasset_mask(P):
    th = np.arctan2(P[0], -(P[1] - 0.012))
    return scales(th * 0.26, 1.02 - P[2], 13, 0.075)[1]


def pauldron_base(P, grow=0.0):
    L = ARM.local(P)
    return ell(L, (0.012, 0, 0.025), (0.082 + grow, 0.088 + grow, 0.115 + grow)), L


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
    u, v, w = ARM.local(P)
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
    s = SHOULDER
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
    u, v, w = ARM.local(P)
    a = np.arctan2(v, u - 0.002)
    rho = S.length(u, v)
    petal = 0.012 * np.abs(np.cos(a * 4))
    d = smax(np.abs(rho - 0.053) - 0.006, np.maximum(0.182 - petal - w, w - 0.214), 0.006)
    return np.minimum(d, torus(rho, w - 0.212, 0.053, 0.0085))


def bracer_base(P):
    L = ARM.local(P)
    return cap(L, (0, 0, ELBOW_AT + 0.02), (0, 0, WRIST_AT), 0.054, 0.035) - 0.004 * smoothstep(0.02, 0, np.abs(L[1])), L


def bracer_region(L):
    a = np.arctan2(L[1], L[0])
    return np.maximum(ELBOW_AT + 0.045 - 0.05 * np.clip(np.cos(a), 0, 1) ** 2 - L[2], L[2] - WRIST_AT + 0.012)


def bracer(P):
    d, L = bracer_base(P)
    return smax(shell(d, -0.002, 0.006), bracer_region(L), 0.004)


def bracer_trim(P):
    d, L = bracer_base(P)
    r = bracer_region(L)
    mid = np.abs(L[2] - ELBOW_AT - 0.13) - 0.007
    return smax(shell(d, 0, 0.0115), np.maximum(r - 0.002, np.minimum(-(r + 0.012), mid)), 0.005)


def hand(P):
    u, v, w = L = ARM.local(P)
    gu, _, gw = GRIP
    rho = S.length(u - gu, w - gw)
    d = union(0.016, S.box(L, (0.008, 0, WRIST_AT + 0.055), (0.013, 0.038, 0.036), 0.012), cap(L, (0, 0, WRIST_AT - 0.02), (0.004, 0, WRIST_AT + 0.03), 0.028, 0.03))
    for i in range(4):
        d = smin(d, torus(rho, v + 0.033 - i * 0.022, 0.0285 - 0.001 * abs(i - 1.5), 0.0112), 0.006)
    return smin(d, path(L, [(-0.004, 0.038, WRIST_AT + 0.03), (-0.036, 0.048, WRIST_AT + 0.055), (-0.056, 0.03, WRIST_AT + 0.08)], [0.014, 0.0125, 0.01], 0.01), 0.008)


def hand_plate(P):
    u, v, w = ARM.local(P)
    d = ell((u, v, w), (0.004, 0, WRIST_AT + 0.052), (0.028, 0.045, 0.05))
    return smax(shell(d, 0, 0.006), np.maximum(0.008 - u, w - WRIST_AT - 0.088), 0.005)


# ---------- ขา ----------
def trousers(P):
    """โจงกระเบน: ผ้าพองรัดใต้เข่า มีจีบ"""
    ax = (np.abs(P[0]), P[1], P[2])
    T, N = THIGH.local(ax), SHIN.local(ax)
    d = union(0.06, cap(T, (0, 0, 0), (0.004, 0.0, THIGH_LEN - 0.05), 0.112, 0.097), cap(N, (0, -0.004, -0.04), (0, 0, 0.07), 0.088, 0.058), ell(P, (0, 0.012, 0.985), (0.172, 0.126, 0.1)))
    a, w = np.arctan2(T[1], T[0]), T[2]
    folds = 0.006 * np.sin(a * 7 + 9 * w + 1.2 * np.sin(w * 17)) + 0.004 * np.sin(a * 13 - 14 * w)
    droop = 0.005 * np.sin((w + 0.35 * np.cos(a)) * 34)
    d = d - (folds + droop) * smoothstep(0.05, 0.3, w)
    return smax(d, 0.452 - P[2], 0.02)


def greave_base(P):
    u, v, _ = N = SHIN.local(P)
    return union(0.04, cap(N, (0, 0, 0.0), (0, 0, SHIN_LEN), 0.063, 0.044), ell(N, (0, -0.02, 0.14), (0.058, 0.058, 0.13))) - 0.007 * smoothstep(0.03, 0, np.abs(u)) * (v > 0), N


def greave_region(N):
    return np.maximum(0.062 - 0.055 * np.clip(np.cos(np.arctan2(N[0], N[1])), 0, 1) ** 3 - N[2], N[2] - SHIN_LEN + 0.035)


def greave(P):
    d, N = greave_base(P)
    return smax(shell(d, -0.004, 0.006), greave_region(N), 0.004)


def greave_trim(P):
    d, N = greave_base(P)
    r = greave_region(N)
    return smax(shell(d, 0, 0.0125), np.maximum(r - 0.002, -(r + 0.0125)), 0.005)


def greave_mask(P):
    u, v, w = SHIN.local(P)
    line = smoothstep(0.0045, 0.002, np.abs(ogive(u, 0.3 - w, 0.034, 0.21, 1.6)))
    return line * (v > 0.02)


def kneecop(P):
    u, v, w = SHIN.local(P)
    d = shell(ell((u, v, w), (0, 0.012, -0.01), (0.068, 0.078, 0.066)), 0, 0.009)
    a, rho = np.arctan2(u, w + 0.01), S.length(u, w + 0.01)
    d = smax(d - 0.003 * np.abs(np.cos(a * 4)), np.maximum(0.03 - v, rho - 0.062 - 0.008 * np.abs(np.cos(a * 4))), 0.005)
    return smin(d, ell((u, v, w), (0, 0.092, -0.01), (0.02, 0.012, 0.02)), 0.008)


def boot(P):
    a = ANKLE
    q = (P[0] - a.x, P[1] - a.y, P[2])
    toe = np.clip(-(q[1] + 0.0) / 0.2, 0, 1)
    s = (q[0] - 0.02 * toe, q[1], q[2])
    d = union(0.045, cap(s, (0, 0.002, 0.12), (0, 0.004, 0.07), 0.04, 0.044), cap(s, (0, 0.035, 0.045), (0, -0.05, 0.05), 0.042, 0.047), cap(s, (0, -0.05, 0.045), (0, -0.15, 0.034), 0.046, 0.034))
    d = smin(d, path(s, [(0, -0.15, 0.034), (0, -0.19, 0.045), (0, -0.205, 0.07)], [0.028, 0.014, 0.004], 0.01), 0.02)
    sole = smax(union(0.05, cap(s, (0, 0.03, 0.02), (0, -0.05, 0.02), 0.047, 0.052), cap(s, (0, -0.05, 0.02), (0, -0.155, 0.02), 0.052, 0.037)), np.abs(q[2] - 0.009) - 0.009, 0.004)
    return np.minimum(smax(d, 0.004 - q[2], 0.006), sole)


def boot_trim(P):
    a = ANKLE
    q = (P[0] - a.x, P[1] - a.y, P[2])
    rho = S.length(q[0], q[1] - 0.002)
    d = torus(rho, q[2] - 0.112 - 0.1 * q[1], 0.05, 0.008)
    s = (q[0] - 0.013, q[1], q[2])
    top = cap(s, (0, -0.05, 0.045), (0, -0.15, 0.034), 0.046, 0.034)
    plate = smax(shell(top, 0.002, 0.009), np.maximum(np.maximum(0.035 - s[2], s[1] + 0.055 + 0.3 * np.abs(s[0])), -s[1] - 0.15), 0.004)
    return np.minimum(d, plate)


# ---------- ผ้า ----------
def front_panel(P):
    x, y, z = P
    t = np.clip((0.99 - z) / 0.56, 0, 1)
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
    w = 0.165 + 0.2 * t**0.8
    k = np.clip(x / w, -1.15, 1.15)
    y0 = 0.128 + 0.1 * np.sqrt(t) - (0.055 + 0.075 * t) * np.abs(k) ** 2.6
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


def hem_cones(u, v, n, h):
    """กรวยเชิง: แถวกรวยแหลมบนชายผ้า (u ตามชาย, v สูงจากชาย)"""
    c = S.cell(u, n) / n
    big = ogive(c, v, 0.44 / n, h, 1.4)
    small = ogive(c, v, 0.24 / n, h * 0.62, 1.4)
    line = np.maximum(smoothstep(0.0042, 0.002, np.abs(big)), smoothstep(0.001, -0.001, small))
    return line * (v > 0)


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
    x, y, z = np.abs(P[0]) - 0.15, P[1] - 0.112, P[2] - 1.468
    rho = S.length(x, z)
    rr = 0.03 * (1 + 0.15 * np.abs(np.cos(np.arctan2(x, z) * 4)))
    return smin(smax(rho - rr, np.abs(y) - 0.014 + 0.15 * rho, 0.008), ell((x, y, z), (0, 0.014, 0), (0.013, 0.01, 0.013)), 0.004)


# ---------- หมวก ----------
def helm_base(P):
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    d = union(0.04, ell((x, y, z), (0, 0.012, 0.04), (0.096, 0.114, 0.108)), cap((np.abs(x), y, z), (0.05, 0.02, 0.0), (0.05, 0.02, -0.07), 0.042, 0.042))
    return d, (x, y, z)


def helm_region(Q):
    x, y, z = Q
    ax = np.abs(x)
    face = np.maximum(ax - 0.05 - 0.25 * np.clip(-z - 0.02, 0, 1), np.maximum(z - 0.036, y + 0.02))  # ช่องหน้า
    low = -0.085 + 0.5 * np.clip(-y - 0.02, 0, 0.06) - z
    return smax(-face, low, 0.012)


def helm(P):
    d, Q = helm_base(P)
    return smax(shell(d, 0, 0.008), helm_region(Q), 0.004)


def helm_mask(P):
    x, y, z = [p - c for p, c in zip(P, HEAD)]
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
    Q = (P[0], P[1] - HEAD.y, P[2] - HEAD.z)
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
def sword_local(P):
    u, v, w = ARM.local((-P[0], P[1], P[2]))
    return u - GRIP[0], v, w - GRIP[2]  # n = หนา, s = ตามใบ, e = ทางคม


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


SHIELD_C = (0.082, 0.0, ELBOW_AT + 0.15)


def shield_polar(P):
    u, v, w = ARM.local(P)
    return u - SHIELD_C[0], S.length(v, w - SHIELD_C[2]), np.arctan2(v, w - SHIELD_C[2])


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
    return smax((np.abs(h - top) - 0.006 - 0.003 * shield_mask(P)) * 0.85, rho - 0.292, 0.004)


def shield_trim(P):
    h, rho, a = shield_polar(P)
    rim = torus(rho, h - 0.014, 0.292, 0.0135 + 0.003 * np.abs(np.cos(a * 16)))
    boss = lathe(rho, h, [(0.045, 0.072), (0.058, 0.07), (0.064, 0.056), (0.078, 0.05), (0.092, 0.036), (0.1, 0.03)])
    grip = smax(np.abs(h + 0.028) - 0.004, np.maximum(rho - 0.09, np.abs(rho * np.sin(a)) - 0.02), 0.004)
    return np.minimum(np.minimum(rim, boss), grip)


def shield_gem(P):
    u, v, w = ARM.local(P)
    return ell((u, v, w), (SHIELD_C[0] + 0.1, 0, SHIELD_C[2]), (0.02, 0.029, 0.029))


# ---------- ประกอบ ----------
def blend(top, bottom, z_top, z_bottom):
    """น้ำหนักไล่ตามความสูงระหว่างกระดูกสองชิ้น"""

    def f(P):
        k = smoothstep(z_top, z_bottom, P[2])
        return {top: 1 - k, bottom: k}

    return f


def chain(names, zs):
    """ผ้ายาว: ไล่น้ำหนักลงมาตามโซ่กระดูก"""

    def f(P):
        ks = [smoothstep(a + 0.13, a - 0.13, P[2]) for a in zs]
        out, left = {}, 1.0
        for n, k in zip(names, ks):
            out[n] = left * (1 - k)
            left = left * k
        out[names[-1]] = left
        return out

    return f


def trouser_weights(P):
    k = smoothstep(-0.05, 0.05, P[0])
    hips = smoothstep(0.86, 1.0, P[2])
    shin = smoothstep(0.58, 0.47, P[2])
    out = {"hips": hips}
    for s, w in ((".L", k), (".R", 1 - k)):
        out["thigh" + s], out["shin" + s] = (1 - hips) * w * (1 - shin), (1 - hips) * w * shin
    return out


def tasset_weights(P):
    k = 0.92 * smoothstep(0.99, 0.86, P[2]) * smoothstep(2.6, 1.9, np.arctan2(np.abs(P[0]), -P[1]))
    return {"hips": 1 - k, "tasset.L": k}


def plume_weights(P):
    k = smoothstep(0.12, 0.2, P[1])
    return {"plume1": 1 - k, "plume2": k}


def materials():
    navy, gold, red = ("#13435e", 0.36, 0.3), ("#d99b3e", 0.36, 1.0), ("#8f121a", 0.72, 0.0)
    S.material("lacquer", navy, gold, dirt=0.6, coat=0.5, grain=0.08)
    S.material("gold", gold, ("#6e1518", 0.35, 0.2), dirt=0.75, grain=0.2, grain_scale=110)
    S.material("cloth", red, ("#d9a044", 0.42, 0.75), sheen=0.12, grain=0.3, grain_scale=260, dirt=0.45)
    S.material("linen", ("#c4aa80", 0.88, 0.0), sheen=0.1, grain=0.35, grain_scale=220, dirt=0.6)
    S.material("under", ("#241a22", 0.8, 0.0), grain=0.4, grain_scale=240)
    S.material("skin", ("#a0633c", 0.5, 0.0), ("#5a2f22", 0.55, 0.0), sss=0.1, grain=0.12, grain_scale=260, dirt=0.35)
    S.material("eye", ("#d9cfc0", 0.2, 0.0), ("#1c0f08", 0.12, 0.0))
    S.material("hair", ("#120c09", 0.6, 0.0), grain=0.5, grain_scale=300)
    S.material("leather", ("#3a2014", 0.55, 0.0), grain=0.4, grain_scale=120, dirt=0.5)
    S.material("steel", ("#eef2f4", 0.42, 0.55), gold, grain=0.05, dirt=0.4)
    S.material("jade", ("#0d9468", 0.1, 0.0), coat=0.9, emit=0.12)
    S.material("plume", ("#8f0f16", 0.75, 0.0), sheen=0.1, grain=0.9, grain_scale=140, dirt=0.7)


def build(coarse, only):
    f, jobs = coarse, []

    def add(name, *args, **kw):
        if not only or name in only:
            jobs.append((name, args, kw))

    arm_lo, arm_hi = (0.1, -0.15, 0.84), (0.56, 0.17, 1.62)
    head_box = ((-0.14, -0.16, 1.54), (0.14, 0.15, 1.83))
    upper = ["chest", "spine", "hips", "neck"]
    add("body", torso, (-0.27, -0.16, 0.86), (0.27, 0.17, 1.62), 0.005 * f, "under", upper, ratio=0.28)
    add("arm", arm, arm_lo, arm_hi, 0.004 * f, "skin", ["upper_arm.L", "forearm.L"], mirror=True, ratio=0.33)
    add("face", head, *head_box, 0.0016 * f, "skin", "head", mask=face_mask, smooth=1, ratio=0.28)
    add("eyes", eyes, (-0.055, -0.12, 1.65), (0.055, -0.06, 1.695), 0.0012 * f, "eye", "head", mask=iris, smooth=1)
    add("brows", brows, (-0.07, -0.13, 1.59), (0.07, -0.07, 1.72), 0.0014 * f, "hair", "head", smooth=1)
    add("breastplate", breast, (-0.24, -0.19, 1.16), (0.24, 0.2, 1.56), 0.0022 * f, "lacquer", ["chest", "spine"], mask=chest_mask, ratio=0.4)
    add("breastplate_trim", breast_trim, (-0.24, -0.2, 1.16), (0.24, 0.2, 1.56), 0.003 * f, "gold", ["chest", "spine"], ratio=0.3)
    add("lames", lames, (-0.24, -0.2, 0.99), (0.24, 0.2, 1.33), 0.0024 * f, "lacquer", ["chest", "spine", "hips"], ratio=0.3)
    add("lames_trim", lambda P: lames(P, True), (-0.24, -0.2, 0.99), (0.24, 0.2, 1.33), 0.0026 * f, "gold", ["chest", "spine", "hips"], ratio=0.5)
    add("collar", collar, (-0.2, -0.22, 1.36), (0.2, 0.2, 1.6), 0.0028 * f, "gold", "chest", mask=collar_mask, ratio=0.33)
    add("gem_seats", gem_seats, (-0.07, -0.2, 0.93), (0.07, -0.11, 1.47), 0.0022 * f, "gold", blend("chest", "hips", 1.3, 1.1))
    add("gems", gems, (-0.04, -0.2, 0.96), (0.04, -0.1, 1.81), 0.002 * f, "jade", lambda P: {"head": 1.0 * (P[2] > 1.6), "chest": 1.0 * ((P[2] > 1.2) & (P[2] <= 1.6)), "hips": 1.0 * (P[2] <= 1.2)})
    add("belt", belt, (-0.24, -0.2, 0.95), (0.24, 0.2, 1.07), 0.0026 * f, "gold", "hips", ratio=0.33)
    for i, t in enumerate(TASSETS):
        box = ((-0.02, -0.33, 0.58), (0.36, 0.33, 1.02))
        add(f"tasset{i}", lambda P, t=t: tasset(P, t, False), *box, 0.0028 * f, "lacquer", tasset_weights, mask=tasset_mask, mirror=True, ratio=0.45)
        add(f"tasset{i}_trim", lambda P, t=t: tasset(P, t, True), *box, 0.0032 * f, "gold", tasset_weights, mirror=True, ratio=0.28)
    add("pauldron", pauldron, (0.12, -0.15, 1.2), (0.42, 0.17, 1.62), 0.0022 * f, "lacquer", "pauldron.L", mask=pauldron_mask, mirror=True, ratio=0.4)
    add("pauldron_trim", lambda P: pauldron(P, True), (0.12, -0.15, 1.2), (0.42, 0.17, 1.62), 0.0028 * f, "gold", "pauldron.L", mirror=True, ratio=0.3)
    add("epaulette", epaulette, (0.12, -0.06, 1.5), (0.42, 0.08, 1.75), 0.0026 * f, "gold", "pauldron.L", mirror=True)
    add("armlet", armlet, (0.2, -0.09, 1.2), (0.42, 0.11, 1.36), 0.0024 * f, "gold", "upper_arm.L", mirror=True)
    add("bracer", bracer, (0.27, -0.09, 0.96), (0.56, 0.11, 1.27), 0.0026 * f, "lacquer", "forearm.L", mirror=True, ratio=0.33)
    add("bracer_trim", bracer_trim, (0.27, -0.09, 0.96), (0.56, 0.11, 1.27), 0.0026 * f, "gold", "forearm.L", mirror=True, ratio=0.33)
    add("hand", hand, (0.36, -0.08, 0.8), (0.62, 0.1, 1.04), 0.0024 * f, "leather", "hand.L", mirror=True, ratio=0.33)
    add("hand_plate", hand_plate, (0.36, -0.08, 0.8), (0.62, 0.1, 1.04), 0.0024 * f, "gold", "hand.L", mirror=True)
    add("trousers", trousers, (-0.28, -0.18, 0.43), (0.28, 0.18, 1.07), 0.004 * f, "linen", trouser_weights, ratio=0.28)
    shin_box = ((0.03, -0.12, 0.08), (0.23, 0.14, 0.62))
    add("greave", greave, *shin_box, 0.0024 * f, "lacquer", "shin.L", mask=greave_mask, mirror=True, ratio=0.5)
    add("greave_trim", greave_trim, *shin_box, 0.0028 * f, "gold", "shin.L", mirror=True, ratio=0.3)
    add("kneecop", kneecop, (0.03, -0.14, 0.42), (0.22, 0.05, 0.62), 0.0024 * f, "gold", "shin.L", mirror=True, ratio=0.33)
    add("boot", boot, (0.05, -0.22, -0.01), (0.24, 0.12, 0.23), 0.003 * f, "leather", ["foot.L", "shin.L"], mirror=True, ratio=0.33)
    add("boot_trim", boot_trim, (0.05, -0.22, 0.01), (0.24, 0.12, 0.16), 0.0024 * f, "gold", "foot.L", mirror=True, ratio=0.39)
    add("front_panel", front_panel, (-0.12, -0.3, 0.42), (0.12, -0.12, 1.01), 0.0028 * f, "cloth", chain(["front1", "front2"], [0.72]), mask=front_mask, smooth=3)
    add("brooch", brooch, (-0.2, 0.08, 1.42), (0.2, 0.15, 1.51), 0.0024 * f, "gold", "chest")
    add("cape", cape, (-0.4, 0.0, 0.31), (0.4, 0.31, 1.5), 0.0036 * f, "cloth", chain(["cape1", "cape2", "cape3"], [1.12, 0.76]), mask=cape_mask, smooth=4, ratio=0.5)
    helm_box = ((-0.16, -0.17, 1.55), (0.16, 0.17, 1.84))
    add("helm", helm, *helm_box, 0.002 * f, "lacquer", "head", mask=helm_mask, ratio=0.4)
    add("helm_trim", helm_trim, (-0.16, -0.17, 1.55), (0.16, 0.17, 2.04), 0.0022 * f, "gold", "head", ratio=0.33)
    add("ear_flame", ear_flame, (0.08, -0.08, 1.58), (0.18, 0.1, 1.86), 0.0022 * f, "gold", "head", mirror=True)
    add("plume", plume, (-0.07, -0.0, 1.67), (0.07, 0.27, 2.01), 0.0026 * f, "plume", plume_weights, smooth=1)
    c = ARM.world(*GRIP)
    sx = (-c.x - 0.07, -c.x + 0.07)
    add("sword_blade", blade, (sx[0], -0.93, c.z - 0.08), (sx[1], -0.07, c.z + 0.14), 0.0015 * f, "steel", "hand.R", mask=blade_mask, smooth=4, ratio=0.4)
    add("sword_hilt", hilt, (sx[0], -0.12, c.z - 0.07), (sx[1], 0.19, c.z + 0.07), 0.002 * f, "gold", "hand.R", smooth=1)
    add("sword_handle", handle, (sx[0], -0.09, c.z - 0.05), (sx[1], 0.12, c.z + 0.05), 0.002 * f, "cloth", "hand.R", smooth=1)
    sh = ARM.world(*SHIELD_C)
    sbox = ((sh.x - 0.2, -0.33, sh.z - 0.32), (sh.x + 0.28, 0.35, sh.z + 0.32))
    add("shield", shield, *sbox, 0.0028 * f, "lacquer", "forearm.L", mask=shield_mask, ratio=0.4)
    add("shield_trim", shield_trim, *sbox, 0.0034 * f, "gold", "forearm.L", ratio=0.33)
    add("shield_gem", shield_gem, (sh.x, -0.05, sh.z - 0.05), (sh.x + 0.15, 0.07, sh.z + 0.12), 0.0024 * f, "jade", "forearm.L")
    with ThreadPoolExecutor(6) as pool:  # numpy ปล่อย GIL ระหว่างคำนวณ
        return list(pool.map(lambda j: Part(j[0], *j[1], **j[2]), jobs))


# ---------- ท่า ----------
# ค่าของท่า: ตำแหน่งข้อมือ/ข้อเท้าเป็นเมตรในแกนตัวละคร มุมเป็นองศา (ก้ม +, บิดซ้าย +)
GUARD = {
    "off": (0, 0, -0.055), "hips": (4, 0, -14), "spine": (3, 0, 4), "chest": (3, 0, 6), "neck": (0, 0, 4), "head": (2, 0, 4),
    "hr": (-0.45, -0.2, 1.04), "er": (-0.5, 0.75, -0.3), "blade": (-0.4, -0.3, 0.87),
    "hl": (0.27, -0.33, 1.13), "el": (0.7, 0.4, -0.5), "shield": (0.55, -0.83, 0.05),
    "fl": (0.15, -0.17, 0.095), "fr": (-0.19, 0.15, 0.095), "pl": (0, 0, 8), "pr": (0, 0, -34),
    "cape": (3, 3, 4), "front": (-3, 2), "plume": 0,
}  # fmt: skip


def mix(a, b, k):
    out = {}
    for n, x in a.items():
        y = b.get(n, x)
        out[n] = tuple(p + (q - p) * k for p, q in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * k
    return out


def apply(po, p):
    po.begin()
    po.offset = Vector(p["off"])
    for b in ("hips", "spine", "chest", "neck", "head"):
        po.turn(b, *p[b])
    a_l, a_r = ARM_DIR, Vector((-ARM_DIR.x, 0, ARM_DIR.z))
    fore = WRIST_AT - ELBOW_AT
    for s, a, wr, pole in ((".L", a_l, p["hl"], p["el"]), (".R", a_r, p["hr"], p["er"])):
        up, lo = S.two_bone(po.head("upper_arm" + s), wr, ELBOW_AT, fore, pole)
        po.aim("upper_arm" + s, up, pole, a, BACK)
        if s == ".L":
            po.aim("forearm.L", lo, p["shield"], a, ARM.u)
        else:
            blade_dir = Vector(p["blade"]).normalized()
            po.aim("forearm.R", lo, blade_dir, a, FWD)
            po.aim("hand.R", blade_dir, lo, FWD, a)
        # เกราะไหล่ตามแขนครึ่งทาง ไม่ให้แทงคอ
        q = (po.parent("pauldron" + s).inverted() @ po.G["upper_arm" + s]).to_quaternion()
        swing = q @ Vector((0, 0, -1))
        tw = Vector((0, 0, -1)).rotation_difference(swing)
        po.G["pauldron" + s] = po.parent("pauldron" + s) @ Quaternion().slerp(tw, 0.42).to_matrix()
    for s, ank, rot, m in ((".L", p["fl"], p["pl"], 1), (".R", p["fr"], p["pr"], -1)):
        yaw = math.radians(rot[2])
        knee_pole = Vector((math.sin(yaw) + 0.12 * m, -math.cos(yaw), 0))
        up, lo = S.two_bone(po.head("thigh" + s), ank, THIGH_LEN, SHIN_LEN, p.get("knee", knee_pole))
        flip = Vector((m, 1, 1))
        po.aim("thigh" + s, up, p.get("knee", knee_pole), (KNEE - HIP) * flip, FWD)
        po.aim("shin" + s, lo, p.get("knee", knee_pole), (ANKLE - KNEE) * flip, FWD)
        po.G["foot" + s] = Matrix.Rotation(yaw, 3, "Z") @ Matrix.Rotation(math.radians(rot[0]), 3, "X")
        q = (po.parent("tasset" + s).inverted() @ po.G["thigh" + s]).to_quaternion()
        po.G["tasset" + s] = po.parent("tasset" + s) @ Quaternion().slerp(q, 0.62).to_matrix()
    for i, x in enumerate(p["cape"]):
        po.turn(f"cape{i + 1}", x)
    for i, x in enumerate(p["front"]):
        po.turn(f"front{i + 1}", x)
    po.turn("plume1", p["plume"])
    po.turn("plume2", p["plume"] * 1.3)


def tweak(base, **kw):
    """แก้บางค่าของท่า: เวกเตอร์ = บวกเพิ่ม"""
    out = dict(base)
    for k, v in kw.items():
        out[k] = tuple(a + b for a, b in zip(base[k], v)) if isinstance(v, tuple) else base[k] + v
    return out


def pose_idle(t):
    s, c = math.sin(t * math.tau), math.cos(t * math.tau)
    return tweak(
        GUARD, off=(0.006 * s, 0, -0.007 + 0.007 * c), chest=(-1.6 * c, 0, 1.2 * s), head=(1.2 * c, 0, -2 * s),
        hr=(0, 0, 0.012 * c), blade=(0, 0.03 * s, 0.03 * c), hl=(0, 0, 0.01 * c), cape=(1.5 * s, 2 * s, 3 * math.sin(t * math.tau - 1)), front=(1.2 * s, 2 * s), plume=4 * s,
    )  # fmt: skip


def run_foot(ph, x):
    """ฝีเท้าวิ่ง: ครึ่งแรกแตะพื้น ครึ่งหลังยกกลับมาหน้า → (ข้อเท้า, มุมปลายเท้า)"""
    ph %= 1
    if ph < 0.42:
        k = ph / 0.42
        lift = max(0, k - 0.7) / 0.3
        return (x, -0.33 + 0.68 * k, 0.095 + 0.075 * lift), -14 * max(0, 1 - k * 4) + 42 * lift
    k = (ph - 0.42) / 0.58
    e = k * k * (3 - 2 * k)
    return (x, 0.35 - 0.68 * e, 0.17 - 0.075 * k + 0.27 * math.sin(math.pi * min(1, k * 1.12)) ** 1.2 * (1 - 0.35 * k)), 42 + 34 * math.sin(math.pi * k) - 56 * e


def pose_walk(t):
    s, c2 = math.sin(t * math.tau), math.cos(2 * t * math.tau)
    p = dict(GUARD)
    fl, al = run_foot(t, 0.095)
    fr, ar = run_foot(t + 0.5, -0.095)
    sw = math.cos(t * math.tau)  # + = ขาซ้ายอยู่หน้า
    p.update(
        off=(0.012 * s, 0, -0.05 - 0.028 * math.cos(2 * t * math.tau - 0.9)), hips=(11, 0, -9 * sw), spine=(4, 0, 6 * sw), chest=(4, 0, 11 * sw), neck=(-6, 0, -4 * sw), head=(-6, 0, -5 * sw),
        hr=(-0.44, -0.12 - 0.13 * sw, 1.03 + 0.03 * c2), blade=(-0.5, -0.25 - 0.14 * sw, 0.8 + 0.06 * c2),
        hl=(0.33, -0.2 + 0.1 * sw, 1.13), shield=(0.8, -0.6, 0.05),
        fl=fl, fr=fr, pl=(al, 0, 4), pr=(ar, 0, -4),
        cape=(3 + 3 * c2, 7 + 5 * math.cos(2 * t * math.tau - 1.2), 5 + 9 * math.cos(2 * t * math.tau - 2.3)), front=(-24 + 7 * c2, 16 + 9 * math.sin(2 * t * math.tau)), plume=-16 + 7 * math.cos(2 * t * math.tau - 1),
    )  # fmt: skip
    return p


# โจมตี 8 เฟรมตามจังหวะของเกม (FEEL.ANIM ใน rpg-core.js): 3 = ง้างสุด, 5 = ปะทะ, 6–7 = ท่าเก็บที่ตัดได้
WIND = dict(GUARD, off=(-0.03, 0.05, -0.06), hips=(-3, 0, -30), spine=(-4, 0, -14), chest=(-6, 0, -18), neck=(2, 0, 18), head=(3, 0, 20), hr=(-0.4, 0.13, 1.72), er=(-0.8, 0.5, -0.1), blade=(0.05, 0.86, 0.5),
            hl=(0.24, -0.36, 1.24), shield=(0.35, -0.93, 0.05), fl=(0.14, -0.2, 0.095), fr=(-0.18, 0.2, 0.095), cape=(-2, 2, 6), front=(-2, 2), plume=6)  # fmt: skip
SWING = dict(WIND, off=(0, -0.08, -0.08), hips=(6, 0, -4), spine=(6, 0, 4), chest=(6, 0, 4), neck=(-2, 0, 0), head=(-2, 0, 0), hr=(-0.4, -0.38, 1.5), er=(-0.8, 0.3, -0.3), blade=(-0.72, -0.35, 0.6),
             hl=(0.36, -0.22, 1.18), shield=(0.75, -0.6, 0.1), fl=(0.14, -0.36, 0.12), fr=(-0.18, 0.2, 0.11), pl=(-10, 0, 6), pr=(12, 0, -28), cape=(3, 9, 12), front=(-14, 4), plume=-14)  # fmt: skip
STRIKE = dict(SWING, off=(0.03, -0.17, -0.14), hips=(12, 0, 18), spine=(9, 0, 14), chest=(9, 0, 16), neck=(-8, 0, -16), head=(-8, 0, -18), hr=(-0.04, -0.62, 1.12), er=(-0.85, 0.1, -0.35), blade=(0.12, -0.96, -0.22),
              hl=(0.42, -0.06, 1.12), shield=(0.95, -0.25, 0.1), fl=(0.14, -0.42, 0.095), fr=(-0.18, 0.22, 0.135), pl=(0, 0, 6), pr=(26, 0, -24), cape=(4, 12, 14), front=(-20, 8), plume=-22)  # fmt: skip
FOLLOW = dict(STRIKE, off=(0.04, -0.16, -0.15), hips=(12, 0, 28), spine=(8, 0, 18), chest=(8, 0, 20), hr=(0.2, -0.5, 0.92), blade=(0.86, -0.32, -0.4), cape=(0, 8, 20), front=(-12, 12), plume=8)


def pose_atk(t):
    keys = [(0, GUARD), (3, WIND), (4, SWING), (5, STRIKE), (6, FOLLOW), (8, GUARD)]
    x = t * 8
    for (a, p), (b, q) in pairwise(keys):
        if x <= b:
            k = (x - a) / (b - a)
            return mix(p, q, k * k * (3 - 2 * k))
    return GUARD


FALL = dict(GUARD, off=(0, 0.02, -0.34), hips=(-14, 4, -10), spine=(16, 0, 0), chest=(16, 0, 0), neck=(16, 0, 6), head=(16, 0, 10), hr=(-0.46, -0.05, 0.62), blade=(-0.45, -0.8, -0.3), hl=(0.44, -0.1, 0.66), shield=(0.85, -0.3, 0.4),
            fl=(0.15, -0.2, 0.095), fr=(-0.17, 0.22, 0.12), pr=(35, 0, -20), cape=(-4, 6, 24), front=(-10, 20), plume=16)  # fmt: skip
DOWN = dict(GUARD, off=(0.0, -0.1, -0.8), hips=(-82, 0, -6), spine=(-2, 0, 0), chest=(0, 0, 4), neck=(4, 0, 10), head=(2, 0, 26), hr=(-0.62, 0.22, 0.13), er=(-0.8, -0.3, 0.2), blade=(-0.55, -0.82, -0.03), hl=(0.52, 0.12, 0.2), el=(0.7, 0, 0.6), shield=(0.25, -0.12, 0.96),
            fl=(0.2, -0.86, 0.1), fr=(-0.2, -0.72, 0.1), pl=(-62, 0, 24), pr=(-50, 0, -30), knee=(0, -0.35, 1), cape=(0, 1, 1), front=(0, -4), plume=10)  # fmt: skip


def pose_die(t):
    x = t * 7 / 6  # เฟรมสุดท้ายนอนนิ่งพอดี
    hurt = tweak(GUARD, chest=(-10, 0, -10), head=(-14, 0, 8), off=(0, 0.05, -0.03), hl=(0.08, 0.04, -0.05), hr=(-0.04, 0.05, -0.05))
    for a, b, p, q in ((0, 0.17, GUARD, hurt), (0.17, 0.5, hurt, FALL), (0.5, 0.84, FALL, DOWN)):
        if x <= b:
            k = (x - a) / (b - a)
            k = k**1.35 if q is DOWN else k * k * (3 - 2 * k)
            r = mix(p, q, k)
            if q is DOWN:
                r["knee"] = tuple(m + (n - m) * k for m, n in zip((0, -1, 0.05), DOWN["knee"]))
            return r
    return DOWN


def pose_hit(t):
    k = (0.75, 1.0, 0.45)[min(2, round(t * 3))]
    pain = tweak(
        GUARD,
        off=(0.02, 0.09, -0.03),
        hips=(-7, 0, -8),
        spine=(-8, 0, -6),
        chest=(-9, 0, -8),
        neck=(8, 0, 4),
        head=(14, 0, 10),
        hr=(-0.05, 0.14, -0.1),
        hl=(-0.03, 0.1, 0.06),
        blade=(-0.2, 0.1, -0.35),
        cape=(12, 3, 6),
        front=(-10, 12),
        plume=-18,
    )
    return mix(GUARD, pain, k)


ANIMS = [("idle", 6, 5, pose_idle), ("walk", 8, 2, pose_walk), ("atk", 8, 2, pose_atk), ("die", 7, 3, pose_die), ("hit", 3, 2, pose_hit)]


def animate(rig):
    """อบท่าเป็นแอ็กชันแยกชื่อ เฟรมที่ render_sprites.py ใช้ = 1, 1+ก้าว, 1+2×ก้าว, …"""
    po = S.Poser(rig, BONES)
    rig.animation_data_create()
    for name, n, step, fn in ANIMS:
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        loop = name in ("idle", "walk")
        for i in range(n + (1 if loop else 0)):
            apply(po, fn(i / n))
            po.key(1 + i * step)
        act.use_frame_range = True
        act.frame_start, act.frame_end = 1, 1 + (n if loop else n - 1) * step
        act.use_cyclic = loop
    rig.animation_data.action = bpy.data.actions["idle"]
    rig["himavanta_anims"] = json.dumps([[a, n, step] for a, n, step, _ in ANIMS])


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="E:/rpg-build/models/vanguard.blend")
    ap.add_argument("--coarse", type=float, default=1.0, help="คูณขนาดช่องตาข่าย (2 = ร่างเร็ว)")
    ap.add_argument("--only", default="", help="ชื่อชิ้น คั่นด้วยจุลภาค (ไว้ดูทีละชิ้น)")
    a = ap.parse_args(argv)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    coll = bpy.data.collections.new("vanguard")
    bpy.context.scene.collection.children.link(coll)
    materials()
    rig = S.armature("vanguard_rig", BONES, coll)
    for part in build(a.coarse, [x for x in a.only.split(",") if x]):
        part.build(rig, BONES, coll)
    S.finish(rig)
    animate(rig)
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, 31
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    total = sum(len(o.data.polygons) for o in coll.objects if o.type == "MESH")
    print(f"vanguard: {len(coll.objects) - 1} ชิ้น · {total:,} หน้า · {out} ({out.stat().st_size / 1e6:.1f} MB)")


main()
