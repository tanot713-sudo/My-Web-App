"""ตัวฐานชาย/หญิงของ Himavanta: กระดูก ตัวคน ใบหน้า ผม ผ้าพื้น น้ำหนักกระดูก และท่า idle / walk / atk / die / hit + atk_bow / atk_staff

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
BOW_TURN = math.radians(22)  # ระนาบคันธนูบิดจากแนวแขน สายจึงไม่ผ่านท่อนแขน
BRACE, NOTCH, ARROW_UP = -0.155, 0.69, 0.057  # สายอยู่หลังมือจับ, ปลายสายตามคัน, ลูกศรพาดเหนือกำปั้น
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

    def bow(v, f):
        return ARM.world(GRIP[0] + f * math.sin(BOW_TURN), v, GRIP[2] + f * math.cos(BOW_TURN))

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
            "bow": (bow(0, 0), bow(0, 0.06), "hand.L"),
            "bow_top": (bow(0.1, 0.01), bow(0.7, -0.15), "bow"),
            "bow_low": (bow(-0.1, 0.01), bow(-0.7, -0.15), "bow"),
            "tip_top": (bow(NOTCH, BRACE), bow(NOTCH, BRACE + 0.05), "bow"),
            "tip_low": (bow(-NOTCH, BRACE), bow(-NOTCH, BRACE + 0.05), "bow"),
            "nock": (bow(0, BRACE), bow(0, BRACE + 0.06), "bow"),
            "arrow": (bow(ARROW_UP, BRACE), bow(ARROW_UP, BRACE + 0.7), "nock"),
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
    d = smin(d, cap(ax, (0.02, -0.066, 1.478), (0.15, -0.026, 1.507), 0.0045, 0.002), 0.034)  # ไหปลาร้า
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


def head_local(P):
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    return (np.abs(x), y, z), (x, y, z)


def eye_at():
    return (mf(0.036, 0.0365), mf(-0.0515, -0.0525), 0.0)


def skull(P):
    """หัวเปล่า: ซ้อนหน้าตัดตามความสูง (กว้างครึ่ง, แนวหน้ากลาง) แล้วตัดใต้กรามเฉียงจากคางไปหลังหู"""
    A, Q = head_local(P)
    x, y, z = Q
    table = mf(  # วัดจากภาพอ้างอิงของเจ้าของ (หน่วย = ระยะระหว่างตา)
        [
            (-0.14, 0.042, -0.0855),
            (-0.126, 0.0425, -0.0898),
            (-0.117, 0.0455, -0.0918),
            (-0.106, 0.0505, -0.0905),
            (-0.095, 0.0585, -0.0868),
            (-0.08, 0.0645, -0.0902),
            (-0.062, 0.0705, -0.0892),
            (-0.045, 0.0725, -0.0865),
            (-0.02, 0.0735, -0.084),
            (0.0, 0.074, -0.0815),
            (0.02, 0.075, -0.085),
            (0.045, 0.0755, -0.0832),
            (0.07, 0.072, -0.0735),
        ],
        [
            (-0.14, 0.01, -0.08),
            (-0.122, 0.0255, -0.082),
            (-0.112, 0.0325, -0.0845),
            (-0.102, 0.0395, -0.0862),
            (-0.092, 0.0455, -0.0835),
            (-0.078, 0.0522, -0.0868),
            (-0.062, 0.0598, -0.0862),
            (-0.045, 0.0662, -0.085),
            (-0.022, 0.0708, -0.0825),
            (0.0, 0.0722, -0.0805),
            (0.02, 0.0728, -0.083),
            (0.045, 0.074, -0.0822),
            (0.07, 0.071, -0.0725),
        ],
    )
    c, _ = S.curve(table, [1] * len(table), 8)
    zs, ws, fs = zip(*c)
    w, f = np.interp(z, zs, ws).astype(np.float32), np.interp(z, zs, fs).astype(np.float32)
    n = 2.5 - 0.35 * smoothstep(-0.05, -0.1, z)
    rho = (np.abs(x / w) ** n + np.abs(y / np.where(y < 0, f, 0.075)) ** n) ** (1 / n)
    d = S.length(x, y) * (1 - 1 / np.maximum(rho, 0.02)) * 0.9
    d = smax(d, z - 0.055, 0.03)
    d = smin(d, ell(Q, (0, 0.018, 0.03), mf((0.0755, 0.096, 0.098), (0.0735, 0.093, 0.097))), 0.012)
    under = mf(-0.1205, -0.1205) + mf(0.3, 0.38) * (y + 0.088)  # ใต้คาง: เกือบราบไปถึงมุมกราม
    back = mf(-0.092, -0.088) + 1.5 * (y - mf(0.014, 0.01))  # หลังมุมกราม: ชันขึ้นหาหู
    d = smax(d, (under - z) * 0.94, mf(0.012, 0.014))
    d = smax(d, (back - z) * 0.55, mf(0.014, 0.018))
    neck = cap(Q, (0, mf(0.014, 0.008), -0.03), (0, mf(0.014, 0.008), -0.105), mf(0.047, 0.03), mf(0.045, 0.027))  # ก้านคอในหัว ปิดช่องท้ายทอย
    d = smin(d, neck, 0.012)
    return smin(d, ell(A, mf((0.0475, -0.0475, -0.026), (0.043, -0.0495, -0.027)), mf((0.0195, 0.0195, 0.012), (0.022, 0.021, 0.019))), mf(0.022, 0.034))


def eye_open(P):
    """รูปตาเมล็ดอัลมอนด์บนหน้า หางตาเชิด → (ระยะจากขอบตา, ตำแหน่งตามแนวตา -1..1, ระยะจากขอบบน)"""
    A, _ = head_local(P)
    c, s = mf((0.989, 0.148), (0.982, 0.19))
    x, z = A[0] - eye_at()[0], A[2]
    u, v = (x * c + z * s) / mf(0.0148, 0.0168), z * c - x * s
    k = np.clip(np.abs(u), 0, 1)
    top = mf(0.0066, 0.0084) * (1 - k ** mf(2.4, 2.3)) * (1 + 0.1 * np.clip(-u, -1, 1))
    low = mf(0.0058, 0.0078) * (1 - k**2)
    return np.maximum(np.maximum(v - top, -v - low), (np.abs(u) - 1) * 0.014), u, v - top


def eyes(P, r=0.0):
    return ell(head_local(P)[0], eye_at(), (0.026 + r, 0.022 + r, 0.022 + r))


def iris_uv(P):
    """ตำแหน่งจากกลางม่านตา + ระยะจากจุดสะท้อนแสง (ด้านเดียวกันทั้งสองข้าง)"""
    x, _, z = head_local(P)[1]
    u, v = np.abs(x) - eye_at()[0] + 0.0006, z - mf(0.0008, 0.0016)
    u = u * np.sign(x)
    glint = np.minimum(S.length(u + 0.0028, v - 0.0032) - mf(0.0014, 0.0019), S.length(u - 0.0026, v + 0.003) - 0.0008)
    return S.length(u, v), glint


def iris(P):
    """แผ่นม่านตาบางๆ บนลูกตา เจาะรูตรงจุดสะท้อนแสงให้เห็นขาว"""
    r, glint = iris_uv(P)
    return np.maximum(np.maximum(shell(eyes(P), -0.0014, 0.0007), r - mf(0.0079, 0.0097)), np.maximum(-glint, P[1] - HEAD.y + 0.055))


def iris_mask(P):
    """1 = รูม่านตาและขอบม่านตา"""
    r, _ = iris_uv(P)
    R = mf(0.0079, 0.0097)
    lid = 0.9 * smoothstep(-0.0015, 0.0055, P[2] - HEAD.z)  # เงาเปลือกตาบนบนม่านตา
    return np.maximum(np.maximum(smoothstep(0.56 * R, 0.46 * R, r), 0.8 * smoothstep(0.76 * R, 0.95 * R, r)), lid)


def lips(P):
    """ริมฝีปาก: (ความนูนจากผิวหน้า, พื้นที่สีปาก 0..1) — ขอบบนหยักคิวปิด ร่องปากลึก มุมปากยกนิดๆ"""
    A, _ = head_local(P)
    x, y, z = A
    w, mid, up, low = mf((0.0308, -0.0765, 0.0058, 0.0108), (0.0285, -0.0752, 0.0074, 0.0128))
    t = np.clip(x / w, 0, 1)
    v = z - mid - mf(0.0012, 0.0018) * t**2 + 0.0008 * np.exp(-((x / 0.005) ** 2))
    hu = up * (1 - t**1.7) * (1 - 0.2 * np.exp(-((x / 0.0032) ** 2))) + 0.0004
    hl = low * (1 - t**2.4) + 0.0004
    p = np.where(v > 0, v / hu, -v / hl)  # 0 = ร่องปาก, 1 = ขอบปาก
    front = (y < -0.03) * smoothstep(1.12, 0.92, x / w)
    full = np.clip(1 - (2 * np.clip(p, 0, 1) - 1) ** 2, 0, 1) ** 0.65 * (1 - 0.75 * t**2)
    bulge = full * np.where(v > 0, mf(0.0036, 0.004), mf(0.0046, 0.0052))
    seam = mf(0.0022, 0.0024) * np.exp(-((v / 0.0011) ** 2)) * (1 - 0.5 * t**4)
    return (bulge - seam) * front, smoothstep(1.08, 0.9, p) * front


def brow_base(P):
    """หัว + สันคิ้ว เบ้าตา เปลือกตา — ผิวที่คิ้วและขนตาเกาะ"""
    A, _ = head_local(P)
    d = skull(P)
    if SEX == "m":
        d = smin(d, cap(A, (0.014, -0.0785, 0.0165), (0.05, -0.066, 0.0185), 0.0075, 0.0045), 0.02)
    d = smax(d, -ell(A, (0.034, mf(-0.0965, -0.0975), -0.001), (0.022, 0.019, 0.0125)), 0.012)
    d = smin(d, eyes(P, 0.0022), 0.007)
    _, u, top = eye_open(P)
    fold = mf(0.0046, 0.0062) * (1 - 0.35 * np.clip(np.abs(u), 0, 1) ** 2)  # ชั้นตา: รอยพับเหนือขอบตา เปลือกตาใต้รอยนูนรับ
    on = smoothstep(1.2, 0.85, np.abs(u)) * (A[1] < -0.03)
    crease = 0.0016 * np.exp(-(((top - fold) / 0.0011) ** 2)) - 0.0007 * np.exp(-(((top - 0.45 * fold) / 0.0018) ** 2))
    return d + crease * on


def head(P):
    A, Q = head_local(P)
    ax, y, z = A
    d = brow_base(P)
    # จมูก: สันตรง ปลายมน ปีกได้รูป
    d = smin(
        d,
        path(
            Q,
            mf([(0, -0.0815, 0.006), (0, -0.0915, -0.02), (0, -0.0975, -0.041)], [(0, -0.0785, 0.003), (0, -0.0875, -0.022), (0, -0.0955, -0.0435)]),
            mf([0.0068, 0.0072, 0.0085], [0.005, 0.0052, 0.0068]),
        ),
        mf(0.013, 0.012),
    )
    d = smin(d, ell(Q, (0, mf(-0.0985, -0.0958), mf(-0.0438, -0.0462)), mf((0.0112, 0.0092, 0.0094), (0.0092, 0.008, 0.008))), 0.008)
    d = smin(d, ell(A, mf((0.0145, -0.0885, -0.0462), (0.0128, -0.0865, -0.0485)), mf((0.0078, 0.0098, 0.0076), (0.007, 0.0088, 0.0068))), 0.0095)
    d = smax(d, -ell(A, mf((0.0088, -0.0945, -0.0545), (0.0076, -0.092, -0.0552)), mf((0.0044, 0.0058, 0.0026), (0.0032, 0.0048, 0.002))), 0.002)
    d = smax(d, -cap(Q, (0, mf(-0.0935, -0.091), mf(-0.0595, -0.0595)), (0, mf(-0.0935, -0.091), mf(-0.0695, -0.0665)), 0.0024, 0.0032), 0.004)  # ร่องเหนือปาก
    d = d - lips(P)[0]

    def bump(cx, cz, rx, rz):
        return np.exp(-(((ax - cx) / rx) ** 2) - ((z - cz) / rz) ** 2) * smoothstep(0.02, -0.03, y)

    if SEX == "m":  # โหนกแก้มสูง แก้มตอบเล็กน้อย คางและแนวกรามชัด
        d = d - 0.002 * bump(0.052, -0.027, 0.017, 0.011) + 0.0026 * bump(0.049, -0.064, 0.014, 0.022) - 0.0014 * bump(0.0, -0.11, 0.026, 0.012)
    else:
        d = d - 0.0016 * bump(0.046, -0.03, 0.017, 0.012) + 0.0012 * bump(0.047, -0.064, 0.012, 0.016) - 0.0016 * bump(0.0, -0.109, 0.014, 0.008)
    d = smax(d, -np.maximum(eye_open(P)[0], y + 0.045), 0.0012)
    # หู: เอนไปหลัง กางออก มีขอบใบหู แอ่ง และติ่ง (ตำแหน่งวัดจากภาพด้านข้าง)
    t = y - 0.0315 - 0.24 * (z + 0.015)
    E = (ax - 0.0785 - 0.38 * np.clip(t, -0.02, 0.022), t, z + 0.015)
    shape = ell(E, (0, 0.0005 + 0.1 * (z + 0.015), 0), (0.0075, 0.018, 0.0325))
    ear = smax(shape, -ell(E, (0.0085, 0.001, 0.006), (0.0068, 0.0125, 0.022)), 0.003)
    ear = smin(ear, cap(E, (0.0015, 0.006, -0.012), (0.002, 0.0085, 0.013), 0.0026, 0.002), 0.004)  # สันในใบหู
    ear = smax(ear, -ell(E, (0.004, -0.005, -0.006), (0.0075, 0.0055, 0.008)), 0.003)
    ear = smin(ear, ell(E, (0.0015, -0.0125, -0.005), (0.0035, 0.0035, 0.006)), 0.004)  # ติ่งหน้ารูหู
    return smin(d, ear, 0.007)


def face_uv(P):
    """พิกัดฉายภาพอ้างอิง (face_tex.py) ลงบนหน้าและลูกตา · จุดเทียบ: ม่านตา ฐานจมูก ร่องปาก ปลายคาง วัดจากภาพ 2048 px"""
    A, Q = head_local(P)
    x, y, z = Q
    zs = mf([-0.1235, -0.0765, -0.0545, 0.0, 0.06], [-0.1205, -0.0752, -0.0552, 0.0, 0.06])
    u0, s, front, (ue, side, sc, th) = mf(
        (1024.5, 4620, [1595, 1369, 1255, 1005, 728], (702, [1580, 1362, 1243, 1003, 726], 4680, 64.7)),
        (1026.0, 4480, [1417, 1216, 1109, 857, 588], (661, [1403, 1213, 1100, 866, 597], 4600, 70.5)),
    )

    def row(px):
        low, high = (px[1] - px[0]) / (zs[1] - zs[0]), (px[4] - px[3]) / zs[4]
        v = np.interp(z, zs, px)
        return np.where(z < zs[0], px[0] + low * (z - zs[0]), np.where(z > zs[4], px[4] + high * (z - zs[4]), v))

    c, n = math.cos(math.radians(th)), math.sin(math.radians(th))
    e = 0.0015
    g = [skull(tuple(p + e * (i == k) for k, p in enumerate(P))) - skull(tuple(p - e * (i == k) for k, p in enumerate(P))) for i in range(3)]
    size = np.maximum(S.length(*g), 1e-6)
    nx, ny = np.abs(g[0]) / size, g[1] / size
    w = smoothstep(-0.08, 0.3, (nx * n - ny * c) + ny) * smoothstep(0.034, 0.05, A[0])
    w = np.maximum(w, smoothstep(-0.035, -0.02, y))
    w = w * smoothstep(1.0, 1.35, S.length((A[0] - 0.038) / 0.02, (z - 0.004) / 0.021))  # ตาและคิ้วใช้ภาพหน้าตรงเท่านั้น
    uf, us = u0 + s * x, ue + sc * ((A[0] - eye_at()[0]) * c + (y + 0.0725) * n)
    ear = mf(1170, 1120)
    us = np.where((A[0] > 0.0765) & (us > ear), ear + (us - ear) * 0.78, us)  # ขอบหลังใบหูไม่ให้ติดสีผม
    one = np.zeros_like(uf)
    return {"proj_front": np.stack((uf / 2048, 1 - row(front) / 2048, one), -1), "proj_side": np.stack((us / 2048, 1 - row(side) / 2048, w), -1)}


def brow_line():
    """แนวคิ้ว (x, 0, z) และครึ่งความหนา"""
    return mf(
        ([(0.0128, 0, 0.0128), (0.0245, 0, 0.0162), (0.04, 0, 0.0205), (0.0545, 0, 0.0218), (0.0665, 0, 0.0148)], [0.0042, 0.0054, 0.0055, 0.0042, 0.0008]),
        ([(0.0148, 0, 0.0204), (0.0255, 0, 0.0232), (0.039, 0, 0.0268), (0.0525, 0, 0.027), (0.0655, 0, 0.0188)], [0.0036, 0.0043, 0.0045, 0.0034, 0.0007]),
    )


def brows(P):
    """คิ้วหนาเรียบ + เส้นขนตาบน วางแนบผิวหน้า"""
    A, _ = head_local(P)
    flat = (A[0], np.zeros_like(A[0]), A[2])
    pts, radii = S.curve(*brow_line())
    base = brow_base(P)
    brow = smax(shell(base, -0.002, 0.0007), path(flat, pts, radii) + 0.0008 + 0.00015 * np.sin(A[0] * 1500 - A[2] * 1900), 0.0008)
    _, u, top = eye_open(P)
    thick, wing = mf(0.001, 0.0017) * (0.45 + 0.55 * smoothstep(-1, 0.7, u)), mf(1.03, 1.17)
    lash = np.maximum(np.abs(top - 0.4 * thick - mf(0, 0.012) * np.clip(u - 0.95, 0, 1)) - thick * smoothstep(wing + 0.02, 0.85, u), np.maximum(-1.02 - u, u - wing) * 0.015)
    lash = np.maximum(lash, shell(np.minimum(eyes(P), base), -0.001, mf(0.0026, 0.0034)))
    return np.maximum(np.minimum(brow, lash), P[1] - HEAD.y + 0.045)


def face_paint(P):
    """สีผิวหลายโทนบนหน้า: แก้ม/ปลายจมูก/หูแดงกว่า เบ้าตาและใต้คางเข้มกว่า หน้าผากสว่าง ริมฝีปากไล่สี → RGB (sRGB)"""
    A, _ = head_local(P)
    x, y, z = A

    def spot(c, rx, rz):
        return np.exp(-(((x - c[0]) / rx) ** 2) - ((z - c[1]) / rz) ** 2) * (y < -0.02)

    col = np.stack([np.full(np.shape(x), c, np.float32) for c in (0.655, 0.425, 0.285)], axis=-1)

    def mix(c, k):
        nonlocal col
        k = np.broadcast_to(np.clip(k, 0, 1), np.shape(x))[..., None]
        col = col * (1 - k) + np.array(c, np.float32) * k

    mix((0.71, 0.475, 0.325), 0.6 * spot((0.0, 0.034), 0.05, 0.02))  # หน้าผาก
    mix((0.665, 0.335, 0.22), mf(0.35, 0.5) * spot((0.05, -0.038), 0.021, 0.018))  # แก้ม
    mix((0.68, 0.36, 0.25), 0.65 * spot((0.0, -0.047), 0.02, 0.013))  # จมูก
    mix((0.63, 0.33, 0.23), 0.6 * smoothstep(0.07, 0.082, x))  # หู
    mix((0.47, 0.27, 0.175), 0.55 * spot((0.034, 0.002), 0.026, 0.0125))  # เบ้าตา
    if SEX == "m":
        mix((0.53, 0.345, 0.245), 0.4 * smoothstep(-0.055, -0.085, z) * (y < 0.02))  # เงาหนวดเคราจางๆ
    _, u, top = eye_open(P)
    fold = mf(0.0046, 0.0062) * (1 - 0.35 * np.clip(np.abs(u), 0, 1) ** 2)
    near = smoothstep(1.2, 0.9, np.abs(u)) * (y < -0.03)
    mix((0.36, 0.19, 0.125), near * 0.75 * np.exp(-(((top - fold) / 0.0011) ** 2)))  # รอยชั้นตา
    mix((0.22, 0.11, 0.08), near * 0.8 * smoothstep(0.0016, 0.0002, np.abs(eye_open(P)[0])))  # ขอบตา
    _, lip = lips(P)
    mix(mf((0.6, 0.335, 0.26), (0.62, 0.315, 0.26)), lip * mf(0.85, 0.95))
    w, mid = mf((0.0308, -0.0765), (0.0285, -0.0752))
    v = z - mid - mf(0.0012, 0.0018) * np.clip(x / w, 0, 1) ** 2 + 0.0008 * np.exp(-((x / 0.005) ** 2))
    mix((0.45, 0.2, 0.165), 0.4 * lip * (v > 0))  # ปากบนเข้มกว่า
    mix((0.2, 0.06, 0.05), 0.85 * np.exp(-((v / 0.0009) ** 2)) * smoothstep(1.1, 0.9, x / w) * (y < -0.03))  # ร่องปาก
    mix((0.25, 0.12, 0.085), 0.7 * smoothstep(1.25, 0.8, S.length((x - mf(0.0078, 0.0064)) / 0.0046, (z - mf(-0.0545, -0.0552)) / 0.0026)) * (y < -0.085))  # รูจมูก
    return col


def eyes_mask(P):
    """ตาขาวอมชมพูเข้มขึ้นใกล้เปลือกตาและหัวตา"""
    d, u, top = eye_open(P)
    return np.maximum(smoothstep(-0.0035, 0.0002, d) * 0.55, 0.9 * smoothstep(-0.0058, -0.0008, top)) + 0.6 * smoothstep(-0.7, -1.0, u)


def on_head(phi, z, off):
    """จุดบนหัวจากมุมรอบหัว (0 = หน้า, + = ซ้ายของตัวละคร) สูง z ลอยจากผิวผม off"""
    k = math.sqrt(max(1 - (max(z - 0.034, 0) / (0.104 + off)) ** 2, 0))
    return Vector((math.sin(phi) * (0.079 + off) * k, 0.021 - math.cos(phi) * (0.105 + off) * k, z))


def lock(P, pts, width, thick):
    """ปอยผมแบนปลายเรียวแนบหัว มีร่องเส้นผมวิ่งตามปอย · pts = [(มุม, สูง, ลอย), …] ในแกนหัว"""
    c, _ = S.curve([on_head(*q) for q in pts], [0.01] * len(pts), 4)
    full, pad = np.broadcast_arrays(*P), width + 0.006
    near = np.logical_and.reduce([(p > min(q[i] for q in c) - pad) & (p < max(q[i] for q in c) + pad) for i, p in enumerate(full)])
    far = np.full(full[0].shape, 0.006, np.float32)  # นอกกรอบปอย: ไกลเกินช่วงที่มีผลกับผิว ไม่ต้องคำนวณ
    if not near.any():
        return far
    P = [p[near] for p in full]
    c, out = [Vector(q) for q in c], None
    n = len(c) - 1
    for i, (a, b) in enumerate(pairwise(c)):
        t = b - a
        m = (a + b) / 2
        side = t.cross(Vector((m.x, m.y - 0.02, 0.35 * (m.z - 0.032)))).normalized()
        nor, along = side.cross(t).normalized(), t.normalized()
        q = [p - k for p, k in zip(P, a)]
        h = np.clip((q[0] * t.x + q[1] * t.y + q[2] * t.z) / t.length_squared, 0, 1)
        q = [e - h * k for e, k in zip(q, t)]
        g = np.sqrt(np.clip(1.02 - (i + h) / n, 0, 1))
        w, k = width * g + 0.0006, thick * g + 0.0004
        u, v, s = [q[0] * r.x + q[1] * r.y + q[2] * r.z for r in (side, nor, along)]
        d = (S.length(u / w, v / k, s / k) - 1 - 0.12 * np.cos(u / w * 9)) * k
        out = d if out is None else np.minimum(out, d)
    far[near] = np.minimum(out, 0.006)
    return far


BRAID = [(0.08, -0.018, 0.045), (0.0865, -0.012, 0.0), (0.085, -0.011, -0.045), (0.081, -0.012, -0.082)]  # แนวเปียข้างแก้มหญิง


def braid(P):
    """เปียสามปอยไขว้ + ปลายผมใต้ที่รัด"""
    A, _ = head_local(P)
    z = A[2]
    zs, xs, ys = zip(*[(q[2], q[0], q[1]) for q in reversed(S.curve(BRAID, [1] * 4, 6)[0])])
    cx, cy = np.interp(z, zs, xs).astype(np.float32), np.interp(z, zs, ys).astype(np.float32)
    d = None
    for k in range(3):
        t = z * 2 * math.pi / 0.034 + k * 2 * math.pi / 3
        e = S.length(A[0] - cx - 0.004 * np.sin(t), A[1] - cy - 0.0028 * np.sin(2 * t)) - 0.0036
        d = e if d is None else smin(d, e, 0.0008)
    d = np.maximum(d * 0.7, np.maximum(-0.08 - z, z + 0.002))
    return smin(d, ell(A, (0.0805, -0.0125, -0.097), (0.0055, 0.0055, 0.02)) + 0.0006 * np.sin(A[0] * 2400), 0.001)


HAIR_M = [
    ([(0.12, 0.112, -0.004), (0.3, 0.098, 0.005), (0.52, 0.068, 0.0105), (0.74, 0.03, 0.007), (0.9, -0.012, 0.002)], 0.0021, 0.0015),
    ([(0.24, 0.112, -0.004), (0.4, 0.096, 0.004), (0.6, 0.068, 0.0105), (0.8, 0.034, 0.007), (0.98, 0.002, 0.003)], 0.0014, 0.0011),
    ([(-0.12, 0.112, -0.004), (-0.28, 0.098, 0.005), (-0.5, 0.068, 0.0105), (-0.72, 0.03, 0.007), (-0.92, -0.016, 0.002)], 0.0022, 0.0016),
    ([(-0.24, 0.112, -0.004), (-0.36, 0.096, 0.004), (-0.44, 0.068, 0.0105), (-0.56, 0.042, 0.007), (-0.66, 0.024, 0.002)], 0.0012, 0.001),
]
HAIR_M += [([(s * 1.16, 0.045, 0.0), (s * 1.2, 0.01, 0.0), (s * 1.2, -0.034, -0.003)], 0.0095, 0.004) for s in (1, -1)]
HAIR_F = [([(s * 0.92, 0.058, -0.002), (s * 1.08, 0.036, 0.002), (s * 1.24, 0.014, 0.005), (s * 1.3, -0.004, 0.006)], 0.0085, 0.0055) for s in (1, -1)]  # ผมข้างหน้ารวบลงเปีย
HAIR_F += [([(s * 1.02, 0.06, -0.003), (s * 1.1, 0.03, -0.001), (s * 1.18, -0.004, 0.0)], 0.014, 0.004) for s in (1, -1)]


KNOT = ((0, 0.06, 0.1545), (0.0345, 0.034, 0.0265))  # จุกชาย: กลาง, รัศมี


def hair_cap(Q):
    """ก้อนผมเรียบในแกนหัว — ฐานให้เส้นผมของ hair.py เกาะ"""
    top = ell(Q, (0, mf(0.004, 0.004), mf(0.088, 0.09)), mf((0.076, 0.078, 0.036), (0.079, 0.077, 0.042)))
    return smin(ell(Q, (0, 0.021, 0.034), (0.083, 0.105, 0.103)), top, mf(0.015, 0.014))


def hairline(y):
    """ความสูงของไรผมตามแนวหน้า-หลัง"""
    return np.interp(
        y,
        [-0.09, -0.06, -0.036, -0.013, 0.006, 0.036, 0.06, 0.09],
        mf([0.066, 0.058, 0.032, -0.026, 0.006, 0.02, -0.036, -0.058], [0.07, 0.06, 0.034, 0.004, 0.01, 0.02, -0.036, -0.06]),
    ).astype(np.float32)


def hair(P, under=False):
    """under = ผมใต้หมวก (ปั้นร่องเส้นผมในตัว ไม่มีส่วนเหนือขอบหมวก) · ปกติ = ก้อนฐานใต้เส้นผมจริงของ hair.py"""
    x, y, z = Q = head_local(P)[1]
    d = hair_cap(Q)
    if under:
        a = mf(np.arctan2(x, y - 0.05), np.arctan2(x, z + 0.03) * 1.4)  # แนวเส้น: ชายรวบขึ้นจุก หญิงหวีไปหามวย
        warp = 0.35 * np.sin(a * 7 + z * 30) + 0.2 * np.sin(a * 17 - y * 40)
        d = d + 0.0007 * np.sin(a * 23 + 3 * warp) + 0.0006 * np.sin(a * 61 + 6 * warp) + 0.0006 * np.sin(a * 137 + 9 * warp)
        d = smax(d, (hairline(y) - z) * 0.7, 0.008)
        for pts, width, thick in mf(HAIR_M, HAIR_F):
            d = smin(d, lock(Q, pts, width, thick), 0.001)
        d = smax(d, z - 0.05, 0.004)
        return d if SEX == "m" else np.minimum(d, np.maximum(braid(P), z - 0.045))
    d = smax(d + 0.0006, (hairline(y) + 0.003 - z) * 0.7, 0.006)
    if SEX == "m":
        c, rad = KNOT
        return smin(d, ell(Q, c, [0.86 * k for k in rad]), 0.01)
    return np.minimum(smin(d, ell(Q, (0, 0.134, -0.021), (0.037, 0.027, 0.037)), 0.012), braid(P) + 0.0008)


# ---------- ผ้าพื้น (ใส่ตลอด แม้ไม่มีของสวม) ----------
def tail_axis(z, s):
    """ชายผ้าคาดผูกโบ: กางเฉียงออกจากปม → (ระยะทาง 0..1, กลางผ้า x)"""
    t = np.clip((0.032 - z) / mf(0.125, 0.155), 0, 1)
    return t, s * (0.008 + mf(0.082, 0.07) * t ** (0.85 if s > 0 else 0.95)) + 0.004 * np.sin(z * 45 + s)


def headband(P):
    """ผ้าประเจียด: คาดหน้าผาก ผูกปมหลัง ปล่อยชายสองเส้นกางออก"""
    x, y, z = Q = [p - c for p, c in zip(P, HEAD)]
    d = ell(Q, (0, 0.021, 0.034), (0.085, 0.107, 0.104))
    h = z - 0.052 + 0.16 * (y - 0.02)
    back = smoothstep(0.045, 0.012, np.abs(x)) * (y > 0.06)  # ผ้ารวบแคบเข้าหาปม
    out = smax(shell(d, -0.002, 0.0055 + 0.0012 * back * np.sin(h * 900)), np.abs(h) - 0.0145 + 0.005 * back, 0.002)
    c = (0, mf(0.1335, 0.137), mf(0.035, 0.038))
    knot = ell(Q, c, (0.0135, 0.0125, 0.0135)) + 0.0011 * np.sin(x * 420 + (z - 0.035) * 520)
    for s in (1, -1):  # ผ้าไขว้พันรอบปม
        knot = smin(knot, cap(Q, (s * 0.021, c[1] - 0.0075, c[2] + 0.0025), (s * 0.004, c[1] + 0.0055, c[2] - 0.004), 0.0062, 0.0075), 0.003)
    out = smin(out, knot, 0.004)
    for s in (1, -1):
        t, cx = tail_axis(z, s)
        lean = math.cos(math.atan(mf(0.6, 0.45)))
        end = mf(-0.093, -0.123) + s * 0.25 * (x - cx) - z
        tail = np.maximum(np.abs(y - 0.139 - 0.014 * np.sin(t * 2.2) - 0.0025 * np.sin(t * 9 + s)) - 0.0017, np.maximum((np.abs(x - cx) - 0.0095 - 0.0045 * t) * lean, np.maximum(z - 0.036, end)))
        out = np.minimum(out, tail * 0.85)
    if SEX == "m":
        return out
    return np.minimum(out, ell((np.abs(x), y, z), (0.081, -0.012, -0.0825), (0.0068, 0.0068, 0.0036)))  # ที่รัดปลายเปีย


def knot_cord(P):
    """เชือกสีน้ำตาลพันโคนจุกสามรอบ"""
    x, y, z = [p - c for p, c in zip(P, HEAD)]
    y = y - 0.054
    h = z - 0.1345 + 0.22 * y
    return np.minimum.reduce([S.torus(S.length(x, y), h - k * 0.0042, 0.0262 - 0.0009 * k, 0.0026) for k in (-1, 0, 1)])


def headband_mask(P):
    """ลายทอ: ชาย = ข้าวหลามตัดต่อกันเป็นแถว หญิง = ข้าวหลามตัดแยกดอก ขอบเดินเส้นประ"""
    x, y, z = [p - c for p, c in zip(P, HEAD)]

    def weave(u, h, half):
        c, q = np.abs(S.cell(u, 1)), np.abs(h) / half  # c: 0 = กลางดอก 0.5 = รอยต่อ
        size, line = mf((0.66, 0.13), (0.56, 0.13))
        ring = np.abs(c / mf(0.5, 0.36) + q / size - 1) / line
        dot = (c / 0.12 + q / 0.15) if SEX == "m" else ring
        edge = np.maximum(np.abs(q - 0.8) / 0.055, np.where(S.cell(u, 6) > 0.3, 3, 0))
        return smoothstep(1.25, 0.8, np.minimum(np.minimum(ring, dot), edge))

    h, a = z - 0.052 + 0.16 * (y - 0.02), np.arctan2(x, -(y - 0.02)) / (2 * math.pi)
    band = weave(a * mf(30, 24) + 0.5, h, 0.0145) * (y < 0.112)
    out = np.where(np.abs(h) < 0.016, band, 0)
    for s in (1, -1):
        t, cx = tail_axis(z, s)
        out = np.where((y > 0.13) & (z < 0.02) & (x * s > 0), weave(t * mf(7, 8), x - cx, 0.0095 + 0.0045 * t), out)
    return out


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
    "aim": (0, -1, 0), "pull": -BRACE, "hold": 0, "draw": 0, "arrow": 0,  # ธนู: ทิศยิง ระยะสาย มือซ้ายจับคันตั้ง มือขวาอยู่ที่สาย มีลูกศร
    "cant": (-8, 10, 0), "drop": 0,  # ธนูตอนไม่ได้ยิง: เอียงในมือให้พ้นหัวกับขา (แกนสุดท้าย = หมุนรอบคัน), หลุดมือไปวางข้างตัว
}  # fmt: skip


def mix(a, b, k):
    out = {}
    for n, x in a.items():
        y = b.get(n, x)
        out[n] = tuple(p + (q - p) * k for p, q in zip(x, y)) if isinstance(x, tuple) else x + (y - x) * k
    return out


def hold_bow(po, p):
    """มือซ้ายหันคันธนูไปทางเป้า สายกับลูกศรตามมือขวา คันงอตามระยะน้าว"""
    up, f = Vector((0, 0, 1)), Vector(p["aim"]).normalized()
    left = up.cross(f)
    if p["hold"]:
        rest = po.parent("hand.L").to_quaternion()
        po.aim("hand.L", f * math.cos(BOW_TURN) - left * math.sin(BOW_TURN), up, ARM_DIR, FWD)
        po.G["hand.L"] = rest.slerp(po.G["hand.L"].to_quaternion(), p["hold"]).to_matrix()
    grip = po.at("hand.L", ARM.world(*GRIP))
    return grip - f * (p["pull"] + GRIP[2] - WRIST_AT) + left * GRIP[0]  # ข้อมือขวาที่กำสายพอดี


DROP_AT, DROP_ALONG = Vector((0.8, -0.12, 0.035)), Vector((-0.12, 1, 0))


def bend_bow(po, p):
    side_axis = ARM.u * math.cos(BOW_TURN) - ARM.w * math.sin(BOW_TURN)
    tilt = (
        Matrix.Rotation(math.radians(p["cant"][1] * (1 - p["hold"])), 3, "Y")
        @ Matrix.Rotation(math.radians(p["cant"][0] * (1 - p["hold"])), 3, "X")
        @ Matrix.Rotation(math.radians(p["cant"][2] * (1 - p["hold"])), 3, "Z")
    )
    po.G["bow"] = tilt @ po.parent("bow")
    po.move["bow"] = Vector()  # คีย์ทุกท่า ไม่งั้นค่าจากท่าอื่นค้าง
    if p["drop"]:
        flat = S.basis(DROP_ALONG, (0, 0, 1)) @ S.basis(FWD, side_axis).transposed()
        po.G["bow"] = po.G["bow"].to_quaternion().slerp(flat.to_quaternion(), p["drop"]).to_matrix()
        po.move["bow"] = (DROP_AT - po.head("bow")) * p["drop"]
    r = Vector(ARM.world(*GRIP))
    r.x = -r.x
    rest = Vector(BONES["nock"][0])
    po.move["nock"] = (po.at("hand.R", r) - po.at("bow", rest)) * p["draw"]
    po.size["arrow"] = 1.0 if p["arrow"] > 0.5 else 0.001
    flex = math.radians(14) * max(0, (p["pull"] + BRACE) / 0.45) * p["draw"]
    for n, k in (("bow_top", 1), ("bow_low", -1)):
        po.G[n] = po.parent(n) @ Matrix.Rotation(k * flex, 3, side_axis)
        tip = BONES[n.replace("bow", "tip")][0]
        po.move[n.replace("bow", "tip")] = po.at(n, tip) - po.at("bow", tip)


def apply(po, p):
    po.begin()
    po.offset = Vector(p["off"])
    for b in ("hips", "spine", "chest", "neck", "head"):
        po.turn(b, *p[b])
    a_l, a_r = ARM_DIR, Vector((-ARM_DIR.x, 0, ARM_DIR.z))
    fore = WRIST_AT - ELBOW_AT
    for s, a, wr, pole in ((".L", a_l, p["hl"], p["el"]), (".R", a_r, p["hr"], p["er"])):
        if s == ".R" and p["draw"]:
            wr = Vector(wr).lerp(hold_bow(po, p), p["draw"])
        up, lo = S.two_bone(po.head("upper_arm" + s), wr, ELBOW_AT, fore, pole)
        po.aim("upper_arm" + s, up, pole, a, BACK)
        if s == ".L":
            po.aim("forearm.L", lo, p["shield"], a, ARM.u)
            hold_bow(po, p)
        else:
            blade_dir = Vector(p["blade"]).normalized()
            po.aim("forearm.R", lo, blade_dir, a, FWD)
            po.aim("hand.R", blade_dir, lo, FWD, a)
            bend_bow(po, p)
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
        hl=(0.33, -0.2 + 0.1 * sw, 1.13), shield=(0.8, -0.6, 0.05), cant=(25, 20, -60),  # ธนู: หันสายออกนอกตัว
       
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


def keyed(t, keys):
    x = t * 8
    for (a, p), (b, q) in pairwise(keys):
        if x <= b:
            k = (x - a) / (b - a)
            return mix(p, q, k * k * (3 - 2 * k))
    return GUARD


def pose_atk(t):
    return keyed(t, [(0, GUARD), (3, WIND), (4, SWING), (5, STRIKE), (6, FOLLOW), (8, GUARD)])


# ยิงธนู: 1 = มือถึงสาย, 3–4 = น้าวสุด, 5 = ปล่อย
NOCK = dict(GUARD, off=(0.02, 0, -0.05), hips=(1, 0, -32), spine=(0, 0, -10), chest=(0, 0, -14), neck=(2, 0, 20), head=(4, 0, 28), hl=(0.08, -0.58, 1.3), el=(0.8, 0.1, -0.5), shield=(1, 0, 0),
            hr=(-0.2, -0.3, 1.28), er=(-0.9, 0.2, 0.1), blade=(0, 0, 1), fl=(0.13, -0.22, 0.095), fr=(-0.16, 0.2, 0.095), pl=(0, 0, 4), pr=(0, 0, -60), hold=1, draw=1, arrow=1, pull=0.17)  # fmt: skip
DRAW = dict(
    NOCK, off=(0.05, 0.01, -0.06), hips=(0, 0, -40), spine=(0, 0, -14), chest=(-3, 0, -18), neck=(2, 0, 26), head=(2, 0, 38), hl=(-0.03, -0.66, 1.47), er=(-0.6, 0.7, 0.15), pull=0.6, cape=(0, 4, 6)
)
HOLD = dict(DRAW, off=(0.05, 0.015, -0.065), pull=0.625)
LOOSE = dict(DRAW, off=(0.05, 0.03, -0.055), chest=(-5, 0, -22), hr=(-0.36, 0.16, 1.5), blade=(-0.25, 0.1, 0.95), draw=0, arrow=0, pull=-BRACE, cape=(4, 8, 10), front=(-8, 6), plume=-10)
LOWER = dict(LOOSE, off=(0.04, 0.02, -0.055), hl=(0.03, -0.62, 1.4), hr=(-0.4, 0.08, 1.36), blade=(-0.4, -0.1, 0.9), chest=(-2, 0, -16), cape=(3, 5, 12), front=(-4, 4), plume=4)
# ร่ายคทา: 3 = ชูสุด, 5 = ยื่นหัวคทาออกไป มือซ้ายแผ่ตาม
RAISE = dict(GUARD, off=(-0.01, 0.04, -0.045), hips=(-3, 0, -20), spine=(-4, 0, -8), chest=(-8, 0, -12), neck=(2, 0, 14), head=(0, 0, 18), hr=(-0.34, -0.1, 1.66), er=(-0.85, 0.45, -0.2), blade=(-0.08, 0.16, 0.98),
             hl=(0.26, -0.4, 1.26), fl=(0.14, -0.18, 0.095), fr=(-0.18, 0.2, 0.095), cape=(0, 4, 8), front=(-2, 4), plume=6)  # fmt: skip
SWEEP = dict(RAISE, off=(0.01, -0.05, -0.07), hips=(4, 0, -6), spine=(3, 0, 0), chest=(2, 0, -2), neck=(0, 0, 4), head=(0, 0, 4), hr=(-0.3, -0.42, 1.52), blade=(-0.06, -0.36, 0.93), hl=(0.32, -0.36, 1.26),
             fl=(0.14, -0.34, 0.12), fr=(-0.18, 0.2, 0.105), pl=(-10, 0, 6), pr=(10, 0, -28), cape=(3, 9, 12), front=(-14, 4), plume=-12)  # fmt: skip
CAST = dict(SWEEP, off=(0.02, -0.14, -0.11), hips=(9, 0, 10), spine=(6, 0, 8), chest=(6, 0, 10), neck=(-6, 0, -10), head=(-7, 0, -12), hr=(-0.14, -0.66, 1.36), er=(-0.85, 0.2, -0.45), blade=(0.03, -0.74, 0.67), hl=(0.4, -0.3, 1.34),
            fl=(0.14, -0.4, 0.095), fr=(-0.18, 0.22, 0.125), pl=(0, 0, 6), pr=(22, 0, -24), cape=(4, 12, 14), front=(-20, 8), plume=-20)  # fmt: skip
CALM = dict(CAST, off=(0.02, -0.12, -0.1), hr=(-0.18, -0.6, 1.3), blade=(0.0, -0.6, 0.78), cape=(0, 8, 18), front=(-12, 12), plume=6)


def pose_atk_bow(t):
    return keyed(t, [(0, GUARD), (1, NOCK), (3, DRAW), (4, HOLD), (5, LOOSE), (6, LOWER), (8, GUARD)])


def pose_atk_staff(t):
    return keyed(t, [(0, GUARD), (3, RAISE), (4, SWEEP), (5, CAST), (6, CALM), (8, GUARD)])


FALL = dict(GUARD, cant=(-30, 0, 0), off=(0, 0.02, -0.34), hips=(-14, 4, -10), spine=(16, 0, 0), chest=(16, 0, 0), neck=(16, 0, 6), head=(16, 0, 10), hr=(-0.46, -0.05, 0.62), blade=(-0.45, -0.8, -0.3), hl=(0.44, -0.1, 0.66), shield=(0.85, -0.3, 0.4),
            fl=(0.15, -0.2, 0.095), fr=(-0.17, 0.22, 0.12), pr=(35, 0, -20), cape=(-4, 6, 24), front=(-10, 20), plume=16)  # fmt: skip
DOWN = dict(GUARD, off=(0.0, -0.1, -0.8), hips=(-82, 0, -6), spine=(-2, 0, 0), chest=(0, 0, 4), neck=(4, 0, 10), head=(2, 0, 26), hr=(-0.62, 0.22, 0.13), er=(-0.8, -0.3, 0.2), blade=(-0.55, -0.82, -0.03), hl=(0.52, 0.12, 0.2), el=(0.7, 0, 0.6), shield=(0.25, -0.12, 0.96),
            fl=(0.2, -0.86, 0.1), fr=(-0.2, -0.72, 0.1), pl=(-62, 0, 24), pr=(-50, 0, -30), knee=(0, -0.35, 1), drop=1, cape=(0, 1, 1), front=(0, -4), plume=10)  # fmt: skip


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
        cant=(-16, 0, 0),
        cape=(12, 3, 6),
        front=(-10, 12),
        plume=-18,
    )
    return mix(GUARD, pain, k)


ANIMS = [("idle", 6, 5, pose_idle), ("walk", 8, 2, pose_walk), ("atk", 8, 2, pose_atk), ("die", 7, 3, pose_die), ("hit", 3, 2, pose_hit)]
EXTRA = [("atk_bow", 8, 2, pose_atk_bow), ("atk_staff", 8, 2, pose_atk_staff)]  # ใช้แทน atk เมื่อถืออาวุธนั้น
ATK_OF = {"bow": "atk_bow", "staff": "atk_staff"}


def animate(rig):
    """อบท่าเป็นแอ็กชันแยกชื่อ เฟรมที่ render_sprites.py ใช้ = 1, 1+ก้าว, 1+2×ก้าว, …"""
    po = S.Poser(rig, BONES)
    rig.animation_data_create()
    for name, n, step, fn in ANIMS + EXTRA:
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
    rig["himavanta_anims"] = json.dumps([[a, n, step] for a, n, step, _ in ANIMS + EXTRA])
    rig["himavanta_atk"] = json.dumps(ATK_OF)
