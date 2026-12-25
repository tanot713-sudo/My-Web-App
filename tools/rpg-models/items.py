"""ของสวมตามรหัสไอเทมใน rpg-core.js (BASES) ที่ต่อจากชุดเริ่มต้นใน vanguard.py และรูปทรงที่สองไฟล์ใช้ร่วมกัน

ชุดเหล็ก   helm_ar, body_ar, gloves_ar, boots_ar, belt_chain
หนัง/ผ้า   helm_ev, helm_es, body_es · หมวกใช้คู่กับ hair_under (ผมใต้หมวก ไม่มีจุก/มวย/ผ้าคาด)
อาวุธ     axe, staff, bow (คันธนูมือซ้าย + ลูกศร + กระบอกหลัง), dagger
ใช้ผ่าน vanguard.py: items.build(wear, add, f) · เกราะเป็นเปลือกของตัวฐานจึงพอดีทั้งสองเพศ · ออกแบบเอง ไม่อิงตัวละครของเกมอื่น
"""

import math

import body as B
import hands
import numpy as np
import outfit_f
import sculpt as S
from sculpt import cap, ell, lathe, ogive, path, shell, smax, smin, smoothstep, torus, union


# ---------- รูปทรงที่ใช้ร่วมกับ vanguard.py ----------
def scales(u, v, n, h):
    """เกล็ดกลีบบัวซ้อนเหลื่อม: คืน (ระดับนูน 0..1, เส้นขอบ 0..1)"""
    row = np.floor(v / h)
    a, b = S.cell(u + (row % 2) * 0.5 / n, n), v / h - row
    edge = np.abs(a) - 0.5 * np.sqrt(np.clip(b * 1.35, 0, 1))
    return smoothstep(0.02, -0.16, edge) * (1 - 0.6 * b), smoothstep(0.06, 0.03, np.abs(edge + 0.05))


def hip_cone(P, lift):
    z = np.clip(1.0 - P[2], 0, 1)
    rx, ry = 0.186 + 0.2 * z + lift, 0.142 + 0.2 * z + lift
    return (np.sqrt((P[0] / rx) ** 2 + ((P[1] - 0.012) / ry) ** 2) - 1) * np.minimum(rx, ry) * 1.1


def hem_cones(u, v, n, h):
    """กรวยเชิง: แถวกรวยแหลมบนชายผ้า (u ตามชาย, v สูงจากชาย)"""
    c = S.cell(u, n) / n
    big = ogive(c, v, 0.44 / n, h, 1.4)
    small = ogive(c, v, 0.24 / n, h * 0.62, 1.4)
    line = np.maximum(smoothstep(0.0042, 0.002, np.abs(big)), smoothstep(0.001, -0.001, small))
    return line * (v > 0)


def sword_local(P):
    u, v, w = B.ARM.local((-P[0], P[1], P[2]))
    return u - B.GRIP[0], v, w - B.GRIP[2]  # n = หนา, s = ตามใบ, e = ทางคม


def vest_base(P):
    """ผิวรองเสื้อหนัง: ตัว + ผ้าพื้น เกลี่ยเรียบ จึงพอดีทั้งชายและหญิง"""
    d = smin(B.clothed(P), ell(P, (0, -0.045, 1.35), (B.mf(0.14, 0.118), 0.07, 0.075)), 0.06)
    return smin(d, ell(P, (0, -0.0, 1.03), (B.mf(0.168, 0.158), 0.13, 0.06)), 0.05)


def cuff_base(P):
    s = B.mf(1.0, 0.86)
    L = B.ARM.local(P)
    Q = (L[0] / s, L[1] / s, L[2])
    return cap(Q, (0, 0, B.ELBOW_AT + 0.04), (0, 0, B.WRIST_AT + 0.02), 0.047, 0.032) * s, Q


def tasset_weights(P):
    k = 0.92 * smoothstep(0.99, 0.86, P[2]) * smoothstep(2.6, 1.9, np.arctan2(np.abs(P[0]), -P[1]))
    return {"hips": 1 - k, "tasset.L": k}


def glove_weights(P):
    if B.SEX == "f":
        return hands.weights(P)
    k = smoothstep(B.WRIST_AT - 0.012, B.WRIST_AT + 0.012, B.ARM.local(P)[2])
    return {"forearm.L": 1 - k, "hand.L": k}


# ---------- axe: ขวานศึก ----------
AXE_AT = 0.47  # กลางหัวขวานตามด้าม


def axe_edge(s, e):
    """แผ่นใบขวานบนระนาบ (ตามด้าม, ทางคม) → (ระยะขอบแผ่น, ระยะจากคม)"""
    t = s - AXE_AT + 0.2 * np.clip(e - 0.03, 0, 1)  # เคราขวานย้อยลงหามือ
    half = 0.028 + 1.3 * np.clip(e - 0.014, 0, 1) ** 1.36
    arc = S.length(t, e + 0.03) - 0.228
    return smax(smax(np.abs(t) - half, arc, 0.004), -0.02 - e, 0.004), arc


def axe_head(P):
    n, s, e = sword_local(P)
    d, arc = axe_edge(s, e)
    plate = np.maximum(d * 0.85, (np.abs(n) - 0.0145 * np.clip(-arc / 0.19, 0.04, 1) ** 0.75) * 0.9)
    t, rho = s - AXE_AT, S.length(n, e)
    socket = smax(rho - 0.0225 - 0.003 * smoothstep(0.007, 0.004, np.abs(np.abs(t) - 0.032)), np.abs(t) - 0.04, 0.004)
    hook = path((n / 0.55, t, e), *S.curve([(0, 0.0, -0.012), (0, -0.004, -0.06), (0, 0.016, -0.1), (0, 0.056, -0.128), (0, 0.098, -0.124)], [0.024, 0.021, 0.015, 0.0075, 0.0008])) * 0.75
    tip = lathe(rho, s, [(0.505, 0.017), (0.515, 0.023), (0.526, 0.013), (0.545, 0.0165), (0.565, 0.011), (0.598, 0.0008)])
    return np.minimum(smin(np.minimum(plate, hook), socket, 0.008), tip)


def axe_mask(P):
    """1 = เหล็กดำ · คมขัดขาวหนึ่งแถบ และลายกลีบบัวสลักบนใบ"""
    _, s, e = sword_local(P)
    _, arc = axe_edge(s, e)
    t = s - AXE_AT + 0.2 * np.clip(e - 0.03, 0, 1)
    k = t / (0.6 + 6 * np.clip(e, 0, 1))  # กลีบกว้างตามใบ
    petals = np.minimum(np.abs(ogive(k, e - 0.04, 0.024, 0.1, 1.5)), np.abs(ogive(k, e - 0.04, 0.012, 0.066, 1.5)))
    return smoothstep(-0.03, -0.038, arc + 0.003 * np.sin(s * 90)) * (1 - 0.85 * smoothstep(0.0032, 0.0014, petals))


def axe_haft(P):
    n, s, e = sword_local(P)
    r = 0.0128 + 0.002 * smoothstep(0.1, 0.42, s) + 0.0005 * np.sin(np.arctan2(n, e) * 5 + s * 40)
    return smax(S.length(n, e) - r, np.maximum(-0.13 - s, s - 0.51), 0.003)


def axe_wrap(P):
    """หนังพันด้ามตรงมือจับ และพันกันแตกใต้หัวขวาน"""
    n, s, e = sword_local(P)
    lap = 0.0016 * np.abs(S.cell(s + np.arctan2(n, e) / (2 * math.pi) * 0.016, 1 / 0.016))
    zone = np.minimum(np.abs(s + 0.012) - 0.09, np.abs(s - 0.375) - 0.04)
    return smax(S.length(n, e) - 0.0168 - lap, zone, 0.003)


def axe_cap(P):
    n, s, e = sword_local(P)
    rho = S.length(n, e)
    rings = np.minimum(torus(rho, s - 0.33, 0.0165, 0.004), torus(rho, s - 0.42, 0.0165, 0.004))
    return np.minimum(rings, lathe(rho, -s, [(0.112, 0.0165), (0.119, 0.021), (0.131, 0.0215), (0.143, 0.013), (0.15, 0.0008)]))


# ---------- staff: คทาเวท ----------
def staff_local(P):
    n, s, e = sword_local(P)
    return S.length(n, e), s, np.arctan2(n, e)


def staff_haft(P):
    """ด้ามไม้ปุ่มปมจับค่อนปลายล่าง จึงไม่ขวางขาทุกท่า"""
    rho, s, a = staff_local(P)
    knots = 0.0022 * np.sin(s * 47 + 1.3) ** 8 + 0.0011 * np.sin(a * 3 + s * 24)
    return smax(rho - 0.0125 - 0.0016 * smoothstep(0.1, 0.55, s) - knots, np.maximum(-0.25 - s, s - 0.6), 0.003)


def staff_wrap(P):
    rho, s, a = staff_local(P)
    lap = 0.0018 * np.abs(S.cell(s + a / (2 * math.pi) * 0.018, 1 / 0.018))
    return smax(rho - 0.0165 - lap, np.abs(s + 0.005) - 0.095, 0.003)


def staff_brass(P):
    """ฐานบัวหงาย เปลวกนกสี่ทิศโอบผลึก ปลอกท้ายคทา"""
    rho, s, a = staff_local(P)
    petal = 1 + 0.14 * np.abs(np.cos(a * 4))
    seat = lathe(rho / petal, s, [(0.56, 0.0135), (0.57, 0.024), (0.582, 0.024), (0.59, 0.0155), (0.604, 0.0165), (0.622, 0.036), (0.64, 0.045), (0.65, 0.041), (0.655, 0.018)])
    f = S.cell(a / (2 * math.pi), 4) * math.pi / 2
    x, y = rho * np.cos(f), rho * np.sin(f)
    prong = (
        path(
            (x, y / 0.62, s),
            *S.curve(
                [(0.034, 0, 0.636), (0.064, 0, 0.668), (0.076, 0, 0.72), (0.064, 0, 0.775), (0.046, 0, 0.815), (0.05, 0, 0.85), (0.068, 0, 0.878)],
                [0.0135, 0.0145, 0.013, 0.0115, 0.0095, 0.006, 0.0008],
            ),
        )
        * 0.72
    )
    barb = path((x, y / 0.62, s), *S.curve([(0.072, 0, 0.7), (0.092, 0, 0.722), (0.099, 0, 0.752)], [0.0115, 0.007, 0.0008])) * 0.72
    tail = lathe(rho, -s, [(0.235, 0.0165), (0.243, 0.019), (0.262, 0.0165), (0.29, 0.007), (0.3, 0.0008)])
    rings = np.minimum(torus(rho, s - 0.115, 0.0165, 0.0045), np.minimum(torus(rho, s - 0.4, 0.016, 0.004), torus(rho, s - 0.425, 0.016, 0.004)))
    return np.minimum(np.minimum(smin(smin(prong, barb, 0.006), seat, 0.006), tail), rings)


def staff_orb(P):
    """ผลึกเหลี่ยมหกด้าน"""
    n, s, e = sword_local(P)
    r = np.max([np.abs(n * math.cos(k * math.pi / 3) + e * math.sin(k * math.pi / 3)) for k in range(3)], axis=0)
    t = s - 0.735
    return (r / 0.034 + np.where(t > 0, t / 0.092, -t / 0.078) - 1) * 0.029


# ---------- dagger: กริช ----------
def kris_shape(s):
    """ใบคดห้าคด โคนผายไม่เท่ากันสองข้าง → (แนวกลาง, ครึ่งกว้าง)"""
    k = np.clip((s - 0.088) / 0.36, 0, 1)
    return 0.0135 * np.sin(k * 5 * math.pi) * (1 - 0.6 * k), 0.0185 * (1 - k) ** 0.6 + 0.0006


def kris_blade(P):
    n, s, e = sword_local(P)
    c, half = kris_shape(s)
    q = e - c
    side = np.abs(q) - half - np.where(q > 0, 0.03, 0.014) * np.exp(-(((s - 0.088) / 0.02) ** 2))
    wedge = np.abs(n) - 0.0008 - 0.0056 * np.clip(-side / 0.017, 0, 1)
    return np.maximum(np.maximum(side, np.maximum(0.08 - s, s - 0.449)) * 0.7, wedge * 0.8)


def kris_mask(P):
    """ลายเหล็กผสม (ปามอร์) เป็นริ้วตามคด"""
    _, s, e = sword_local(P)
    c, half = kris_shape(s)
    k = (e - c) / (half + 1e-6)
    return smoothstep(0.15, 0.6, np.sin(k * 7 + 2.2 * np.sin(s * 85)) * 0.5 + 0.5) * smoothstep(0.92, 0.7, np.abs(k)) * 0.85


def kris_brass(P):
    n, s, e = sword_local(P)
    rho = S.length(n, e)
    ring = lathe(rho * (1 - 0.05 * np.cos(8 * np.arctan2(n, e))), s, [(0.052, 0.013), (0.058, 0.0215), (0.066, 0.023), (0.072, 0.016), (0.078, 0.019), (0.084, 0.01)])
    return np.minimum(ring, ell((n, s, e), (0, -0.142, 0.047), (0.0095, 0.0095, 0.0095)))


def kris_hilt(P):
    """ด้ามไม้แกะปลายงอนแบบด้ามปืน"""
    n, s, e = sword_local(P)
    d = path((n, s, e), *S.curve([(0, 0.06, 0.0), (0, 0.02, -0.001), (0, -0.04, 0.0), (0, -0.09, 0.006), (0, -0.122, 0.024), (0, -0.136, 0.046)], [0.0135, 0.0155, 0.0155, 0.0185, 0.018, 0.0115]))
    return d + 0.0014 * smoothstep(0.3, 0.1, np.abs(S.cell(s + 0.4 * e, 70))) * (s < -0.06)


# ---------- bow: ธนูยาว ----------
# แนวกลางคันธนู (ตามคัน, ไปทางเป้า) ครึ่งบน ปลายงอนเปลวกนก
LIMB = [(0.0, 0.0), (0.07, 0.004), (0.16, 0.02), (0.3, 0.008), (0.45, -0.045), (0.58, -0.112), (0.66, -0.15), (0.715, -0.15), (0.75, -0.115)]


def bow_local(P):
    """แกนคันธนูในมือซ้าย: (ข้าง, ตามคัน, ไปทางเป้า)"""
    u, v, w = B.ARM.local(P)
    a, b = u - B.GRIP[0], w - B.GRIP[2]
    c, s = math.cos(B.BOW_TURN), math.sin(B.BOW_TURN)
    return a * c - b * s, v, b * c + a * s


def bow_limb(P, grow=0.0):
    a, v, f = bow_local(P)
    pts, r = S.curve([(0, *q) for q in LIMB], [0.0135, 0.0135, 0.0125, 0.0115, 0.0105, 0.009, 0.0075, 0.0055, 0.0008], 4)
    return path((a / 1.55, np.abs(v), f), pts, r) * 0.82 - grow


def bow_brass(P):
    """ปลอกทองเหลืองคั่นช่วงคัน"""
    v = np.abs(bow_local(P)[1])
    band = np.min([np.abs(v - x) - h for x, h in ((0.082, 0.007), (0.165, 0.005), (0.42, 0.006), (0.445, 0.003), (0.655, 0.008))], axis=0)
    return smax(bow_limb(P, 0.0026), band, 0.002)


def bow_grip(P):
    v = bow_local(P)[1]
    lap = 0.0016 * np.abs(S.cell(v, 65))
    return smax(bow_limb(P, 0.0022 + lap), np.abs(v) - 0.072, 0.003)


def bow_weights(P):
    v = bow_local(P)[1]
    k = smoothstep(0.06, 0.34, np.abs(v))
    return {"bow": 1 - k, "bow_top": k * (v > 0), "bow_low": k * (v <= 0)}


def bow_string(P):
    a, v, f = bow_local(P)
    return smax(S.length(a, f - B.BRACE) - 0.0024 - 0.001 * smoothstep(0.05, 0.03, np.abs(v)), np.abs(v) - B.NOTCH, 0.001)


def string_weights(P):
    v = bow_local(P)[1]
    k = np.clip(1 - np.abs(v) / B.NOTCH, 0, 1)
    return {"nock": k, "tip_top": (1 - k) * (v > 0), "tip_low": (1 - k) * (v <= 0)}


def shaft(q, f0, f1, parts):
    """ลูกศรตามแกน f: q = (x, y, f)"""
    x, y, f = q
    rho, a = S.length(x, y), np.arctan2(x, y)
    if parts == "wood":
        return smax(rho - 0.0042, np.maximum(f0 - f, f - f1), 0.001)
    if parts == "head":
        return np.maximum(S.length(x / 0.35, y) - 0.0155 * np.clip((f1 + 0.055 - f) / 0.055, 0, 1) ** 0.8, f1 - 0.004 - f) * 0.45
    fin = np.abs(S.cell(a / (2 * math.pi), 3)) * 2 * math.pi / 3 * rho - 0.0013
    t = (f - f0 - 0.015) / 0.09
    return np.maximum(fin, np.maximum(rho - 0.005 - 0.016 * np.clip(1 - t, 0, 1) ** 0.6, np.abs(t - 0.5) - 0.5) * 0.7)


def arrow(parts):
    def fn(P):
        a, v, f = bow_local(P)
        return shaft((a, v - B.ARROW_UP, f), B.BRACE + 0.012, B.BRACE + 0.74, parts)

    return fn


QUIVER = ((0.105, 0.2, 1.12), (-0.1, 0.205, 1.47))


def quiver_local(P):
    """แกนกระบอก: (ขวาง, ลึก, ตามกระบอกจากก้น)"""
    a, b = QUIVER
    dx, dy, dz = [q - p for p, q in zip(a, b)]
    n = math.sqrt(dx * dx + dy * dy + dz * dz)
    x, y, z = [p - q for p, q in zip(P, a)]
    w = (x * dx + y * dy + z * dz) / n
    x, y, z = x - w * dx / n, y - w * dy / n, z - w * dz / n
    return (x * dz - z * dx) / math.hypot(dx, dz), y, w


def quiver(P):
    x, y, w = quiver_local(P)
    rho = S.length(x, y * 1.18)
    r = 0.039 + 0.02 * np.clip(w / 0.4, 0, 1)
    body = smax(rho - r, np.maximum(-w, w - 0.4), 0.012)
    return smax(body, -smax(rho - r + 0.005, 0.03 - w, 0.004), 0.002)


def quiver_mask(P):
    """เส้นเดินด้ายรอบกระบอก"""
    x, y, w = quiver_local(P)
    line = np.minimum(np.abs(w - 0.062), np.abs(w - 0.34))
    return smoothstep(0.0024, 0.0014, line) * (np.abs(S.cell(np.arctan2(x, y), 16)) < 0.33)


def quiver_brass(P):
    x, y, w = quiver_local(P)
    rho = S.length(x, y * 1.18)
    r = 0.039 + 0.02 * np.clip(w / 0.4, 0, 1)
    a = np.arctan2(x, y)
    rim = torus(rho, w - 0.398, r - 0.002, 0.0055)
    foot = smax(rho - r - 0.004, np.maximum(-0.012 - w, w - 0.03 - 0.014 * np.abs(np.cos(a * 4))), 0.008)
    return np.minimum(rim, foot)


FLIGHT = [(-0.02, -0.012, 0.0), (0.022, -0.01, 0.018), (0.002, 0.018, -0.012), (0.0, -0.028, 0.03)]


def quiver_arrows(parts):
    def fn(P):
        x, y, w = quiver_local(P)
        return np.min([shaft((x - a - 0.05 * a * (w - 0.4), y - b, 0.505 + c - w), 0.0, 0.42, parts) for a, b, c in FLIGHT], axis=0)

    return fn


def strap_lane(P):
    """ระยะจากแนวกลางสายกระบอกแบบหญิง: เอวแคบกว่า สายลาดน้อยลง อ้อมสีข้างไปหาก้นกระบอก บนบ่าเบี่ยงเข้าหาคอ พ้นแผ่นไหล่"""
    low = 0.06 * smoothstep(-0.02, 0.1, P[1])
    neck = 0.036 * smoothstep(1.415, 1.53, P[2]) + 0.05 * smoothstep(-0.02, 0.06, P[1]) * smoothstep(1.4, 1.47, P[2])
    return (-P[0] - 0.1 + neck) * 0.789 - (P[2] - 1.5 + low) * 0.615


def under_strap(P):
    """เสื้อคลุมใต้สายกระบอก (หญิง)"""
    return np.maximum(np.abs(strap_lane(P)) - B.mf(-9, 0.0125), np.maximum(1.16 - P[2], P[2] - 1.525))


def quiver_strap(P):
    """สายสะพายพาดไหล่ขวาลงสะโพกซ้าย"""
    if B.SEX == "f":  # หนาขึ้นตรงบัวกลางอกให้พาดทับได้
        r = strap_lane(P)
        lotus = 0.012 * smoothstep(0.075, 0.045, S.length(P[0], P[2] - 1.325)) * (P[1] < 0)
        return smax(shell(vest_base(P), 0.0125, 0.0305 + lotus), np.maximum(np.abs(r) - 0.0145, np.maximum(1.148 - P[2], P[2] - 1.53)), 0.004)
    r = (-P[0] - 0.118) * 0.862 - (P[2] - 1.5) * 0.507
    return smax(shell(vest_base(P), 0.0125, 0.0275), np.maximum(np.abs(r) - 0.0145, np.maximum(1.085 - P[2], P[2] - 1.53)), 0.004)


def light(f):
    """กระบอกลูกธนูหญิงตอนไม่สวมเกราะ: เลื่อนเข้าแนบหลังและตามสายที่แนบเสื้อ"""
    return lambda P: f((P[0] - 0.028, P[1] + 0.051, P[2]))


def light_strap(P):
    """สายสะพายแนบเสื้อและผิวไหล่ (หญิงไม่สวมเกราะ) ลงเหนือขอบผ้านุ่ง มีเส้นเย็บริมสาย"""
    r = np.abs((-P[0] - 0.09) * 0.862 - (P[2] - 1.5) * 0.507)
    d = smin(B.torso(P), smin(outfit_f.halter(P), outfit_f.bodice(P) - 0.004 * (P[2] < 1.3), 0.004), 0.008)
    stitch = 0.0008 * smoothstep(0.0012, 0.0005, np.abs(r - 0.0112))
    return smax(shell(d, 0.0002, 0.0066 - stitch), np.maximum(r - 0.0145, 1.116 - P[2]), 0.0025)


# ---------- body_ar: เกราะแผ่นเหล็ก ----------
def polar(x, z, n):
    """(ระยะ, มุม, กลีบ 0..1) รอบจุดกลางของลายบัว"""
    a = np.arctan2(x, z)
    return S.length(x, z), a, np.abs(np.cos(a * n / 2))


def cuirass_region(P):
    x, y, z = P
    ax = np.abs(x)
    hole = 0.094 - np.sqrt((ax - B.SHOULDER.x - 0.03) ** 2 + ((z - B.SHOULDER.z + 0.045) * 0.76) ** 2)
    neck = np.where(y < 0.01, 0.076 - np.sqrt(x * x + ((z - 1.54) * 0.85) ** 2), 0.074 - S.length(x, z - 1.565))
    low = 1.185 - 0.035 * np.exp(-((x / 0.05) ** 2)) * (y < 0) - z
    return smax(smax(hole, neck, 0.015), smax(low, z - 1.53, 0.015), 0.012)


def cuirass_base(P):
    """อกเหล็ก: ผิวรองเสื้อ + สันกลางอก"""
    return vest_base(P) - 0.007 * np.exp(-((P[0] / 0.016) ** 2)) * smoothstep(0.0, -0.06, P[1])


def mirror_plate(P):
    """ตำแหน่งบนแผ่นกระจกอกลายบัว: (ระยะจากขอบกลีบ, ระยะจากกลาง, กลีบ)"""
    rho, _, petal = polar(P[0], P[2] - 1.325, 12)
    return rho - 0.066 - 0.009 * petal, rho, petal


def cuirass(P):
    edge, rho, petal = mirror_plate(P)
    groove = 0.003 * smoothstep(0.0035, 0.0015, np.abs(rho - 0.034)) + 0.003 * smoothstep(0.22, 0.08, petal) * (rho > 0.036) + 0.0025 * smoothstep(0.003, 0.0015, np.abs(edge + 0.0075))
    lift = (0.0065 * smoothstep(0.002, -0.002, edge) - groove * (edge < 0) + 0.006 * np.sqrt(np.clip(1 - (rho / 0.026) ** 2, 0, 1))) * (P[1] < 0)
    return smax(shell(cuirass_base(P), 0.0095, 0.0205 + lift), cuirass_region(P), 0.004)


def cuirass_mask(P):
    """แผ่นกระจกอกทองเหลืองทั้งแผ่น"""
    return smoothstep(0.001, -0.001, mirror_plate(P)[0]) * (P[1] < 0)


def cuirass_trim(P):
    r = cuirass_region(P)
    return smax(shell(cuirass_base(P), 0.007, 0.0245), np.maximum(r - 0.002, -(r + 0.0125)), 0.005)


def waist_lames(P, rim=False):
    """แถบเหล็กซ้อนช่วงเอว จบเหนือเข็มขัด"""
    d, out = vest_base(P), None
    z = P[2] + 0.012 * np.exp(-((P[0] / 0.06) ** 2)) * (P[1] < 0)
    for i in range(4):
        z0 = 1.06 + i * 0.036
        lift = 0.0075 * (1 - np.clip((z - z0) / 0.05, 0, 1))
        top = z0 + (0.0065 if rim else 0.05)
        e = smax(shell(d - lift, 0.004, 0.0125 if rim else 0.0105), np.maximum(z0 - z, z - top), 0.003)
        out = e if out is None else np.minimum(out, e)
    return out


def rivets(P):
    """หมุดย้ำบนแถบเอวและขอบล่างอกเหล็ก"""
    th = np.arctan2(P[0], -P[1])
    u = S.cell(th / (2 * math.pi), 22) * 2 * math.pi / 22 * 0.15
    z = P[2] + 0.012 * np.exp(-((P[0] / 0.06) ** 2)) * (P[1] < 0)
    v = S.cell(z - 1.06 - 0.017 + 0.018, 1 / 0.036) * 0.036
    lift = 0.0045
    return np.maximum(S.length(u, v, vest_base(P) - 0.0105 - lift) - 0.0052, np.maximum(1.062 - z, z - 1.17))


# แผ่นเหล็กคลุมสะโพก (มุมกลาง, ครึ่งกว้าง, ปลายล่าง, ระยะยก)
TASSET = [(0.6, 0.088, 0.735, 0.009), (1.32, 0.092, 0.7, 0.0), (2.04, 0.092, 0.7, 0.009), (2.74, 0.086, 0.73, 0.0)]


def hip_fit(P):
    """ผิวสะโพกที่แผ่นเหล็กวางทับ ขอบบนแนบเอวใต้เข็มขัด"""
    k = smoothstep(0.95, 1.035, P[2])
    return (smin(hip_cone(P, 0.0), B.clothed(P), 0.03) - 0.009) * (1 - k) + (vest_base(P) - 0.001) * k


def hip_plates(P, rim=False):
    """แผ่นสะโพกปลายกลีบบัว ซ้อนเป็นปล้อง"""
    out, d0 = None, hip_fit(P)
    flush = smoothstep(1.03, 0.97, P[2])  # ใต้เข็มขัดทุกแผ่นอยู่ระดับเดียวกัน
    lap = 0.0065 * (1 - np.abs(S.cell(P[2] - 0.02, 1 / 0.068) + 0.5))  # ปล้องหนาขึ้นลงล่าง
    for th0, w, tip, lift in TASSET:
        arc = (np.arctan2(np.abs(P[0]), -(P[1] - 0.012)) - th0) * (0.18 + 0.12 * np.clip(1.0 - P[2], 0, 1))
        r = np.maximum(ogive(arc, 1.05 - P[2], w, 1.05 - tip, 5), P[2] - 1.05)
        e = smax(shell(d0 - lift * flush, -0.002, 0.0125), np.maximum(r - 0.001, -(r + 0.009)), 0.004) if rim else smax(shell(d0 - lift * flush, 0.0, 0.0045 + lap), r, 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def hip_weights(P):
    """แผ่นปล้องตามต้นขาจุดเดียวกับผ้านุ่ง (body.trouser_weights) จึงไม่โดนขาแทง"""
    k = smoothstep(0.86, 1.0, P[2])
    return {"hips": k, "thigh.L": 1 - k}


def iron_shoulder(P, rim=False):
    """เกราะไหล่สี่ชั้น"""
    out = None
    s = B.mf(1.0, 0.88)
    L = B.ARM.local(P)
    u, v, w = L[0] / s, L[1] / s, L[2]
    a = np.arctan2(v, u)
    for i, (top, low) in enumerate(((-0.09, 0.04), (0.02, 0.078), (0.058, 0.114), (0.094, 0.15))):
        if i == 0:
            d = ell((u, v, w), (0.008, 0, 0.03), (0.086, 0.09, 0.126)) * s
        else:
            d = (S.length(u - 0.004, v) - 0.0865 + 0.003 * i - 0.16 * (w - low)) * s
        edge = w - low - 0.018 * np.cos(a) - 0.006 * np.abs(np.cos(a * 3))
        region = smax(np.maximum(edge, top - w), -u - 0.03 + 0.2 * np.clip(-w, 0, 1), 0.01)
        e = smax(shell(d, -0.002, 0.0115), np.maximum(region - 0.001, -(edge + 0.0085)), 0.004) if rim else smax(shell(d, 0, 0.0078), region, 0.004)
        out = e if out is None else np.minimum(out, e)
    return out


def shoulder_weights(P):
    """ขอบบนอยู่กับบ่า ที่เหลือไปกับต้นแขน แขนเสื้อจึงไม่กลืนแผ่นเหล็กตอนยกแขน"""
    k = smoothstep(-0.05, 0.05, B.ARM.local(P)[2])
    return {"pauldron.L": 1 - k, "upper_arm.L": k}


def under_guard(P):
    """ผิวแถบบนของหัวไหล่ที่แผ่นหนังคลุมอยู่ตลอด (หญิง) แคบกว่าแผ่นทุกด้าน จึงไม่เห็นรู"""
    u, v, w = B.ARM.local((np.abs(P[0]), P[1], P[2]))
    a = np.arctan2(v, u)
    return np.maximum(np.maximum(-0.055 - w, w - 0.045), 0.055 * (np.abs(a - 0.4) - 0.65))


def guard_weights(P):
    """แผ่นหนังปิดบ่าหญิง: ขอบบนอยู่กับบ่า ที่เหลือใช้กระดูกเดียวกับผิวต้นแขน ผิวจึงไม่แทงแผ่น"""
    w = B.ARM.local(P)[2]
    k, t = smoothstep(-0.05, 0.05, w), smoothstep(0.02, 0.24, w)
    return {"pauldron.L": 1 - k, "arm_b.L": k * (1 - t) ** 2, "arm_c.L": k * 2 * t * (1 - t), "upper_arm.L": k * t**2}


def shoulder_mask(P):
    """บัวแปดกลีบสลักบนยอดไหล่"""
    u, v, w = B.ARM.local(P)
    rho, _, petal = polar(v, w + 0.012, 8)
    return np.maximum(smoothstep(0.004, 0.0025, np.abs(rho - 0.026 - 0.012 * petal)), smoothstep(0.012, 0.01, rho)) * (u > 0.02) * (w < 0.045)


def padded_region(P):
    w = B.ARM.local((np.abs(P[0]), P[1], P[2]))[2]
    neck = 0.062 - S.length(P[0], P[1] - 0.012, (P[2] - B.mf(1.56, 1.582)) * 0.9)  # หญิงคอตั้งสูงกว่า แทนปกเสื้อที่ถูกซ่อน
    arm_on = smoothstep(B.SHOULDER.x - 0.03, B.SHOULDER.x + 0.03, np.abs(P[0]))
    return np.maximum(np.maximum(neck, 1.16 - P[2] - 0.6 * arm_on), (w - 0.215) * arm_on - 0.05 * (1 - arm_on))


def padded(P):
    """เสื้อบุนวมใต้เกราะ แขนสั้น เย็บเป็นลอน"""
    ax = (np.abs(P[0]), P[1], P[2])
    w = B.ARM.local(ax)[2]
    quilt = 0.0022 * np.abs(np.sin(w * 95)) * smoothstep(0.0, 0.04, ax[0] - 0.13)
    quilt = quilt + 0.0022 * np.abs(np.sin(np.arctan2(P[0], P[1] - 0.012) * 14)) * smoothstep(1.49, 1.53, P[2])
    return smax(shell(B.skin(P), 0.0015, 0.0075 + quilt), padded_region(P), 0.004)


# ---------- gloves_ar: ถุงมือเหล็ก ----------
def iron_cuff_base(P):
    """ปลอกแขนบานรับศอก มีสันด้านนอก"""
    d, Q = cuff_base(P)
    flare = 0.013 * smoothstep(B.ELBOW_AT + 0.17, B.ELBOW_AT + 0.06, Q[2])
    return d - flare - 0.004 * smoothstep(0.018, 0, np.abs(Q[1])) * (Q[0] > 0), Q


def iron_cuff_region(Q):
    a = np.arctan2(Q[1], Q[0])
    return np.maximum(B.ELBOW_AT + 0.085 - 0.032 * np.cos(a) - Q[2], Q[2] - B.WRIST_AT - 0.002)


def iron_cuff(P):
    d, Q = iron_cuff_base(P)
    return smax(shell(d, 0.0015, 0.0095), iron_cuff_region(Q), 0.004)


def iron_cuff_mask(P):
    """กลีบบัวสลักบนสันปลอกแขน"""
    _, (u, v, w) = iron_cuff_base(P)
    return smoothstep(0.0038, 0.0022, np.abs(ogive(v, B.WRIST_AT - 0.03 - w, 0.021, 0.12, 1.6))) * (u > 0)


def iron_cuff_trim(P):
    d, Q = iron_cuff_base(P)
    r = iron_cuff_region(Q)
    return smax(shell(d, 0.0, 0.0135), np.maximum(r - 0.002, -(r + 0.0095)), 0.004)


def iron_glove(P):
    return smax(B.hand(P) - B.mf(0.0028, 0.0016), B.WRIST_AT - 0.02 - B.ARM.local(P)[2], 0.003)


def iron_hand(P):
    """แผ่นหลังมือและข้อนิ้วซ้อนเป็นปล้อง"""
    u, v, w = B.ARM.local(P)
    lap = 0.004 * (S.cell(w - B.WRIST_AT, 1 / 0.024) + 0.5)
    d = smax(shell(B.hand(P), 0.0025, 0.0062 + lap), np.maximum(0.006 - u, np.maximum(B.WRIST_AT + 0.002 - w, w - B.WRIST_AT - 0.112)), 0.003)
    return smax(d, np.abs(v) - 0.052, 0.003)


# ---------- boots_ar: รองเท้าเหล็ก ----------
def shin_base(P):
    s = B.mf(1.0, 0.9)
    N = B.SHIN.local(P)
    u, v, w = N[0] / s, N[1] / s, N[2]
    d = smin(cap((u, v, w), (0, 0, 0), (0, 0, B.SHIN_LEN), 0.055, 0.04), ell((u, v, w), (0, -0.026, 0.12), (0.053, 0.051, 0.12)), 0.04) * s
    return d - 0.007 * smoothstep(0.028, 0, np.abs(u)) * (v > 0), (u, v, w)


def iron_greave_region(N):
    return np.maximum(0.062 - 0.02 * np.clip(np.cos(np.arctan2(N[0], N[1])), 0, 1) ** 2 - N[2], N[2] - B.SHIN_LEN + 0.03)


def iron_greave(P):
    d, N = shin_base(P)
    return smax(shell(d, 0.0, 0.0095), iron_greave_region(N), 0.004)


def iron_greave_mask(P):
    _, (u, v, w) = shin_base(P)
    return smoothstep(0.0045, 0.0028, np.abs(ogive(u, 0.32 - w, 0.032, 0.2, 1.6))) * (v > 0.01)


def iron_greave_trim(P):
    d, N = shin_base(P)
    r = iron_greave_region(N)
    return smax(shell(d, -0.001, 0.014), np.maximum(r - 0.002, -(r + 0.0105)), 0.005)


def iron_knee(P):
    """สนับเข่าดอกบัว"""
    N = B.SHIN.local(P)
    s = B.mf(1.0, 0.95)
    u, v, w = [q / s for q in N]
    rho, _, petal = polar(u, w + 0.004, 8)
    d = shell(ell((u, v, w), (0, 0.01, -0.004), (0.076, 0.089, 0.078)), 0, 0.009) - 0.003 * petal
    d = smax(d, np.maximum(0.03 - v, rho - 0.056 - 0.01 * petal), 0.005)
    return smin(d, ell((u, v, w), (0, 0.103, -0.004), (0.02, 0.012, 0.02)), 0.008)


def iron_shoe(P):
    """หลังเท้าเหล็กเป็นปล้องถึงข้อเท้า"""
    s, foot = B.foot_shape(P)
    foot = smin(foot, cap(s, (-0.018, -0.142, 0.024), (0.022, -0.125, 0.022), 0.031, 0.026), 0.03)
    lap = 0.005 * (S.cell(s[1] + 0.35 * s[2], 1 / 0.031) + 0.5)
    ridge = 0.004 * smoothstep(0.016, 0, np.abs(s[0] - 0.003)) * (s[1] < 0.0)
    up = foot - 0.0075 - lap * smoothstep(0.03, 0.0, s[1]) - ridge
    return smax(up, np.maximum(s[2] - 0.128 - 0.1 * s[1], 0.012 - s[2]), 0.005)


def iron_sole(P):
    s, _ = B.foot_shape(P)
    return smax(union(0.05, cap(s, (0, 0.036, 0.02), (0, -0.04, 0.02), 0.045, 0.05), cap(s, (0, -0.04, 0.02), (0.002, -0.147, 0.02), 0.05, 0.044)), np.abs(P[2] - 0.009) - 0.009, 0.004)


# ---------- belt_chain: เข็มขัดโซ่ ----------
def links(a, h, n, pitch, r=0.0125, t=0.0046):
    """โซ่ห่วงสลับแบน-ตั้งตามแนว a (เมตร): h = ขวางโซ่, n = ลอยจากผิว"""

    def ring(c, p, q):
        return S.length(S.length(np.maximum(np.abs(c) - r, 0), p) - r, q) - t

    c0, c1 = S.cell(a, 0.5 / pitch) * 2 * pitch, S.cell(a + pitch, 0.5 / pitch) * 2 * pitch
    return np.minimum(ring(c0, h, n), ring(c1, n, h))


def chain_belt(P):
    x, y, z = P
    th = np.arctan2(x, -y)
    pitch = 2 * math.pi * 0.165 / 30
    d = vest_base(P) - 0.0195
    h = z - 1.033 + 0.012 * np.cos(th)
    around = np.maximum(links(th * 0.165, h, d, pitch), np.abs(h) - 0.03)
    return around


def chain_tail(P):
    """ปลายโซ่ห้อยจากหัวเข็มขัด ถ่วงด้วยดอกบัวตูม"""
    x, y, z = P
    t = np.clip((1.0 - z) / 0.2, 0, 1)
    u, v = x + 0.03, y + 0.176 + 0.05 * np.sqrt(t)
    chain = np.maximum(links(z, u, v, 0.0315, 0.0105, 0.0042), np.maximum(z - 1.01, 0.852 - z))
    bud = lathe(S.length(u, v), z, [(0.79, 0.001), (0.803, 0.009), (0.82, 0.0145), (0.838, 0.0125), (0.846, 0.007), (0.856, 0.005)])
    return np.minimum(chain, bud)


def chain_buckle(P):
    """แผ่นบัวทองเหลืองกลางเข็มขัด + ข้อต่อสองข้าง"""
    rho, _, petal = polar(P[0], P[2] - 1.02, 8)
    d = vest_base(P) - 0.0265
    plate = smax(rho - 0.034 - 0.009 * petal, np.abs(d) - 0.0065 + 0.08 * rho, 0.004)
    ring = S.length(rho - 0.026, d - 0.004) - 0.0035
    return np.maximum(np.minimum(np.minimum(plate, ring), S.length(P[0], P[2] - 1.02, (d - 0.004) * 1.4) - 0.014), P[1])


# ---------- หมวก (สวมกับ hair_under แทน hair) ----------
def head_at(P):
    return [p - c for p, c in zip(P, B.HEAD)]


def iron_dome(P):
    """กระโจมเหล็กยอดแหลม แปดพูตื้น"""
    x, y, z = head_at(P)
    y = (y - 0.013) / 1.17
    rho, a = S.length(x, y), np.arctan2(x, -y)
    rho = rho * (1 + 0.018 * np.abs(np.sin(a * 4)))
    d = lathe(rho, z, [(0.034, 0.0985), (0.055, 0.0985), (0.08, 0.094), (0.105, 0.0815), (0.128, 0.0635), (0.147, 0.044), (0.163, 0.0275), (0.18, 0.016)])
    return d, a, rho, z


def helm_iron(P):
    return iron_dome(P)[0]


def helm_brass(P):
    """แถบคาดกระบังรูปกลีบ ซี่โครงสี่แนว ยอดบัวตูม"""
    d, a, rho, z = iron_dome(P)
    tall = 0.016 + 0.034 * np.clip(np.cos(a), 0, 1) ** 6 + 0.005 * np.abs(np.cos(a * 8))
    band = smax(shell(d, -0.003, 0.0065), np.maximum(0.0325 - z, z - 0.042 - tall), 0.004)
    rib = smax(shell(d, -0.003, 0.004), np.maximum(np.abs(np.sin(a * 2)) * rho * 0.5 - 0.0055, np.maximum(0.05 - z, z - 0.165)), 0.003)
    bud = lathe(rho * (1 - 0.06 * np.cos(a * 8)), z, [(0.16, 0.024), (0.168, 0.029), (0.176, 0.02), (0.184, 0.0135), (0.196, 0.019), (0.21, 0.0185), (0.228, 0.01), (0.25, 0.004), (0.268, 0.0006)])
    return np.minimum(np.minimum(band, rib), bud)


def neck_guard_at(P):
    x, y, z = head_at(P)
    t = np.clip((0.045 - z) / 0.15, 0, 1)
    rx, ry = 0.0975 + 0.022 * t**1.3, 0.113 + 0.04 * t**1.3
    k = np.sqrt((x / rx) ** 2 + ((y - 0.013) / ry) ** 2)
    a = np.arctan2(np.abs(x), -(y - 0.013))
    edge = np.maximum((1.23 + 0.35 * t - a) * 0.1, np.maximum(-0.085 - 0.012 * (1 - np.cos(a)) - z, z - 0.045))
    return (k - 1) * rx, a, z, edge


def neck_guard(P):
    """แผงกันคอเกล็ดเหล็ก เปิดหน้า"""
    d, a, z, edge = neck_guard_at(P)
    bump, _ = scales(a * 0.11 / 0.1, 0.05 - z, 5.2, 0.03)
    return smax(shell(d, 0.0, 0.0055 + 0.006 * bump), edge, 0.003)


def neck_guard_trim(P):
    d, _, _, edge = neck_guard_at(P)
    return smax(shell(d, -0.0015, 0.0125), np.maximum(edge - 0.001, -(edge + 0.0075)), 0.004)


def cap_base(P):
    x, y, z = head_at(P)
    return ell((x, y, z), (0, 0.017, 0.037), (0.0945, 0.1135, 0.107)), (x, y, z), np.arctan2(np.abs(x), -(y - 0.017))


def cap_region(P):
    """ขอบหมวกหนัง: หน้าผากเปิด แผ่นปิดหูปลายมน ท้ายทอยสั้น"""
    _, (_x, _y, z), a = cap_base(P)
    ear = np.clip(1 - ((a - 1.62) / 0.42) ** 2, 0, 1) ** 0.6
    nape = smoothstep(1.9, 2.3, a)
    return (0.036 - 0.128 * ear - 0.075 * nape * (1 - ear) - z) * 0.75


def cap_seam(P):
    _, (x, y, z), _ = cap_base(P)
    return np.maximum(np.minimum(np.abs(x), np.abs(y - 0.017) + 0.6 * np.clip(0.03 - z, 0, 1)), 0.0)


def leather_cap(P):
    d, (_x, _y, _z), _ = cap_base(P)
    s = cap_seam(P)
    puff = 0.0045 * smoothstep(0.0, 0.03, s) - 0.0025 * smoothstep(0.004, 0.0015, s)
    return smax(shell(d, 0.0, 0.0075 + puff), cap_region(P), 0.004)


def leather_cap_mask(P):
    s, r = cap_seam(P), cap_region(P)
    dash = np.abs(S.cell(P[2] + 0.8 * np.abs(P[0]) + 0.5 * P[1], 100)) < 0.33
    return np.maximum(smoothstep(0.0022, 0.0012, np.abs(s - 0.0085)), smoothstep(0.0022, 0.0012, np.abs(r + 0.017))) * dash


def leather_cap_trim(P):
    d, r = cap_base(P)[0], cap_region(P)
    return smax(shell(d, -0.002, 0.0135), np.maximum(r - 0.002, -(r + 0.0095)), 0.004)


def cap_band(P):
    """สายหนังคาดรอบหมวก"""
    d, (_x, y, z), _ = cap_base(P)
    return smax(shell(d, 0.004, 0.0165), np.abs(z - 0.063 + 0.12 * (y - 0.017)) - 0.0085, 0.003)


def cap_iron(P):
    """กระดุมยอด และหมุดยึดขนนก"""
    x, y, z = head_at(P)
    button = ell((x, y, z), (0, 0.017, 0.153), (0.016, 0.016, 0.0075))
    return np.minimum(button, ell((x, y, z), (0.107, 0.012, 0.064), (0.008, 0.0125, 0.0125)))


FEATHERS = [
    ([(0.108, 0.012, 0.062), (0.12, 0.05, 0.115), (0.126, 0.098, 0.158), (0.124, 0.15, 0.182)], [0.004, 0.017, 0.0165, 0.0008]),
    ([(0.108, 0.014, 0.058), (0.121, 0.062, 0.088), (0.126, 0.112, 0.112), (0.122, 0.158, 0.12)], [0.004, 0.0145, 0.014, 0.0008]),
]


def feathers(P):
    """ขนนกสองเส้นข้างซ้าย"""
    x, y, z = head_at(P)
    out = None
    for i, (pts, r) in enumerate(FEATHERS):
        flat = 0.16
        c = 0.108 + 0.016 * smoothstep(0.01, 0.08, y) - 0.004 * i
        Q = ((x - c) / flat + c, y, z)
        e = path(Q, *S.curve([(c0 * 0 + 0.118, b, h) for c0, b, h in pts], r)) * flat * 1.6
        e = e + 0.0009 * np.abs(np.sin((y - 0.8 * z) * 330))
        out = e if out is None else np.minimum(out, e)
    return out


def feather_mask(P):
    """ปลายขนสีเข้ม"""
    _, y, _ = head_at(P)
    return smoothstep(0.1, 0.12, y)


# ---------- helm_es: ผ้าโพกเวท ----------
def turban_base(P):
    x, y, z = head_at(P)
    y0 = y - 0.02
    e, a = S.length(x, y0 / 1.16), np.arctan2(x, -y0)
    d = smin(ell((x, y0, z), (0, 0, 0.055), (0.096, 0.113, 0.094)), S.length(np.maximum(e - 0.084, 0) + np.minimum(e - 0.084, 0) * 0.35, (z - 0.066 + 0.35 * y0) * 0.72) - 0.027, 0.02)
    top = ell((x, y, z), (0, 0.04, 0.148), (0.043, 0.045, 0.034))
    return smin(d, top, 0.022), a, (x, y, z)


def turban_fold(P):
    """จีบผ้าไขว้เป็นรูปตัววีกลางหน้าผาก: เฟส 0..1 ต่อจีบ"""
    _, a, (_x, y, z) = turban_base(P)
    t = (z + 0.3 * (y - 0.02) - 0.03 * np.abs(np.sin(a / 2)) + 0.012 * np.sin(2 * a + 1)) * 47
    return t - np.floor(t), np.floor(t)


def turban(P):
    d, _, (x, y, z) = turban_base(P)
    k, _ = turban_fold(P)
    line = 0.034 - 0.075 * smoothstep(0.0, 0.1, y)
    knot = ell((x, y, z), (0, 0.143, 0.012), (0.026, 0.018, 0.021))
    return smin(smax(d - 0.005 * np.sin(np.pi * k) ** 0.7, (line - z) * 0.8, 0.012), knot, 0.008)


def turban_mask(P):
    """ริมทองทุกสองจีบ"""
    k, i = turban_fold(P)
    return smoothstep(0.2, 0.14, np.abs(k - 0.2)) * (i % 2 == 0)


def turban_tail(P):
    """ชายผ้าโพกสองชายห้อยหลัง"""
    x, y, z = head_at(P)
    out = None
    for s, low, dy in ((1, -0.21, 0.008), (-1, -0.17, 0.0)):
        t = np.clip((0.014 - z) / 0.2, 0, 1)
        c = s * (0.01 + 0.03 * t)
        y0 = 0.15 + 0.04 * t + dy + 0.004 * np.sin((x - c) * 130 + s)
        e = np.maximum(np.abs(y - y0) - 0.0032, np.maximum(np.abs(x - c) - 0.014 - 0.012 * t, np.maximum(z - 0.016, low + 0.4 * np.abs(x - c) - z)))
        out = e if out is None else np.minimum(out, e)
    return out * 0.8


def tail_mask(P):
    x, _, z = head_at(P)
    low = np.where(x > 0, -0.21, -0.17)
    v = z - low
    return np.maximum(smoothstep(0.003, 0.002, np.abs(v - 0.022)), smoothstep(0.003, 0.002, np.abs(v - 0.034)))


def turban_jewel(P):
    """กระจังทองกลางหน้าผาก"""
    d, _, (x, y, z) = turban_base(P)
    v = z - 0.05
    leaf = np.minimum(ogive(x, v, 0.021, 0.078, 1.8), ogive(np.abs(x) - 0.019, v, 0.013, 0.046, 1.8))
    line = 0.002 * smoothstep(0.003, 0.0015, np.abs(leaf + 0.0055))
    return np.maximum(smax(shell(d, 0.0, 0.0105 + line), leaf, 0.003), y)


def turban_gem(P):
    d, _, (x, _, z) = turban_base(P)
    return S.length(x / 0.0095, (z - 0.068) / 0.013, (d - 0.0105) / 0.0075) * 0.008 - 0.008


# ---------- body_es: ชุดคลุมเวท ----------
def robe_base(P):
    """ตัว + แขนเสื้อกว้างผืนเดียว → (ระยะ, แกนแขน)"""
    ax = (np.abs(P[0]), P[1], P[2])
    r = B.mf(1.0, 0.86)
    u, v, w = B.ARM.local(ax)
    bell = 0.004 + 0.034 * smoothstep(0.1, 0.4, w) ** 1.3
    sleeve = cap((u, v, w), (0.002, 0, 0.0), (0.0, 0, 0.42), 0.064 * r, 0.05 * r) - bell
    return smin(smax(vest_base(P), 1.0 - P[2], 0.01), sleeve, 0.045), w


SLEEVE_END = 0.385


def robe_neck(P):
    """สาบไขว้คอวี (ลบ = ช่องเปิด)"""
    x, y, z = P
    front = np.minimum((z - 1.345 - 1.75 * np.abs(x)) * 0.5, 0.07 - np.abs(x))
    back = 0.062 - S.length(x, z - 1.578)
    return np.maximum(np.where(y < 0.012, front, -1.0), back)


def robe_region(P):
    ax = np.abs(P[0])
    _, w = robe_base(P)
    far = smoothstep(B.SHOULDER.x + B.mf(-0.01, 0.045), B.SHOULDER.x + B.mf(0.05, 0.1), ax)  # หญิงเริ่มพ้นสะโพก ชายเสื้อไม่ย้อยใต้กระโปรง
    return smax(robe_neck(P), np.maximum(1.04 - P[2] - 0.6 * far, np.where(far > 0, w - SLEEVE_END, -1.0)), 0.004)


def robe_top(P):
    d, w = robe_base(P)
    a = np.arctan2(P[1], np.abs(P[0]) - B.SHOULDER.x)
    fold = 0.0035 * np.sin(a * 5 + w * 26) * smoothstep(0.1, 0.3, w) - 0.0022 * np.abs(np.sin(P[2] * 30 + 13 * np.abs(P[0]))) * smoothstep(1.34, 1.2, P[2]) * (w < 0.1)
    return smax(shell(d, 0.004, 0.0142 + fold), robe_region(P), 0.004)


def sprigs(u, v, n):
    """ดอกลอยสี่กลีบเรียงสลับแถว n ดอกต่อเมตร"""
    row = np.floor(v * n)
    a, b = S.cell(u + (row % 2) * 0.5 / n, n), S.cell(v, n)
    rho, _, petal = polar(a, b, 4)
    return smoothstep(0.02, -0.02, rho - 0.06 - 0.1 * petal**2) * 0.95


def robe_mask(P):
    """กรวยเชิงทองปลายแขน"""
    _, w = robe_base(P)
    u, v, _ = B.ARM.local((np.abs(P[0]), P[1], P[2]))
    k = SLEEVE_END - w
    on = np.abs(P[0]) > B.SHOULDER.x + 0.05
    around = np.arctan2(v, u) * 0.075
    motif = np.where(np.abs(P[0]) > B.SHOULDER.x - 0.01, sprigs(around, w + 0.05, 12) * (k > 0.18), sprigs(P[0], P[2] + 0.02, 11))
    if B.SEX == "f":  # ใต้วงแขนผ้ายืดตอนยกแขน ไม่มีดอก
        ax = np.abs(P[0])
        motif = motif * ~np.where(ax > B.SHOULDER.x - 0.01, (u < 0.01) & (w < 0.24), (ax > 0.088) & (P[2] > 1.2) & (P[2] < 1.44))
    cones = hem_cones(np.arctan2(v, u) / (2 * math.pi), (k - 0.034) * 3, 12, 0.13)
    return np.maximum(np.maximum(cones, smoothstep(0.003, 0.0018, np.abs(k - 0.03))) * on, motif)


def robe_trim(P):
    """กุ๊นปลายแขนและสาบคอ"""
    d, w = robe_base(P)
    cuff = np.maximum(np.maximum(w - SLEEVE_END - 0.002, SLEEVE_END - 0.018 - w), B.SHOULDER.x + 0.05 - np.abs(P[0]))
    r = robe_neck(P)
    lapel = np.maximum(np.maximum(r - 0.002, -(r + 0.024)), np.maximum(1.06 - P[2], np.abs(P[0]) - 0.13))
    seam = np.maximum(np.abs(P[0] + 0.004 - 0.03 * (1.33 - P[2])) - 0.012, np.maximum(np.maximum(1.06 - P[2], P[2] - 1.35), P[1]))
    return smax(shell(d, 0.003, 0.0185), np.minimum(np.minimum(cuff, lapel), seam), 0.004)


def robe_trim_mask(P):
    """ลายประจำยามเรียงบนสาบ"""
    r = robe_neck(P)
    a, b = np.abs(r + 0.0115), np.abs(S.cell(P[2], 38)) / 38
    return smoothstep(0.007, 0.0055, a + b) * (P[2] > 1.3)


def obi(P):
    """ผ้ารัดเอวกว้างเหนือเข็มขัด"""
    z = P[2] + 0.01 * np.cos(np.arctan2(P[0], -P[1]))
    fold = 0.0025 * np.sin(z * 260 + 0.8 * np.sin(np.arctan2(P[0], -P[1]) * 3))
    return smax(shell(vest_base(P), 0.011, 0.0215 + fold), np.maximum(1.058 - z, z - 1.15), 0.005)


def under_robe(P):
    """ผิวใต้เสื้อคลุม: หญิงซ่อนลึกเข้าไปในแขนเสื้อ มองเข้าปากแขนไม่เห็นรอยตัด"""
    return np.maximum(robe_region(P), robe_base(P)[1] - SLEEVE_END + B.mf(0, 0.17))


def under_obi(P):
    """เสื้อคลุมใต้ผ้ารัดเอว (หญิง) กันโผล่ตอนงอตัว ไม่รวมแขนเสื้อที่สูงเท่ากัน"""
    z = P[2] + 0.01 * np.cos(np.arctan2(P[0], -P[1]))
    return np.maximum(np.maximum(B.mf(9, 1.063) - z, z - 1.143), S.length(P[0], P[1]) - 0.2)


HEM = 0.505


def skirt_at(P):
    """กระโปรงคลุมผ่าหน้า บานลงถึงใต้เข่า → (ระยะ, ระยะขอบ, มุม)"""
    x, y, z = P
    t = np.clip((1.04 - z) / 0.6, 0, 1)
    th = np.arctan2(np.abs(x), -(y - 0.012))
    d = smin(hip_cone(P, -0.004), B.clothed(P), 0.035) - 0.007 - 0.006 * smoothstep(0.99, 0.9, z)
    wave = (0.013 * np.sin(th * 9 + 1.2) + 0.006 * np.sin(th * 21 + 2 * t)) * smoothstep(0.1, 1, t)
    open_at = (0.24 + 0.3 * t - th) * (0.19 + 0.13 * t)
    hem = HEM + 0.05 * np.clip(np.cos(th), 0, 1) - z
    return d - wave, np.maximum(np.maximum(open_at, hem), z - 1.052), th


def skirt(P):
    d, r, _ = skirt_at(P)
    return smax(shell(d, 0.0, 0.0075), r, 0.004) * 0.9


def skirt_mask(P):
    _, r, th = skirt_at(P)
    v = -r
    border = smoothstep(0.003, 0.002, np.abs(v - 0.028))
    hem = P[2] - HEM - 0.05 * np.clip(np.cos(th), 0, 1)
    cones = hem_cones(th * 0.29, hem - 0.036, 16, 0.12) * (v > 0.034)
    return np.maximum(np.maximum(border, cones), sprigs(th * 0.22, P[2], 11) * (hem > 0.19) * (v > 0.05))


def skirt_trim(P):
    d, r, _ = skirt_at(P)
    return smax(shell(d, -0.0015, 0.0105), np.maximum(r - 0.001, np.maximum(-(r + 0.018), P[2] - 1.04)), 0.004) * 0.9


def tail_chain_weights(P):
    k = smoothstep(1.0, 0.94, P[2])
    return {"hips": 1 - k, "front1": k}


def fitted_weights(P):
    """น้ำหนักของผิวคนที่อยู่ใต้ผ้าจุดนั้น ผ้ากับผิวจึงงอไปด้วยกัน"""
    h, d = 0.004, B.skin(P)
    g = [(B.skin(tuple(q + h * (i == k) for k, q in enumerate(P))) - d) / h for i in range(3)]
    n = np.maximum(S.length(*g), 1e-3)
    return B.skin_weights(tuple(q - d * a / n for q, a in zip(P, g)))


def skirt_weights(P):
    """ตามต้นขาแต่ละข้าง ตะเข็บหลังแบ่งครึ่ง"""
    k = smoothstep(B.mf(0.985, 1.02), B.mf(0.86, 0.74), P[2])  # หญิงไล่ยาวกว่า ชายผ่าหน้าไม่หักเป็นขั้น
    left = smoothstep(-0.07, 0.07, P[0])
    calf = 0.3 * smoothstep(0.62, 0.5, P[2]) * smoothstep(-0.02, 0.07, P[1])  # ชายหลังถูกน่องดันตอนพับเข่า
    out = {"hips": 1 - k}
    for s, w in ((".L", k * left), (".R", k * (1 - left))):
        out["thigh" + s], out["shin" + s] = w * (1 - calf), w * calf
    return out


def tail_weights(P):
    k = smoothstep(0.02, -0.08, P[2] - B.HEAD.z)
    return {"head": 1 - k, "tail": k}


# ---------- ส่วนที่มองไม่เห็นใต้ของสวม ----------
# ชุด → {ชิ้นใน: (ฟังก์ชันระยะ, ระยะเผื่อจากขอบชุด)} · จุดที่ลึกกว่าระยะเผื่อเข้ากลุ่ม "under:<ชุด>" แล้ว render_sprites.py ซ่อนเมื่อสวมชุดนั้น
def all_f(P):
    """ซ่อนทั้งชิ้นเฉพาะหญิง"""
    return P[2] * 0 + B.mf(1, -1)


def under_glove(P):
    """มือใต้ถุงมือหนังเปิดนิ้ว (หญิง)"""
    if B.SEX == "f":
        return hands.glove_edge((np.abs(P[0]), P[1], P[2]))
    return B.ARM.local((np.abs(P[0]), P[1], P[2]))[2] - B.WRIST_AT + 9


def under_royal(P):
    """ผิวใต้เสื้อในกับปลอกแขนของชุดทอง (หญิง)"""
    if B.SEX == "m":
        return P[2] * 0 + 1
    return np.minimum(padded_region(P) + 0.03, B.ELBOW_AT + 0.13 - B.ARM.local((np.abs(P[0]), P[1], P[2]))[2])


def under_panel(P):
    """ผ้านุ่งใต้ผ้าหน้าของชุดทอง (หญิง)"""
    x = np.abs(P[0])
    t = np.clip((0.99 - P[2]) / 0.56, 0, 1)
    return np.maximum(np.maximum(x - B.mf(-9, 0.05) - 0.04 * t, P[1]), np.maximum(0.456 + 0.6 * x - P[2], P[2] - 1.02))


def under_cuff(P):
    """ท่อนแขนใต้ปลอกแขนหนัง (หญิง)"""
    return B.ELBOW_AT + B.mf(9, 0.13) - B.ARM.local((np.abs(P[0]), P[1], P[2]))[2]


def under_quiver(P):
    """ผ้าคลุมใต้กระบอกลูกธนู"""
    x, _, w = quiver_local(P)
    return np.maximum(np.abs(x) - B.mf(-9, 0.042), np.maximum(-w, w - 0.4))


BELT = {"plait_belt": (all_f, 0.0), "plait_buckle": (all_f, 0.0)}  # เข็มขัดถักของชุดผ้า ไม่ใส่ซ้อนใต้เกราะหรือเข็มขัดอื่น
UNDER = {
    "cloth": {"skin": (lambda P: outfit_f.under_halter(P) if B.SEX == "f" else P[2] * 0 + 1, 0.0), "leg.L": (lambda P: 0.5 - P[2], 0.0), "leg.R": (lambda P: 0.5 - P[2], 0.0)},
    "body_ar": {"skin": (padded_region, 0.03), "breast_cloth": (lambda P: P[2] * 0 - 1, 0.0), "collar": (all_f, 0.0), **BELT},  # เสื้อบุนวมคอตั้งแทนผ้าแถบทั้งผืน
    "body_es": {
        "skin": (under_robe, 0.03),
        "breast_cloth": (robe_region, 0.03),
        "sash": (robe_region, 0.006),
        "robe_top": (under_obi, 0.0),
        "robe_trim": (under_obi, 0.0),
        "skirt": (lambda P: B.mf(9, 1.052) - P[2], 0.0),
        **BELT,
    },
    "body_ev": BELT,  # หญิงเติมใน vanguard.build
    "belt_leather": BELT,
    "belt_chain": BELT,
    "royal": {
        "skirt": (under_panel, 0.0),
        "skirt_trim": (under_panel, 0.0),
        "skin": (under_royal, 0.0),
        "breast_cloth": (all_f, 0.0),
        "collar": (all_f, 0.0),
        "hand.L": (all_f, 0.0),
        "hand.R": (all_f, 0.0),
        **BELT,
    },
    "boots_ev": {"leg.L": (all_f, 0.0), "leg.R": (all_f, 0.0)},
    "quiver_over": {"cape": (under_quiver, 0.0), "robe_trim": (under_strap, 0.0), "robe_top": (under_strap, 0.0)},
    "gloves_ev": {"skin": (under_cuff, 0.0), "hand.L": (under_glove, 0.005), "hand.R": (under_glove, 0.005)},
    "gloves_ar": {"skin": (lambda P: B.ELBOW_AT + 0.13 - B.ARM.local((np.abs(P[0]), P[1], P[2]))[2], 0.0), "hand.L": (all_f, 0.0), "hand.R": (all_f, 0.0)},
}


def hide_under(part):
    """กลุ่มจุดของชิ้นในที่ถูกชุดคลุมมิด ท่าไหนก็ไม่มีวันโผล่"""
    out = {}
    for group, parts in UNDER.items():
        if part in parts:
            fn, pad = parts[part]
            out["under:" + group] = lambda P, fn=fn, pad=pad: fn(P) < -pad
    return out


# ---------- ประกอบ ----------
def materials():
    m, brass = S.material, ("#a9772f", 0.4, 1.0)
    m("wood", ("#4d2a17", 0.5, 0.0), grain=0.4, grain_scale=90, dirt=0.6)
    m("bow_wood", ("#3a1610", 0.32, 0.0), coat=0.35, grain=0.15, grain_scale=80, dirt=0.5)
    m("brass", brass, grain=0.2, grain_scale=120, dirt=0.7)
    m("plate", ("#8b939b", 0.34, 0.95), brass, grain=0.14, grain_scale=120, dirt=0.75)
    m("padded", ("#6e211d", 0.85, 0.0), sheen=0.12, grain=0.35, grain_scale=220, dirt=0.6)
    m("plum", ("#3a2456", 0.75, 0.0), ("#cf9a3e", 0.42, 0.75), sheen=0.14, grain=0.3, grain_scale=250, dirt=0.5)
    m("saffron", ("#934e1b", 0.8, 0.0), ("#5a1f2a", 0.8, 0.0), sheen=0.12, grain=0.3, grain_scale=250, dirt=0.45)
    m("feather", ("#c9352b", 0.75, 0.0), ("#1d2430", 0.7, 0.0), sheen=0.1, grain=0.35, grain_scale=220, dirt=0.3)
    m("orb", ("#2fd6c0", 0.08, 0.0), coat=0.8, emit=0.3)
    m("string", ("#e8dcc0", 0.7, 0.0))
    m("fletch", ("#c9352b", 0.8, 0.0), grain=0.3, grain_scale=200, dirt=0.3)


def build(wear, add, f):
    c = B.ARM.world(*B.GRIP)
    chest = ["chest", "spine", "hips"]

    def held(s0, s1, r):
        """กล่องของอาวุธมือขวาที่ยาวจาก s0 ถึง s1"""
        return ((-c.x - r, c.y - s1, c.z - r), (-c.x + r, c.y - s0, c.z + r))

    wear("axe")
    add("axe_head", axe_head, *held(0.32, 0.61, 0.23), 0.0015 * f, "edge", "hand.R", mask=axe_mask, ratio=0.4)
    add("axe_haft", axe_haft, *held(-0.2, 0.53, 0.04), 0.0018 * f, "wood", "hand.R", ratio=0.5)
    add("axe_wrap", axe_wrap, *held(-0.12, 0.43, 0.04), 0.0014 * f, "strap", "hand.R", smooth=1, ratio=0.5)
    add("axe_cap", axe_cap, *held(-0.23, 0.44, 0.04), 0.0014 * f, "brass", "hand.R", smooth=1, ratio=0.5)

    wear("staff")
    add("staff_haft", staff_haft, *held(-0.26, 0.62, 0.04), 0.0018 * f, "wood", "hand.R", ratio=0.5)
    add("staff_wrap", staff_wrap, *held(-0.12, 0.11, 0.04), 0.0014 * f, "indigo", "hand.R", smooth=1, ratio=0.5)
    add("staff_brass", staff_brass, *held(-0.32, 0.9, 0.12), 0.0015 * f, "brass", "hand.R", smooth=1, ratio=0.4)
    add("staff_orb", staff_orb, *held(0.64, 0.84, 0.06), 0.0013 * f, "orb", "hand.R", smooth=0)

    wear("dagger")
    add("kris_blade", kris_blade, *held(0.07, 0.46, 0.07), 0.0011 * f, "edge", "hand.R", mask=kris_mask, ratio=0.4)
    add("kris_brass", kris_brass, *held(-0.17, 0.1, 0.07), 0.0012 * f, "brass", "hand.R", smooth=1, ratio=0.5)
    add("kris_hilt", kris_hilt, *held(-0.17, 0.08, 0.07), 0.0014 * f, "bow_wood", "hand.R", smooth=1, ratio=0.5)

    wear("bow")
    bow_box = ((c.x - 0.22, c.y - 0.8, c.z - 0.13), (c.x + 0.13, c.y + 0.8, c.z + 0.24))
    add("bow_limb", bow_limb, *bow_box, 0.0018 * f, "bow_wood", bow_weights, ratio=0.5)
    add("bow_brass", bow_brass, *bow_box, 0.0016 * f, "brass", bow_weights, smooth=1, ratio=0.5)
    add("bow_grip", bow_grip, *bow_box, 0.0016 * f, "band", bow_weights, smooth=1, ratio=0.5)
    add("bow_string", bow_string, *bow_box, 0.0014 * f, "string", string_weights, smooth=1, steps=1000)
    fly = ((c.x - 0.2, c.y - 0.09, c.z - 0.46), (c.x + 0.57, c.y - 0.02, c.z + 0.2))
    for part, mat, vox in (("wood", "cord", 0.0016), ("head", "iron", 0.0012), ("vane", "fletch", 0.0011)):
        add("arrow_" + part, arrow(part), *fly, vox * f, mat, "arrow", smooth=1, ratio=0.6)
    if B.SEX == "f":  # หญิง: ไม่สวมเกราะ = แนบเสื้อ · สวมเกราะ = ทับเกราะ render_sprites.py เลือกให้เอง
        wear("quiver_light")
        for part, mat, vox in (("wood", "cord", 0.0016), ("vane", "fletch", 0.0011)):
            add("lquiver_" + part, light(quiver_arrows(part)), (-0.22, 0.08, 1.36), (0.04, 0.23, 1.65), vox * f, mat, "chest", smooth=1, ratio=0.6)
        near = ((-0.17, 0.06, 1.06), (0.23, 0.23, 1.55))
        add("lquiver", light(quiver), *near, 0.002 * f, "hide", chest[:1], mask=light(quiver_mask), ratio=0.5)
        add("lquiver_brass", light(quiver_brass), *near, 0.0018 * f, "brass", chest[:1], ratio=0.5)
        add("lquiver_strap", light_strap, (-0.2, -0.17, 1.1), (0.2, 0.17, 1.6), 0.0014 * f, "strap", outfit_f.halter_weights, smooth=1, ratio=0.6)
        wear("quiver_over")
    for part, mat, vox in (("wood", "cord", 0.0016), ("vane", "fletch", 0.0011)):
        add("quiver_" + part, quiver_arrows(part), (-0.24, 0.14, 1.36), (0.0, 0.27, 1.65), vox * f, mat, "chest", smooth=1, ratio=0.6)
    back = ((-0.2, 0.12, 1.06), (0.2, 0.28, 1.55))
    add("quiver", quiver, *back, 0.002 * f, "hide", chest[:1], mask=quiver_mask, ratio=0.5)
    add("quiver_brass", quiver_brass, *back, 0.0018 * f, "brass", chest[:1], ratio=0.5)
    add("quiver_strap", quiver_strap, (-0.26, -0.2, 1.05), (0.26, 0.2, 1.56), 0.0024 * f, "strap", chest, ratio=0.4)

    trunk = ((-0.27, -0.21, 1.02), (0.27, 0.22, 1.57))
    shoulder = ((0.06, -0.15, 1.24), (0.42, 0.17, 1.62))
    arm_box, shin_box = ((0.2, -0.12, 0.82), (0.62, 0.13, 1.3)), ((0.02, -0.14, 0.08), (0.24, 0.15, 0.63))
    foot_box, hip_box = ((0.03, -0.22, -0.01), (0.23, 0.13, 0.26)), ((0.0, -0.32, 0.4), (0.4, 0.34, 1.07))
    head_box = ((-0.16, -0.18, 1.55), (0.16, 0.2, 1.96))

    wear("hair_under")  # ใช้แทน hair เมื่อสวมหมวก: ไม่มีจุก/มวย/ผ้าคาด
    add("hair_low", lambda P: B.hair(P, True), (-0.12, -0.13, 1.54), (0.12, 0.2, 1.75), 0.0012 * f, "hair", "head", smooth=1, ratio=0.4)

    wear("body_ar")
    add("padded", padded, (-0.36, -0.18, 1.14), (0.36, 0.19, 1.58), 0.0024 * f, "padded", fitted_weights, ratio=0.4)
    add("cuirass", cuirass, *trunk, 0.002 * f, "plate", chest[:2], mask=cuirass_mask, ratio=0.4)
    add("cuirass_trim", cuirass_trim, *trunk, 0.0024 * f, "brass", chest[:2], ratio=0.4)
    add("waist_lames", waist_lames, *trunk, 0.002 * f, "plate", chest, ratio=0.4)
    add("waist_rivets", rivets, *trunk, 0.0016 * f, "brass", chest, smooth=1)
    add("hip_plates", hip_plates, *hip_box, 0.0024 * f, "plate", hip_weights, mirror=True, ratio=0.4)
    add("hip_plates_trim", lambda P: hip_plates(P, True), *hip_box, 0.0026 * f, "brass", hip_weights, mirror=True, ratio=0.4)
    add("iron_shoulder", iron_shoulder, *shoulder, 0.0021 * f, "plate", shoulder_weights, mask=shoulder_mask, mirror=True, ratio=0.4)
    add("iron_shoulder_trim", lambda P: iron_shoulder(P, True), *shoulder, 0.0023 * f, "brass", shoulder_weights, mirror=True, ratio=0.4)

    wear("gloves_ar")
    add("iron_glove", iron_glove, *arm_box, B.mf(0.0022, 0.0013) * f, "strap", B.mf("hand.L", hands.weights), mirror=True, ratio=0.4)
    add("iron_hand", iron_hand, *arm_box, B.mf(0.0018, 0.0013) * f, "plate", B.mf("hand.L", hands.weights), mirror=True, ratio=0.5)
    add("iron_cuff", iron_cuff, *arm_box, 0.002 * f, "plate", "forearm.L", mask=iron_cuff_mask, mirror=True, ratio=0.4)
    add("iron_cuff_trim", iron_cuff_trim, *arm_box, 0.0021 * f, "brass", "forearm.L", mirror=True, ratio=0.4)

    wear("boots_ar")
    add("iron_shoe", iron_shoe, *foot_box, 0.002 * f, "plate", ["foot.L", "shin.L"], mirror=True, ratio=0.4)
    add("iron_sole", iron_sole, *foot_box, 0.0026 * f, "strap", "foot.L", mirror=True, ratio=0.4)
    add("iron_greave", iron_greave, *shin_box, 0.0021 * f, "plate", "shin.L", mask=iron_greave_mask, mirror=True, ratio=0.4)
    add("iron_greave_trim", iron_greave_trim, *shin_box, 0.0023 * f, "brass", "shin.L", mirror=True, ratio=0.4)
    if B.SEX == "m":  # หญิงนุ่งผ้ายาวคลุมเข่า
        add("iron_knee", iron_knee, (0.02, -0.16, 0.42), (0.23, 0.05, 0.64), 0.0021 * f, "brass", "shin.L", mirror=True, ratio=0.4)

    wear("belt_chain")
    add("chain_belt", chain_belt, (-0.3, -0.26, 0.92), (0.3, 0.26, 1.09), 0.0015 * f, "iron", "hips", smooth=1, ratio=0.4)
    add("chain_tail", chain_tail, (-0.06, -0.25, 0.78), (0.0, -0.15, 1.02), 0.0014 * f, "brass", tail_chain_weights, smooth=1)
    add("chain_buckle", chain_buckle, (-0.06, -0.21, 0.96), (0.06, -0.1, 1.08), 0.0015 * f, "brass", "hips", smooth=1)

    wear("helm_ar")
    add("helm_iron", helm_iron, *head_box, 0.0019 * f, "plate", "head", ratio=0.4)
    add("helm_brass", helm_brass, *head_box, 0.0017 * f, "brass", "head", ratio=0.4)
    add("neck_guard", neck_guard, *head_box, 0.0015 * f, "plate", "head", smooth=1, ratio=0.4)
    add("neck_guard_trim", neck_guard_trim, *head_box, 0.0019 * f, "brass", "head", ratio=0.4)

    wear("helm_ev")
    add("leather_cap", leather_cap, *head_box, 0.0018 * f, "hide", "head", mask=leather_cap_mask, ratio=0.4)
    add("leather_cap_trim", leather_cap_trim, *head_box, 0.0019 * f, "indigo", "head", ratio=0.4)
    add("cap_band", cap_band, *head_box, 0.0018 * f, "strap", "head", ratio=0.4)
    add("cap_iron", cap_iron, *head_box, 0.0015 * f, "iron", "head", smooth=1)
    add("feathers", feathers, (0.08, -0.04, 1.66), (0.16, 0.18, 1.9), 0.0011 * f, "feather", "head", mask=feather_mask, smooth=1, ratio=0.5)

    wear("helm_es")
    add("turban", turban, *head_box, 0.0017 * f, "plum", "head", mask=turban_mask, ratio=0.4)
    add("turban_tail", turban_tail, (-0.08, 0.1, 1.42), (0.08, 0.24, 1.7), 0.0016 * f, "saffron", tail_weights, mask=tail_mask, smooth=1, ratio=0.5)
    add("turban_jewel", turban_jewel, (-0.05, -0.16, 1.7), (0.05, -0.06, 1.82), 0.0012 * f, "brass", "head", smooth=1, ratio=0.5)
    add("turban_gem", turban_gem, (-0.02, -0.16, 1.71), (0.02, -0.08, 1.77), 0.0011 * f, "orb", "head", smooth=1)

    wear("body_es")
    add("robe_top", robe_top, (-0.55, -0.22, 1.0), (0.55, 0.22, 1.57), 0.0025 * f, "plum", fitted_weights, mask=robe_mask, ratio=0.4)
    add("robe_trim", robe_trim, (-0.55, -0.22, 1.0), (0.55, 0.22, 1.57), 0.0022 * f, "saffron", fitted_weights, mask=robe_trim_mask, ratio=0.4)
    add("obi", obi, *trunk, 0.0024 * f, "saffron", chest, ratio=0.4)
    both = ((-0.4, -0.34, 0.41), (0.4, 0.36, 1.07))
    add("skirt", skirt, *both, 0.0026 * f, "plum", skirt_weights, mask=skirt_mask, ratio=0.4)
    add("skirt_trim", skirt_trim, *both, 0.0026 * f, "saffron", skirt_weights, ratio=0.4)
