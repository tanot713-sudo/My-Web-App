"""ชาวบ้าน Himavanta: แต่งตัวฐานชาย/หญิงจาก body.py ด้วยเสื้อผ้า ผม ของติดตัว และท่ายืนของแต่ละคน

ตัวฐาน (ทำครั้งเดียวต่อเพศ):
  blender -b --factory-startup -P tools/rpg-models/vanguard.py -- --sex m --coarse 2 --only body,cloth,sandals --out E:/rpg-build/models/npc_base_m.blend
แต่งตัว:
  blender -b E:/rpg-build/models/npc_base_m.blend -P tools/rpg-models/npcs.py -- --who villager
เรนเดอร์:
  blender -b E:/rpg-build/models/npc_villager.blend -P tools/rpg-models/render_sprites.py -- --kind npc_villager --anims idle --out <โฟลเดอร์>

หนึ่งคน = หนึ่งรายการใน WHO: สร้างชิ้นด้วย parts() ย้อมสีผ้าพื้นด้วย dye และตั้งท่าด้วย pose
"""

import argparse
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import body as B
import items
import outfit_f
import sculpt as S
from sculpt import Part, ell, path, smax, smin, smoothstep


# ---------- ผม ----------
def crop(P):
    """ผมสั้นชาย: ปอยสั้นหวีไปข้างหลัง ข้างบาง"""
    x, y, z = Q = B.head_local(P)[1]
    a = np.arctan2(x, y + 0.13)  # แนวปอยแผ่จากหน้าผาก
    tuft = 0.0042 * np.abs(np.sin(a * 13 + 2.2 * np.sin(y * 45) + z * 14)) + 0.0022 * np.sin(a * 31 - y * 70)
    top = smoothstep(0.03, 0.09, z)
    return smax(B.hair_cap(Q) - 0.002 - 0.007 * top - tuft * (0.35 + top), (B.hairline(y) + 0.006 - z) * 0.7, 0.006)


def swept(P):
    """ผมหญิงรวบมวยต่ำหลังศีรษะ"""
    x, y, z = Q = B.head_local(P)[1]
    a = np.arctan2(x, z + 0.03) * 1.4
    comb = 0.0011 * np.sin(a * 24 + 0.8 * np.sin(a * 7 + z * 30)) + 0.0006 * np.sin(a * 57)
    d = smax(B.hair_cap(Q) - 0.0035 + comb, (B.hairline(y) + 0.004 - z) * 0.7, 0.008)
    u, v = x, z + 0.012
    twist = 0.0024 * np.sin(3 * np.arctan2(u, v) + 260 * S.length(u, v))
    return smin(d, ell(Q, (0, 0.118, -0.012), (0.049, 0.036, 0.045)) + twist, 0.006)


def flower(P):
    """ดอกลีลาวดีทัดหู: ห้ากลีบ → ระยะผิว"""
    x, y, z = [p - c for p, c in zip(P, B.HEAD)]
    u, v, n = (z - 0.034) / 1.7, (y - 0.004) / 1.7, (x - 0.1) / 1.7
    a = np.arctan2(u, v)
    k = S.cell(a / (2 * math.pi), 5) * 2 * math.pi / 5
    r = S.length(u, v)
    return ell((r * np.cos(k), r * np.sin(k), n - 0.25 * r), (0.017, 0, 0), (0.0165, 0.0105, 0.0035)) * 1.7


def flower_mask(P):
    return smoothstep(0.024, 0.01, S.length(P[1] - B.HEAD.y - 0.004, P[2] - B.HEAD.z - 0.034))


# ---------- เสื้อม่อฮ่อม ----------
SLEEVE = 0.215


def neck_cut(P):
    """< 0 = ช่องคอเสื้อ: รอบคอ + ผ่าหน้ารูปตัววี"""
    x, y, z = P
    ring = np.maximum(S.length(x, (y - 0.02) * 0.92) - 0.083, np.where(y < 0.03, 1.44, 1.5) - z)
    vee = np.maximum((np.abs(x) - 0.36 * (z - 1.345)) * 0.9, y + 0.01)
    return np.minimum(ring, vee)


def shirt(P, sleeve_len=SLEEVE, low=1.058):
    side = (np.abs(P[0]), P[1], P[2])
    w = B.ARM.local(side)[2]
    x, y, z = P
    th = np.arctan2(x, -y)
    sag = smoothstep(1.32, 1.08, z)
    fold = 0.0035 * sag * np.sin((z + 0.03 * np.sin(2 * th + 0.6)) * 95) + 0.004 * np.sin(th * 9 + 6 * z) * smoothstep(1.42, 1.2, z)
    trunk = items.vest_base(P) - 0.012 - 0.008 * sag - fold
    cuff = 0.0022 * smoothstep(0.02, 0.014, sleeve_len - w)
    sleeve = B.arm(side) - 0.013 - 0.05 * np.clip(w, 0, 0.3) - cuff - 0.0016 * np.sin(w * 90 + 3 * z)
    d = smin(smax(trunk, low - z, 0.01), smax(sleeve, w - sleeve_len, 0.006), 0.035)
    d = smax(d, 0.004 - B.skin(P), 0.003)
    return smax(d, -neck_cut(P), 0.004)


def shirt_mask(P):
    """ขอบกุ๊นคอและแนวกระดุมผ้า"""
    x, y, z = P
    rim = smoothstep(0.013, 0.01, neck_cut(P))
    knots = (np.abs(S.cell(z, 1 / 0.055)) < 0.13) & (np.abs(x) < 0.03) & (y < 0) & (z < 1.36) & (z > 1.06)
    return np.maximum(rim, 1.0 * knots)


# ---------- ผ้าขาวม้าพาดบ่า ----------
def shoulder_cloth(P):
    """พาดบ่าซ้ายของตัวละคร ชายห้อยหน้าและหลัง"""
    x, y, z = P
    low = np.where(y < 0.01, 1.13, 1.16)
    base = np.minimum(shirt(P), items.vest_base(P) - 0.02)
    pleat = 0.0035 * np.sin((x - 0.1) * 190 + 2 * np.sin(z * 14))
    lane = np.abs(x - 0.105 - 0.05 * (1.5 - z) * (z < 1.5)) - 0.04
    return smax(S.shell(base, 0.001, 0.0105 + pleat), np.maximum(lane, np.maximum(low - z, 1.3 - z - 9 * (np.abs(y) > 0.02))), 0.004)


def cloth_check(P):
    """ลายตาหมากรุกบนผ้าพาดบ่า"""
    v = np.where(np.abs(P[1]) > 0.03, P[2], P[1])
    a, b = S.cell(P[0], 42) > 0, S.cell(v, 42) > 0
    return np.where(a & b, 1.0, np.where(a | b, 0.5, 0.0))


# ---------- สไบ ----------
def sabai_lane(P):
    """ระยะจากแนวกลางสไบ: เอวขวาขึ้นบ่าซ้ายของตัวละคร"""
    return (P[0] + 0.012) * 0.86 - (P[2] - 1.29) * 0.51


def sabai(P):
    x, y, z = P
    r = sabai_lane(P)
    base = smin(B.torso(P), smin(outfit_f.halter(P), outfit_f.bodice(P) - 0.006, 0.006), 0.012)
    pleat = 0.0026 * np.sin(r * 330 + 1.5 * np.sin(z * 11))
    band = smax(S.shell(base, 0.001, 0.0115 + pleat), np.maximum(np.abs(r) - 0.052, 1.085 - z), 0.003)
    t = np.clip((1.49 - z) / 0.7, 0, 1)
    hang = 0.098 + 0.06 * np.sqrt(t) + 0.012 * t + 0.0055 * np.sin(x * 130 + 2 * t)
    tail = np.maximum(np.abs(y - hang) - 0.0035, np.maximum(np.abs(x - 0.1 - 0.012 * t) - 0.044 - 0.018 * t, np.maximum(z - 1.475, 0.8 - z)))
    return smin(band, tail * 0.85, 0.012)


def sabai_mask(P):
    """แถบทองริมสไบ และเชิงชายหลัง"""
    x, y, z = P
    front = smoothstep(0.036, 0.04, np.abs(sabai_lane(P))) * (np.abs(sabai_lane(P)) < 0.06)
    back = (y > 0.09) & (z < 1.44)
    foot = smoothstep(0.9, 0.89, z) * (0.45 + 0.55 * (np.abs(S.cell(x, 60)) < 0.28))
    return np.where(back, foot, front)


def sabai_weights(P):
    k = smoothstep(0.06, 0.1, P[1]) * smoothstep(1.46, 1.36, P[2])
    far = smoothstep(1.2, 1.0, P[2])
    trunk = outfit_f.halter_weights(P)
    out = {b: w * (1 - k) for b, w in trunk.items()}
    out["cape1"], out["cape2"] = k * (1 - far), k * far
    return out


# ---------- ชิ้นที่หลายคนใช้ ----------
def head_at(P):
    return [p - c for p, c in zip(P, B.HEAD)]


def crop_low(P):
    """ผมสั้นใต้หมวก ไม่มีส่วนเหนือขอบหมวก"""
    return smax(crop(P) + 0.004, head_at(P)[2] - 0.045, 0.006)


def ngob(P):
    """งอบสานทรงกรวย"""
    x, y, z = head_at(P)
    y = y - 0.012
    rho, a = S.length(x, y), np.arctan2(x, y)
    weave = 0.0012 * np.sin(a * 40) * np.sin(rho * 330)
    top = 0.186 - 0.5 * rho - 0.16 * y - 0.05 * np.exp(-rho / 0.03) * 0.3
    sheet = np.abs(z - top) * 0.88 - 0.0045 - weave - 0.003 * smoothstep(0.222, 0.23, rho)
    return smax(sheet, rho - 0.236, 0.003)


def ngob_mask(P):
    x, y, _ = head_at(P)
    rho = S.length(x, y - 0.012)
    return np.maximum(smoothstep(0.22, 0.226, rho), smoothstep(0.004, 0.002, np.abs(rho - 0.095)))


def straw_hat(P):
    """หมวกฟางปีกกว้างพับข้าง"""
    x, y, z = head_at(P)
    y = y - 0.01
    rho = S.length(x, y * 0.92)
    dome = smax(S.shell(ell((x, y, z), (0, 0, 0.052), (0.1, 0.112, 0.105)), 0, 0.006), 0.05 - z, 0.003)
    brim = smax(np.abs(z - 0.05 - 1.5 * x**2 + 0.1 * y) - 0.0042 - 0.0008 * np.sin(rho * 700), np.maximum(rho - 0.188, 0.09 - rho), 0.003)
    return smin(dome, brim * 0.85, 0.012)


def straw_mask(P):
    x, y, z = head_at(P)
    return smoothstep(0.018, 0.016, np.abs(z - 0.078)) * (S.length(x, y - 0.01) < 0.118)


BEARD_TOP = ([0, 0.024, 0.034, 0.05, 0.072, 0.085], [-0.098, -0.097, -0.072, -0.058, -0.03, 0.0])


def beard(long, wide=0.03):
    """เคราเต็มกรามเว้นปาก + ชายเครายาว long เมตรใต้คาง"""

    def fn(P):
        x, y, z = Q = head_at(P)
        ax = np.abs(x)
        comb = 0.0008 * np.sin((ax - y) * 520 + 1.2 * np.sin(z * 45)) + 0.0004 * np.sin((ax - y) * 1250 + z * 40)
        top = np.interp(ax, *BEARD_TOP)
        full = S.shell(B.face_skin(P), -0.002, 0.0012 + 0.0045 * smoothstep(0.0, 0.03, top - z) + comb)
        jaw = smax(full, np.maximum(z - top, np.maximum(y - 0.012, -0.142 - z)), 0.004)
        tip = path(Q, [(0, -0.088, -0.122), (0, -0.1, -0.122 - 0.5 * long), (0, -0.092, -0.122 - long)], [wide, wide * 0.85, 0.004], 0.01)
        return smin(jaw, tip - comb, 0.012)

    return fn


def bun_top(P):
    """ผมรวบขึ้นมวยกลางกระหม่อม"""
    x, y, z = Q = B.head_local(P)[1]
    a = np.arctan2(x, y - 0.03)
    d = smax(B.hair_cap(Q) - 0.004 + 0.0003 * np.sin(a * 44 + z * 20), (B.hairline(y) + 0.005 - z) * 0.7, 0.007)
    return smin(d, ell(Q, (0, 0.035, 0.153), (0.043, 0.043, 0.039)) + 0.0018 * np.sin(np.arctan2(x, y - 0.03) * 3 + z * 190), 0.003)


def twin_buns(P):
    """ผมเด็ก: หน้าม้าและจุกสองข้าง"""
    x, y, z = Q = B.head_local(P)[1]
    a = np.arctan2(x, y + 0.02)
    comb = 0.0011 * np.sin(a * 34 + z * 25)
    d = smax(B.hair_cap(Q) - 0.004 + comb, (B.hairline(y) + 0.003 - z) * 0.7, 0.007)
    bang = smax(B.hair_cap(Q) - 0.0075 + 0.0018 * np.sin(x * 330), np.maximum(0.034 + 0.004 * np.sin(x * 160) - z, y + 0.04), 0.004)
    ax = np.abs(x)
    buns = ell((ax, y, z), (0.066, 0.022, 0.105), (0.036, 0.036, 0.034)) + 0.0016 * np.sin(np.arctan2(ax - 0.066, y - 0.022) * 3 + z * 200)
    return np.minimum(smin(d, bang, 0.004), buns)


def ribbons(P):
    x, y, z = head_at(P)
    q = (np.abs(x), y, z)
    ring = ell(q, (0.057, 0.02, 0.083), (0.03, 0.031, 0.009))
    bow = np.minimum(ell(q, (0.068, -0.014, 0.09), (0.017, 0.006, 0.01)), ell(q, (0.042, -0.012, 0.094), (0.015, 0.006, 0.01)))
    return np.minimum(ring, bow)


def kerchief(P):
    """ผ้าคลุมผมผูกท้ายทอย"""
    x, y, z = Q = B.head_local(P)[1]
    d = B.hair_cap(Q) - 0.0085 + 0.0012 * np.sin(z * 170 + 6 * y)
    d = smax(d, (0.05 - 0.55 * (y + 0.09) - z) * 0.85, 0.006)
    d = smin(d, ell(Q, (0, 0.112, -0.015), (0.02, 0.014, 0.015)), 0.008)
    for s, low in ((1, -0.1), (-1, -0.085)):
        t = np.clip((-0.015 - z) / 0.08, 0, 1)
        d = np.minimum(d, np.maximum(np.abs(y - 0.118 - 0.02 * t) - 0.003, np.maximum(np.abs(x - s * (0.008 + 0.022 * t)) - 0.012 - 0.008 * t, np.maximum(z + 0.012, low - z))) * 0.85)
    return d


def dots(P):
    """ลายจุดบนผ้า"""
    x, y, z = head_at(P)
    a = np.arctan2(x, -y) * 0.09
    i = np.floor(z * 38)
    return smoothstep(0.32, 0.25, S.length(S.cell(a + 0.5 * (i % 2) / 38, 38), S.cell(z, 38)))


def headband(P):
    """มงคล/ผ้าคาดหัว ปมหลังห้อยสองชาย"""
    x, y, z = Q = B.head_local(P)[1]
    h = z - 0.052 + 0.32 * (y + 0.02)
    d = smax(S.shell(B.hair_cap(Q), 0.002, 0.0125 + 0.0015 * np.sin(np.arctan2(x, y) * 40 + h * 300)), np.abs(h) - 0.0105, 0.004)
    for s, low in ((1, -0.13), (-1, -0.1)):
        t = np.clip((0.02 - z) / 0.12, 0, 1)
        d = np.minimum(d, np.maximum(np.abs(y - 0.118 - 0.03 * t) - 0.003, np.maximum(np.abs(x - s * (0.006 + 0.03 * t)) - 0.009, np.maximum(z - 0.022, low - z))) * 0.85)
    return d


def hermit_cap(P):
    """ชฎาฤๅษี: ทรงกรวยซ้อนชั้น"""
    x, y, z = head_at(P)
    y = y - 0.014
    rho = S.length(x, y * 0.9)
    r = np.interp(z, [0.04, 0.075, 0.13, 0.19, 0.255, 0.3], [0.1, 0.103, 0.082, 0.056, 0.032, 0.006])
    step = 0.005 * np.abs(np.sin((z - 0.04) * 92))
    return smax((rho - r - step) * 0.85, 0.043 + 0.12 * y - z, 0.004)


def cap_rings(P):
    z = head_at(P)[2]
    return np.maximum(smoothstep(0.3, 0.5, np.abs(np.sin((z - 0.04) * 92))) * 0.0 + smoothstep(0.35, 0.2, np.abs(np.sin((z - 0.04) * 92))), z < 0.056)


# ---------- ชุด ----------
def hull(P, prof):
    """กระโปรง/เสื้อยาวทรงรี: prof = [(z, รัศมีข้าง, รัศมีหน้า-หลัง)] จากล่างขึ้นบน"""
    x, y, z = P
    zs, rx, ry = zip(*prof)
    a, b = np.interp(z, zs, rx), np.interp(z, zs, ry)
    k = S.length(x / a, (y - 0.012) / b)
    return (k - 1) * np.minimum(a, b) * 0.9


def tunic(low, sleeve_len=SLEEVE, flare=0.05):
    """เสื้อยาวคลุมสะโพกถึงระดับ low"""

    def fn(P):
        x, y, z = P
        th = np.arctan2(x, -y)
        fold = 0.007 * np.sin(th * 11 + 1.5 * np.sin(z * 9)) * smoothstep(1.02, low, z)
        skirt = hull(P, [(low, 0.21 + flare, 0.185 + flare), (0.9, 0.245, 0.21), (1.02, 0.205, 0.16), (1.12, 0.165, 0.13)]) - fold
        skirt = smax(S.shell(skirt, -0.012, 0.0), np.maximum(low - z, z - 1.1), 0.005)
        return smin(shirt(P, sleeve_len, 1.05), skirt, 0.02)

    return fn


def trunk_weights(P):
    k = smoothstep(1.12, 1.0, P[2])
    out = {b: w * (1 - k) for b, w in B.skin_weights(P).items()}
    out["hips"] = out.get("hips", 0) + k
    return out


def belt(z0, half, out=0.022, base=None):
    """แถบคาดเอวหนา out จากผิวเสื้อ"""

    def fn(P):
        return smax(S.shell((base or shirt)(P), -0.004, out - 0.012), np.abs(P[2] - z0) - half, 0.004)

    return fn


def apron(base, low, half, top=1.36):
    """ผ้ากันเปื้อน: แผ่นหน้า + สายคาดเอวรอบตัว + สายคล้องคอ"""

    def fn(P):
        x, y, z = P
        w = np.interp(z, [low, 1.02, 1.12, top], [half * 1.15, half, half * 0.85, half * 0.55])
        d = base(P)
        sheet = smax(S.shell(d, 0.001, 0.0125 + 0.002 * np.sin(x * 60 + 2 * np.sin(z * 12))), np.maximum(np.abs(x) - w, np.maximum(low - z, np.maximum(z - top, y + 0.01))), 0.004)
        tie = smax(S.shell(d, 0.001, 0.016), np.abs(z - 1.085) - 0.013, 0.004)
        neck = smax(S.shell(d, 0.001, 0.0125), np.maximum(np.abs(np.abs(x) - 0.075) - 0.009, np.maximum(np.where(y > 0.03, 1.49, top - 0.02) - z, z - 1.56)), 0.003)
        return np.minimum(sheet, np.minimum(tie, neck))

    return fn


def bracer(P):
    """ปลอกแขนหนัง"""
    d, Q = items.cuff_base(P)
    return smax(S.shell(d, -0.002, 0.007), np.maximum(B.ELBOW_AT + 0.07 - Q[2], Q[2] - B.WRIST_AT + 0.012), 0.004)


def wraps(P):
    """ผ้าพันแขนท่อนล่าง"""
    d, Q = items.cuff_base(P)
    lap = 0.0025 * np.abs(S.cell(Q[2] + np.arctan2(Q[0], Q[1]) * 0.004, 1 / 0.026))
    return smax(S.shell(d, -0.002, 0.003 + lap), np.maximum(B.ELBOW_AT + 0.09 - Q[2], Q[2] - B.WRIST_AT + 0.004), 0.003)


def arm_cord(P):
    """ประเจียดรัดต้นแขน"""
    u, v, w = B.ARM.local(P)
    d = smax(S.shell(B.arm(P), -0.002, 0.009 + 0.0018 * np.sin(np.arctan2(u, v) * 9 + w * 260)), np.abs(w - 0.15) - 0.01, 0.004)
    return d


def tool(add, name, fn, s0, s1, half, vox, mat, **kw):
    """ของในมือขวา: fn(หนา n, ตามด้าม s, ไปหน้า e) วัดจากจุดกำ"""
    g = B.ARM.world(*B.GRIP)
    c = (-g[0], g[1], g[2])
    add(name, lambda P: fn(*items.sword_local(P)), (c[0] - half, c[1] - s1 - 0.01, c[2] - half), (c[0] + half, c[1] - s0 + 0.01, c[2] + half), vox, mat, "hand.R", tool=True, **kw)


def pole(s0, s1, r, knots=0.0):
    def fn(n, s, e):
        return smax(S.length(n, e) - r - knots * np.sin(s * 40 + 1.3) ** 8, np.maximum(s0 - s, s - s1), 0.003)

    return fn


# ---------- หน้าเฉพาะคน ----------
# ปั้นต่อจากหัวฐานด้วยการดัดจุดรอบใบหน้า (พิกัดนับจาก B.HEAD, หน้าหันไป -y) ทุกชิ้นบนหัวดัดด้วยสนามเดียวกัน ตา ปาก คิ้ว ผมจึงไม่หลุดจากผิว
# bump = (จุดกลาง, รัศมี xyz, เลื่อน xyz, ขยาย xyz) ทำสองข้าง · fold = (ต้น, ปลาย, รัศมี, ลึก) ร่องผิวตามวัย
def reface(rig, bumps, folds, big=0):
    for o in rig.children:
        if o.type != "MESH":
            continue
        me = o.data
        co = np.empty(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get("co", co)
        P = co.reshape(-1, 3)
        near = P[:, 2] > 1.55
        if not near.any():
            continue
        Q = P[near] - np.array(B.HEAD, np.float32)
        move = np.zeros_like(Q)
        for c, rad, shift, grow in bumps:
            for m in (1, -1) if c[0] else (1,):
                at, sh = np.array((c[0] * m, *c[1:])), np.array((shift[0] * m, *shift[1:]))
                d = Q - at
                w = np.exp(-(((d / np.array(rad)) ** 2).sum(1)))[:, None]
                move += w * (sh + d * np.array(grow))
        if o.name in ("face", "lids"):
            for a, b, rad, deep in folds:
                for m in (1, -1) if a[0] or b[0] else (1,):
                    a1, b1 = np.array((a[0] * m, *a[1:])), np.array((b[0] * m, *b[1:]))
                    ab = b1 - a1
                    t = np.clip(((Q - a1) * ab)[:, [0, 2]].sum(1) / (ab[[0, 2]] ** 2).sum(), 0, 1)
                    d = np.linalg.norm((Q - a1 - t[:, None] * ab)[:, [0, 2]], axis=1)
                    move[:, 1] += np.where(Q[:, 1] < -0.03, deep * np.exp(-((d / rad) ** 2)) * np.sin(np.pi * (0.12 + 0.76 * t)), 0)
        P[near] += move
        k = big * smoothstep(1.53, 1.58, P[:, 2:3])  # เด็ก: หัวโตกว่าตัว
        P += (P - np.array((0, 0.005, 1.56), np.float32)) * k
        me.vertices.foreach_set("co", P.ravel())
        for n in ("custom_normal", "sharp_edge"):  # แสงคิดใหม่จากผิวที่ดัดแล้ว
            if n in me.attributes:
                me.attributes.remove(me.attributes[n])
        me.update()


def look(cheek=0.0, jaw=0.0, chin=0.0, nose=0.0, bridge=0.0, eye=0.0, mouth=0.0, smile=0.0, lines=0.0, brow=0.0):
    """ค่าหน้าหนึ่งคน → (bumps, folds) · 0 = หัวฐาน, 1 = เปลี่ยนเต็มที่, ลบ = ทางตรงข้าม (แก้มตอบ กรามแคบ จมูกแคบ ตาโต)"""
    bumps = [
        ((0.058, -0.052, -0.05), (0.034, 0.06, 0.04), (0.009 * cheek, -0.005 * cheek, 0.001), (0, 0, 0)),
        ((0.043, -0.05, -0.103), (0.04, 0.06, 0.035), (0.008 * jaw, 0, 0.004 * jaw), (0, 0, 0)),
        ((0, -0.1, -0.118), (0.034, 0.05, 0.027), (0, 0.003 * chin, 0.006 * chin), (0.17 * chin, 0, 0)),
        ((0, -0.113, -0.045), (0.024, 0.035, 0.021), (0, 0.001, 0.003 * nose), (0.4 * nose, -0.12 * nose, 0)),
        ((0, -0.105, -0.018), (0.012, 0.03, 0.02), (0, -0.005 * bridge, 0), (0, 0, 0)),
        ((0.034, -0.085, -0.002), (0.025, 0.04, 0.016), (0.001, 0, 0), (-0.06 * eye, 0, -0.29 * eye)),
        ((0, -0.1, -0.078), (0.035, 0.04, 0.014), (0, 0, 0), (0.15 * mouth, 0, 0.18 * mouth)),
        ((0.025, -0.09, -0.075), (0.012, 0.04, 0.012), (0.001 * smile, 0, 0.004 * smile), (0, 0, 0)),
        ((0.036, -0.09, 0.024), (0.03, 0.04, 0.012), (0, 0, 0.004 * brow), (0, 0, 0.25 * abs(brow))),
    ]
    folds = [((0.0225, -0.1, -0.05), (0.035, -0.09, -0.081), 0.0042, 0.0032 * lines)]
    if lines > 0.8:
        folds += [((0, -0.1, h), (0.034, -0.095, h + 0.002), 0.003, 0.0016 * lines) for h in (0.045, 0.057)]
    return bumps, folds if lines else []


def crop_grey(P):
    """ผมหงอกขมับและจอน"""
    x, y, z = [p - c for p, c in zip(P, B.HEAD)]
    return smoothstep(0.045, 0.0, z) * smoothstep(0.045, 0.065, np.abs(x)) * (0.55 + 0.45 * np.sin(z * 900 + y * 500))


def moustache(P):
    """หนวดบางเหนือปาก โค้งลงมุมปาก"""
    x, y, z = [p - c for p, c in zip(P, B.HEAD)]
    ax = np.abs(x)
    mid = -0.0615 - 7.5 * ax**2
    half = 0.0046 * smoothstep(0.034, 0.02, ax) * smoothstep(0.0, 0.004, ax + 0.002)
    hairs = 0.0005 * np.sin(ax * 2600 + z * 900)
    return smax(np.abs(B.face_skin(P)) - 0.0021 - hairs, smax(np.abs(z - mid) - half, y + 0.07, 0.001), 0.0015)


# ---------- ท่ายืน ----------
def stand(**kw):
    """ท่ายืนสบาย: น้ำหนักลงสองเท้า แขนปล่อยข้างตัว หายใจ 6 เฟรม"""
    calm = dict(
        B.GUARD, held=0, off=(0.0, 0.0, -0.012), hips=(0, 0, 0), spine=(1, 0, 0), chest=(1, 0, 0), neck=(0, 0, 0), head=(3, 0, 0),
        hl=(0.29, -0.05, 0.93), el=(0.35, 0.9, 0), shield=(1, -0.3, 0), hr=(-0.29, -0.05, 0.93), er=(-0.35, 0.9, 0), blade=(-0.1, -0.95, -0.3),
        fl=(0.115, -0.03, 0.095), fr=(-0.12, 0.03, 0.095), pl=(0, 0, 14), pr=(0, 0, -16), cape=(1, 1, 1), front=(0, 0),
    )  # fmt: skip
    calm.update(kw)

    def pose(t):
        s, c = math.sin(t * math.tau), math.cos(t * math.tau)
        return B.tweak(calm, off=(0.004 * s, 0, -0.003 + 0.003 * c), chest=(-1.4 * c, 0, 0.8 * s), head=(1.0 * c, 0, -2.5 * s), hr=(0, 0, 0.006 * c), hl=(0, 0, 0.006 * c), cape=(1.2 * s, 1.6 * s, 0))

    return pose


# ---------- แต่ละคน ----------
HEAD_BOX = ((-0.13, -0.14, 1.52), (0.13, 0.19, 1.86))
TRUNK = ["chest", "spine", "hips"]


def hair_mat(color="#17120f", grey="#8d8880", gloss=0.3):
    S.material("npc_hair", (color, 0.62, 0.0), (grey, 0.7, 0.0), grain=0.25, grain_scale=420, dirt=0.7, gloss=gloss)


def cloth_mat(name, a, b="#c9b48a", dirt=0.55):
    S.material(name, (a, 0.87, 0.0), (b, 0.85, 0.0), sheen=0.12, grain=0.32, grain_scale=250, dirt=dirt)


def hide_mat(name="hide", a="#5a3620", b="#c79a54"):
    S.material(name, (a, 0.55, 0.0), (b, 0.4, 0.6), grain=0.3, grain_scale=260, dirt=0.6)


def wood_mat():
    S.material("npc_wood", ("#7a5230", 0.7, 0.0), ("#b98a4e", 0.6, 0.0), grain=0.35, grain_scale=180, dirt=0.6)


def iron_mat():
    S.material("npc_iron", ("#6f757c", 0.4, 0.9), grain=0.2, grain_scale=200, dirt=0.6)


SHIRT_BOX = ((-0.4, -0.21, 0.98), (0.4, 0.21, 1.6))
FOOT = ((0.04, -0.2, -0.004), (0.24, 0.12, 0.2))
ARM_BOX = ((0.2, -0.1, 0.86), (0.56, 0.12, 1.35))


def sandals(add):
    outfit_f.materials()
    add("sole", outfit_f.sole, *FOOT, 0.002, "sandal", "foot.L", mirror=True, smooth=1)
    add("strap", outfit_f.sandal, *FOOT, 0.0018, "sandal", ["foot.L", "shin.L"], mirror=True, smooth=1)


def villager(add):
    """Khem ชาวบ้านวัยกลางคน: เสื้อม่อฮ่อม โจงกระเบนผ้าดิบ ผ้าขาวม้าคาดเอวและพาดบ่า"""
    hair_mat()
    cloth_mat("mohom", "#23395c")
    cloth_mat("khaoma", "#e0cda6", "#8e2a22", 0.5)
    add("hair", crop, *HEAD_BOX, 0.0016, "npc_hair", "head", mask=crop_grey, smooth=1)
    add("moustache", moustache, (-0.04, -0.14, 1.605), (0.04, -0.07, 1.645), 0.0006, "npc_hair", "head", smooth=1)
    add("shirt", shirt, *SHIRT_BOX, 0.003, "mohom", B.skin_weights, mask=shirt_mask, smooth=1)
    add("shoulder_cloth", shoulder_cloth, (0.03, -0.24, 1.1), (0.22, 0.24, 1.62), 0.0026, "khaoma", TRUNK, mask=cloth_check, smooth=1)
    sandals(add)


def innlady(add):
    """Nuan เจ้าของบ้านพัก: สไบจีบสีทองนวล ผ้านุ่งม่วงเชิงทอ มวยต่ำทัดดอกลีลาวดี"""
    hair_mat("#120d0c", gloss=0.45)
    cloth_mat("sabai", "#e2b76a", "#a8412f")
    S.material("petal", ("#f8f1e2", 0.6, 0.0), ("#f0b429", 0.6, 0.0), sss=0.1)
    add("hair", swept, *HEAD_BOX, 0.0014, "npc_hair", "head", smooth=1)
    add("flower", flower, (0.08, -0.07, 1.66), (0.14, 0.055, 1.78), 0.0011, "petal", "head", mask=flower_mask, smooth=1)
    add("sabai", sabai, (-0.2, -0.2, 0.78), (0.2, 0.21, 1.6), 0.0021, "sabai", sabai_weights, mask=sabai_mask, smooth=1)


def farmer(add):
    """Thong ชาวนาสูงวัย: งอบ เสื้อแขนยาวสีเปลือกไม้ กางเกงเข้ม ถือจอบ"""
    hair_mat("#8f8a82", "#c9c5bc")
    cloth_mat("bark", "#a8835a", "#5d4027")
    S.material("palm", ("#d9b96f", 0.75, 0.0), ("#7c4a24", 0.7, 0.0), grain=0.3, grain_scale=220, dirt=0.6)
    wood_mat()
    iron_mat()
    add("hair", crop_low, *HEAD_BOX, 0.0018, "npc_hair", "head", smooth=1)
    add("moustache", moustache, (-0.04, -0.14, 1.605), (0.04, -0.07, 1.645), 0.0006, "npc_hair", "head", smooth=1)
    add("hat", ngob, (-0.25, -0.24, 1.69), (0.25, 0.26, 1.93), 0.0022, "palm", "head", mask=ngob_mask, smooth=1)
    add("shirt", lambda P: shirt(P, 0.4), (-0.52, -0.21, 0.98), (0.52, 0.21, 1.6), 0.0032, "bark", B.skin_weights, mask=shirt_mask, smooth=1)
    tool(add, "hoe_haft", pole(-0.95, 0.52, 0.0145, 0.002), -0.96, 0.53, 0.03, 0.0026, "npc_wood")

    def blade(n, s, e):
        neck = S.box((n, s - 0.49, e - 0.03), (0, 0, 0), (0.02, 0.022, 0.045), 0.006)
        t = np.clip((e - 0.05) / 0.17, 0, 1)
        sheet = np.maximum(np.abs(s - 0.49 + 0.35 * (e - 0.05)) - 0.005, np.maximum(np.abs(n) - 0.05 - 0.03 * t, np.maximum(0.05 - e, e - 0.21)))
        return smin(neck, sheet, 0.008)

    tool(add, "hoe_blade", blade, 0.4, 0.53, 0.23, 0.0028, "npc_iron")


def smock(P):
    """เสื้อเด็กทรงปล่อย แขนพองสั้น"""
    x, y, z = P
    th = np.arctan2(x, -y)
    side = (np.abs(x), y, z)
    w = B.ARM.local(side)[2]
    fold = 0.007 * np.sin(th * 12 + np.sin(z * 14)) * smoothstep(1.38, 0.95, z)
    body = hull(P, [(0.88, 0.225, 0.19), (1.1, 0.185, 0.155), (1.32, 0.165, 0.128), (1.46, 0.165, 0.108), (1.5, 0.145, 0.094), (1.54, 0.09, 0.08)]) - fold
    body = smax(S.shell(body, -0.01, 0.0), np.maximum(0.88 - z, z - 1.525), 0.005)
    puff = smax(ell(B.ARM.local(side), (0, 0, 0.055), (0.066, 0.066, 0.085)) + 0.004 * np.sin(np.arctan2(*B.ARM.local(side)[:2]) * 9), w - 0.115, 0.008)
    return smin(body, puff, 0.02)


def smock_mask(P):
    z = P[2]
    return np.maximum(smoothstep(0.93, 0.925, z) * (z > 0.9), smoothstep(0.42, 0.34, S.length(S.cell(np.arctan2(P[0], -P[1]) * 0.17, 14), S.cell(z, 14))) * (z < 1.44))


def girl(add):
    """Fai เด็กหญิง: จุกสองข้างผูกโบ เสื้อชมพูลายดอก ผ้าซิ่นเขียว"""
    hair_mat("#1c120e", gloss=0.45)
    cloth_mat("smock", "#ef8fa0", "#fff1dc", 0.4)
    cloth_mat("ribbon", "#e23a3a", dirt=0.3)
    add("hair", twin_buns, *HEAD_BOX, 0.0015, "npc_hair", "head", smooth=1)
    add("ribbons", ribbons, (-0.12, -0.05, 1.74), (0.12, 0.08, 1.81), 0.0013, "ribbon", "head", smooth=1)
    add("smock", smock, (-0.3, -0.24, 0.86), (0.3, 0.25, 1.55), 0.0028, "smock", lambda P: trunk_weights(P), mask=smock_mask, smooth=1)


def pack_local(P):
    return P[0], P[1] - 0.225, P[2] - 1.26


def pack(P):
    x, y, z = pack_local(P)
    bag = S.box((x, y, z), (0, 0, 0), (0.145, 0.08, 0.17), 0.045) + 0.003 * np.sin(z * 70 + 3 * x)
    flap = S.box((x, y, z), (0, 0.012, 0.115), (0.152, 0.085, 0.06), 0.04)
    pocket = S.box((x, y, z), (0, 0.09, -0.07), (0.075, 0.03, 0.065), 0.022)
    return np.minimum(smin(bag, pocket, 0.006), flap)


def pack_mask(P):
    x, y, _z = pack_local(P)
    return smoothstep(0.013, 0.011, np.abs(np.abs(x) - 0.07)) * (y > 0.05)


def bedroll(P):
    x, y, z = P[0], P[1] - 0.235, P[2] - 1.49
    rho, a = S.length(y, z), np.arctan2(y, z)
    spiral = 0.004 * np.abs(np.sin(rho * 130 + a / 2)) * (np.abs(x) > 0.2)
    return smax(rho - 0.062 - 0.0025 * np.sin(x * 60) + spiral, np.abs(x) - 0.215, 0.01)


def bedroll_mask(P):
    return smoothstep(0.012, 0.01, np.abs(np.abs(P[0]) - 0.1))


def pack_straps(P):
    d = np.minimum(shirt(P), items.vest_base(P) - 0.018)
    lane = np.abs(np.abs(P[0]) - 0.115) - 0.018
    return smax(S.shell(d, 0.0, 0.011), np.maximum(lane, np.maximum(1.15 - P[2], P[1] - 0.12)), 0.004)


def explorer(add):
    """Singkhon นักสำรวจ: ผ้าโพกหัว เป้ใบใหญ่กับที่นอนม้วน เคราสั้น ไม้เท้าเดินป่า"""
    hair_mat("#2a1c14")
    cloth_mat("field", "#6f7a45", "#d8c79a")
    cloth_mat("wrap_cloth", "#c8582e", "#e9c07a")
    cloth_mat("canvas_bag", "#a07a48", "#4c2f1c")
    cloth_mat("roll", "#d9cba6", "#4c2f1c")
    hide_mat()
    wood_mat()
    add("hair", crop_low, *HEAD_BOX, 0.0018, "npc_hair", "head", smooth=1)
    add("turban", items.turban, (-0.14, -0.15, 1.68), (0.14, 0.18, 1.9), 0.0018, "wrap_cloth", "head", mask=items.turban_mask, smooth=1)
    add("beard", beard(0.012, 0.026), (-0.1, -0.15, 1.52), (0.1, 0.03, 1.7), 0.0011, "npc_hair", "head", smooth=1)
    add("shirt", lambda P: shirt(P, 0.3), (-0.46, -0.21, 0.98), (0.46, 0.21, 1.6), 0.003, "field", B.skin_weights, mask=shirt_mask, smooth=1)
    add("belt", belt(1.085, 0.02), (-0.24, -0.22, 1.05), (0.24, 0.22, 1.12), 0.0024, "hide", "spine", smooth=1)
    add("pack", pack, (-0.18, 0.1, 1.05), (0.18, 0.37, 1.47), 0.003, "canvas_bag", "chest", mask=pack_mask, smooth=1)
    add("bedroll", bedroll, (-0.23, 0.15, 1.41), (0.23, 0.32, 1.57), 0.0026, "roll", "chest", mask=bedroll_mask, smooth=1)
    add("pack_straps", pack_straps, (-0.16, -0.24, 1.13), (0.16, 0.14, 1.62), 0.0026, "hide", TRUNK, smooth=1)
    add("bracer", bracer, *ARM_BOX, 0.0024, "hide", "forearm.L", mirror=True, smooth=1)
    tool(add, "stick", pole(-0.95, 0.42, 0.015, 0.006), -0.96, 0.43, 0.035, 0.0026, "npc_wood")
    sandals(add)


def smith_base(P):
    _x, _y, z = P
    leg = hull(P, [(0.5, 0.25, 0.185), (0.95, 0.205, 0.16), (1.05, 0.18, 0.14)])
    return smin(items.vest_base(P), np.maximum(leg, z - 1.03), 0.03)


def hammer_head(n, s, e):
    d = S.box((n, s - 0.27, e), (0, 0, 0), (0.036, 0.036, 0.075), 0.008)
    return smin(d, S.box((n, s - 0.27, e), (0, 0, 0.0), (0.03, 0.03, 0.086), 0.006), 0.004)


def smith(add):
    """Lek ช่างตีเหล็ก: มวยผมเคราดกดำ ตัวหนา ผ้ากันเปื้อนหนัง ถือค้อน"""
    hair_mat("#1d1410")
    hide_mat("hide_apron", "#6b3f22")
    hide_mat()
    wood_mat()
    iron_mat()
    add("hair", bun_top, (-0.13, -0.14, 1.52), (0.13, 0.19, 1.91), 0.0016, "npc_hair", "head", smooth=1)
    add("beard", beard(0.075, 0.036), (-0.1, -0.16, 1.47), (0.1, 0.03, 1.7), 0.0012, "npc_hair", "head", smooth=1)
    add("moustache", moustache, (-0.04, -0.14, 1.605), (0.04, -0.07, 1.645), 0.0006, "npc_hair", "head", smooth=1)
    add("apron", apron(smith_base, 0.56, 0.17), (-0.26, -0.26, 0.54), (0.26, 0.22, 1.6), 0.003, "hide_apron", trunk_weights, smooth=1)
    add("bracer", bracer, *ARM_BOX, 0.0024, "hide", "forearm.L", mirror=True, smooth=1)
    tool(add, "hammer_haft", pole(-0.08, 0.28, 0.0155), -0.09, 0.3, 0.03, 0.0022, "npc_wood")
    tool(add, "hammer_head", hammer_head, 0.22, 0.32, 0.1, 0.0022, "npc_iron")
    sandals(add)


def cook_base(P):
    z = P[2]
    return smin(np.maximum(outfit_f.bodice(P) - 0.008, 1.05 - z), np.maximum(hull(P, [(0.45, 0.25, 0.265), (0.8, 0.225, 0.225), (1.0, 0.185, 0.165), (1.08, 0.152, 0.128)]), z - 1.1), 0.03)


def cook(add):
    """Prik แม่ครัว: ผ้าคลุมผมแดงลายจุด ผ้ากันเปื้อนขาว ถือทัพพี"""
    hair_mat("#1a110d", gloss=0.4)
    cloth_mat("scarf", "#c9302c", "#fff3df", 0.4)
    cloth_mat("apron_white", "#efe6d2", dirt=0.6)
    wood_mat()
    add("hair", swept, *HEAD_BOX, 0.0016, "npc_hair", "head", smooth=1)
    add("scarf", kerchief, (-0.13, -0.14, 1.57), (0.13, 0.19, 1.86), 0.0018, "scarf", "head", mask=dots, smooth=1)
    add("apron", apron(cook_base, 0.5, 0.155, 1.4), (-0.24, -0.3, 0.48), (0.24, 0.24, 1.6), 0.0028, "apron_white", trunk_weights, smooth=1)

    def ladle(n, s, e):
        bowl = S.shell(ell((n, s - 0.32, e - 0.012), (0, 0, 0), (0.046, 0.046, 0.034)), -0.006, 0.001)
        return smin(pole(-0.07, 0.285, 0.0115)(n, s, e), smax(bowl, e - 0.022, 0.003), 0.008)

    tool(add, "ladle", ladle, -0.08, 0.38, 0.055, 0.0018, "npc_wood")


def trainer(add):
    """Krai ครูฝึก: เปลือยอก มงคลแดง ประเจียดรัดแขน ผ้าพันมือ ถือกระบอง"""
    hair_mat("#17110e")
    cloth_mat("mongkhon", "#c4271f", "#f0c04a", 0.4)
    cloth_mat("bandage", "#e9e0cc", dirt=0.7)
    wood_mat()
    add("hair", crop, *HEAD_BOX, 0.0016, "npc_hair", "head", smooth=1)
    add("headband", headband, (-0.12, -0.14, 1.54), (0.12, 0.18, 1.79), 0.0016, "mongkhon", "head", smooth=1)
    add("arm_cord", arm_cord, (0.18, -0.12, 1.2), (0.42, 0.14, 1.42), 0.0022, "mongkhon", "upper_arm.L", mirror=True, smooth=1)
    add("wraps", wraps, *ARM_BOX, 0.0024, "bandage", "forearm.L", mirror=True, smooth=1)

    def bands(P):
        s = items.sword_local(P)[1]
        return smoothstep(0.05, 0.045, np.abs(np.abs(s + 0.2) - 0.7))

    tool(add, "krabong", pole(-0.95, 0.68, 0.0165), -0.96, 0.69, 0.03, 0.0028, "npc_wood", mask=bands)


def rope(P):
    """ขดเชือกสะพายเฉียงไหล่ขวาลงสะโพกซ้าย"""
    d = np.minimum(shirt(P), items.vest_base(P) - 0.02)
    lane = (-P[0] - 0.1) * 0.862 - (P[2] - 1.5) * 0.507
    out = None
    for k in (-0.021, 0.0, 0.021):
        c = S.length(d - 0.009, lane - k) - 0.0105 - 0.0022 * np.sin((P[2] + P[0]) * 190 + k * 90)
        out = c if out is None else np.minimum(out, c)
    return smax(out, 1.03 - P[2], 0.004)


def stable(add):
    """Mek คนดูแลม้าหนุ่ม: หมวกฟางปีกกว้าง เสื้อสีส้มอิฐ สะพายขดเชือก"""
    hair_mat("#2b1a12")
    cloth_mat("brick", "#c26a32", "#f0dcae")
    cloth_mat("rope", "#d8bd85", dirt=0.8)
    S.material("straw", ("#e6c878", 0.75, 0.0), ("#8a2f25", 0.75, 0.0), grain=0.3, grain_scale=240, dirt=0.6)
    hide_mat()
    add("hair", crop_low, *HEAD_BOX, 0.0018, "npc_hair", "head", smooth=1)
    add("hat", straw_hat, (-0.2, -0.21, 1.71), (0.2, 0.23, 1.88), 0.002, "straw", "head", mask=straw_mask, smooth=1)
    add("shirt", lambda P: shirt(P, 0.12), *SHIRT_BOX, 0.003, "brick", B.skin_weights, mask=shirt_mask, smooth=1)
    add("rope", rope, (-0.24, -0.24, 1.0), (0.26, 0.24, 1.62), 0.0026, "rope", TRUNK, smooth=1)
    add("bracer", bracer, *ARM_BOX, 0.0024, "hide", "forearm.L", mirror=True, smooth=1)
    sandals(add)


def master(add):
    """Sorn ปรมาจารย์ธนู: ผมเคราเทา เสื้อยาวเขียวเข้ม กระบอกธนู ถือคันธนู"""
    hair_mat("#a9a59c", "#d5d1c7")
    cloth_mat("pine", "#234a3a", "#d2a94f")
    hide_mat()
    wood_mat()
    S.material("npc_brass", ("#c9973f", 0.35, 0.9), dirt=0.5)
    S.material("fletch", ("#e8dfcc", 0.7, 0.0), dirt=0.4)
    add("hair", bun_top, (-0.13, -0.14, 1.52), (0.13, 0.19, 1.91), 0.0016, "npc_hair", "head", smooth=1)
    add("beard", beard(0.11, 0.028), (-0.1, -0.16, 1.44), (0.1, 0.03, 1.7), 0.0012, "npc_hair", "head", smooth=1)
    add("moustache", moustache, (-0.04, -0.14, 1.605), (0.04, -0.07, 1.645), 0.0006, "npc_hair", "head", smooth=1)
    add("tunic", tunic(0.7, 0.4), (-0.52, -0.28, 0.68), (0.52, 0.3, 1.6), 0.0032, "pine", trunk_weights, mask=lambda P: np.maximum(shirt_mask(P), smoothstep(0.735, 0.73, P[2])), smooth=1)
    add("belt", belt(1.085, 0.024), (-0.26, -0.24, 1.05), (0.26, 0.24, 1.12), 0.0024, "hide", "spine", smooth=1)
    add("quiver", items.quiver, (-0.2, 0.12, 1.08), (0.2, 0.3, 1.52), 0.0024, "hide", "chest", smooth=1)
    add("arrows", items.quiver_arrows(("shaft", "fletch", "nock")), (-0.24, 0.14, 1.36), (0.1, 0.29, 1.68), 0.0018, "fletch", "chest", smooth=0)
    add("bracer", bracer, *ARM_BOX, 0.0024, "hide", "forearm.L", mirror=True, smooth=1)
    g = B.ARM.world(*B.GRIP)
    lo, hi = (g[0] - 0.2, g[1] - 0.8, g[2] - 0.2), (g[0] + 0.2, g[1] + 0.8, g[2] + 0.2)
    add("bow", items.bow_limb, lo, hi, 0.003, "npc_wood", items.bow_weights, smooth=1)
    add("bow_string", items.bow_string, lo, hi, 0.0022, "fletch", items.string_weights, smooth=0)
    sandals(add)


def robe(P):
    """ผ้าห่มฤๅษี: คลุมไหล่ซ้าย เปิดไหล่ขวา ชายยาวเหนือข้อเท้า"""
    x, y, z = P
    th = np.arctan2(x, -y)
    fold = 0.008 * np.sin(th * 13 + 1.4 * np.sin(z * 6)) * smoothstep(1.05, 0.5, z)
    skirt = hull(P, [(0.17, 0.27, 0.24), (0.6, 0.25, 0.205), (0.95, 0.205, 0.16), (1.08, 0.18, 0.138)]) - fold
    skirt = smax(S.shell(skirt, -0.012, 0.0), np.maximum(0.17 - z, z - 1.08), 0.005)
    trunk = items.vest_base(P) - 0.012 - 0.003 * np.sin((x * 0.86 - z * 0.5) * 120)
    bare = (z - 1.36) - 0.95 * x
    trunk = smax(trunk, np.maximum(1.03 - z, np.maximum(bare * 0.7, 0.083 - S.length(x, (y - 0.02) * 0.92) - 9 * (z < 1.44))), 0.006)
    return smin(trunk, skirt, 0.02)


def tiger(P):
    """หนังเสือพาดบ่าซ้ายลงเอวขวา"""
    r = sabai_lane(P)
    d = np.minimum(robe(P), items.vest_base(P) - 0.012)
    return smax(S.shell(d, 0.0, 0.013 + 0.002 * np.sin(r * 90)), np.maximum(np.abs(r) - 0.075 - 0.008 * np.sin(P[2] * 45), 1.0 - P[2]), 0.004)


def tiger_mask(P):
    r = sabai_lane(P)
    t = P[0] * 0.51 + P[2] * 0.86
    return smoothstep(0.1, 0.35, np.sin(t * 105 + 2.2 * np.sin(np.abs(r) * 60) + 3 * (P[1] > 0)) - 0.35)


def rishi(add):
    """Muni ฤๅษี: ชฎาทรงกรวย เคราขาวยาว ผ้าขาวหม่นกับหนังเสือ ไม้เท้าหัวงอ"""
    hair_mat("#e6e1d6", "#ffffff")
    cloth_mat("ash_robe", "#d9c9a8", dirt=0.7)
    cloth_mat("tiger", "#d98a2b", "#2a170d", 0.4)
    cloth_mat("hermit_cap", "#7a2f1c", "#d9a441", 0.5)
    wood_mat()
    add("hair", swept, *HEAD_BOX, 0.0018, "npc_hair", "head", smooth=1)
    add("cap", hermit_cap, (-0.13, -0.12, 1.71), (0.13, 0.16, 2.01), 0.0018, "hermit_cap", "head", mask=cap_rings, smooth=1)
    add("beard", beard(0.24, 0.04), (-0.1, -0.17, 1.3), (0.1, 0.03, 1.7), 0.0014, "npc_hair", "head", smooth=1)
    add("moustache", moustache, (-0.04, -0.14, 1.605), (0.04, -0.07, 1.645), 0.0006, "npc_hair", "head", smooth=1)
    add("robe", robe, (-0.31, -0.29, 0.15), (0.31, 0.31, 1.6), 0.0034, "ash_robe", trunk_weights, smooth=1)
    add("tiger", tiger, (-0.24, -0.24, 0.98), (0.24, 0.24, 1.62), 0.0026, "tiger", TRUNK, mask=tiger_mask, smooth=1)

    def crook(n, s, e):
        top = path((n, s, e), *S.curve([(0, 0.5, 0), (0.0, 0.62, 0.03), (0, 0.7, 0.09), (0, 0.66, 0.15), (0, 0.6, 0.12)], [0.0165, 0.017, 0.0165, 0.014, 0.01]))
        return smin(pole(-0.95, 0.52, 0.0155, 0.005)(n, s, e), top, 0.01)

    tool(add, "crook", crook, -0.96, 0.73, 0.18, 0.0032, "npc_wood")
    sandals(add)


STAFF = {"hr": (-0.33, -0.2, 1.06), "er": (-0.9, 0.4, -0.2), "blade": (0, -0.02, 1)}  # มือขวายันไม้ตั้งพื้น
SOFT = {"hl": (0.045, -0.2, 0.985), "el": (0.9, 0.45, 0), "shield": (0.2, -1, 0.1), "hr": (-0.04, -0.21, 0.965), "er": (-0.9, 0.45, 0), "blade": (0.85, -0.3, -0.2)}  # ประสานมือหน้าตัก
HIP_L = {"hl": (0.235, -0.1, 1.05), "el": (0.95, 0.35, 0)}  # เท้าสะเอวซ้าย
M, F = ("body", "cloth"), ("body", "cloth", "sandals")
WHO = {  # sex เพศ · base ชุดจากตัวฐาน · parts ชิ้นเพิ่ม · face หน้า · skin คูณสีผิว · size สัดส่วนตัว · dye ย้อมชิ้นของตัวฐาน · pose ท่า
    "villager": {"sex": "m", "base": M, "parts": villager, "face": look(cheek=1, jaw=1, chin=0.9, nose=1.05, eye=1.05, mouth=0.7, lines=1), "pose": dict(HIP_L, head=(3, 0, 4), chest=(1, 0, 3))},
    "innlady": {"sex": "f", "base": F, "parts": innlady, "face": look(cheek=1, jaw=1, chin=1.1, nose=0.9, eye=0.95, mouth=1.1, smile=1, lines=0.7), "dye": {"breast_cloth": "#6d2c55", "skirt": "#4b2a63"}, "pose": dict(SOFT, head=(4, 4, 6))},
    "farmer": {"sex": "m", "base": M, "parts": farmer, "face": look(cheek=-0.9, jaw=-0.6, chin=-0.3, nose=0.7, eye=0.8, lines=1.5, brow=-0.6), "skin": (0.6, 0.55, 0.5), "size": (0.94, 0.94, 0.95), "dye": {"trousers": "#39434a"}, "pose": dict(STAFF, spine=(6, 0, 0), chest=(6, 0, -3), head=(-4, 0, -4), hl=(0.27, -0.08, 0.92))},
    "girl": {"sex": "f", "base": F, "parts": girl, "face": look(cheek=1.1, jaw=0.4, chin=0.8, nose=-0.3, eye=-0.7, mouth=-0.5, smile=1.2), "big": 0.34, "size": (0.72, 0.72, 0.66), "dye": {"skirt": "#3f7a5a", "breast_cloth": "#ef8fa0"}, "pose": {"hl": (0.32, -0.1, 0.96), "el": (0.6, 0.8, 0), "hr": (-0.32, -0.1, 0.96), "er": (-0.6, 0.8, 0), "head": (-4, 5, 0)}},
    "explorer": {"sex": "m", "base": M, "parts": explorer, "face": look(cheek=-0.5, jaw=0.2, nose=0.2, bridge=0.8, eye=0.4, brow=0.6), "skin": (0.82, 0.78, 0.74), "dye": {"trousers": "#6a5236"}, "pose": dict(STAFF, **HIP_L, chest=(2, 0, -4), head=(0, 0, 8))},
    "smith": {"sex": "m", "base": M, "parts": smith, "drop": ("sash",), "face": look(cheek=0.9, jaw=1.4, chin=0.6, nose=1.3, eye=0.7, lines=0.6, brow=-0.8), "skin": (0.8, 0.68, 0.6), "size": (1.12, 1.1, 1.0), "dye": {"trousers": "#4a3a30"}, "pose": dict(HIP_L, hr=(-0.4, -0.2, 1.08), er=(-0.8, 0.6, 0), blade=(-0.25, -0.6, 0.76), head=(3, 0, -4))},
    "cook": {"sex": "f", "base": F, "parts": cook, "face": look(cheek=1.5, jaw=1.4, chin=1.2, nose=1.1, eye=0.8, mouth=0.6, smile=1.6, lines=0.6), "skin": (0.9, 0.86, 0.8), "size": (1.12, 1.12, 0.96), "dye": {"skirt": "#a04a28", "breast_cloth": "#d98b3a"}, "pose": {"hl": (0.2, -0.09, 1.06), "el": (0.95, 0.35, 0), "hr": (-0.27, -0.3, 1.16), "er": (-0.8, 0.6, -0.2), "blade": (-0.2, -0.45, 0.87), "head": (2, -4, -5)}},
    "trainer": {"sex": "m", "base": M, "parts": trainer, "face": look(cheek=-0.7, jaw=0.9, chin=-0.5, nose=0.9, bridge=-0.4, eye=0.9, lines=0.5, brow=-1), "skin": (0.74, 0.66, 0.6), "size": (1.03, 1.02, 1.03), "dye": {"trousers": "#a3241d"}, "pose": dict(STAFF, **HIP_L, chest=(-2, 0, 0), head=(2, 0, 0))},
    "stable": {"sex": "m", "base": M, "parts": stable, "face": look(cheek=0.3, jaw=-0.8, chin=0.5, nose=0.3, eye=-0.5, smile=1), "skin": (0.88, 0.84, 0.8), "size": (0.93, 0.93, 0.97), "dye": {"trousers": "#5c4630"}, "pose": {"hl": (0.3, -0.06, 0.94), "hr": (-0.235, -0.1, 1.05), "er": (-0.95, 0.35, 0), "blade": (0.6, -0.7, -0.3), "head": (-2, 6, -6), "chest": (0, 0, -5)}},
    "master": {"sex": "m", "base": M, "parts": master, "drop": ("sash",), "face": look(cheek=-1.1, jaw=-0.5, chin=-0.5, nose=-0.3, bridge=0.9, eye=1, lines=1.4, brow=0.5), "skin": (1.0, 0.96, 0.92), "size": (0.97, 0.97, 1.01), "dye": {"trousers": "#3a3128"}, "pose": {"hl": (0.33, -0.2, 1.06), "el": (0.8, 0.5, 0), "hr": (-0.1, 0.17, 1.06), "er": (-0.9, 0.3, 0), "cant": (-6, 6, 0), "head": (3, 0, 4)}},
    "rishi": {"sex": "m", "base": ("body",), "parts": rishi, "face": look(cheek=-1.2, jaw=-0.8, nose=0.4, bridge=0.6, eye=1.1, lines=1.7, brow=0.7), "skin": (0.78, 0.72, 0.66), "size": (0.92, 0.92, 0.96), "pose": dict(STAFF, spine=(5, 0, 0), chest=(5, 0, 0), head=(-3, 0, 5), hl=(0.12, -0.24, 1.14), el=(0.9, 0.3, -0.3))},
}  # fmt: skip


def skin(rig, k):
    """คูณสีผิวทั้งตัว (แดง เขียว น้ำเงิน) ให้แต่ละคนคล้ำหรือขาวไม่เท่ากัน"""
    mats = set()
    for o in rig.children:
        m = o.type == "MESH" and o.active_material
        if not m or m.name.split(".")[0] not in ("face", "skin", "torso_skin", "lip"):
            continue
        at = o.data.attributes.get("tint")
        if at:
            c = np.empty(len(at.data) * 4, np.float32)
            at.data.foreach_get("color", c)
            c.reshape(-1, 4)[:, :3] *= k
            at.data.foreach_set("color", c)
        if m.name.split(".")[0] == "skin":
            mats.add(m)
    for m in mats:
        old = tuple(m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value)
        for n in m.node_tree.nodes:
            for s in n.inputs:
                if s.type == "RGBA" and not s.is_linked and max(abs(a - b) for a, b in zip(s.default_value, old)) < 1e-4:
                    s.default_value = [a * b for a, b in zip(old, (*k, 1))]


def flat_front(rig):
    """เด็ก: อกแบนเรียบ"""
    for n in ("skin", "breast_cloth"):
        me = bpy.data.objects[n].data
        for v in me.vertices:
            if 1.1 < v.co.z < 1.5:
                v.co.y = max(v.co.y, -0.082)


def drop_specks(rig):
    """ตัดเศษผมชิ้นเล็กที่ลอยแยกจากก้อน"""
    for o in rig.children:
        if o.name not in ("hair", "beard"):
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        todo, bits = set(bm.verts), []
        while todo:
            stack = [todo.pop()]
            bit = list(stack)
            while stack:
                for e in stack.pop().link_edges:
                    for v in e.verts:
                        if v in todo:
                            todo.remove(v)
                            stack.append(v)
                            bit.append(v)
            bits.append(bit)
        small = max(map(len, bits)) * 0.03
        bmesh.ops.delete(bm, geom=[v for b in bits if len(b) < small for v in b], context="VERTS")
        bm.to_mesh(o.data)
        bm.free()


def dye(name, color):
    """เปลี่ยนสีผ้าของชิ้นในไฟล์ตัวฐาน: ไล่แก้ทุกช่องที่ตั้งสีเดิมไว้"""
    nt = bpy.data.objects[name].active_material.node_tree
    old, new = tuple(nt.nodes["Principled BSDF"].inputs["Base Color"].default_value), S.rgb(color)
    light = [min(1, c * 1.7 + 0.03) for c in new[:3]] + [1]
    for n in nt.nodes:
        for s in n.inputs:
            if s.type != "RGBA" or s.is_linked:
                continue
            v = tuple(s.default_value)
            if max(abs(a - b) for a, b in zip(v, old)) < 1e-4:
                s.default_value = new
            elif n.type == "MIX" and s.identifier == "B_Color" and v[:3] != (1, 1, 1) and n.inputs[0].default_value != 1:
                s.default_value = light  # เส้นด้ายสว่างของผ้าทอ


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--who", required=True, choices=tuple(WHO))
    ap.add_argument("--out", default="", help="ค่าเริ่มต้น E:/rpg-build/models/npc_<คน>.blend")
    ap.add_argument("--coarse", type=float, default=1.0, help="คูณขนาดช่องตาข่าย (2 = ร่างเร็ว)")
    a = ap.parse_args(argv)
    w = WHO[a.who]
    sex, base = w["sex"], w["base"]
    B.shape(sex)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for c in list(rig.users_collection[0].children):
        c.hide_render = c.hide_viewport = c.name not in base
    root = rig.users_collection[0]
    coll, tools = (bpy.data.collections.new(n) for n in ("npc", "dagger"))  # ชื่อ dagger ทำให้ hands.py กำด้ามให้พอดี
    root.children.link(coll)
    root.children.link(tools)
    for n in w.get("drop", ()):
        bpy.data.objects.remove(bpy.data.objects[n])
    made = []

    def add(name, fn, lo, hi, vox, *args, tool=False, **kw):
        made.append((Part(name, fn, lo, hi, vox * a.coarse, *args, **kw), tools if tool else coll))

    w["parts"](add)
    before = set(rig.children)
    for p, c in made:
        p.build(rig, B.BONES, c)
    for o in set(rig.children) - before:
        o.modifiers.new("rig", "ARMATURE").object = rig
    drop_specks(rig)
    if w.get("big"):
        flat_front(rig)
    reface(rig, *w["face"], big=w.get("big", 0))
    skin(rig, w.get("skin", (1, 1, 1)))
    for name, color in w.get("dye", {}).items():
        dye(name, color)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    B.ANIMS, B.EXTRA = [("idle", 4, 6, stand(**w["pose"]))], []
    B.animate(rig)
    rig.scale = [k * v for k, v in zip(rig.scale, w.get("size", (1, 1, 1)))]
    out = Path(a.out or f"E:/rpg-build/models/npc_{a.who}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    print(f"npc {a.who}: {len(made)} ชิ้นเพิ่ม · {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
