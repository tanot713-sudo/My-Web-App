"""ตัวฐานชาย/หญิงของ Himavanta: กระดูก ตัวคน ใบหน้า ผม ผ้าพื้น น้ำหนักกระดูก และท่า idle / walk / atk / die / hit

ทุกอาชีพใช้ร่วมกัน เกราะกับอาวุธอยู่ในไฟล์ของอาชีพ (vanguard.py) และปั้นเป็น "เปลือก" ของตัวฐาน จึงพอดีทั้งสองเพศ
เรียก shape("m" | "f") ก่อนปั้น แล้วอ้างค่าเป็น body.ARM, body.SHOULDER … (ค่าเปลี่ยนตามเพศ อย่า import ชื่อตรงๆ)
"""

import json
import math
from itertools import pairwise

import bpy
import numpy as np
import sculpt as S
from mathutils import Matrix, Quaternion, Vector
from sculpt import Frame, cap, ell, path, shell, smax, smin, smoothstep, torus, union

# ---------- โครง ----------
ELBOW_AT, WRIST_AT = 0.292, 0.548
ARM_DIR = Vector((math.sin(math.radians(30)), 0, -math.cos(math.radians(30))))
SEX = "m"
FWD, BACK = Vector((0, -1, 0)), Vector((0, 1, 0))
GRIP = (-0.022, 0.0, WRIST_AT + 0.082)  # จุดกำในแกนแขน (u, v, w)
HEAD = Vector((0, -0.012, 1.672))
SCALE = {"m": 1.0, "f": 0.95}  # ความสูงรวม


def mf(m, f):
    """เลือกค่าตามเพศที่กำลังปั้น"""
    return f if SEX == "f" else m


def side(bones):
    out = {}
    for n, (a, b, p) in bones.items():
        out[n] = (tuple(a), tuple(b), p)
        if n.endswith(".L"):
            m = [(-v[0], v[1], v[2]) for v in (a, b)]
            out[n[:-1] + "R"] = (*m, p.replace(".L", ".R") if p else p)
    return out


def shape(sex):
    """ตั้งโครงกระดูกตามเพศ: หญิงบ่าแคบกว่า เข่าชิดกว่า"""
    global SEX, SHOULDER, HIP, KNEE, ANKLE, ARM, THIGH, SHIN, THIGH_LEN, SHIN_LEN, BONES
    SEX = sex
    SHOULDER = Vector((mf(0.208, 0.174), 0.012, mf(1.462, 1.452)))
    HIP, KNEE, ANKLE = Vector((0.098, 0.005, 0.95)), Vector((mf(0.122, 0.112), -0.012, 0.515)), Vector((mf(0.132, 0.12), 0.022, 0.095))
    ARM = Frame(SHOULDER, ARM_DIR, FWD)
    THIGH, SHIN = Frame(HIP, KNEE - HIP, FWD), Frame(KNEE, ANKLE - KNEE, FWD)
    THIGH_LEN, SHIN_LEN = (KNEE - HIP).length, (ANKLE - KNEE).length
    elbow, wrist = ARM.world(0, 0, ELBOW_AT), ARM.world(0, 0, WRIST_AT)
    BONES = side(
        {
            "hips": ((0, 0.01, 0.97), (0, 0.01, 1.08), None),
            "spine": ((0, 0.01, 1.08), (0, 0.012, 1.24), "hips"),
            "chest": ((0, 0.012, 1.24), (0, 0.015, 1.49), "spine"),
            "neck": ((0, 0.018, 1.5), (0, 0.005, 1.585), "chest"),
            "head": ((0, 0.005, 1.585), (0, 0.005, 1.82), "neck"),
            "tail": ((0, 0.108, 1.722), (0, 0.17, 1.56), "head"),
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
def front_of(P, a=-0.02, b=-0.06):
    return smoothstep(a, b, P[1])


def torso(P):
    x, y, z = P
    ax = (np.abs(x), y, z)
    if SEX == "f":
        d = union(
            0.075,
            ell(P, (0, 0.016, 1.315), (0.134, 0.096, 0.18)),
            ell(P, (0, 0.012, 1.13), (0.114, 0.084, 0.14)),
            ell(P, (0, 0.018, 0.975), (0.166, 0.118, 0.115)),
            cap(ax, (0.03, 0.03, 1.485), (0.138, 0.018, 1.457), 0.04, 0.044),
        )
        d = smin(d, ell(ax, (0.062, -0.062, 1.35), (0.062, 0.05, 0.06)), 0.05)
        return smin(d, union(0.05, cap(P, (0, 0.026, 1.47), (0, 0.006, 1.6), 0.044, 0.043), cap(ax, (0.02, 0.03, 1.55), (0.12, 0.028, 1.475), 0.024, 0.024)), 0.05)
    d = union(
        0.07,
        ell(P, (0, 0.014, 1.32), (0.16, 0.11, 0.195)),
        ell(P, (0, 0.01, 1.12), (0.134, 0.093, 0.15)),
        ell(P, (0, 0.014, 0.985), (0.16, 0.116, 0.11)),
        cap(ax, (0.03, 0.03, 1.5), (0.168, 0.018, 1.468), 0.047, 0.056),
        ell(ax, (0.105, 0.045, 1.32), (0.056, 0.06, 0.13)),
    )
    d = smin(d, ell(ax, (0.08, -0.066, 1.39), (0.086, 0.042, 0.058)), 0.045)
    d = smin(d, union(0.05, cap(P, (0, 0.024, 1.47), (0, 0.006, 1.6), 0.057, 0.055), cap(ax, (0.02, 0.035, 1.575), (0.14, 0.032, 1.5), 0.034, 0.03)), 0.045)
    d = smin(d, cap(ax, (0.02, -0.066, 1.478), (0.15, -0.026, 1.507), 0.006, 0.003), 0.028)  # ไหปลาร้า
    # ร่องกลางอก-ท้อง ลอนท้อง และร่องสันหลัง
    f, torso_z = front_of(P), smoothstep(1.02, 1.08, z) * smoothstep(1.46, 1.38, z)
    d = d + 0.0045 * np.exp(-((x / 0.011) ** 2)) * f * torso_z
    for z0 in (1.105, 1.175, 1.245):
        d = d + 0.0024 * np.exp(-(((z - z0) / 0.012) ** 2)) * smoothstep(0.078, 0.035, ax[0]) * f
    d = d + 0.003 * np.exp(-(((ax[0] - 0.078 - 0.1 * (z - 1.1)) / 0.011) ** 2)) * f * smoothstep(1.02, 1.07, z) * smoothstep(1.3, 1.24, z)
    return d + 0.008 * np.exp(-((x / 0.017) ** 2)) * smoothstep(0.02, 0.06, y) * smoothstep(1.55, 1.45, z)


def arm(P):
    u, v, w = ARM.local(P)
    r = mf(1.0, 0.77)
    L = (u / r, v / r, w)
    d = union(0.05, ell(L, (0.006, 0, 0.02), (0.062, 0.066, 0.085)), cap(L, (0, 0, 0.02), (0, 0, ELBOW_AT), 0.047, 0.036))
    d = smin(d, ell(L, (-0.004, 0.02, 0.165), (0.037, 0.036, 0.085)), 0.03)
    d = smin(d, ell(L, (0.006, -0.018, 0.15), (0.034, 0.034, 0.1)), 0.03)
    return r * smin(d, union(0.04, ell(L, (0, 0, 0.36), (0.045, 0.043, 0.11)), cap(L, (0, 0, ELBOW_AT), (0, 0, WRIST_AT + 0.02), 0.036, 0.026)), 0.03)


def skin(P):
    """ลำตัว + แขนเป็นผิวเดียวกัน ไม่มีรอยต่อที่หัวไหล่ · จบใต้ผ้าคาดเอว ท่อนล่างเป็นผ้าทั้งหมด"""
    return smin(smax(torso(P), 1.0 - P[2], 0.01), arm((np.abs(P[0]), P[1], P[2])), 0.04)


def skin_weights(P):
    v = np.stack(P, axis=1)
    k = smoothstep(-0.03, 0.03, torso(P) - arm((np.abs(P[0]), P[1], P[2])))
    out = {b: w * (1 - k) for b, w in S.near_bones(v, ["chest", "spine", "hips", "neck"], BONES).items()}
    for s, on in ((".L", P[0] > 0), (".R", P[0] <= 0)):
        out.update({b: w * k * on for b, w in S.near_bones(v, ["upper_arm" + s, "forearm" + s], BONES).items()})
    return out


def foot_shape(P):
    """เท้าในแกนข้อเท้า → (จุด, ระยะผิว) ใช้ปั้นรองเท้าต่อได้"""
    s = (P[0] - ANKLE.x - 0.02 * np.clip(-(P[1] - ANKLE.y) / 0.2, 0, 1), P[1] - ANKLE.y, P[2])
    d = union(
        0.045, cap(s, (0, 0.004, 0.14), (0, 0.008, 0.075), 0.034, 0.035), cap(s, (0, 0.036, 0.034), (0, -0.04, 0.046), 0.031, 0.036), cap(s, (0, -0.04, 0.046), (0.002, -0.125, 0.02), 0.036, 0.024)
    )
    return s, smin(d, cap(s, (-0.02, -0.11, 0.02), (0.024, -0.095, 0.017), 0.021, 0.018), 0.03)


def leg(P):
    N = SHIN.local(P)
    r = mf(1.0, 0.9)
    N = (N[0] / r, N[1] / r, N[2])
    d = r * smin(cap(N, (0, 0, 0), (0, 0, SHIN_LEN), 0.05, 0.034), ell(N, (0, -0.026, 0.12), (0.048, 0.046, 0.12)), 0.04)
    s, foot = foot_shape(P)
    for i, (x, y, t) in enumerate(((-0.026, -0.162, 0.0128), (-0.007, -0.163, 0.0092), (0.009, -0.156, 0.0086), (0.023, -0.146, 0.008), (0.035, -0.133, 0.0075))):
        foot = smin(foot, cap(s, (x * 0.8, y + 0.05, 0.022), (x, y, 0.013), t * 1.15, t), 0.008 if i else 0.012)
    return smax(smin(d, foot, 0.035), 0.002 - P[2], 0.004)


def head(P):
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    ax = np.abs(x)
    A, Q = (ax, y, z), (x, y, z)
    d = union(0.045, ell(Q, (0, 0.018, 0.03), mf((0.076, 0.096, 0.098), (0.073, 0.092, 0.096))), ell(Q, (0, -0.028, -0.045), mf((0.059, 0.068, 0.076), (0.053, 0.065, 0.07))))
    d = smin(d, ell(Q, (0, -0.074, mf(-0.098, -0.095)), mf((0.026, 0.02, 0.019), (0.016, 0.017, 0.015))), 0.03)
    d = smin(d, cap(A, mf((0.056, 0.0, -0.066), (0.046, 0.0, -0.06)), mf((0.022, -0.07, -0.103), (0.013, -0.068, -0.097)), mf(0.015, 0.012), mf(0.012, 0.01)), 0.022)
    d = smin(d, ell(A, (mf(0.046, 0.041), mf(-0.06, -0.055), -0.024), mf((0.019, 0.0175, 0.013), (0.02, 0.018, 0.018))), mf(0.028, 0.032))
    if SEX == "m":
        d = smin(d, cap(A, (0.012, -0.0885, 0.021), (0.046, -0.071, 0.024), 0.0072, 0.0035), 0.026)
    d = smax(d, -ell(A, (0.031, -0.1, 0.001), (0.02, 0.018, mf(0.011, 0.0122))), 0.01)
    d = smax(d, -cap(A, (0.017, -0.106, -0.036), (0.035, -0.092, -0.066), 0.002, 0.0015), 0.012) if SEX == "m" else d  # ร่องแก้ม
    d = smin(
        d,
        path(
            Q,
            mf([(0, -0.088, 0.012), (0, -0.103, -0.014), (0, -0.112, -0.034)], [(0, -0.084, 0.012), (0, -0.096, -0.014), (0, -0.106, -0.032)]),
            mf([0.0068, 0.0076, 0.0102], [0.0046, 0.0056, 0.0078]),
        ),
        0.013,
    )
    d = smin(d, ell(A, (mf(0.0115, 0.009), mf(-0.1, -0.095), -0.037), mf((0.009, 0.011, 0.008), (0.0075, 0.01, 0.007))), 0.008)
    d = smin(d, cap(A, (0, -0.0965, -0.0625), (mf(0.02, 0.016), -0.087, -0.0645), mf(0.0058, 0.0064), 0.003), 0.005)
    d = smin(d, cap(A, (0, -0.0945, -0.0745), (mf(0.017, 0.0135), -0.086, -0.0725), mf(0.0072, 0.0078), 0.004), 0.005)
    k = np.clip(np.abs(ax - 0.031) / mf(0.0135, 0.0142), 0, 1)
    lid = z + 0.0012 - mf(0.04, 0.09) * (ax - 0.031)
    slit = np.maximum(lid - mf(0.0052, 0.0068) * (1 - k**2.4), -lid - mf(0.0044, 0.005) * (1 - k**2)) < 0
    d = smin(d, shell(ell(A, (0.031, mf(-0.0765, -0.0735), 0.0), (0.0165, 0.0165, 0.0165)), 0, 0.0025) + np.where(slit, 0.004, 0), 0.0065)
    # ใบหู
    E = (ax - 0.074 - 0.35 * np.clip(y - 0.012, -0.02, 0.03), y - 0.018, z + 0.012)
    ear = smax(ell(E, (0, 0, 0), (0.0095, 0.02, 0.031)), -ell(E, (0.011, -0.002, 0.004), (0.009, 0.011, 0.019)), 0.005)
    return smin(d, ear, 0.008)


def eyes(P):
    return ell((np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z), (0.031, mf(-0.0765, -0.0735), 0.0), (0.0158, 0.0158, 0.0158))


def iris(P):
    """ม่านตา + จุดสะท้อนแสงด้านเดียวกันทั้งสองข้าง"""
    u, v = np.abs(P[0]) - 0.0305, P[2] - HEAD.z + 0.0004
    r = mf(0.0062, 0.0074)
    glint = S.length(u + np.sign(P[0]) * 0.0022, v - 0.0024) - 0.0013
    return smoothstep(r + 0.0004, r - 0.0004, S.length(u, v)) * smoothstep(-0.0003, 0.0004, glint)


def brows(P):
    A = (np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z)
    pts = mf([(0.013, -0.0985, 0.0175), (0.032, -0.0935, 0.0235), (0.052, -0.0765, 0.0195)], [(0.014, -0.0875, 0.0195), (0.033, -0.083, 0.0265), (0.052, -0.069, 0.021)])
    return path(A, pts, mf([0.0024, 0.0032, 0.001], [0.0016, 0.0022, 0.0007]))


def face_mask(P):
    """สีผิวเข้มขึ้นที่ริมฝีปาก รอบตา และไรหนวดเครา"""
    x, y, z = np.abs(P[0]), P[1] - HEAD.y, P[2] - HEAD.z
    lips = smoothstep(0.0095, 0.006, np.abs(z + 0.0685)) * smoothstep(mf(0.026, 0.021), mf(0.018, 0.015), x) * (y < -0.07)
    beard = mf(0.16, 0.0) * smoothstep(-0.03, -0.055, z) * smoothstep(0.03, -0.03, y)
    lids = mf(0.4, 0.55) * smoothstep(mf(0.013, 0.0105), 0.0075, np.sqrt((x - 0.031) ** 2 * 0.4 + (z + 0.001) ** 2)) * (y < -0.05)
    return np.maximum(np.maximum(lips * mf(0.5, 0.85), beard), lids)


def hair(P):
    """ชาย: ผมสั้นเกล้าจุกบน · หญิง: ผมแสกเกล้ามวยต่ำ ปอยข้างแก้ม"""
    x, y, z = Q = [p - c for p, c in zip(P, HEAD)]
    A = (np.abs(x), y, z)
    th = np.arctan2(x, y - 0.02)
    a = mf(th, np.arctan2(x, z + 0.03) * 1.4)  # แนวเส้น: ชายรวบขึ้นจุก หญิงหวีไปหามวย
    strand = 0.0011 * np.sin(a * 41 + 2.2 * np.sin(a * 9)) + 0.0007 * np.sin(a * 103 + 3 * np.sin(a * 17)) + 0.0016 * np.sin(a * 13 + 1)
    d = ell(Q, (0, 0.021, 0.034), mf((0.084, 0.105, 0.104), (0.084, 0.106, 0.106))) + strand
    line = np.interp(y, [-0.09, -0.06, -0.035, -0.012, 0.008, 0.035, 0.09], mf([0.066, 0.058, 0.03, -0.018, 0.014, -0.04, -0.075], [0.07, 0.06, 0.03, -0.008, 0.006, -0.045, -0.075])).astype(
        np.float32
    )
    d = smax(d, (line - z) * 0.7, 0.008)
    if SEX == "m":
        knot = ell(Q, (0, 0.05, 0.15), (0.032, 0.034, 0.03)) + 0.002 * np.sin(np.arctan2(x, y - 0.05) * 13 + z * 160)
        return smin(d, knot, 0.012)
    d = d + 0.004 * np.exp(-((x / 0.004) ** 2)) * smoothstep(0.02, -0.03, y)  # รอยแสก
    bun = ell(Q, (0, 0.135, 0.0), (0.045, 0.034, 0.042)) + 0.0022 * np.sin(np.arctan2(x, z) * 3 + 26 * S.length(x, z) * 6)
    lock = path(A, *S.curve([(0.066, -0.052, 0.045), (0.079, -0.036, 0.0), (0.078, -0.036, -0.05), (0.071, -0.046, -0.095)], [0.007, 0.0085, 0.007, 0.001]))
    return smin(smin(d, bun, 0.016), lock + strand * 0.5, 0.006)


# ---------- ผ้าพื้น (ใส่ตลอด แม้ไม่มีของสวม) ----------
def headband(P):
    """ผ้าประเจียด: คาดหน้าผาก ผูกปมหลัง ปล่อยชายสองเส้น"""
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    d = ell((x, y, z), (0, 0.021, 0.034), (0.085, 0.107, 0.104))
    h = z - 0.052 + 0.16 * (y - 0.02)
    band = smax(shell(d, -0.002, 0.0055 + 0.0012 * np.sin(h * 700)), np.abs(h) - 0.0135, 0.003)
    knot = ell((x, y, z), (0, 0.133, 0.036), (0.017, 0.012, 0.014))
    out = smin(band, knot, 0.006)
    for s, dy, dx in ((1, 0.01, 0.036), (-1, 0.0, 0.02)):
        t = np.clip((0.034 - z) / 0.17, 0, 1)
        c = s * (0.006 + dx * t) + 0.006 * np.sin(z * 50 + s)
        tail = np.maximum(np.abs(y - 0.137 - 0.05 * t - dy) - 0.0026, np.maximum(np.abs(x - c) - 0.009 - 0.005 * t, np.maximum(z - 0.038, -0.125 + 0.03 * (s > 0) - z)))
        out = np.minimum(out, tail * 0.8)
    return out


def headband_mask(P):
    """ลายยันต์ย่อบนผ้าคาด: จุดข้าวหลามตัดเรียงแถว"""
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    h, a = z - 0.052 + 0.16 * (y - 0.02), np.arctan2(x, -(y - 0.02)) / (2 * math.pi)
    c = np.abs(S.cell(a, 30)) * 0.02
    lines = smoothstep(0.0011, 0.0006, np.abs(np.abs(h) - 0.0088))
    return np.maximum(smoothstep(0.0012, 0.0006, np.abs(c + np.abs(h) - 0.006)), lines) * (y < 0.11) * 0.8


def trousers(P):
    """โจงกระเบน: ผ้าพองรัดใต้เข่า มีจีบ หางกระเบนเหน็บหลัง"""
    ax = (np.abs(P[0]), P[1], P[2])
    T, N = THIGH.local(ax), SHIN.local(ax)
    d = union(
        0.06,
        cap(T, (0, 0, 0), (0.004, 0.0, THIGH_LEN - 0.05), mf(0.112, 0.108), mf(0.097, 0.088)),
        cap(N, (0, -0.004, -0.04), (0, 0, 0.07), mf(0.088, 0.083), 0.058),
        ell(P, (0, 0.012, 0.985), (mf(0.172, 0.176), 0.126, 0.1)),
    )
    a, w = np.arctan2(T[1], T[0]), T[2]
    folds = 0.006 * np.sin(a * 7 + 9 * w + 1.2 * np.sin(w * 17)) + 0.004 * np.sin(a * 13 - 14 * w)
    droop = 0.005 * np.sin((w + 0.35 * np.cos(a)) * 34)
    d = d - (folds + droop) * smoothstep(0.05, 0.3, w)
    tuck = path(P, *S.curve([(0, 0.03, 0.83), (0, 0.105, 0.87), (0, 0.142, 0.95), (0, 0.14, 1.04)], [0.03, 0.034, 0.03, 0.022])) + 0.0035 * np.sin(P[0] * 260)
    d = smax(d, 0.016 - ax[0] - 0.5 * smoothstep(0.78, 0.86, P[2]), 0.02)  # สองขาไม่ติดกัน
    return smax(smin(d, tuck, 0.02), 0.452 - P[2], 0.02)


def clothed(P):
    """ผิวรวมช่วงเอวลงมา (ตัว + โจงกระเบน) สำหรับผ้าคาดและเกราะที่ต้องพาดทับ"""
    return smin(torso(P), smax(trousers(P), P[2] - 1.07, 0.03), 0.045)


def sash(P):
    """ผ้าขาวม้าคาดเอว + ชายผ้าห้อยหน้าซ้าย"""
    x, y, z = P
    th = np.arctan2(x, -y)
    h = z - 1.03 + 0.014 * np.cos(th + 0.4)
    band = smax(shell(clothed(P), 0.001, 0.011 + 0.003 * np.sin(h * 210 + 1.5 * np.sin(th * 3))), np.abs(h) - 0.036, 0.008)
    knot = ell(P, (0.055, -0.137, 1.025), (0.028, 0.02, 0.025))
    out = smin(band, knot, 0.012)
    for x0, dx, low in ((0.045, -0.02, 0.7), (0.07, 0.035, 0.765)):
        t = np.clip((1.02 - z) / 0.3, 0, 1)
        y0 = -0.148 - 0.055 * np.sqrt(t) - 0.02 * t + 0.006 * np.sin(x * 95 + 2 * t) - 0.008 * (dx > 0)
        flap = np.maximum(np.abs(y - y0) - 0.0035, np.maximum(np.abs(x - x0 - dx * t) - 0.022 - 0.018 * t, np.maximum(z - 1.02, low - z)))
        out = np.minimum(out, flap * 0.8)
    return out


def sash_mask(P):
    """ลายตาหมากรุกผ้าขาวม้า"""
    x, y, z = P
    u = np.arctan2(x, -y) * 0.15
    a, b = S.cell(u, 34) > 0, S.cell(z, 34) > 0
    return np.where(a & b, 1.0, np.where(a | b, 0.5, 0.0))


def breast_cloth(P):
    """ผ้าแถบหญิง: พันรอบอกถึงเอว ชายไขว้ขึ้นผูกหลังคอแบบตะเบงมาน"""
    x, y, z = P
    ax = np.abs(x)
    d = smin(torso(P), ell(P, (0, -0.052, 1.345), (0.115, 0.058, 0.06)), 0.05)
    th = np.arctan2(x, -y)
    wrap = 0.0026 * np.sin((z + 0.035 * np.sin(th) + 0.012 * np.sin(2 * th + 1)) * 170)
    top = 1.415 + 0.012 * np.cos(th * 2) - 0.02 * smoothstep(0.0, 0.08, y) - 0.035 * smoothstep(0.065, 0.12, ax)
    band = smax(shell(d, 0.001, 0.0085) + wrap * 0.7, np.maximum(z - top, 1.02 - z), 0.004)
    # ชายผ้าสองข้างไขว้จากอกขึ้นคอ
    r = (ax - 0.058 + 0.3 * (z - 1.39)) * 0.92
    strap = smax(shell(d, 0.002, 0.007 + 0.004 * smoothstep(1.32, 1.41, z)), np.maximum(np.abs(r) - 0.026, np.maximum(1.3 - z, z - 1.542)), 0.004)
    strap = np.maximum(strap, y - 0.06)
    neck = smax(shell(torso(P), 0.001, 0.009), np.maximum(np.abs(z - 1.55 - 0.35 * (y - 0.02)) - 0.012, S.length(x, y - 0.018) - 0.068), 0.004)
    return smin(smin(band, strap, 0.006), neck, 0.006)


def hand(P):
    """กำปั้น (ชาย/หญิงใช้รูปเดียว ย่อด้วยรัศมี)"""
    u, v, w = L = ARM.local(P)
    gu, _, gw = GRIP
    rho = S.length(u - gu, w - gw)
    d = union(0.016, S.box(L, (0.008, 0, WRIST_AT + 0.055), (0.013, 0.038, 0.036), 0.012), cap(L, (0, 0, WRIST_AT - 0.02), (0.004, 0, WRIST_AT + 0.03), 0.028, 0.03))
    for i in range(4):
        d = smin(d, torus(rho, v + 0.033 - i * 0.022, 0.0285 - 0.001 * abs(i - 1.5), 0.0112), 0.006)
    return smin(d, path(L, [(-0.004, 0.038, WRIST_AT + 0.03), (-0.036, 0.048, WRIST_AT + 0.055), (-0.056, 0.03, WRIST_AT + 0.08)], [0.014, 0.0125, 0.01], 0.01), 0.008)


# ---------- น้ำหนักกระดูก ----------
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
    po.turn("tail", 4 - p["plume"] * 1.2)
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
