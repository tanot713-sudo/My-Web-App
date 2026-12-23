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
HEAD = Vector((0, -0.012, 1.692))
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
    global SEX, HEAD, SHOULDER, HIP, KNEE, ANKLE, ARM, THIGH, SHIN, THIGH_LEN, SHIN_LEN, BONES
    SEX = sex
    HEAD = Vector((0, -0.012, mf(1.692, 1.686)))
    SHOULDER = Vector((mf(0.208, 0.174), 0.012, mf(1.444, 1.434)))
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
            "tail": ((0, 0.108, HEAD.z + mf(0.055, 0.024)), (0, 0.14, 1.56), "head"),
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
        return smin(d, union(0.05, cap(P, (0, 0.022, 1.47), (0, 0.011, 1.615), 0.044, 0.0415), cap(ax, (0.02, 0.032, 1.532), (0.125, 0.028, 1.472), 0.022, 0.024)), 0.05)
    d = union(
        0.07,
        ell(P, (0, 0.014, 1.32), (0.16, 0.11, 0.195)),
        ell(P, (0, 0.01, 1.12), (0.134, 0.093, 0.15)),
        ell(P, (0, 0.014, 0.985), (0.16, 0.116, 0.11)),
        cap(ax, (0.03, 0.03, 1.478), (0.168, 0.018, 1.452), 0.044, 0.054),
        ell(ax, (0.105, 0.045, 1.32), (0.056, 0.06, 0.13)),
    )
    d = smin(d, ell(ax, (0.08, -0.066, 1.39), (0.086, 0.042, 0.058)), 0.045)
    d = smin(d, union(0.04, cap(P, (0, 0.036, 1.47), (0, 0.03, 1.62), 0.068, 0.0635), cap(ax, (0.034, 0.05, 1.592), (0.165, 0.032, 1.513), 0.036, 0.034)), 0.04)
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


def skin_tone():
    """สีผิวพื้น (sRGB) ใช้ร่วมกับวัสดุ skin ของ vanguard.py"""
    return mf((0.69, 0.448, 0.308), (0.725, 0.51, 0.385))


def eye_at():
    return (mf(0.0355, 0.0376), mf(-0.0525, -0.054), 0.0)


def skull(P):
    """หัวเปล่า: ซ้อนหน้าตัดตามความสูง (กว้างครึ่ง, แนวหน้ากลาง) แล้วตัดใต้กรามเฉียงจากคางไปหลังหู"""
    A, Q = head_local(P)
    x, y, z = Q
    table = mf(  # (สูง, กว้างครึ่ง, แนวหน้า) วัดจากภาพหน้าตรงและด้านข้างของเจ้าของ
        [
            (-0.137, 0.018, -0.068),
            (-0.12, 0.0275, -0.079),
            (-0.1125, 0.0345, -0.0835),
            (-0.104, 0.0408, -0.0855),
            (-0.0945, 0.0485, -0.0845),
            (-0.086, 0.0562, -0.085),
            (-0.067, 0.068, -0.087),
            (-0.049, 0.0718, -0.086),
            (-0.024, 0.0738, -0.0835),
            (0.0, 0.0745, -0.0825),
            (0.022, 0.0735, -0.0885),
            (0.045, 0.0705, -0.0875),
            (0.07, 0.066, -0.077),
        ],
        [
            (-0.13, 0.002, -0.064),
            (-0.1135, 0.0215, -0.0725),
            (-0.103, 0.0335, -0.0775),
            (-0.0905, 0.0475, -0.0805),
            (-0.078, 0.0595, -0.0822),
            (-0.065, 0.0678, -0.085),
            (-0.0525, 0.0722, -0.0855),
            (-0.04, 0.0745, -0.085),
            (-0.02, 0.0762, -0.0835),
            (0.0, 0.0765, -0.0828),
            (0.02, 0.0765, -0.0872),
            (0.045, 0.0765, -0.0885),
            (0.07, 0.072, -0.077),
        ],
    )
    c, _ = S.curve(table, [1] * len(table), 8)
    zs, ws, fs = zip(*c)
    w, f = np.interp(z, zs, ws).astype(np.float32), np.interp(z, zs, fs).astype(np.float32)
    n = mf(2.35, 2.45) - mf(0.52, 0.52) * smoothstep(-0.028, -0.064, z) + mf(0.8, 0.1) * smoothstep(-0.088, -0.115, z)  # ช่วงปากโค้งโอบไปข้างแก้ม
    rho = (np.abs(x / w) ** n + np.abs(y / np.where(y < 0, f, 0.075)) ** n) ** (1 / n)
    d = S.length(x, y) * (1 - 1 / np.maximum(rho, 0.02)) * 0.9
    d = smax(d, z - 0.055, 0.03)
    d = smin(d, ell(Q, (0, 0.016, 0.03), mf((0.0765, 0.094, 0.098), (0.0775, 0.094, 0.098))), mf(0.022, 0.012))
    under = mf(-0.1192 + 0.1 * (y + 0.078) + 0.6 * np.clip(A[0] - 0.026, 0, 0.04), -0.1185 + 0.18 * (y + 0.088))  # ใต้คาง: เกือบราบไปถึงมุมกราม
    back = mf(-0.088 + 2.2 * (y - 0.008), -0.086 + 1.5 * (y - 0.006))  # หลังมุมกราม: ชันขึ้นหาหู
    d = smax(d, (under - z) * 0.94, mf(0.0065, 0.014))
    d = smax(d, (back - z) * mf(0.414, 0.55), mf(0.008, 0.018))
    neck = cap(Q, (0, mf(0.026, 0.022), -0.03), (0, mf(0.036, 0.022), -0.1), mf(0.05, 0.038), mf(0.062, 0.039))  # ก้านคอในหัว ปิดช่องท้ายทอย
    d = smin(d, neck, 0.012)
    return smin(d, ell(A, mf((0.04, -0.0485, -0.029), (0.042, -0.0525, -0.036)), mf((0.019, 0.018, 0.014), (0.023, 0.0235, 0.022))), mf(0.024, 0.034))  # ชาย: โหนกแก้ม · หญิง: แก้มเต็ม


def lid():
    """รูปตา: (cos, sin ของมุมเฉียง, กว้างครึ่ง, เปิดบน, เปิดล่าง, รัศมีม่านตา, กลางตาห่างม่านตา x, z)"""
    return mf((0.979, 0.205, 0.0166, 0.0075, 0.0042, 0.0081, 0.0003, 0.0002), (0.974, 0.225, 0.0203, 0.0156, 0.0078, 0.0113, 0.0027, -0.0047))


def lid_edge(u, k):
    """ขอบเปลือกตาบน/ล่างตามแนวตา u (k = |u|)"""
    _, _, _, up, down, *_ = lid()
    return up * (1 - k**2.6) * (1 + 0.08 * np.clip(-u, -1, 1)), down * (1 - k**2.2)


def eye_open(P):
    """รูปตาบนหน้า หัวตาต่ำกว่าหางตา → (ระยะจากขอบตา, ตำแหน่งตามแนวตา -1..1, ระยะจากขอบบน)"""
    A, _ = head_local(P)
    c, s, w, *_, dx, dz = lid()
    x, z = A[0] - eye_at()[0] - dx, A[2] - dz
    u, v = (x * c + z * s) / w, z * c - x * s
    top, low = lid_edge(u, np.clip(np.abs(u), 0, 1))
    return np.maximum(np.maximum(v - top, -v - low), (np.abs(u) - 1) * 0.014), u, v - top


def eyes(P, r=0.0):
    return ell(head_local(P)[0], (eye_at()[0] - 0.0008, *eye_at()[1:]), [k + r for k in mf((0.0208, 0.0228, 0.0225), (0.0285, 0.0232, 0.026))])


def eye_paint(P):
    """ลูกตาทั้งลูกเป็นสีรายจุด: ตาขาว เงาเปลือกตา ม่านตาไล่สี ขอบม่านตา รูม่านตา จุดแสง — คมทุกมุมเพราะอยู่บนผิวจริง"""
    x, _, z = head_local(P)[1]
    R = lid()[5]
    u, v = (np.abs(x) - eye_at()[0]) * np.sign(x), z + 0.0004
    r, a = S.length(u, v) / R, np.arctan2(v, u)
    _, along, top = eye_open(P)
    col = np.stack([np.full(np.shape(x), c, np.float32) for c in mf((0.86, 0.835, 0.81), (0.95, 0.93, 0.905))], axis=-1)

    def mix(c, k):
        nonlocal col
        col = col * (1 - np.clip(k, 0, 1)[..., None]) + np.array(c, np.float32) * np.clip(k, 0, 1)[..., None]

    mix((0.86, 0.62, 0.54), 0.75 * smoothstep(-0.72, -1.0, along))  # หัวตา
    mix(mf((0.17, 0.068, 0.03), (0.3, 0.14, 0.06)), smoothstep(1.02, 0.96, r))
    fibre = 0.5 + 0.28 * np.sin(a * 23 + 1.3 * np.sin(a * 7)) + 0.22 * np.sin(a * 41 + 2)
    mix(mf((0.6, 0.27, 0.1), (0.72, 0.4, 0.18)), smoothstep(0.92, 0.5, r) * smoothstep(0.7, -0.75, v / R) * (0.55 + 0.45 * fibre))  # ครึ่งล่างรับแสง
    mix((0.07, 0.03, 0.02), 0.9 * smoothstep(0.82, 0.95, r) * smoothstep(1.04, 0.98, r))
    mix((0.02, 0.012, 0.01), smoothstep(0.54, 0.48, r))
    mix((0.12, 0.07, 0.06), mf(0.75, 0.55) * smoothstep(-0.0042, -0.0002, top))  # เงาเปลือกตาบน
    glint = np.minimum((S.length((u + 0.3 * R) * 0.85, v - 0.4 * R) - mf(0.15, 0.24) * R) / R, (S.length(u - 0.36 * R, v + 0.3 * R) - 0.055 * R) / R)
    mix((1.0, 1.0, 1.0), smoothstep(0.03, -0.03, glint))
    return col


def mouth():
    """(กว้างครึ่ง, สูงของร่องปาก, หนาบน, หนาล่าง)"""
    return mf((0.0318, -0.0724, 0.0084, 0.01), (0.0325, -0.0733, 0.0092, 0.012))


def seam_at(x, z):
    """ระยะเหนือร่องปาก: มุมปากยกเป็นรอยยิ้มบาง"""
    w, mid, _, _ = mouth()
    return z - mid - mf(0.005, 0.0085) * np.clip(x / w, 0, 1.12) ** mf(2.8, 2.4) + 0.0008 * np.exp(-((x / 0.005) ** 2))


def lips(P):
    """ริมฝีปาก: (ความนูนจากผิวหน้า, พื้นที่สีปาก 0..1) — ขอบบนหยักคิวปิด ร่องปากลึก มุมปากยกนิดๆ"""
    A, _ = head_local(P)
    x, y, z = A
    w, _, up, low = mouth()
    t = np.clip(x / w / mf(0.93, 0.95), 0, 1)
    v = seam_at(x, z)
    hu = up * (1 - t**2.2) * (1 - 0.2 * np.exp(-((x / 0.0032) ** 2))) + 0.0004
    hl = low * (1 - t ** mf(1.9, 2.7)) + 0.0004
    p = np.where(v > 0, v / hu, -v / hl)  # 0 = ร่องปาก, 1 = ขอบปาก
    front = (y < -0.03) * smoothstep(mf(1.0, 1.12), mf(0.86, 0.92), x / w)
    full = np.clip(1 - (2 * np.clip(p, 0, 1) - 1) ** 2, 0, 1) ** 0.65 * (1 - 0.75 * t**2)
    bulge = full * np.where(v > 0, mf(0.0024, 0.0027), mf(0.0034, 0.0038))
    if SEX == "m":
        bulge = bulge * smoothstep(1.0, 0.78, t)
    seam = mf(0.001, 0.0012) * np.exp(-((v / 0.001) ** 2)) * (1 - 0.5 * t**4)
    return (bulge - seam) * front, smoothstep(1.08, 0.9, p) * front


def lips_patch(P):
    """ริมฝีปากตาข่ายละเอียด นูนพ้นหน้านิดเดียว ขอบแผ่นตรงกับขอบสีปากจึงไม่เห็นรอยต่อ"""
    lip = lips(P)[1]
    return np.maximum(head(P) + 0.0003 - 0.0007 * smoothstep(0.1, 0.7, lip), (0.05 - lip) * 0.004)


def brow_base(P):
    """หัว + สันคิ้ว เบ้าตา เปลือกตา — ผิวที่คิ้วและขนตาเกาะ"""
    A, _ = head_local(P)
    d = skull(P)
    if SEX == "m":
        d = smin(d, cap(A, (0.013, -0.0815, 0.0145), (0.053, -0.066, 0.0215), 0.0065, 0.0045), 0.02)
    d = smax(d, -ell(A, (0.034, mf(-0.0945, -0.0945), -0.001), mf((0.0235, 0.021, 0.0135), (0.027, 0.021, 0.0185))), 0.013)
    if SEX == "m":
        d = smax(d, -ell(A, (0.0545, -0.0865, -0.0005), (0.0165, 0.0215, 0.0105)), 0.011)  # หางตาลึกไปข้างหลัง
    d = smin(d, eyes(P, 0.0012), mf(0.004, 0.005))
    _, u, top = eye_open(P)
    fold = mf(0.0031, 0.0066) * (1 - 0.35 * np.clip(np.abs(u), 0, 1) ** 2)  # ชั้นตา: รอยพับเหนือขอบตา เปลือกตาใต้รอยนูนรับ
    on = smoothstep(1.2, 0.85, np.abs(u)) * (A[1] < -0.03)
    crease = 0.0017 * np.exp(-(((top - fold) / 0.0017) ** 2)) - 0.0007 * np.exp(-(((top - 0.45 * fold) / 0.0018) ** 2))
    if SEX == "m":  # ชั้นตาคม · ขอบเปลือกตาล่างนูนรับลูกตา มีรอยพับใต้ตา
        crease = 0.0019 * np.exp(-(((top - fold) / 0.0011) ** 2)) - 0.0008 * np.exp(-(((top - 0.4 * fold) / 0.0014) ** 2))
        c, s, *_, dx, dz = lid()
        x, z = A[0] - eye_at()[0] - dx, A[2] - dz
        low = -(z * c - x * s) - lid_edge(u, np.clip(np.abs(u), 0, 1))[1]
        crease = crease - 0.0008 * np.exp(-(((low - 0.0009) / 0.001) ** 2)) + 0.0007 * np.exp(-(((low - 0.0032) / 0.0011) ** 2)) - 0.0006 * np.exp(-(((low - 0.0062) / 0.0026) ** 2))
    return d + crease * on


def ear_local(A):
    """แกนใบหู (ออกข้าง, หลัง, ขึ้น) ปรับขนาดแล้ว"""
    zc = mf(-0.006, -0.0135)
    t, h = (A[1] - mf(0.0265, 0.0265) - 0.2 * (A[2] - zc)) / mf(0.88, 1.14), (A[2] - zc) / mf(1.0, 1.04)
    return A[0] - mf(0.0845, 0.0915) - mf(0.62, 0.6) * np.clip(t, -0.02, 0.022) + mf(-0.13 * np.clip(h, -0.035, 0.035), 0.3 * np.clip(h - 0.015, 0, 0.03)), t, h


def nose_wedge(ax, y, z):
    """สันจมูกชายเป็นแท่ง: หน้าสันแบน ผนังข้างลาดเป็นระนาบลงหาแก้ม ขอบสันคม"""
    rows = [
        (-0.066, 0.004, -0.094),
        (-0.055, 0.0046, -0.1005),
        (-0.0435, 0.005, -0.1044),
        (-0.032, 0.0044, -0.1034),
        (-0.018, 0.0042, -0.0977),
        (0.0, 0.0044, -0.0906),
        (0.014, 0.0055, -0.087),
    ]  # (สูง, ครึ่งสัน, แนวหน้า)
    zs, ws, fs = zip(*S.curve(rows, [1] * len(rows), 10)[0])
    half, front = np.interp(z, zs, ws).astype(np.float32), np.interp(z, zs, fs).astype(np.float32)
    side = 0.62 + 0.12 * smoothstep(0.0, -0.034, z)
    d = smax(front - y, (ax - half - (y - front) * side) / np.sqrt(1 + side**2), 0.0062)
    d = np.maximum(d, y + 0.07)  # ไม่ลากผนังจมูกไปถึงข้างหัว
    return smax(smax(d, z - 0.012, 0.008), -0.0505 - z, 0.008)


def head(P):
    A, Q = head_local(P)
    ax, y, z = A
    d = brow_base(P)
    # จมูก: ชายสันตรงมีระนาบ ปลายใหญ่ · หญิงสันแอ่นโค้ง ปลายกลมเชิดนิดๆ
    bridge = [(0, -0.0755, 0.002), (0, -0.0815, -0.018), (0, -0.0905, -0.034)]
    if SEX == "m":
        d = smin(d, nose_wedge(ax, y, z), 0.005)
    else:
        d = smin(d, path(Q, *S.curve(bridge, [0.0056, 0.0064, 0.0088], 4)), 0.011)
    d = smin(d, ell(Q, mf((0, -0.0934, -0.0442), (0, -0.0938, -0.0425)), mf((0.0112, 0.0108, 0.01), (0.0122, 0.0116, 0.0104))), mf(0.005, 0.008))
    wing, hole = mf((0.0146, -0.0855, -0.0418), (0.0126, -0.0855, -0.0438)), mf((0.0112, -0.09, -0.0506), (0.0102, -0.09, -0.0528))
    d = smin(d, ell(A, wing, mf((0.0082, 0.0125, 0.0072), (0.0074, 0.0108, 0.0082))), mf(0.0062, 0.0075))
    groove = S.length((ax - wing[0]) / mf(1.0, 0.94), (z - wing[2]) / 0.95) - mf(0.0096, 0.0088)
    d = d + mf(0.0011, 0.0006) * np.exp(-((groove / 0.0016) ** 2)) * smoothstep(0.35, 0.85, (ax - wing[0]) / 0.01) * smoothstep(-0.06, -0.075, y)  # ร่องข้างปีกจมูก
    d = smax(d, -ell(A, hole, mf((0.0042, 0.006, 0.0018), (0.0042, 0.0052, 0.0024))), 0.002)
    top, low = mf((-0.0555, -0.0645), (-0.0575, -0.063))
    d = smax(d, -cap(Q, (0, mf(-0.0925, -0.0905), top), (0, mf(-0.0925, -0.0905), low), 0.0024, 0.0034), 0.005)  # ร่องเหนือปาก
    d = d - lips(P)[0]

    def bump(cx, cz, rx, rz):
        return np.exp(-(((ax - cx) / rx) ** 2) - ((z - cz) / rz) ** 2) * smoothstep(0.02, -0.03, y)

    if SEX == "m":  # โหนกแก้มและแนวกรามชัด ใต้โหนกแก้มตอบนิดๆ คางเหลี่ยม
        d = d - 0.0019 * bump(0.055, -0.022, 0.017, 0.011) + 0.0026 * bump(0.046, -0.06, 0.011, 0.02)  # โหนกแก้ม · แก้มตอบ
        d = d - 0.0022 * bump(0.062, -0.07, 0.01, 0.018)  # มุมกราม
        d = d - 0.0012 * bump(0.018, -0.107, 0.011, 0.009) - 0.0012 * bump(0.0, -0.104, 0.012, 0.008)  # ปลายคางสองปุ่ม หน้าคางแบน
        d = d + 0.0032 * bump(0.0, -0.0885, 0.02, 0.0055) + 0.0016 * bump(0.0355, -0.067, 0.0045, 0.006)  # ร่องใต้ปากล่าง · มุมปาก
    else:
        d = d - 0.0013 * bump(0.043, -0.04, 0.018, 0.015) - 0.0018 * bump(0.0, -0.1, 0.016, 0.009) + 0.0014 * bump(0.0365, -0.0635, 0.0042, 0.0055)
    d = smax(d, -np.maximum(eye_open(P)[0], y + 0.045), 0.0012)
    E = ear_local(A)  # หู: เอนไปหลัง กางออก มีขอบใบหู แอ่ง และติ่ง
    shape = ell(E, (0, 0.0005 + 0.1 * E[2], 0), (0.0075, 0.018, 0.0325))
    ear = smax(shape, -ell(E, (0.0082, 0.0008, 0.005), mf((0.0078, 0.0138, 0.0262), (0.0074, 0.0128, 0.0235))), mf(0.0014, 0.0025))
    ear = smin(ear, cap(E, (0.0015, 0.006, -0.012), (0.002, 0.0085, 0.013), 0.0026, 0.002), 0.004)  # สันในใบหู
    if SEX == "m":
        ridge = [(0.0016, 0.001, -0.0155), (0.0026, 0.0068, -0.008), (0.003, 0.0078, 0.002), (0.0026, 0.005, 0.0105), (0.0014, -0.002, 0.0145)]
        ear = smin(ear, path(E, *S.curve(ridge, [0.0024, 0.003, 0.0032, 0.003, 0.0016], 4)), 0.0016)  # สันโค้งขนานขอบหู
        ear = smin(ear, path(E, *S.curve([(0.003, -0.0125, 0.0125), (0.0035, -0.011, 0.002), (0.002, -0.004, -0.0015)], [0.0024, 0.0024, 0.0014], 4)), 0.0025)  # โคนขอบหูม้วนเข้ารู
    ear = smax(ear, -ell(E, (0.0035, -0.0035, -0.005), (0.0085, 0.0062, 0.0095)), 0.0025)
    ear = smin(ear, ell(E, (0.0015, -0.0125, -0.005), (0.0035, 0.0035, 0.006)), 0.004)  # ติ่งหน้ารูหู
    return smin(d, ear, mf(0.0035, 0.007))


def brow_line():
    """แนวคิ้ว (x, 0, z) และครึ่งความหนา"""
    return mf(
        ([(0.0098, 0, 0.0132), (0.0215, 0, 0.0164), (0.033, 0, 0.0196), (0.0452, 0, 0.0232), (0.054, 0, 0.0224), (0.0638, 0, 0.0162)], [0.0046, 0.005, 0.0055, 0.0061, 0.0054, 0.0008]),
        ([(0.0215, 0, 0.0298), (0.0305, 0, 0.0314), (0.0405, 0, 0.0327), (0.0505, 0, 0.0325), (0.06, 0, 0.0288), (0.068, 0, 0.0208)], [0.0046, 0.0047, 0.0042, 0.0035, 0.0023, 0.0006]),
    )


def brows(P):
    """คิ้วเป็นรูปเรียบ + ขอบขนตาบนเป็นปีก วางแนบผิวหน้า"""
    A, _ = head_local(P)
    flat = (A[0], np.zeros_like(A[0]), A[2])
    pts, radii = [c[mf(3, 4) :] for c in S.curve(*brow_line())]
    base = brow_base(P)
    brow = smax(shell(base, -0.002, 0.0007), path(flat, pts, radii) + 0.0011, 0.0012)
    _, u, top = eye_open(P)
    thick, wing = mf(0.0008, 0.0021) * (0.08 + 0.92 * smoothstep(-1, 0.35, u)), mf(1.12, 1.2)
    lash = np.maximum(np.abs(top - 0.85 * thick - mf(0, 0.012) * np.clip(u - 0.95, 0, 1)) - thick * smoothstep(wing + 0.02, 0.85, u), np.maximum(-0.96 - u, u - wing) * 0.015)
    lash = np.maximum(lash, shell(np.minimum(eyes(P), base), -0.001, mf(0.0018, 0.0022)))
    return np.maximum(np.minimum(brow, lash), P[1] - HEAD.y + 0.045)


def face_paint(P):
    """สีผิวหลายโทนบนหน้า: แก้ม/ปลายจมูก/หูแดงกว่า เบ้าตาและใต้คางเข้มกว่า หน้าผากสว่าง ริมฝีปากไล่สี → RGB (sRGB)"""
    A, _ = head_local(P)
    x, y, z = A

    def spot(c, rx, rz):
        return np.exp(-(((x - c[0]) / rx) ** 2) - ((z - c[1]) / rz) ** 2) * (y < -0.02)

    col = np.stack([np.full(np.shape(x), c, np.float32) for c in skin_tone()], axis=-1)

    def mix(c, k):
        nonlocal col
        k = np.broadcast_to(np.clip(k, 0, 1), np.shape(x))[..., None]
        col = col * (1 - k) + np.array(c, np.float32) * k

    mix(mf((0.75, 0.505, 0.35), (0.79, 0.56, 0.425)), 0.45 * spot((0.0, 0.034), 0.05, 0.02))  # หน้าผาก
    mix(mf((0.64, 0.32, 0.2), (0.76, 0.42, 0.34)), mf(0.2, 0.5) * spot((0.05, mf(-0.04, -0.036)), mf(0.024, 0.022), mf(0.024, 0.018)))  # แก้มเลือดฝาด
    mix((0.715, 0.405, 0.28), 0.5 * spot((0.0, mf(-0.043, -0.041)), 0.016, 0.011))  # จมูก
    mix((0.68, 0.385, 0.28), 0.6 * smoothstep(0.07, 0.082, x))  # หู
    mix((0.6, 0.36, 0.245), 0.35 * spot((0.036, 0.004), 0.026, 0.014))  # เบ้าตา
    _, t, h = ear_local(A)
    mix((0.52, 0.27, 0.185), 0.45 * (x > 0.074) * smoothstep(1.1, 0.5, S.length((t + 0.001) / 0.012, (h - 0.0035) / 0.022)))
    mix((0.32, 0.15, 0.1), 0.75 * (x > 0.07) * smoothstep(1.15, 0.45, S.length((t + 0.0035) / 0.0078, (h + 0.005) / 0.0115)))  # แอ่งใบหู
    if SEX == "m":
        mix((0.62, 0.42, 0.305), 0.42 * smoothstep(1.25, 0.55, S.length(x / 0.056, (z + 0.092) / 0.044)) * (y < 0.02))  # เงาเคราจางๆ
    edge, u, top = eye_open(P)
    fold = mf(0.0031, 0.0066) * (1 - 0.35 * np.clip(np.abs(u), 0, 1) ** 2)
    near = smoothstep(1.2, 0.9, np.abs(u)) * (y < -0.03)
    mix((0.45, 0.25, 0.165), near * 0.22 * np.exp(-(((top - fold) / 0.0014) ** 2)))  # รอยชั้นตา
    mix((0.3, 0.15, 0.11), near * 0.75 * smoothstep(0.0015, 0.0002, np.abs(edge)))  # ขอบตา
    _, lip = lips(P)
    mix(mf((0.67, 0.365, 0.3), (0.69, 0.39, 0.32)), lip * mf(0.85, 0.95))
    v, w = seam_at(x, z), mouth()[0]
    mix(mf((0.5, 0.235, 0.17), (0.6, 0.28, 0.23)), 0.7 * lip * smoothstep(-0.0003, 0.0003, v))  # ปากบนเข้มกว่า
    mix((0.3, 0.1, 0.075), 0.95 * np.exp(-((v / 0.0007) ** 2)) * smoothstep(mf(1.06, 1.12), mf(0.8, 0.98), x / w) * (y < -0.03))  # ร่องปาก
    if SEX == "m":
        mix((0.38, 0.19, 0.125), 0.6 * spot((0.0322, -0.0672), 0.0034, 0.0021))  # มุมปากบุ๋ม
    c = mf((0.0112, -0.0522), (0.0104, -0.0512))
    mix(mf((0.2, 0.09, 0.06), (0.33, 0.165, 0.115)), mf(0.8, 0.7) * smoothstep(1.25, 0.8, S.length((x - c[0]) / mf(0.0042, 0.0042), (z - c[1]) / mf(0.0021, 0.002))) * (y < mf(-0.08, -0.085)))  # รูจมูก
    return col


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


BRAID = [(0.0815, -0.012, 0.045), (0.0855, -0.009, 0.0), (0.0845, -0.008, -0.045), (0.079, -0.009, -0.085)]  # แนวเปียข้างแก้มหญิง


def braid(P):
    """แกนเปียใต้ปอยผมของ hair.braid + ปลายผมใต้ที่รัด"""
    A, _ = head_local(P)
    d = np.maximum(S.path(A, S.curve(BRAID, [1] * 4, 4)[0][1:], [0.0042] * 6 + [0.0036] * 6), A[2] - 0.004)
    return smin(d, S.path(A, *TAIL), 0.001)


TAIL = [(0.079, -0.009, -0.088), (0.0785, -0.009, -0.099), (0.0775, -0.0095, -0.113)], [0.0022, 0.0048, 0.001]


HAIR_M = [
    ([(0.12, 0.112, -0.004), (0.3, 0.098, 0.005), (0.52, 0.068, 0.0105), (0.74, 0.03, 0.007), (0.9, -0.012, 0.002)], 0.0021, 0.0015),
    ([(0.24, 0.112, -0.004), (0.4, 0.096, 0.004), (0.6, 0.068, 0.0105), (0.8, 0.034, 0.007), (0.98, 0.002, 0.003)], 0.0014, 0.0011),
    ([(-0.12, 0.112, -0.004), (-0.28, 0.098, 0.005), (-0.5, 0.068, 0.0105), (-0.72, 0.03, 0.007), (-0.92, -0.016, 0.002)], 0.0022, 0.0016),
    ([(-0.24, 0.112, -0.004), (-0.36, 0.096, 0.004), (-0.44, 0.068, 0.0105), (-0.56, 0.042, 0.007), (-0.66, 0.024, 0.002)], 0.0012, 0.001),
]
HAIR_M += [([(s * 1.16, 0.045, 0.0), (s * 1.2, 0.01, 0.0), (s * 1.2, -0.034, -0.003)], 0.0095, 0.004) for s in (1, -1)]
HAIR_F = [([(s * 0.92, 0.058, -0.002), (s * 1.08, 0.036, 0.002), (s * 1.24, 0.014, 0.005), (s * 1.3, -0.004, 0.006)], 0.0085, 0.0055) for s in (1, -1)]  # ผมข้างหน้ารวบลงเปีย
HAIR_F += [([(s * 1.02, 0.06, -0.003), (s * 1.1, 0.03, -0.001), (s * 1.18, -0.004, 0.0)], 0.014, 0.004) for s in (1, -1)]


def knot():
    """จุก/มวยสูงบนกระหม่อม: (กลาง, รัศมี, แกนเอียงหลัง (y, z), ระดับที่รัดตามแกน)"""
    return mf(((0, 0.07, 0.168), (0.0415, 0.038, 0.034), (0.407, 0.913), -0.0305), ((0, 0.081, 0.1475), (0.0385, 0.04, 0.0375), (0.5, 0.866), -0.0265))


def knot_local(Q):
    """แกนของจุก: ข้าง, หลัง, ตามแกนขึ้น"""
    c, _, (ny, nz), _ = knot()
    y, z = Q[1] - c[1], Q[2] - c[2]
    return Q[0], y * nz - z * ny, y * ny + z * nz


def knot_world(b):
    """กลับของ knot_local สำหรับจุด (..., 3)"""
    c, _, (ny, nz), _ = knot()
    return np.stack((b[..., 0], c[1] + b[..., 1] * nz + b[..., 2] * ny, c[2] - b[..., 1] * ny + b[..., 2] * nz), -1)


def hair_cap(Q):
    """ก้อนผมในแกนหัว: โดมลู่ไปข้างหลังหาจุก — ฐานให้เส้นผมของ hair.py เกาะ"""
    x, y, z = Q
    h = z - 0.034
    y = y - 0.0155 - 0.05 * np.clip(h, 0, 1)
    rx = mf(0.0885 - 0.0085 * smoothstep(0.046, 0.006, z), 0.0885 + 0.004 * smoothstep(0.05, 0.02, z))  # ชาย: สอบเข้าก่อนถึงหู หูจึงกางพ้นผม
    rho = (np.abs(x / rx) ** 2.25 + np.abs(y / np.where(y < 0, 0.1065, 0.1005)) ** 2.25 + np.abs(h / np.where(h > 0, 0.1145, mf(0.103, 0.111))) ** 2.25) ** (1 / 2.25)
    return S.length(x, y, h) * (1 - 1 / np.maximum(rho, 0.02)) * 0.9


def hairline(y):
    """ความสูงของไรผมตามแนวหน้า-หลัง"""
    return np.interp(
        y,
        mf([-0.09, -0.06, -0.046, -0.034, -0.0135, -0.003, 0.006, 0.032, 0.048, 0.09], [-0.09, -0.06, -0.047, -0.03, -0.018, -0.004, 0.01, 0.036, 0.052, 0.06, 0.09]),
        mf([0.068, 0.06, 0.048, 0.031, 0.008, -0.02, 0.018, 0.022, -0.034, -0.04], [0.07, 0.062, 0.05, 0.028, 0.015, 0.01, 0.017, 0.018, -0.036, -0.068, -0.075]),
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
    d = smax(d + 0.0014, (hairline(y) + mf(0.011, 0.007) - z) * 0.7, 0.006)
    d = smin(d, ell(knot_local(Q), (0, 0, 0), [0.88 * k for k in knot()[1]]), 0.01)
    return d if SEX == "m" else np.minimum(d, braid(P) + 0.0008)


# ---------- ผ้าพื้น (ใส่ตลอด แม้ไม่มีของสวม) ----------
def band_mid(y):
    """ระดับกลางผ้าคาดตามแนวหน้า-หลัง: ชายเกือบราบ หญิงเอียงต่ำไปข้างหลัง"""
    y = y - 0.014
    return mf(0.0648 - 0.045 * y - 0.25 * y * y, 0.059 - 0.204 * y - 0.68 * y * y)


def tail_axis(z, s):
    """ชายผ้าคาดห้อยจากปม → (ระยะทาง 0..1, กลางผ้า x)"""
    t = np.clip((mf(0.056, 0.022) - z) / mf(0.105, 0.077), 0, 1)
    return t, s * (0.011 + mf(0.02, 0.014) * t**0.8) + 0.0012 * np.sin(z * 60 + s)


def headband(P):
    """ผ้าประเจียด: คาดหน้าผาก ผูกปมหลัง ปล่อยชายสองเส้นห้อยลง ปลายตัดเฉียง"""
    x, y, z = Q = [p - c for p, c in zip(P, HEAD)]
    d = ell(Q, (0, 0.014, 0.05), (mf(0.0878, 0.0915), 0.1035, 0.2))
    h = z - band_mid(y)
    back = smoothstep(0.042, 0.01, np.abs(x)) * (y > 0.06)  # ผ้ารวบแคบเข้าหาปม
    rim = 0.0009 * np.exp(-(((np.abs(h) - mf(0.0112, 0.0125)) / 0.002) ** 2))  # ขอบถักนูน
    out = smax(shell(d, -0.002, 0.0045 + rim + 0.0012 * back * np.sin(h * 900)), np.abs(h) - mf(0.0134, 0.0148) + 0.0055 * back, 0.002)
    c = (0, 0.1235, band_mid(0.1235))
    knot = ell(Q, c, (0.0115, 0.0105, 0.0125)) + 0.0009 * np.sin(x * 420 + (z - c[2]) * 520)
    for s in (1, -1):  # ผ้าไขว้พันรอบปม
        knot = smin(knot, cap(Q, (s * 0.018, c[1] - 0.0065, c[2] + 0.002), (s * 0.004, c[1] + 0.004, c[2] - 0.003), 0.0055, 0.0068), 0.003)
    out = smin(out, knot, 0.004)
    for s in (1, -1):
        t, cx = tail_axis(z, s)
        end = mf(-0.047, -0.053) - s * 0.35 * (x - cx) - z
        hang = mf(0.1265 + 0.011 * t, 0.1235 - 0.003 * t) + 0.0015 * np.sin(t * 6 + s)
        tail = np.maximum(np.abs(y - hang) - 0.0015, np.maximum((np.abs(x - cx) - 0.0062 - 0.0045 * t**0.6) * 0.95, np.maximum(z - c[2] + 0.004, end)))
        out = np.minimum(out, tail * 0.9)
    if SEX == "m":
        return out
    return np.minimum(out, ell((np.abs(x), y, z), (0.079, -0.009, -0.0865), (0.006, 0.0062, 0.0036)))  # ที่รัดปลายเปีย


def knot_cord(P):
    """ที่รัดโคนจุก: ชายเชือกสองรอบ หญิงผ้าแดงพันแบน"""
    a, b, c = knot_local([p - k for p, k in zip(P, HEAD)])
    level, rho = knot()[3], S.length(a, b)
    return np.minimum.reduce([S.torus(rho, c - level - k, r, mf(0.0042, 0.0038)) for k, r in ((-0.0032, 0.0328), (0.0032, 0.0314))])


def headband_mask(P):
    """ลายทอ: ชาย = ข้าวหลามตัดต่อกันเป็นแถว หญิง = ข้าวหลามตัดแยกดอก ขอบเดินเส้นประ"""
    x, y, z = [p - c for p, c in zip(P, HEAD)]

    def weave(u, h, half):
        c, q = np.abs(S.cell(u, 1)), np.abs(h) / half  # c: 0 = กลางดอก 0.5 = รอยต่อ
        ring = np.abs(c / 0.36 + q / 0.52 - 1) / 0.28
        if SEX == "m":  # ดอกข้าวหลามตัดปักหนา ขอบเป็นขั้นตามเส้นด้าย
            ring = np.abs(c / 0.4 + (np.floor(q * 9) + 0.5) / 9 / 0.62 - 0.74) / 0.25
        edge = np.maximum(np.abs(q - mf(0.78, 0.72)) / 0.05, np.where(S.cell(u, mf(1, 9)) > mf(1, 0.32), 3, 0))
        if SEX == "m":  # เส้นด้ายปักเป็นแถว ขอบเป็นริ้วส้มแดงบาง
            thread = 0.72 + 0.28 * np.cos(h * 2 * math.pi / 0.0021)
            return np.maximum(smoothstep(1.2, 0.8, ring) * thread, 0.4 * smoothstep(1.2, 0.8, edge))
        return smoothstep(1.2, 0.8, np.minimum(ring, edge))

    h, a = z - band_mid(y), np.arctan2(x, -(y - 0.014)) / (2 * math.pi)
    out = np.where(np.abs(h) < 0.016, weave(a * mf(24, 22) + 0.5, h, mf(0.0134, 0.0148)) * (np.abs(x) > 0.016 * (y > 0.09)), 0)
    for s in (1, -1):
        t, cx = tail_axis(z, s)
        out = np.where((y > 0.112) & (h < -0.014) & (x * s > 0), weave(t * mf(4.5, 3.5), x - cx, 0.0062 + 0.0045 * t**0.6), out)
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
