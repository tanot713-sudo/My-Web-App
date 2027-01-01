"""วาดเอฟเฟกต์ต่อสู้ของ Himavanta เป็นแผ่นภาพ (numpy + PIL ไม่ใช้ Blender ไม่มีภาพจากที่อื่น)

ใช้:  python tools/rpg-models/render_fx.py --spirits <โฟลเดอร์จาก spirits.py> --out assets/rpg/fx [--only knight] [--preview <ไฟล์.png>]

2 พิกเซลต่อ 1 หน่วยโลก (เกมวาดที่ scale 0.5) · ของที่อยู่บนพื้นวาดแบนครึ่งหนึ่งให้ตรงกับกล้องก้ม 30°
ลายประจำเกม = เปลวกนก (kranok) · ชื่อเฟรม <ชื่อ>_<ลำดับ> จุดยึดอยู่กลางเฟรมเสมอ (ขอบว่างถูกตัด แต่ sourceSize คงเดิม)
ทางดาบคำนวณจากตำแหน่งดาบจริงของโมเดล ร่องบนพื้นเป็นความสูงจริงที่รับแสงทิศเดียวกับฉาก ไม่มีเส้นขอบแบบสติกเกอร์
"""

import argparse
import itertools
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SS = 2  # วาดใหญ่กว่าจริงแล้วย่อ
GOLD = [(0.0, (120, 26, 14)), (0.35, (222, 84, 22)), (0.65, (255, 184, 62)), (0.86, (255, 238, 176)), (1.0, (255, 255, 246))]
RELIC = [(0.0, (62, 8, 10)), (0.3, (158, 36, 18)), (0.55, (226, 118, 36)), (0.78, (255, 204, 104)), (1.0, (255, 246, 208))]  # ทองเก่าเงาแดงชาด
EMBER = [(0.0, (70, 14, 10)), (0.3, (196, 48, 14)), (0.6, (255, 132, 28)), (0.85, (255, 214, 110)), (1.0, (255, 250, 220))]

FIRE = [(0.0, (58, 6, 10)), (0.22, (176, 24, 12)), (0.45, (244, 92, 16)), (0.68, (255, 176, 46)), (0.86, (255, 232, 140)), (1.0, (255, 253, 228))]
FROST = [(0.0, (8, 34, 92)), (0.3, (32, 116, 196)), (0.6, (112, 206, 244)), (0.85, (206, 244, 255)), (1.0, (255, 255, 255))]
DEW = [(0.0, (6, 70, 44)), (0.3, (34, 156, 92)), (0.6, (134, 226, 138)), (0.82, (250, 236, 150)), (1.0, (255, 255, 236))]  # น้ำทิพย์: หยกปลายทอง

# สีขุนศึก: เนื้อในแดงชาด ขอบทอง (อาชีพอื่นเปลี่ยนเนื้อใน คงขอบทอง) · แดงล้วนไม่มีขอบทอง = ฝ่ายศัตรู
CHAD = [(0.0, (74, 6, 14)), (0.28, (226, 26, 34)), (0.5, (255, 92, 34)), (0.68, (255, 186, 62)), (0.86, (255, 238, 170)), (1.0, (255, 255, 246))]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(shape, cell, seed, wrap=False):
    """คลื่นรบกวนนุ่ม 0–1 · wrap = ต่อเนื่องแนวนอน (ใช้กับมุมรอบวง)"""
    rng = np.random.default_rng(seed)
    h, w = shape
    gh, gw = max(2, int(h / cell[1]) + 2), max(2, int(w / cell[0]) + 2)
    g = rng.random((gh, gw)).astype(np.float32)
    if wrap:
        g[:, -1] = g[:, 0]
    y, x = np.linspace(0, gh - 1.001, h), np.linspace(0, gw - 1.001, w)
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = smooth(0, 1, y - yi)[:, None], smooth(0, 1, x - xi)[None]
    top = g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx
    low = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx
    return top * (1 - fy) + low * fy


def ramp(v, stops):
    v = np.clip(v, 0, 1)
    ks = [k for k, _ in stops]
    return np.stack([np.interp(v, ks, [c[i] / 255 for _, c in stops]) for i in range(3)], -1).astype(np.float32)


def paint(heat, alpha, stops):
    """ความร้อน 0–1 → สี · alpha แยก"""
    return np.dstack([ramp(heat, stops), np.clip(alpha, 0, 1).astype(np.float32)])


def over(a, b):
    """b ทับ a"""
    k = b[:, :, 3:]
    al = k + a[:, :, 3:] * (1 - k)
    rgb = (b[:, :, :3] * k + a[:, :, :3] * a[:, :, 3:] * (1 - k)) / np.maximum(al, 1e-4)
    return np.dstack([rgb, al])


def grid(w, h, squash=1.0):
    """พิกัดหน่วยโลกจากกลางภาพ (y ลง) · squash 0.5 = ระนาบพื้น"""
    y, x = np.mgrid[0 : h * 2 * SS, 0 : w * 2 * SS].astype(np.float32)
    return (x + 0.5) / (2 * SS) - w / 2, ((y + 0.5) / (2 * SS) - h / 2) / squash


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r * 2 * SS)), np.float32) / 255


def shapes(w, h, polys):
    """รูปหลายเหลี่ยมหน่วยโลก (กลางภาพ = 0,0) → หน้ากาก 0–1"""
    im = Image.new("L", (w * 2 * SS, h * 2 * SS))
    d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon([((x + w / 2) * 2 * SS, (y + h / 2) * 2 * SS) for x, y in p], fill=255)
    return np.asarray(im, np.float32) / 255


# ---------- เปลวกนก ----------
def flame(x, y, angle, size, bend=1.0, n=22, fat=0.24):
    """ใบกนกหนึ่งใบ: โคนที่ (x, y) ชี้ไปมุม angle ปลายม้วนข้าง bend → รูปหลายเหลี่ยม"""
    left, right, px, py = [], [], x, y
    for i in range(n + 1):
        t = i / n
        a = angle + bend * (0.55 * math.sin(t * math.pi) - 1.5 * max(0, t - 0.55) ** 1.3 * 2.0)
        w = size * fat * (math.sin(math.pi * min(1, t * 1.05 + 0.12)) ** 0.8) * (1 - t) ** 0.62
        nx, ny = -math.sin(a), math.cos(a)
        left.append((px + nx * w, py + ny * w))
        right.append((px - nx * w, py - ny * w))
        px, py = px + math.cos(a) * size / n, py + math.sin(a) * size / n
    return left + right[::-1]


def kranok(x, y, angle, size, bend=1.0):
    """ช่อกนกสามตัว: ใบใหญ่กับใบเล็กเกาะสองข้าง"""
    s, c = math.sin(angle), math.cos(angle)
    return [
        flame(x, y, angle, size, bend),
        flame(x + c * size * 0.12 - s * size * 0.12, y + s * size * 0.12 + c * size * 0.12, angle + 0.62, size * 0.55, -bend),
        flame(x + c * size * 0.12 + s * size * 0.12, y + s * size * 0.12 - c * size * 0.12, angle - 0.62, size * 0.5, bend),
    ]


def inked(w, h, polys, wd=0.7, fill=0.62):
    """ใบแบบจิตรกรรม: เนื้อในแดงชาดโปร่ง ตัดเส้นทองทุกใบ → (alpha, heat) คู่กับสี CHAD"""
    al, line = np.zeros((h * 2 * SS, w * 2 * SS), np.float32), 0
    for p in polys:
        m = blur(shapes(w, h, [p]), 0.18)
        e = np.clip(m - blur(m, wd), 0, 1) * 2.6 * m
        line = np.maximum(line * (1 - m), np.clip(e, 0, 1))
        al = np.maximum(al, m * fill)
    return np.maximum(al, line), 0.3 + 0.55 * line


def flat(polar):
    """ภาพระนาบพื้น (จัตุรัส) → แบนครึ่งหนึ่งตามกล้อง"""
    h, w = polar.shape
    return np.asarray(Image.fromarray((np.clip(polar, 0, 1) * 255).astype(np.uint8)).resize((w, h // 2), Image.LANCZOS), np.float32) / 255


# ---------- แรงปะทะ ----------
def impact(seed, name, long=30):
    """โดนตี: ประกายร้อนแตกเป็นดอกประจำยาม สี่กลีบยาวสี่กลีบสั้น เป็นแสงล้วน ไม่มีเส้นขอบ"""
    out = {}
    rng = np.random.default_rng(seed)
    wob, off = rng.uniform(0.75, 1.15, 26), rng.uniform(-0.2, 0.2, 26)
    X, Y = grid(88, 88)
    r = np.hypot(X, Y)
    for i in range(5):
        t = i / 5
        go = 1 - (1 - t) ** 2
        petal = [
            flame(math.cos(a) * r0, math.sin(a) * r0, a, long * (0.95 if k % 2 == 0 else 0.55) * (0.65 + 0.35 * go) * (1 - 0.5 * t), 0.0, fat=(0.2 if k % 2 == 0 else 0.17) * (1 - 0.6 * t))
            for k in range(8)
            for a in [k / 8 * math.tau]
            for r0 in [long * 0.5 * go * t]
        ]
        streak = [
            flame(math.cos(a) * r1, math.sin(a) * r1, a, long * 0.34 * wob[k] * (1 - 0.6 * t), 0.0, fat=0.07)
            for k in range(26)
            for a in [k / 26 * math.tau + off[k]]
            for r1 in [long * (0.3 + 0.95 * go) * wob[k]]
        ]
        p, q = blur(shapes(88, 88, petal), 0.5 + 0.8 * t), blur(shapes(88, 88, streak), 0.25)
        core = np.exp(-((r / (long * 0.3 * (1 - t) + 0.5)) ** 2)) * (1 - t) ** 0.7
        al = np.maximum.reduce([p * 0.85 * (1 - t), q * (1 - t) ** 0.5, core, blur(p, 4) * 0.7 * (1 - t)])
        heat = 0.32 + 0.45 * p * (1 - t) + 0.5 * core + 0.3 * q
        out[f"{name}_{i}"] = paint(heat, al, GOLD)
    return out


# ---------- คลื่นและยันต์บนพื้น ----------
def yant():
    """วงยันต์ใต้เท้า (พลังโจมตีเพิ่ม): วาดเต็มวง เกมหมุนในระนาบพื้นเอง"""
    w = 92
    X, Y = grid(w, w)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)

    def line(at, wd):
        return np.exp(-(((r - at) / wd) ** 2))

    petals = [flame(math.cos(t) * 17, math.sin(t) * 17, t, 15, 0.0, fat=0.3) for t in [k / 8 * math.tau for k in range(8)]]
    outer = [flame(math.cos(t) * 33, math.sin(t) * 33, t + 0.5, 11, 1.0) for t in [k / 16 * math.tau for k in range(16)]]
    p = shapes(w, w, petals)
    al = np.maximum.reduce([line(33, 0.9), line(30, 0.4), line(16, 0.7), (p - blur(p, 0.55)).clip(0) * 2.4, p * 0.22, shapes(w, w, outer) * 0.95])
    al = np.maximum(al, smooth(34, 10, r) * 0.13)
    heat = 0.55 + 0.35 * al * (0.6 + 0.4 * np.cos(3 * a))
    al = al * (0.55 + 0.45 * noise(al.shape, (16, 16), 12))
    return {"yant_0": over(paint(np.full_like(al, 0.5), blur(al, 1.8) * 0.5, GOLD), paint(heat, al, GOLD))}


# ---------- พื้นแตก หิน ฝุ่น ----------
def relief(groove, lift=None, soil=0.62, deep=1.0, light=0.5):
    """รอยจริงบนพื้น (วาดจากบนลงล่าง ก่อนแบน): ร่องลึก ดินปลิ้นขึ้นขอบ แสงซ้ายหน้าทิศเดียวกับฉาก → ภาพโปร่ง เงากับแสงจึงกินเนื้อพื้นเดิมทุกไบโอม"""
    near, far = blur(groove, 0.5), blur(groove, 2.0)
    grit = noise(groove.shape, (5, 5), 77) * 0.6 + noise(groove.shape, (13, 13), 78) * 0.4
    H = (-3.2 * near + 2.6 * np.clip(far - near * 0.8, 0, 1) + (0 if lift is None else lift * 2.4) + (grit - 0.5) * 0.9 * np.clip(far * 2.4, 0, 1)) * deep * 2 * SS
    gy, gx = np.gradient(H)
    nz = 1 / np.sqrt(gx * gx + gy * gy + 1)
    lit = ((-gx) * -0.47 + (-gy) * 0.5 + 0.73) * nz / 0.73 - 1
    dirt = np.clip(near * 0.8 + far * 1.5 * smooth(0.3, 0.7, grit), 0, 1) * soil
    tone = (0.75 + 0.5 * grit)[:, :, None] * np.array((0.31, 0.215, 0.13), np.float32)
    im = np.dstack([tone.astype(np.float32), dirt.astype(np.float32)])
    hollow = np.clip(-lit * 0.55, 0, 0.5) + near * near * 0.3
    im = over(im, np.dstack([np.full((*groove.shape, 3), (0.055, 0.035, 0.025), np.float32), np.clip(hollow, 0, 0.72)]))
    return over(im, np.dstack([np.full((*groove.shape, 3), (1.0, 0.9, 0.68), np.float32), np.clip(lit, 0, 1) * light]))


def lay(im):
    """ภาพจากบน → นอนบนพื้น (แบนครึ่งหนึ่ง คูณอัลฟาก่อนย่อ)"""
    h, w = im.shape[:2]
    pre = im.copy()
    pre[:, :, :3] *= pre[:, :, 3:]
    pre = np.dstack([np.asarray(Image.fromarray(pre[:, :, i]).resize((w, h // 2), Image.BOX)) for i in range(4)])
    pre[:, :, :3] /= np.maximum(pre[:, :, 3:], 1e-4)
    return pre


def ember(m, reach=1.0, stops=EMBER, hot=0.7, low=0.24):
    """ถ่านแดงคุในร่อง (เกมวาดแบบบวกแสง): แกนเหลืองทอง ขอบแดงชาด แสงฟุ้งย้อมพื้นรอบร่อง"""
    k = noise(m.shape, (22, 22), 31)
    core = blur(m, 0.4) * smooth(0.12, 0.6, k)
    al = np.clip(core * 0.95 + blur(m, 3.5) * 0.6 + blur(m, 9) * 0.5, 0, 1) * reach
    return paint(low + hot * core, al, stops)


def worn(w, seed, lo=0.22, hi=0.5):
    """รอยไม่เต็มเส้น: บางช่วงตื้นหายไปกับพื้น"""
    return smooth(lo, hi, noise((w * 2 * SS, w * 2 * SS), (34, 34), seed))


def crack():
    """พสุธากัมปนาท: ดอกบัวแปดกลีบกับเปลวกนกแกะลงดิน รอยแยกวิ่งทะลุออก → 0 ร่องดิน 1 ถ่านในร่อง"""
    w, rng = 190, np.random.default_rng(21)
    im = Image.new("L", (w * 2 * SS, w * 2 * SS))
    d = ImageDraw.Draw(im)

    def limb(x, y, a, ln, wd, depth):
        steps = max(3, int(ln / 5))
        for k in range(steps):
            a += rng.uniform(-0.42, 0.42)
            nx, ny = x + math.cos(a) * ln / steps, y + math.sin(a) * ln / steps
            w0, w1 = wd * (1 - k / steps), wd * (1 - (k + 1) / steps)
            px, py = -math.sin(a), math.cos(a)
            d.polygon(
                [((q + w / 2) * 2 * SS, (v + w / 2) * 2 * SS) for q, v in ((x + px * w0, y + py * w0), (nx + px * w1, ny + py * w1), (nx - px * w1, ny - py * w1), (x - px * w0, y - py * w0))],
                fill=255,
            )
            if depth and rng.random() < 0.2:
                limb(nx, ny, a + rng.choice((-1, 1)) * rng.uniform(0.5, 1.0), ln * (1 - k / steps) * 0.55, w1 * 0.75, depth - 1)
            x, y = nx, ny

    for k in range(8):
        a = (k + 0.5) / 8 * math.tau + rng.uniform(-0.15, 0.15)
        limb(math.cos(a) * 10, math.sin(a) * 10, a, rng.uniform(50, 78), rng.uniform(1.5, 2.6), 1)
    m = np.asarray(im, np.float32) / 255
    petals = [flame(math.cos(a) * 7, math.sin(a) * 7, a, 36, 0.0, fat=0.33) for k in range(8) for a in [k / 8 * math.tau]]
    fire = [flame(math.cos(a) * 40, math.sin(a) * 40, a + 0.5, 21, 1.1, fat=0.27) for k in range(16) for a in [k / 16 * math.tau]]
    line = np.maximum.reduce([np.clip(q - blur(q, 1.5), 0, 1) * 2.4 for q in (blur(shapes(w, w, [p]), 0.2) for p in petals + fire)])
    carved = np.clip(line, 0, 1) * worn(w, 5)
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    groove = np.maximum(m, carved) * smooth(92, 70, r)
    heave = blur(noise(r.shape, (30, 30), 14) * smooth(70, 30, r), 3) * 0.8  # ดินปูดเป็นก้อนรอบจุดกระแทก
    heat = np.maximum(m * smooth(80, 14, r), carved * smooth(66, 20, r))
    return {"crack_0": lay(relief(groove, heave, 0.72, 1.15)), "crack_1": lay(ember(heat))}


def scratch():
    """จักรพยัคฆ์: รอยกรงเล็บสามเส้นสามชุดข่วนวนบนพื้นตามทางดาบ"""
    w = 172
    polys = []
    for s in range(3):
        for c, rr in enumerate((46, 54, 62)):
            a0, span = s / 3 * math.tau + c * 0.1, 1.55 - 0.18 * c
            left, right = [], []
            for i in range(41):
                t = i / 40
                a, wd = a0 - span * t, (1.25 - 0.2 * c) * math.sin(math.pi * min(1, t * 1.25 + 0.03)) ** 0.7 * (1 - t) ** 0.4 + 0.1
                R = rr + 5 * t * t
                left.append((math.cos(a) * (R + wd), math.sin(a) * (R + wd)))
                right.append((math.cos(a) * (R - wd), math.sin(a) * (R - wd)))
            polys.append(left + right[::-1])
    m = blur(shapes(w, w, polys), 0.3) * worn(w, 8, 0.1, 0.36)
    return {"scratch_0": lay(relief(m, None, 0.6, 0.85)), "scratch_1": lay(ember(m, 0.85))}


def mane():
    """สีหนาท: หญ้าและฝุ่นลู่ออกเป็นแผงคอเปลวกนกรอบตัว · shock = คลื่นพื้นยกตัววิ่งออก"""
    w, out = 180, {}
    leaf = [flame(math.cos(a) * R, math.sin(a) * R, a + 0.35, ln, 1.0, fat=0.26) for R, ln, n, o in ((26, 22, 14, 0), (46, 27, 20, 0.5)) for k in range(n) for a in [(k + o) / n * math.tau]]
    line = np.maximum.reduce([np.clip(q - blur(q, 0.9), 0, 1) * 2.4 for q in (blur(shapes(w, w, [p]), 0.2) for p in leaf)])
    m = np.clip(line, 0, 1) * worn(w, 15, 0.12, 0.4)
    out["mane_0"], out["mane_1"] = lay(relief(m, None, 0.4, 0.7)), lay(ember(m, 0.8))
    X, Y = grid(w, w)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    n = noise((64, 1024), (50, 20), 6, True)
    wob = n[20, (np.mod(a, math.tau) / math.tau * 1023).astype(int)]
    for i in range(6):
        t = (i + 0.5) / 6
        R = 82 * (0.22 + 0.78 * (1 - (1 - t) ** 1.7)) + 4 * (wob - 0.5)
        crest = np.exp(-(((r - R) / (4 + 4 * t)) ** 2))
        im = relief(np.zeros_like(r), crest * (1 - t) ** 0.6 * 2.2, 0, 1.0, 0.42)
        im[:, :, 3] *= smooth(0.02, 0.3, crest)
        out[f"shock_{i}"] = lay(im)
    return out


def skid():
    """คชสารทลายทัพ: พื้นถูกครูดเป็นทางจากเท้าไปถึงเป้า ดินกองที่ปลาย แปดทิศ"""
    out, w = {}, 120
    X, Y = grid(w, w)
    n, m = noise(X.shape, (18, 18), 40), noise(X.shape, (40, 40), 41)
    for d in range(8):
        c, s = math.cos(d * math.pi / 4), math.sin(d * math.pi / 4)
        u, v = X * c + Y * s, -X * s + Y * c
        along = smooth(-4, 6, u) * smooth(46, 38, u)
        g = np.maximum.reduce([np.exp(-(((v - o - 5 * (m - 0.5)) / (1.2 + 3.2 * n * m)) ** 2)) for o in (-6, 5)]) * along * smooth(0.25, 0.65, n + 0.012 * u) * 0.8
        pile = np.exp(-(((u - 44) / 4.5) ** 2 + (v / 13) ** 2)) * (0.6 + 0.8 * n)
        im = relief(g * 0.9, pile, 0.7, 1.0)
        im = over(np.dstack([np.full((*u.shape, 3), (0.33, 0.235, 0.15), np.float32), np.clip(pile * 0.75, 0, 0.8)]), im)
        out[f"skid_{d}"] = lay(im)
    return out


# ---------- ทางดาบ ----------
# ตำแหน่งดาบจริงจากโมเดล (anim30 ดาบสั้น): (ms, รัศมีมือ, มุมมือ, สูงมือ, รัศมีปลาย, มุมปลาย, สูงปลาย) มุมเทียบกับทิศที่หัน บวก = ตามเข็มบนจอ หน่วยโลก
ATK = [(0, 12, 108, 42, 22, 151, 52), (32, 16, 46, 37, 30, 53, 48), (64, 19, 3, 28, 37, -4, 26), (96, 16, -21, 23, 29, -51, 16)]
SLAM = [(0, 4, 0, 47, 4, 0, 62), (22, 14, 7, 42, 27, 1, 54), (40, 17, 5, 28, 34, 0, 36), (56, 18, 5, 16, 34, -1, 9)]


def curve(q, t, c):
    """ค่าระหว่างจุดแบบโค้งเรียบ (cubic hermite) ทางดาบจึงไม่หักมุม"""
    i = int(np.clip(np.searchsorted(t, q) - 1, 0, len(t) - 2))
    m = np.gradient(c, t)
    dt = t[i + 1] - t[i]
    u = (q - t[i]) / dt
    return c[i] * (2 * u**3 - 3 * u**2 + 1) + m[i] * dt * (u**3 - 2 * u**2 + u) + c[i + 1] * (3 * u**2 - 2 * u**3) + m[i + 1] * dt * (u**3 - u**2)


def sweep(path, d, now, keep, size, seed=3):
    """แถบแสงที่ดาบทิ้งไว้ช่วง now-keep…now: อยู่บนเส้นทางดาบจริง คมสว่าง เนื้อโปร่งแบบภาพเบลอ ไม่มีเส้นขอบ"""
    w, h = size
    t = np.array([p[0] for p in path], float)
    cols = [np.array([p[i] for p in path], float) for i in range(1, 7)]
    n, m = 56, 10
    t0, t1 = max(0, now - keep), min(now, t[-1])
    if t1 - t0 < 1:
        return np.zeros((h * 2 * SS, w * 2 * SS, 4), np.float32)
    al, heat = Image.new("L", (w * 2 * SS, h * 2 * SS)), Image.new("L", (w * 2 * SS, h * 2 * SS))
    da, dh = ImageDraw.Draw(al), ImageDraw.Draw(heat)
    rng = np.random.default_rng(seed)
    silk = np.convolve(rng.random(m + 4), np.ones(2) / 2, "same")[:m]
    P = np.zeros((n + 1, m + 1, 2))
    for i in range(n + 1):
        q = t0 + (t1 - t0) * i / n
        hr, ha, hz, tr, ta, tz = (curve(q, t, c) for c in cols)
        for j in range(m + 1):
            k = 0.25 + 0.79 * j / m  # จากโคนดาบถึงเลยปลายนิดเดียว
            r, a, z = hr + (tr - hr) * k, math.radians(ha + (ta - ha) * k + d * 45), hz + (tz - hz) * k
            P[i, j] = (r * math.cos(a) + w / 2) * 2 * SS, (r * math.sin(a) * 0.5 - z + h / 2) * 2 * SS
    for i in range(n):
        age = 1 - (now - (t0 + (t1 - t0) * (i + 0.5) / n)) / keep
        for j in range(m):
            u = (j + 0.5) / m
            edge = math.exp(-(((u - 0.93) / 0.09) ** 2))
            a = max(0, age) ** 1.3 * (0.12 + 0.85 * u**1.5 * (0.45 + 0.9 * silk[j]) + 0.4 * edge)
            quad = [tuple(P[i, j]), tuple(P[i + 1, j]), tuple(P[i + 1, j + 1]), tuple(P[i, j + 1])]
            da.polygon(quad, fill=int(255 * min(1, a)))
            dh.polygon(quad, fill=int(255 * min(1, 0.3 + 0.35 * u * age + 0.4 * edge * age)))
    A = blur(np.asarray(al, np.float32) / 255, 0.45)
    return over(paint(np.full_like(A, 0.42), blur(A, 3) * 0.35, GOLD), paint(np.asarray(heat.filter(ImageFilter.MaxFilter(5)), np.float32) / 255, A, GOLD))


def blades():
    out = {}
    for d in range(8):
        for i in range(5):
            out[f"slash{d}_{i}"] = sweep(ATK, d, 34 + 24 * i, 74, (100, 150))
        for i in range(4):
            out[f"chop{d}_{i}"] = sweep(SLAM, d, 26 + 20 * i, 60, (100, 160))
    for k in range(8):  # จักรพยัคฆ์: ดาบหมุนรอบตัวคงที่ เฟรม k = ปลายดาบอยู่ที่ k × 45° หางยาวเกือบรอบ
        spin = [(q, 18.5, 230 - q, 28, 37, 230 - q, 28) for q in range(0, 231, 5)]
        im = sweep([(q, a, b + k * 45, c, e, f + k * 45, g) for q, a, b, c, e, f, g in spin], 0, 230, 230, (100, 150))
        cy = im.shape[0] // 2 - 28 * 2 * SS
        b, f = im.copy(), im.copy()
        b[cy:, :, 3], f[:cy, :, 3] = 0, 0
        out[f"spin_b_{k}"], out[f"spin_f_{k}"] = b, f
    return out


def spirits(folder):
    """วิญญาณสัตว์จาก spirits.py: ไล่สีใหม่ เงาแดงชาดเข้ม กลางทอง ปลายสว่าง (รูปทรงกับแสงมาจากโมเดลเดิม)"""
    out = {}
    for f in sorted(Path(folder).glob("*.png")):
        a = np.asarray(Image.open(f).convert("RGBA"), np.float32) / 255
        m = Image.fromarray((blur(a[:, :, 3], 0.3) > 0.2).astype(np.uint8) * 255).copy()  # เก็บเฉพาะชิ้นใหญ่ เศษหางที่ขาดจากตัวจะดูลอย
        ImageDraw.floodfill(m, tuple(int(v) for v in np.unravel_index(blur(a[:, :, 3], 12).argmax(), m.size[::-1]))[::-1], 128)
        a[:, :, 3] *= np.asarray(m) == 128
        lum = a[:, :, :3] @ np.array((0.3, 0.55, 0.15), np.float32)
        a = np.dstack([ramp(smooth(0.12, 0.92, lum) * 0.95, RELIC) * 0.72 + a[:, :, :3] * 0.28, a[:, :, 3] * 0.92])
        out[f.stem] = np.repeat(np.repeat(a, SS, 0), SS, 1)
    return out


def rocks():
    """ก้อนดินหินกระเด็น 6 ก้อน แสงซ้ายบนเหมือนฉาก"""
    out, rng = {}, np.random.default_rng(33)
    sun = np.array([-0.5, -0.66, 0.56])
    for i in range(6):
        size = (8, 7, 6, 5, 4.2, 3.4)[i]
        pts = rng.normal(size=(12, 3))
        pts = pts / np.linalg.norm(pts, axis=1)[:, None] * rng.uniform(0.75, 1.05, (12, 1)) * size * np.array([1, 0.85, 0.9])
        im = Image.new("RGBA", (24 * 2 * SS, 24 * 2 * SS))
        d = ImageDraw.Draw(im)
        faces = []
        for a in range(12):
            for b in range(a + 1, 12):
                for c in range(b + 1, 12):
                    nv = np.cross(pts[b] - pts[a], pts[c] - pts[a])
                    s = (pts - pts[a]) @ nv
                    if (s <= 1e-6).all() or (s >= -1e-6).all():
                        nv = nv if (s <= 1e-6).all() else -nv
                        faces.append((nv / np.linalg.norm(nv), (a, b, c)))
        for nv, tri in faces:
            if nv[2] <= 0:
                continue
            k = 0.42 + 0.75 * max(0, float(nv @ sun))
            col = np.array((150, 124, 92) if i % 2 else (134, 128, 116)) * k
            d.polygon([((pts[q][0] + 12) * 2 * SS, (pts[q][1] + 12) * 2 * SS) for q in tri], fill=(*np.clip(col, 0, 255).astype(int), 255))
        out[f"rock_{i}"] = np.asarray(im, np.float32) / 255
    return out


def dust():
    """ฝุ่นม้วน 6 เฟรม เกือบขาว เกมย้อมตามสีพื้น: ก้อนเล็กหลายก้อนซ้อนกัน ขอบฟุ้งขาดเป็นริ้ว ไม่เป็นลูกกลม"""
    out = {}
    X, Y = grid(72, 56)
    rng = np.random.default_rng(9)
    puffs = [(rng.uniform(-1, 1), rng.uniform(-0.5, 0.5), rng.uniform(0.5, 1), int(rng.integers(1, 9999))) for _ in range(22)]
    wisp = noise(X.shape, (22, 16), 51) * 0.55 + noise(X.shape, (9, 8), 52) * 0.45
    for i in range(6):
        t = (i + 0.4) / 6
        clear, tone, wsum = np.ones_like(X), np.zeros_like(X), np.full_like(X, 1e-3)
        for px, py, s, sd in puffs:
            R = s * (5 + 8 * t)
            dx, dy = (X - px * (9 + 17 * t)) / R, (Y - 9 - py * (4 + 5 * t) + 13 * t * s * (1 - 0.5 * abs(px))) / (R * 0.8)
            a = np.exp(-(dx * dx + dy * dy) * 1.5) * 0.62
            clear *= 1 - a
            tone += a * (0.8 + 0.2 * np.clip(-0.6 * dx - 0.8 * dy, -1, 1))
            wsum += a
        body = 1 - clear
        al = body * smooth(0.18 + 0.4 * t, 0.62 + 0.3 * t, body * 0.55 + wisp * 0.75) * 0.72 * (1 - t) ** 0.7
        out[f"dust_{i}"] = np.dstack([np.array((1.0, 0.96, 0.89), np.float32) * np.clip(tone / wsum, 0.6, 1)[:, :, None], al])
    return out


def spark():
    """ประกายไฟเล็ก + เศษกนกปลิว ใบหญ้า (เกมย้อมสี) แอ่งแสงบนพื้น"""
    X, Y = grid(16, 16)
    r = np.hypot(X, Y)
    al = np.exp(-((r / 1.7) ** 2)) + 0.35 * np.exp(-((r / 4.2) ** 2))
    leaf = blur(shapes(16, 16, [flame(-5, 0, 0, 11, 0.9)]), 0.15)
    blade = {
        f"grass_{i}": np.dstack([np.full((*X.shape, 3), 0.92 - 0.22 * i, np.float32), blur(shapes(16, 16, [flame(-ln / 2, 0, 0, ln, b, fat=0.11)]), 0.12)])
        for i, (ln, b) in enumerate(((9, 0.5), (7, -0.8)))
    }
    X2, Y2 = grid(150, 150)
    pool = np.exp(-((np.hypot(X2, Y2) / 34) ** 2))
    blade["glow_0"] = lay(np.dstack([np.full((*X2.shape, 3), 1.0, np.float32), pool]))
    return {"spark_0": paint(0.5 + 0.6 * np.exp(-((r / 1.5) ** 2)), al, GOLD), "spark_1": paint(0.72 + 0 * X, leaf, GOLD), **blade}


# ---------- ฤๅษี ----------
def pull(a, sx, sy):
    """อ่านค่าภาพ a ที่พิกัดพิกเซล (sx, sy) แบบเฉลี่ยสี่จุด นอกภาพ = 0"""
    h, w = a.shape
    x, y = np.clip(sx, 0, w - 1.001), np.clip(sy, 0, h - 1.001)
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = x - xi, y - yi
    v = (a[yi, xi] * (1 - fx) + a[yi, xi + 1] * fx) * (1 - fy) + (a[yi + 1, xi] * (1 - fx) + a[yi + 1, xi + 1] * fx) * fy
    return v * ((sx >= 0) & (sx < w) & (sy >= 0) & (sy < h))


def rim_of(x, foot):
    return foot * 0.34 * np.sqrt(np.clip(1 - (x / foot) ** 2, 0, 1)) - foot * 0.1


def blaze(name, seed, w, h, leaves, foot, n=8, stops=FIRE):
    """เปลวไฟยืนบนพื้น ลิ้นไฟเป็นตัวกนก: ร้อนขาวที่โคน แดงเข้มที่ปลายม้วน บิดตามลมร้อน แล้วขาดเป็นริ้วลอยขึ้น · จุดกลางภาพ = กลางวงไฟบนพื้น foot = ครึ่งกว้างของวง"""
    W, H = w, h * 2  # ครึ่งล่างว่างไว้ให้จุดกลางภาพอยู่ที่พื้น
    X, Y = grid(W, H)
    up, base = np.clip(-Y / h, 0, 1), rim_of(X, foot)  # โคนไฟโค้งตามขอบวงด้านหน้าบนพื้น
    body, line = np.zeros_like(X), np.zeros_like(X)
    for p in leaves:
        m = blur(shapes(W, H, [p]), 0.3)
        deep = np.clip(blur(m, 2.2) * 1.5 - 0.35, 0, 1) * m
        rim = np.clip(m - blur(m, 0.8), 0, 1) * 2 * m
        body, line = np.maximum(body * (1 - 0.16 * m), 0.34 * m + 0.5 * deep), np.maximum(line * (1 - 0.8 * m), rim)
    rng = np.random.default_rng(seed)
    big, small = noise((H * 4 * SS, W * 2 * SS), (17, 26), seed) - 0.5, noise((H * 4 * SS, W * 2 * SS), (7, 13), seed + 1)
    px, py = (X + W / 2) * 2 * SS, (Y + H / 2) * 2 * SS
    out = {}
    motes = [(rng.uniform(-0.34, 0.34) * w, rng.uniform(0.3, 0.95) * h, rng.uniform(0.7, 1.5), rng.uniform(0, 1)) for _ in range(14)]
    for i in range(n):
        t = i / (n - 1)
        rise = 1 - (1 - min(1, 0.42 + t * 2.4)) ** 2
        roll = t * h * 1.5 * 2 * SS
        sway = pull(big, px, py + roll) * 13 * up**1.2
        lift = pull(big, px * 0.8 + 9, py * 0.9 + roll * 1.2) * 11 * up
        sx, sy = X + sway, Y / rise + lift
        q, e = pull(body, (sx + W / 2) * 2 * SS, (sy + H / 2) * 2 * SS), pull(line, (sx + W / 2) * 2 * SS, (sy + H / 2) * 2 * SS)
        rip = pull(small, px * 1.15 + sway * 6, py * 0.62 + roll * 1.4)  # ริ้วไฟวิ่งขึ้น
        gone = smooth(0.35, 1.0, t)
        q = np.clip(q * (0.62 + 0.75 * rip) - 0.16 * up * rip - gone * (0.12 + 0.62 * rip + 0.3 * up), 0, 1)
        heat = np.clip(q * (1.1 - 0.52 * up**0.8) + e * 0.26 * (1 - gone) * (q > 0.05), 0, 1)
        al = smooth(0.05, 0.34, q) * (0.72 + 0.28 * smooth(0.2, 0.55, heat))
        for mx, my, r, ph in motes:  # สะเก็ดลอยเหนือปลายไฟ
            z = my + 26 * t + 5 * ph
            heat = np.maximum(heat, 0.8 * np.exp(-(((X - mx - 4 * math.sin(6 * t + 9 * ph)) ** 2 + (Y + z) ** 2) / (0.8 * r) ** 2)) * math.sin(math.pi * min(1, t * 0.9 + 0.1)))
        al = np.maximum(al, np.clip(heat * 1.4 - 0.5, 0, 1))
        im = paint(heat, al * smooth(2.0, -5, Y - base + 5 * (rip - 0.5)), stops)
        halo = blur(al, 5) * 0.34 * (1 - 0.7 * gone)
        out[f"{name}_{i}"] = over(paint(np.full_like(al, 0.3), halo * smooth(5, -2, Y - base), stops), im)
    return out


def fires():
    one = [
        flame(x, rim_of(x, 13) - 2, q, ln, bd, fat=ft)
        for x, q, ln, bd, ft in ((-9, -1.98, 28, 1.2, 0.17), (9, -1.2, 32, -1.2, 0.17), (-4, -1.72, 43, 0.9, 0.15), (5, -1.44, 38, -0.9, 0.16), (0, -1.55, 55, -0.7, 0.14), (2, -1.6, 30, 0.5, 0.2))
    ]
    two = [flame(x, rim_of(x, 30) - 2, q, ln, bd, fat=ft) for x, q, ln, bd, ft in (
        (-25, -2.05, 30, 1.3, 0.17), (25, -1.1, 33, -1.3, 0.17), (-18, -1.9, 48, 1.1, 0.15), (18, -1.24, 52, -1.1, 0.15), (-10, -1.75, 66, 0.9, 0.13), (11, -1.4, 72, -0.9, 0.13),
        (-3, -1.62, 80, 0.7, 0.12), (4, -1.52, 90, -0.7, 0.12), (-13, -1.6, 36, -0.7, 0.18), (13, -1.55, 38, 0.7, 0.18), (0, -1.57, 46, 0.4, 0.2))]  # fmt: skip
    return {**blaze("tongue", 61, 52, 60, one, 13), **blaze("pyre", 71, 84, 96, two, 30)}


# ผลึกหัวคทาจริงจากโมเดล (anim31, tip_staff.py): (ms, ไปหน้า, ไปขวามือ, สูงบนจอ) หน่วยโลก
STAFF = {
    "scoop": ([(0, -25, 20, 7), (44, 15, 18, 6), (72, 37, 9.5, 22), (100, 32.5, 1, 51), (172, 26, 0.5, 56)], FIRE, (44, 66, 88, 112), 74),
    "doom": ([(0, -5, 7, 63.5), (70, 20, 6, 58), (114, 41, 2, 38), (154, 40.6, 0, 15)], FIRE, (84, 112, 140, 168), 90),
}


def wake(path, d, now, keep, stops, size=(130, 170), seed=5):
    """ริ้วไฟที่หัวคทาทิ้งไว้: เกาะทางเดินจริงของผลึก หัวกว้างหางเรียว ขอบขาดเป็นเปลว"""
    w, h = size
    t = np.array([p[0] for p in path], float)
    cols = [np.array([p[i] for p in path], float) for i in (1, 2, 3)]
    a = d * math.pi / 4
    c, s = math.cos(a), math.sin(a)
    X, Y = grid(w, h)
    near, old, off = np.full(X.shape, 1e9), np.zeros_like(X), np.zeros_like(X)  # ต่อพิกเซล: ห่างทางเดินผลึกเท่าไร จุดนั้นผ่านมานานแค่ไหน อยู่ข้างไหน
    t0, t1 = max(0, now - keep), min(now, t[-1])
    n, last, run, long_ = 70, None, 0.0, np.zeros_like(X)
    for i in range(n + 1):  # ไล่จากหัวไปหาง
        q = t1 + (t0 - t1) * i / n
        f, r, z = (curve(q, t, k) for k in cols)
        age = (t1 - q) / max(1, t1 - t0)
        x, y = c * f - s * r, (s * f + c * r) * 0.5 - z - 5 * age
        dx, dy = (x - last[0], y - last[1]) if last else (0.0, 1.0)
        ln = math.hypot(dx, dy) or 1
        run += ln if last else 0
        last = (x, y)
        e = np.hypot(X - x, Y - y)
        m = e < near
        near, old, long_ = np.where(m, e, near), np.where(m, age, old), np.where(m, run, long_)
        off = np.where(m, ((X - x) * dy - (Y - y) * dx) / ln, off)
    streak = pull(noise((h * 4 * SS, w * 2 * SS), (5, 30), seed + d), (off + w / 2) * 2 * SS, (long_ + 20) * 2 * SS)
    sway = off + old * 5 * np.sin(long_ / 9 + d) + (streak - 0.5) * 5 * old
    q = np.zeros_like(X)
    for o, wide, reach in ((0, 3.2, 1.0), (3.4, 2.0, 0.72), (-3.0, 1.9, 0.6), (5.6, 1.3, 0.45)):  # เส้นเปลวหลายเส้นแยกออกจากกันไปทางหาง
        k = np.clip(old / reach, 0, 1)
        thin = 0.5 + wide * smooth(0, 0.22, k) * (1 - k) ** 0.7
        side = np.hypot(np.abs(sway - o * smooth(0, 0.5, k)), np.maximum(near - np.abs(off), 0))
        q = np.maximum(q, np.exp(-((side / thin) ** 2)) * (1 - k) ** 0.5)
    q = np.clip(q * (0.6 + 0.65 * streak) - 0.3 * streak * old, 0, 1)
    heat = np.clip(q * 1.12, 0, 1)
    return over(paint(np.full_like(q, 0.32), blur(q, 3) * 0.4, stops), paint(heat, smooth(0.05, 0.4, q), stops))


def star(folder):
    """ดาวตก: หินดาวจาก relics.py ลากหางไฟไปตามทางที่ตกจริง (มาจากขวาบน) ปลายหางแตกเป็นตัวกนก"""
    out, w, h = {}, 150, 300
    X, Y = grid(w, h)
    ux, uy = 90 / 352, -340 / 352  # ทิศหาง
    u, v = X * ux + Y * uy, -X * uy + Y * ux
    lanes = [(4, 13, 84, 0.10), (4, -13, 92, -0.10), (14, 8, 122, 0.05), (14, -7, 134, -0.04), (18, 0, 150, 0.02), (0, 18, 52, 0.2), (0, -18, 48, -0.2)]  # เริ่มห่างหิน, เยื้อง, ยาว, บาน
    for i in range(4):
        n = pull(noise((h * 4 * SS, w * 2 * SS), (9, 46), 81), (v + w / 2) * 2 * SS, (h / 2 - u) * 2 * SS + i * 90 * SS)
        fine = pull(noise((h * 4 * SS, w * 2 * SS), (5, 17), 83), (v + w / 2) * 2 * SS, (h / 2 - u) * 2 * SS + i * 130 * SS)
        far = np.clip(u / 150, 0, 1)
        sway = v + far * (7 * np.sin(u / 17 - i * math.pi / 2) + 9 * (n - 0.5))  # หางสะบัดมากขึ้นเมื่อไกลหิน
        q = np.zeros_like(X)
        for k, (r, o, ln, out_) in enumerate(lanes):
            z = np.clip((u - r) / (ln * (0.88 + 0.12 * math.sin(i * math.pi / 2 + k * 1.9))), 0, 1)
            wide = 10 * (1 - z) ** 0.75 * smooth(-0.01, 0.12, z) + 0.6
            q = np.maximum(q, np.exp(-(np.abs((sway - o * (1 - 0.35 * z) - out_ * (u - r)) / wide) ** 2.4)) * (1 - z) ** 0.55 * smooth(r - 8, r + 8 + abs(o), u))
        core = np.exp(-((sway / (17 * np.clip(1 - u / 120, 0.05, 1) ** 0.8)) ** 2)) * smooth(-14, 4, u) * np.clip(1 - u / 120, 0, 1)
        q = np.clip(np.maximum(core, q * 0.9) * (0.5 + 0.55 * n + 0.45 * fine) - 0.42 * fine * smooth(10, 110, u), 0, 1)
        head = np.exp(-((np.hypot(X, Y) / 24) ** 2))
        im = over(paint(np.full_like(q, 0.34), np.maximum(blur(q, 6) * 0.5, head * 0.6), FIRE), paint(q * 1.05, smooth(0.04, 0.4, q), FIRE))
        out[f"star_{i}"] = over(im, relic(folder, f"rockstar_{i}", w, h))
    return out


def relic(folder, name, w=0, h=0):
    """ภาพจาก relics.py (4 พิกเซลต่อหน่วย = ความละเอียดของ grid พอดี) · w, h = วางกลางผืนใหญ่ขึ้น"""
    a = np.asarray(Image.open(Path(folder) / f"{name}.png").convert("RGBA"), np.float32) / 255
    if not w:
        return a
    out = np.zeros((h * 2 * SS, w * 2 * SS, 4), np.float32)
    y, x = (out.shape[0] - a.shape[0]) // 2, (out.shape[1] - a.shape[1]) // 2
    out[y : y + a.shape[0], x : x + a.shape[1]] = a
    return out


def carve(polys, w, wd):
    """เส้นขอบของใบทุกใบ = ร่องแกะลงดิน"""
    return np.clip(np.maximum.reduce([np.clip(q - blur(q, wd), 0, 1) * 2.4 for q in (blur(shapes(w, w, [p]), 0.2) for p in polys)]), 0, 1)


def around(n, r, ln, bend, fat, tilt=0.0, off=0.0):
    return [flame(math.cos(a) * r, math.sin(a) * r, a + tilt, ln, bend, fat=fat) for k in range(n) for a in [(k + off) / n * math.tau]]


def grounds():
    """รอยบนพื้นของฤๅษี: burn ไฟไหม้ลายกนกวน · frost น้ำแข็งลายประจำยาม · dew ระลอกน้ำทิพย์กับสายบัว · lotus บัวบานใหญ่ของดาราดับโลกา"""
    out = {}
    w = 92
    m = np.maximum(carve(around(9, 9, 27, 1.1, 0.27, 0.55), w, 1.0), carve(around(9, 7, 13, 0.9, 0.3, 0.3, 0.5), w, 0.8)) * worn(w, 91, 0.12, 0.4)
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    soot = blur(smooth(34, 8, r + 12 * (noise(r.shape, (16, 16), 92) - 0.5)), 1.5)
    base = lay(np.dstack([np.full((*r.shape, 3), (0.05, 0.03, 0.025), np.float32), soot * 0.5]))
    out["burn_0"], out["burn_1"] = over(base, lay(relief(m, None, 0.55, 0.9))), lay(ember(m, 1.0, FIRE))

    w = 110
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    needles = [
        flame(math.cos(q) * r0, math.sin(q) * r0, q + tw, ln, 0, fat=0.06)
        for k in range(8)
        for q in [(k + 0.5) / 8 * math.tau]
        for r0, ln, tw in ((8, 40, 0), (18, 17, 0.75), (18, 17, -0.75), (28, 12, 0.75), (28, 12, -0.75))
    ]
    pet = carve(around(8, 5, 25, 0, 0.32) + around(8, 20, 24, 0, 0.26, 0, 0.5), w, 1.1)
    feather = np.maximum(shapes(w, w, needles), pet) * worn(w, 95, 0.1, 0.34)
    ice = smooth(50, 22, r + 20 * (noise(r.shape, (13, 13), 96) - 0.5))
    H = (blur(feather, 0.5) * 1.6 + ice * 1.4 + noise(r.shape, (6, 6), 97) * 0.5 * ice) * 2 * SS
    gy, gx = np.gradient(H)
    lit = ((gx * 0.47 - gy * 0.5) + 0.73) / np.sqrt(gx * gx + gy * gy + 1) / 0.73 - 1
    tone = np.clip(0.55 + 0.9 * lit + 0.25 * feather, 0, 1)
    out["frost_0"] = lay(paint(0.36 + 0.55 * tone, np.clip(ice * (0.5 + 0.25 * tone) + feather * 0.8 * smooth(52, 40, r), 0, 0.92), FROST))
    out["frost_1"] = lay(ember(feather * smooth(50, 20, r), 0.8, FROST))

    w = 128
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    vine = carve(around(12, 30, 19, 1.1, 0.28, 0.6) + around(12, 45, 14, -1.0, 0.27, -0.5, 0.5), w, 0.9) * worn(w, 101, 0.1, 0.36)
    out["dew_0"], out["dew_1"] = lay(relief(vine, None, 0.3, 0.6)), lay(ember(vine, 0.95, DEW))
    for i in range(5):  # ระลอกน้ำแผ่ออก: สันรับแสง ท้องคลื่นเข้ม เห็นพื้นทะลุ
        t = (i + 0.6) / 5
        R = 58 * (1 - (1 - t) ** 1.6)
        c = sum(k * np.exp(-(((r - R + o) / (1.6 + 1.6 * t)) ** 2)) for o, k in ((0, 1), (8, 0.55), (15, 0.3))) * smooth(0, 6, r)
        gy, gx = np.gradient(c * 3.2 * 2 * SS)
        lit = (gx * 0.47 - gy * 0.5) / np.sqrt(gx * gx + gy * gy + 1)
        al = np.clip(np.abs(lit) * 0.95 + c * 0.16, 0, 1) * (1 - t) ** 0.6
        out[f"ripple_{i}"] = lay(paint(0.5 + 0.62 * lit, al, DEW))

    w, rng = 210, np.random.default_rng(23)
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    rings = around(8, 8, 30, 0, 0.33, 0, 0.5) + around(12, 27, 34, 0, 0.27) + around(16, 50, 36, 0, 0.22, 0, 0.5)
    tips = around(24, 82, 15, 1.1, 0.27, 0.5)
    im = Image.new("L", (w * 2 * SS, w * 2 * SS))
    dr = ImageDraw.Draw(im)
    for k in range(11):
        q, x, y, wd = (k + rng.uniform(0.2, 0.8)) / 11 * math.tau, 0.0, 0.0, rng.uniform(1.4, 2.3)
        for j in range(17):
            q += rng.uniform(-0.38, 0.38)
            nx, ny = x + math.cos(q) * 5.4, y + math.sin(q) * 5.4
            dr.line([((x + w / 2) * 2 * SS, (y + w / 2) * 2 * SS), ((nx + w / 2) * 2 * SS, (ny + w / 2) * 2 * SS)], fill=255, width=max(1, int(wd * (1 - j / 18) * 2 * 2 * SS)))
            x, y = nx, ny
    split = np.asarray(im, np.float32) / 255
    cut = np.maximum(carve(rings, w, 1.5), carve(tips, w, 1.0)) * worn(w, 25, 0.14, 0.42)
    groove = np.maximum(split * smooth(12, 30, r), cut) * smooth(102, 88, r)
    bowl = smooth(26, 6, r)
    heave = blur(noise(r.shape, (26, 26), 24) * smooth(80, 34, r) * smooth(14, 26, r), 3) + np.exp(-(((r - 27) / 6) ** 2)) * 0.9
    soot = lay(np.dstack([np.full((*r.shape, 3), (0.045, 0.028, 0.024), np.float32), np.clip(smooth(74, 10, r + 26 * (noise(r.shape, (20, 20), 26) - 0.5)) * 0.62, 0, 1)]))
    out["lotus_0"] = over(soot, lay(relief(np.maximum(groove, bowl * 0.9), heave, 0.72, 1.15)))
    out["lotus_1"] = lay(ember(np.maximum.reduce([split * smooth(96, 20, r) * smooth(8, 20, r), cut * smooth(100, 50, r), bowl * 0.75]), 1.0, FIRE))
    return out


def motes():
    """แสงวาบที่หัวคทา และกลีบบัวปลิว (เกมย้อมสี)"""
    X, Y = grid(64, 64)
    r = np.hypot(X, Y)
    ray = lambda p, q: np.exp(-np.abs(p) / 7.5) * np.exp(-((q / 0.75) ** 2))
    d = (X + Y) / 1.414, (X - Y) / 1.414
    al = np.clip(np.exp(-((r / 3.2) ** 2)) + 0.45 * np.exp(-((r / 9) ** 2)) + ray(X, Y) + ray(Y, X) + 0.45 * (ray(d[0] * 1.6, d[1]) + ray(d[1] * 1.6, d[0])), 0, 1)
    X2, Y2 = grid(16, 16)
    pet = blur(shapes(16, 16, [flame(-5.5, 0, 0, 12, 0.3, fat=0.3)]), 0.2)
    shade = np.clip(0.62 + 0.05 * (X2 + 6) + 0.05 * Y2, 0, 1)
    return {"glint_0": np.dstack([np.ones((*X.shape, 3), np.float32), al]), "petal_0": np.dstack([np.repeat(shade[:, :, None], 3, 2).astype(np.float32), pet])}


def mage(a):
    out = {**fires(), **grounds(), **motes(), **star(a.relics), **{k: v for k, v in mane().items() if k.startswith("shock")}}
    for name, (path, stops, shots, keep) in STAFF.items():
        for d in range(8):
            for i, now in enumerate(shots):
                out[f"{name}{d}_{i}"] = wake(path, d, now, keep, stops)
    for f in sorted(Path(a.relics).glob("*.png")):
        if not f.stem.startswith(("rockstar", "khrut", "arrow", "skybolt", "stick", "ph_", "cliff")):
            out[f.stem] = relic(a.relics, f.stem)
    return out


# ---------- พรานไพร ----------
EMER = [(0.0, (4, 48, 40)), (0.3, (14, 132, 88)), (0.55, (84, 214, 120)), (0.74, (255, 214, 96)), (0.9, (255, 244, 190)), (1.0, (255, 255, 246))]  # ลมไพร: มรกตขอบทอง
KHRUT = [(0.0, (4, 44, 42)), (0.26, (14, 104, 82)), (0.46, (150, 132, 44)), (0.68, (255, 200, 84)), (0.88, (255, 240, 180)), (1.0, (255, 255, 240))]


def ribbons(w, h, strands, seed, gone=0.0):
    """ริ้วลมสามมิติ: strands = [[(x, y, ครึ่งกว้าง, นอร์มัล x, y, ทึบ, ร้อน), ...]] ขอบหน้าทอง เนื้อมรกตโปร่ง ริ้วขาดตาม gone"""
    size = (w * 2 * SS, h * 2 * SS)
    al, heat = Image.new("L", size), Image.new("L", size)
    da, dh = ImageDraw.Draw(al), ImageDraw.Draw(heat)
    put = lambda x, y: ((x + w / 2) * 2 * SS, (y + h / 2) * 2 * SS)
    m = 6
    for line in strands:
        for p, q in itertools.pairwise(line):
            for j in range(m):
                u0, u1 = j / m * 2 - 1, (j + 1) / m * 2 - 1
                quad = [put(p[0] + p[3] * p[2] * u0, p[1] + p[4] * p[2] * u0), put(q[0] + q[3] * q[2] * u0, q[1] + q[4] * q[2] * u0), put(q[0] + q[3] * q[2] * u1, q[1] + q[4] * q[2] * u1), put(p[0] + p[3] * p[2] * u1, p[1] + p[4] * p[2] * u1)]
                edge = (j + 0.5) / m
                da.polygon(quad, fill=int(255 * min(1, p[5] * (0.3 + 0.7 * edge**1.6))))
                dh.polygon(quad, fill=int(255 * min(1, p[6] * (0.42 + 0.5 * edge**2.2))))
    A, H = blur(np.asarray(al, np.float32) / 255, 0.35), blur(np.asarray(heat.filter(ImageFilter.MaxFilter(5)), np.float32) / 255, 0.25)
    rip = noise(A.shape, (26, 7), seed) * 0.6 + noise(A.shape, (11, 5), seed + 1) * 0.4
    A = A * smooth(gone * 0.75 - 0.08, gone * 0.75 + 0.12, rip)
    return over(paint(np.full_like(A, 0.36), blur(A, 3) * 0.32, EMER), paint(H, A, EMER))


def gusts(folder):
    """gust = ริ้วลมเกลียวตามทางลูกศร (หัวอยู่ขวา เกมยืดตามระยะ) · bolt = ศรใหญ่กับสว่านลมกนกห่อหัวศร · ring = คลื่นลมตั้งฉากกับทางศร"""
    out = {}
    for i in range(4):
        t, lines = i / 4, []
        for k in range(3):
            line = []
            for j in range(61):
                u = j / 60  # 0 = หาง 1 = หัว
                a = k / 3 * math.tau + u * 9.5 - i * 0.7
                R = (1.2 + 6.5 * (1 - u) ** 0.8) * (1 + 0.9 * t) * smooth(0, 0.12, 1 - u + 0.02)
                front = 0.62 + 0.38 * math.cos(a)
                line.append((-58 + 116 * u, R * math.sin(a), (0.4 + 1.7 * math.sin(math.pi * u**0.8)) * (1 - 0.4 * t), 0.25, math.cos(a), front * smooth(0, 0.35, u) * (1 - 0.6 * t), 0.75 + 0.3 * front))
            lines.append(line)
        core = [(-58 + 116 * j / 40, 0, 0.9 * (j / 40) ** 0.6 * (1 - t), 0, 1, 0.9 * (j / 40) * (1 - t), 1.1) for j in range(41)]
        out[f"gust_{i}"] = ribbons(120, 44, [*lines, core], 201, t * 0.75)
    w, h = 190, 84
    X, Y = grid(w, h)
    for i in range(4):
        lines, hooks = [], []
        for k in range(4):
            line = []
            for j in range(81):
                u = j / 80
                a = k / 4 * math.tau + u * 8.5 - i * math.tau / 16
                R = 3 + 20 * (1 - u) ** 0.75 * (0.55 + 0.45 * u)
                f = math.cos(a)
                line.append((-88 + 130 * u, R * math.sin(a), 0.5 + 4.2 * math.sin(math.pi * u**1.2), 0.3, f, (0.55 + 0.45 * f) * smooth(0, 0.4, u), 0.8 + 0.25 * f))
                if j in (26, 40, 54) and f > -0.2:
                    hooks.append(flame(line[-1][0], line[-1][1], math.pi + 0.5 * math.sin(a), 24 * (1.1 - 0.4 * u), 1.0 if math.sin(a) > 0 else -1.0, fat=0.2))
            lines.append(line)
        im = ribbons(w, h, lines, 211 + i, 0.18)
        m = np.zeros_like(X)
        rim = np.zeros_like(X)
        for q in (blur(shapes(w, h, [p]), 0.25) for p in hooks):
            rim = np.maximum(rim * (1 - 0.7 * q), np.clip(q - blur(q, 0.8), 0, 1) * 2.2 * q)
            m = np.maximum(m, q)
        im = over(im, paint(0.34 + 0.55 * rim, np.maximum(m * 0.6, rim) * smooth(-90, -40, X), EMER))
        head = np.exp(-(((X - 34) / 30) ** 2) - (Y / 7) ** 2)
        im = over(im, paint(0.6 + 0.4 * head, head * 0.75, EMER))
        bolt = relic(folder, "skybolt", w, h)
        out[f"bolt_{i}"] = over(im, np.roll(bolt, 34 * 2 * SS, 1))
    w, h = 70, 130
    X, Y = grid(w, h)
    for i in range(5):
        t = (i + 0.4) / 5
        R = 54 * (1 - (1 - t) ** 1.8)
        e = np.hypot(X / 0.34, Y)
        a = np.arctan2(Y, X / 0.34)
        lip = np.exp(-np.abs((e - R - 2.2 * np.cos(a * 7 + i)) / (1.5 + 2.2 * (1 - t))) ** 1.6)
        veil = smooth(R * 0.45, R, e) * (e < R) * 0.5
        teeth = 0.6 + 0.4 * np.cos(a * 9 + 1.5 * np.sin(e / 7))
        al = np.maximum(lip * (0.65 + 0.35 * np.cos(a)), veil * teeth) * (1 - t) ** 0.8
        out[f"ring_{i}"] = paint(0.34 + 0.52 * lip, al, EMER)
    return out


def gales():
    """ลมหมุนรอบเป้า: ริ้วใบพายโค้งขึ้นจากพื้น แยกครึ่งหลัง (b) กับหน้า (f) ตัวมอนอยู่ตรงกลาง · จุดกลางภาพ = พื้น"""
    out, w, h = {}, 92, 164
    for i in range(8):
        t = i / 8
        up, back, front = 1 - (1 - min(1, 0.35 + t * 1.6)) ** 2, [], []
        for k in range(13):
            line, side = [], None
            for j in range(57):
                u = j / 56
                a = k * 2.4 + u * 3.5 + i * 0.62
                hgt = (1 + 4.1 * k + 15 * u) * up
                R = (20 + 0.2 * hgt) * (0.8 + 0.35 * t)
                f = math.sin(a) > 0
                pt = (R * math.cos(a), R * 0.5 * math.sin(a) - hgt, 0.25 + (1.5 + 1.1 * (k % 3 == 0)) * math.sin(math.pi * u) ** 0.8, 0.1, -1.0, (0.8 if f else 0.55) * (1 - t) ** 0.35, 1.0 if f else 0.72)
                if side is not None and side != f:
                    line.append(pt)
                    (front if side else back).append(line)
                    line = []
                line.append(pt)
                side = f
            (front if side else back).append(line)
        gone = 0.1 + 0.72 * t**1.5
        out[f"gale_b_{i}"], out[f"gale_f_{i}"] = ribbons(w, h, back, 221, gone), ribbons(w, h, front, 221, gone)
    return out


def curl(x, y, a, size, turn, wd, n=40):
    """เส้นม้วนก้นหอยแบบเมฆไทย: ออกจาก (x, y) ทิศ a โค้งแรงขึ้นเรื่อยๆ จนม้วนเข้าใน · turn = รอบที่ม้วน (เรเดียน เครื่องหมาย = ข้าง)"""
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        q = a + turn * t**1.5
        v = wd * (0.35 + 0.65 * math.sin(math.pi * min(1, 0.12 + t * 0.9)))
        left.append((x - math.sin(q) * v, y + math.cos(q) * v))
        right.append((x + math.sin(q) * v, y - math.cos(q) * v))
        ds = size / n * (1.7 - 1.25 * t)
        x, y = x + math.cos(q) * ds, y + math.sin(q) * ds
    return left + right[::-1]


def tracks():
    """รอยบนพื้นของพรานไพร: swirl ลมกนกหมุน · gouge ร่องทางศร 16 มุมใน 180° · cloud เมฆฝนลายไทย · eye เนตรครุฑ · pock หลุมลูกศร"""
    out, w = {}, 96
    X, Y = grid(w, w)
    arms = [curl(math.cos(q) * R, math.sin(q) * R, q + 1.25, ln, tn, wd) for k in range(5) for R, ln, tn, wd, o in ((9, 44, 2.5, 1.1, 0), (24, 26, -4.2, 0.7, 0.55)) for q in [(k + o) / 5 * math.tau]]
    m = np.maximum(blur(shapes(w, w, arms), 0.25), carve(around(5, 23, 20, 1.2, 0.26, 0.9, 0.2), w, 0.8)) * worn(w, 231, 0.12, 0.4)
    out["swirl_0"], out["swirl_1"] = lay(relief(m, None, 0.5, 0.85)), lay(ember(m, 0.9, EMER, 0.54))
    w = 64
    X, Y = grid(w, w)
    n, m = noise(X.shape, (12, 12), 233), noise(X.shape, (24, 24), 234)
    for d in range(16):
        c, s = math.cos(d * math.pi / 16), math.sin(d * math.pi / 16)
        u, v = X * c + Y * s, -X * s + Y * c
        along = smooth(-27, -12, u) * smooth(27, 12, u)
        g = np.exp(-(((v - 2 * (m - 0.5)) / (1.5 + 1.6 * n)) ** 2)) * along
        barbs = carve([flame(x0 * c - sg * 2 * s, x0 * s + sg * 2 * c, d * math.pi / 16 + sg * 0.62 + math.pi, 13, -sg * 1.1, fat=0.24) for x0 in (-6, 8) for sg in (-1, 1)], w, 0.7)
        g = np.maximum(g, barbs * 0.8)
        out[f"gouge{d}_0"], out[f"gouge{d}_1"] = lay(relief(g, np.exp(-(((np.abs(v) - 5) / 2.6) ** 2)) * along * n * 0.7, 0.62, 0.95)), lay(ember(g, 0.95, EMER, 0.54))
    w = 30
    X, Y = grid(w * 2, w * 2)  # เงาก้านศรทอดไปขวาบนทิศเดียวกับเงาทั้งฉาก วาดรวมกับหลุม เกมจึงวางภาพเดียว
    u, v = X * 0.73 - Y * 0.68, X * 0.68 + Y * 0.73
    cast = np.exp(-((v / (0.7 + 0.05 * np.clip(u, 0, 30))) ** 2)) * smooth(-1, 2, u) * smooth(28, 14, u) + np.exp(-((v / 2.6) ** 2)) * smooth(14, 18, u) * smooth(29, 22, u) * 0.8
    dark = np.dstack([np.full((*X.shape, 3), (0.04, 0.05, 0.05), np.float32), np.clip(cast, 0, 1) * 0.5])
    r = np.hypot(X, Y) + 3 * (noise(X.shape, (7, 7), 236) - 0.5)
    out["pock_0"] = over(lay(dark), lay(relief(smooth(5, 2, r), np.exp(-(((r - 7) / 2.2) ** 2)) * 0.8, 0.75, 1.0)))

    w = 190
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    puffs, crest = [], []
    for k in range(8):  # เมฆไทย: ก้นหอยม้วนเข้าหากันเป็นคู่ ซ้อนสองชั้น ยอดเป็นกลีบ
        q = k / 8 * math.tau
        x, y = math.cos(q), math.sin(q)
        for sg in (1, -1):
            puffs += [curl(x * 47 - y * sg * 13, y * 47 + x * sg * 13, q - sg * 0.25, 50, -sg * 6.4, 1.25), curl(x * 47 - y * sg * 14, y * 47 + x * sg * 14, q + sg * 0.75, 27, sg * 5.6, 0.95)]
        crest.append(flame(x * 71, y * 71, q, 17, 0, fat=0.3))
    drops = around(8, 24, 19, 0, 0.3, 0, 0.5) + around(8, 9, 15, 0, 0.34)
    wave = np.maximum.reduce([np.exp(-(((r - R - 1.8 * np.cos(np.arctan2(Y, X) * 16)) / 0.9) ** 2)) for R in (43, 90)])
    m = np.maximum.reduce([blur(shapes(w, w, puffs), 0.25), carve(crest, w, 1.1), carve(drops, w, 1.1), wave * 0.8]) * worn(w, 238, 0.14, 0.42)
    out["cloud_0"], out["cloud_1"] = lay(relief(m, None, 0.55, 0.95)), lay(ember(m, 0.95, EMER, 0.54))

    w = 200
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    lens = lambda half, tall: [(half * math.cos(q), tall * math.copysign(abs(math.sin(q)) ** 1.35, math.sin(q))) for q in np.linspace(0, math.tau, 90)]
    lash = []
    for k in range(13):
        q = math.pi * (k + 0.5) / 13
        x, y = 62 * math.cos(q), -33 * math.sin(q) ** 1.35
        for sg in (1, -1):
            lash.append(flame(x, y * sg * 1.08, math.atan2(y * sg * 1.6, x), 17 + 11 * math.sin(q), 0.9 if x * sg > 0 else -0.9, fat=0.26))
    tails = [f for sg in (1, -1) for f in (flame(64 * sg, 0, 0 if sg > 0 else math.pi, 30, 0.8, fat=0.24), flame(60 * sg, 6, 0.5 if sg > 0 else math.pi - 0.5, 20, -0.8 * sg, fat=0.24))]
    iris = around(12, 13, 12, 0.8, 0.28, 0.35)
    m = np.maximum.reduce([carve([lens(66, 34)], w, 2.2), carve([lens(58, 27)], w, 1.0) * 0.8, carve(lash + tails, w, 1.1), carve(iris, w, 0.9), np.exp(-(((r - 25.5) / 1.1) ** 2)), smooth(10, 7.5, r)])
    m = m * np.maximum(worn(w, 241, 0.1, 0.36), smooth(30, 24, r))
    out["eye_0"], out["eye_1"] = lay(relief(m, None, 0.55, 0.95)), lay(ember(m, 1.0, EMER, 0.54))
    return out


def rainfall(folder):
    """splash = ลูกศรปักพื้น: ดินกับแสงกระจายขึ้นเป็นกลีบ · plume = ขนครุฑทองปลิว"""
    out = {}
    X, Y = grid(48, 60)
    rng = np.random.default_rng(251)
    fan = [(rng.uniform(-1.15, 1.15), rng.uniform(0.6, 1.1)) for _ in range(9)]
    for i in range(4):
        t = (i + 0.5) / 4
        leaf = [flame(math.sin(q) * 13 * t * k, -math.cos(q) * 15 * t * k, q - math.pi / 2, 15 * k * (1 - 0.55 * t), 0.5 if q > 0 else -0.5, fat=0.15) for q, k in fan]
        m = blur(shapes(48, 60, leaf), 0.3)
        core = np.exp(-((X / 7) ** 2 + ((Y + 2) / 3.6) ** 2)) * (1 - t)
        out[f"splash_{i}"] = paint(0.42 + 0.4 * m * (1 - t) + 0.5 * core, np.maximum(m * (1 - t) ** 0.6, core) * smooth(4, 0, Y), EMER)
    X, Y = grid(144, 16)  # fall = ศรที่กำลังตก: ลูกศรจริงกับทางแสงข้างหลังในภาพเดียว หัวอยู่ขอบขวา
    u = np.clip((X + 70) / 112, 0, 1)
    q = np.exp(-((Y / (0.35 + 2.1 * u**1.5)) ** 2)) * u**1.4 * smooth(48, 34, X)
    out["fall_0"] = over(paint(0.4 + 0.55 * q, q * 0.9, EMER), np.roll(relic(folder, "arrow", 144, 16), 50 * 2 * SS, 1))
    X, Y = grid(26, 12)
    v = np.clip((X + 11) / 22, 0, 1)
    vane = blur(shapes(26, 12, [flame(-11, 0.5, 0, 23, 0.35, fat=0.2)]), 0.2)
    barb = 0.75 + 0.25 * np.cos((X + np.abs(Y) * 1.3) * 2.6)
    quill = np.exp(-(((Y - 0.4 + 1.6 * v * v) / 0.4) ** 2))
    out["plume_0"] = paint(0.4 + 0.32 * barb * (1 - 0.4 * np.clip(Y / 3, 0, 1)) + 0.25 * quill, vane, KHRUT)
    return out


def ghost(folder, name, stops, iris, hem=(6, -30), seed=261, tone=(0.3, 0.92)):
    """ร่างจากโมเดล (garuda.py, phantoms.py): ไล่สีตามแสงเดิม ดวงตาสว่างจ้าสี iris ท่อนล่างละลายหายลงพื้น"""
    out = {}
    for f in sorted(Path(folder).glob(f"{name}_*.png")):
        a = np.asarray(Image.open(f).convert("RGBA"), np.float32) / 255
        h, w = a.shape[:2]
        Y = np.mgrid[0:h, 0:w][0] / (2 * SS) - h / (4 * SS)
        lum = a[:, :, :3] @ np.array((0.45, 0.45, 0.1), np.float32)
        eye = blur(smooth(0.02, 0.2, a[:, :, 1] - a[:, :, 0]) * a[:, :, 3], 0.3)
        rgb = ramp(smooth(*tone, lum) * 0.96, stops)
        rgb = rgb * (1 - eye[:, :, None]) + np.array(iris, np.float32) * eye[:, :, None]
        mist = noise((h, w), (70, 40), seed) * 0.6 + noise((h, w), (26, 18), seed + 1) * 0.4
        al = a[:, :, 3] * smooth(*hem, Y + 26 * (mist - 0.5)) * 0.95
        out[f.stem] = np.dstack([rgb, al])
    return out


def khrut(folder):
    """พญาครุฑจาก garuda.py: เงามรกต เนื้อทอง เนตรสว่างจ้า ท่อนล่างละลายหายลงพื้น"""
    return ghost(folder, "khrut", KHRUT, (0.62, 1.0, 0.74))


def archer(a):
    out = {**gusts(a.relics), **gales(), **tracks(), **rainfall(a.relics), **khrut(a.relics), "glint_0": motes()["glint_0"], **{k: v for k, v in mane().items() if k.startswith("shock")}}
    for n in ("arrow", "stick_0", "stick_1", "stick_2"):
        out[n] = relic(a.relics, n)
    return out


# ---------- จารชน ----------
SHADE = [(0.0, (20, 10, 60)), (0.3, (82, 54, 188)), (0.54, (182, 176, 240)), (0.74, (255, 214, 112)), (0.9, (255, 246, 208)), (1.0, (255, 255, 255))]  # เงา: ม่วงครามเนื้อเงินขอบทอง
VENOM = [(0.0, (34, 8, 74)), (0.35, (142, 52, 226)), (0.62, (214, 150, 255)), (0.82, (255, 222, 140)), (1.0, (255, 255, 255))]
DUSK = (0.045, 0.02, 0.13)  # เงาที่ทาบลงบนพื้น


def shadow(a):
    """เงาทาบพื้น (วาดจากบน ก่อนแบน)"""
    return np.dstack([np.full((*a.shape, 3), DUSK, np.float32), np.clip(a, 0, 1)])


def cuts():
    """cut = คมกริชเสี้ยวจันทร์ของร่างเงา (เกมหมุนเอง) · sever = รอยฟันเดียวของพญายม ยาวขวางตัว แล้วแยกเป็นสองซีก"""
    out = {}
    X, Y = grid(104, 60)
    x, y = X, Y - 40
    r, q = np.hypot(x, y), np.degrees(np.arctan2(x, -y))  # 0 = ยอดโค้ง บวก = ขวา
    silk = noise(X.shape, (90, 3), 301)
    for i in range(4):
        t, head = i / 3, (-10, 48, 62, 66)[i]
        tail = (-62, -60, -34, 8)[i]
        u = np.clip((q - tail) / (head - tail), 0, 1)
        on = smooth(tail, tail + 14, q) * smooth(head, head - 5, q)
        wd = 15 * np.sin(np.pi * np.clip(u * 0.86 + 0.07, 0, 1)) ** 0.8 * (1 - 0.45 * t) + 0.3
        v = (49 - r) / wd  # 0 = คมนอก 1 = ใน
        body = smooth(-0.04, 0.05, v) * np.clip(1 - v, 0, 1) ** 1.2 * (0.45 + 0.8 * silk) * on
        edge = np.exp(-(((r - 48.2) / (0.9 - 0.3 * t)) ** 2)) * on * smooth(0, 0.35, u)
        al = np.maximum(body * 1.35, edge) * (1 - t) ** 0.35 if i < 3 else np.maximum(body * 0.4, edge * 0.7)
        out[f"cut_{i}"] = over(paint(np.full_like(al, 0.26), blur(al, 3) * 0.4, SHADE), paint(0.2 + 0.32 * np.clip(1 - v, 0, 1) * u + 0.5 * edge, al, SHADE))
    X, Y = grid(250, 56)
    for i in range(5):
        reach, open_, thin = (0.55, 1, 1, 1, 1)[i], (0, 0, 0, 2.6, 6)[i], (1.5, 1.75, 1.35, 0.72, 0.36)[i]
        xx = np.clip(X / 118, -1, 1)
        wd = 4.6 * thin * (1 - xx * xx) ** 1.1 + 0.02
        on = smooth(118, 112, np.abs(X)) * smooth(-118 + 236 * reach + 6, -118 + 236 * reach - 6, X)
        yy = Y + 5 * xx * xx - 2.5
        blade = np.maximum(np.exp(-(((yy - open_) / wd) ** 2)), np.exp(-(((yy + open_) / wd) ** 2))) * on
        core = np.maximum(np.exp(-(((yy - open_) / (wd * 0.36)) ** 2)), np.exp(-(((yy + open_) / (wd * 0.36)) ** 2))) * on
        go = (0, 0.35, 0.7, 1, 1)[i]
        leaf = [flame(px, sg * (0.5 + open_ * 0.8), sg * 0.3, 34 * go * (1 - (px / 118) ** 2) + 0.1, sg * 0.75, fat=0.11) for k, px in enumerate(range(-96, 84, 12)) for sg in [-1 if k % 2 else 1]]
        lick = blur(shapes(250, 56, leaf), 0.3) * (0.75, 0.75, 0.75, 0.55, 0.28)[i]
        al = np.maximum.reduce([blade * (1, 1, 1, 0.85, 0.5)[i], lick, blur(blade, 5) * 0.8])
        out[f"sever_{i}"] = paint(0.2 + 0.3 * lick + 0.36 * blade + 0.42 * core, al, SHADE)
    return out


def bites():
    """fang = เขี้ยวคู่จมลงตัวเป้าแล้วพิษแตก · venom = ไอพิษม้วนขึ้นตอนพิษกัด"""
    out = {}
    X, Y = grid(60, 60)
    for i in range(5):
        t = (0, 0.3, 0.55, 0.8, 1)[i]
        sink = (-13, -3, 0, 0, 0)[i]
        polys = [[(sg * 9 + sg * 5.4 * math.cos(math.pi / 2 * v) * (1 - v) + sd * 3.7 * (1 - v) ** 0.8 - sg * 2.6 * v, sink - 12 + 25 * v) for sd, vs in ((1, np.linspace(0, 1, 14)), (-1, np.linspace(1, 0, 14))) for v in vs] for sg in (1, -1)]
        fang = blur(shapes(60, 60, polys), 0.25) * (1, 1, 1, 0.7, 0.22)[i]
        shine = np.clip(fang - blur(fang, 1.1), 0, 1) * 1.8
        hole = sum(np.exp(-((X - sg * 6.4) ** 2 + (Y - 13) ** 2) / (1.6 + 3.5 * t) ** 2) for sg in (1, -1)) * (0, 0.7, 1, 0.9, 0.6)[i]
        drop = [flame(sg * 6.4 + 13 * t * math.cos(a) * 0.6, 13 + 13 * t * math.sin(a) * 0.6, a, 15 * math.sin(math.pi * min(1, 0.15 + t * 0.8)), sg * 0.9, fat=0.17) for sg in (1, -1) for a in (0.3, 1.2, 2.1, 2.9, -0.5, -2.6)] if i else []
        burst = blur(shapes(60, 60, drop), 0.3) * (0, 0.85, 0.85, 0.6, 0.3)[i]
        out[f"fang_{i}"] = over(paint(0.24 + 0.3 * burst + 0.45 * hole, np.maximum.reduce([burst, hole, blur(burst + hole, 3) * 0.5]), VENOM), paint(0.42 + 0.14 * smooth(12, -12, Y) + 0.42 * shine, fang, SHADE))
    X, Y = grid(44, 56)
    for i in range(4):
        t = i / 3
        wisps = [curl(sx, 18 - 18 * t * k, -math.pi / 2 - sg * 0.7, 46 * k * (0.6 + 0.4 * t), sg * 7.2, 1.25 * (1 - 0.5 * t)) for sx, sg, k in ((-9, -1, 0.7), (9, 1, 0.8), (-2, 1, 1.0), (3, -1, 0.5))]
        m = blur(shapes(44, 56, wisps), 0.4 + 0.5 * t)
        al = np.maximum(m, blur(m, 2.4) * 0.7) * (0.8, 1, 0.75, 0.35)[i]
        out[f"venom_{i}"] = paint(0.25 + 0.42 * m * (1 - 0.5 * t), al, VENOM)
    return out


def smoke():
    """puff = เมฆลายไทยคลานเลียดพื้นไปทางขวา: หัวม้วนก้นหอยนำหน้า ก้อนม้วนเล็กซ้อนหลัง หางเป็นริ้วพลิ้วเรียว · จุดกลางภาพ = พื้น"""
    out, w, h = {}, 168, 84
    X, Y = grid(w, h)
    base = noise(X.shape, (30, 10), 322) * 0.62 + noise(X.shape, (9, 6), 330) * 0.38

    def scroll(cx, cy, r, turns, sg=1, n=190):
        """ก้นหอยจากปลายนอก (ท้ายล่าง) ม้วนเข้ากลาง: [(x, y, รัศมีท่อ)]"""
        return [(cx + math.cos(q) * R, cy + math.sin(q) * R * 0.86, wd) for u in np.linspace(0, 1, n) for q in [math.pi * 0.62 - sg * turns * math.tau * u] for R, wd in [(r * (1 - 0.8 * u**0.8), r * (0.25 - 0.09 * u))]]

    def tail(x0, y0, ln, amp, ph, wd, t, n=60):
        """ริ้วหาง: คลื่นไหลตามเวลา อ้วนตรงโคน เรียวแหลมที่ปลาย"""
        return [(x0 - ln * u, y0 + amp * (0.25 + u) * math.sin(ph + u * 5.6 - t * 3.2) - 2 * u, wd * (1 - u) ** 0.75 + 0.35) for u in np.linspace(0, 1, n)]

    for i in range(7):
        t = i / 6
        big = 0.6 + 0.4 * (1 - (1 - t) ** 2.4)
        k, ln = big, 0.45 + 0.55 * min(1, t * 1.7)
        tubes = [
            tail(-2, -5, 72 * ln, 3.4, 0.4, 5.0, t), tail(4, -12, 62 * ln, 4.0, 2.1, 4.2, t), tail(14, -4, 58 * ln, 2.4, 3.6, 3.4, t), tail(-6, -19, 44 * ln, 3.6, 5.0, 2.7, t),
            scroll(-16, -13, 9.5, 1.2), scroll(2, -21, 12, 1.3), scroll(44, -9, 9.5, 1.15), scroll(24, -17, 16.5, 1.45),
        ]
        H, lit, edge = np.zeros_like(X), np.zeros_like(X), np.zeros_like(X)
        for j, tube in enumerate(tubes):
            best, side, up = np.full_like(X, 9.0), np.zeros_like(X), np.zeros_like(X)
            for x, y, r in tube:
                x, y, r = x * k, y * k, max(r * k, 0.6)
                dx, dy = (X - x) / r, (Y - y) / r
                q = np.hypot(dx, dy)
                m = q < best
                best, side, up = np.where(m, q, best), np.where(m, dx, side), np.where(m, dy, up)
            on = smooth(1.12, 0.86, best)
            z = np.sqrt(np.clip(1 - best**2, 0, 1))
            tone = np.clip(0.5 * z - 0.34 * side - 0.52 * up + 0.12 + 0.02 * j, 0, 1)
            line = smooth(0.66, 0.9, best) * smooth(0.3, -0.5, up + side * 0.4)  # สันบนซ้ายของท่อเป็นเส้นเงินขอบทอง
            groove = smooth(0.55, 1.0, best) * smooth(-0.1, 0.7, up)
            lit = lit * (1 - on) + (tone * (1 - 0.45 * groove)) * on
            edge = edge * (1 - on) + line * on
            H = np.maximum(H, on)
        fill = blur(shapes(w, h, [[(x * k, y * k) for x, y in ((-30, -2), (-26, -17), (-12, -24), (6, -31), (26, -30), (42, -20), (54, -8), (50, -1), (10, 1))]]), 2.4) * 0.62  # เนื้อควันบางๆ อุดระหว่างม้วน
        gone = smooth(1.45 * t - 0.95, 1.45 * t - 0.5, base + 0.18 * smooth(-70, 40, X))
        foot = smooth(3.2, -1.2, Y)
        body = np.maximum(H * 0.92, fill * (1 - H)) * gone * foot
        al = body * (0.92 - 0.42 * t)
        rgb = paint(0.2 + 0.46 * blur(np.where(H > 0.5, lit, 0.34), 0.7), al, SHADE)
        out[f"puff_{i}"] = over(rgb, paint(np.full_like(al, 0.7), blur(edge, 0.25) * gone * foot * (0.8 - 0.5 * t), SHADE))
    return out


def wraith(folder):
    """maya = ร่างเงาของผู้เล่น (phantoms.py): แสงและเงาจากผิวจริงไล่เป็นม่วงคราม ขอบสว่างเป็นเงินทอง ชายผ้าและแขนด้านท้ายสลายเป็นควัน เท้ามีเงาแตะพื้น"""
    out = {}
    for f in sorted(Path(folder).glob("ph_maya_*.png")):
        a = np.asarray(Image.open(f).convert("RGBA"), np.float32) / 255
        h, w = a.shape[:2]
        X, Y = np.mgrid[0:h, 0:w][::-1] / np.float32(2 * SS) - np.float32(w / (4 * SS))
        d, pose = int(f.stem.split("_")[2]), int(f.stem.split("_")[3])
        back = -math.cos(d * math.pi / 4)  # ทิศท้ายตัวบนจอ
        solid = a[:, :, 3]
        lum = a[:, :, :3] @ np.array((0.3, 0.5, 0.2), np.float32)
        near = blur(solid, 1.1)
        rim = np.clip((solid - near) * 2.2, 0, 1) * smooth(0.18, 0.62, lum)  # ขอบที่รับแสงหลัง
        tone = 0.07 + 0.5 * smooth(0.0, 1.0, lum) ** 0.85 + 0.42 * rim
        m = noise((h, w), (26, 16), 361 + pose) * 0.6 + noise((h, w), (9, 7), 362) * 0.4
        cx = float((X * solid).sum() / solid.sum())
        reach = max(8.0, float(np.percentile(((X - cx) * back)[solid > 0.5], 98)))
        far = (X - cx) * back / reach if abs(back) > 0.1 else np.abs(X - cx) / 15  # 1 = ปลายด้านท้าย
        keep = smooth(0.0, 0.34, 1.02 - smooth(0.05, 1.0, far) * 0.74 - m * 0.72)
        keep = np.maximum(keep, smooth(-8, -4, Y) * 0.85)  # เท้าอยู่ครบ
        al = solid * keep * 0.86
        # ริ้วควันไหลออกจากส่วนที่สลาย
        lost = blur(solid * (1 - keep * 0.75), 0.8)
        wisp = np.zeros_like(solid)
        for n in range(1, 9):
            sx, sy = int(back * n * 2.1 * 2 * SS + math.sin(n * 0.9) * SS), int(-n * 0.85 * 2 * SS)
            wisp = np.maximum(wisp, np.roll(lost, (sy, sx), (0, 1)) * (1 - n / 9))
        wisp = blur(wisp, 0.9) * smooth(0.25, 0.75, blur(noise((h, w), (20, 6), 365 + pose), 1.2)) * 0.8
        ground = np.exp(-(((X - cx * 0.5) / 14) ** 2) - ((Y - 1) / 4.6) ** 2) * 0.4
        rgb = over(paint(0.32 + 0.24 * m, wisp, SHADE), paint(tone, al, SHADE))
        out[f.stem] = over(shadow(ground), rgb)
    return out


def shades():
    """รอยบนพื้นของจารชน: rift ทางเงาพุ่ง 16 มุมใน 180° · coil นาคขดเกล็ดซ้อน · veil วงเมฆควันรอบตัว · seal ตราประทับพญายม"""
    out, w = {}, 98  # ท่อนยาว เกมจึงต่อน้อยชิ้น
    X, Y = grid(w, w)
    n, m = noise(X.shape, (12, 12), 341), noise(X.shape, (24, 24), 342)
    for d in range(16):
        q = d * math.pi / 16
        c, s = math.cos(q), math.sin(q)
        u, v = X * c + Y * s, -X * s + Y * c
        along = smooth(-45, -22, u) * smooth(45, 22, u)
        stain = smooth(1.15, 0.35, np.abs(v) / (6.5 + 5 * n)) * along
        g = np.maximum.reduce([np.exp(-(((v - o - 1.4 * (m - 0.5)) / (0.8 + 0.7 * n)) ** 2)) for o in (-4.2, 0.4, 4.6)]) * along * smooth(0.2, 0.5, m + 0.15)
        barb = carve([flame(x0 * c - sg * 5 * s, x0 * s + sg * 5 * c, q + math.pi - sg * 0.5, 15, sg * 1.1, fat=0.25) for x0 in (-18, -2, 14) for sg in (-1, 1)], w, 0.7)
        g = np.maximum(g, barb * 0.85)
        out[f"rift{d}_0"], out[f"rift{d}_1"] = over(lay(shadow(stain * 0.5)), lay(relief(g, None, 0.5, 0.85))), lay(ember(g, 0.85, SHADE, 0.24, 0.13))

    w = 132
    X, Y = grid(w, w)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    body = np.zeros_like(r)
    turn = np.mod(a, math.tau) / math.tau
    for k in range(3):  # ก้นหอยสองรอบครึ่ง หางเรียวอยู่กลาง
        p = k + turn
        R, wd = 13 + 15.5 * p, 1.5 + 2.3 * p
        in_ = smooth(0.12, 0.4, p) * smooth(2.62, 2.58, p)
        rail = np.exp(-(((np.abs(r - R) - wd) / 0.85) ** 2))
        scale = np.exp(-(((r - R - wd * (2 * np.abs(np.mod(R * a / 5.2, 1) - 0.5) - 0.5)) / 0.7) ** 2)) * (np.abs(r - R) < wd)
        body = np.maximum(body, np.maximum(rail, scale * 0.75) * in_)
    hx, hy, ha = 53.4 * math.cos(0.58 * math.tau), 53.4 * math.sin(0.58 * math.tau), 0.58 * math.tau + math.pi / 2
    crest = [flame(hx, hy, ha + o, ln, b, fat=0.3) for o, ln, b in ((0, 21, 0.5), (0.75, 17, 0.9), (-0.75, 17, -0.9), (1.5, 12, 1), (-1.5, 12, -1))]
    fins = [flame(math.cos(q) * R, math.sin(q) * R, q + 0.9, 10, 1, fat=0.28) for p in np.arange(1.55, 2.5, 0.085) for q in [p * math.tau] for R in [13 + 15.5 * p + 2.5 + 2.3 * p]]
    g = np.maximum(body, carve(crest + fins, w, 0.9)) * worn(w, 343, 0.08, 0.32)
    out["coil_0"], out["coil_1"] = over(lay(shadow(smooth(58, 20, r) * 0.32)), lay(relief(g, None, 0.55, 0.95))), lay(ember(g, 0.95, VENOM, 0.38, 0.18))

    w = 232
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    puffs = []
    for k in range(10):
        q = k / 10 * math.tau
        x, y = math.cos(q), math.sin(q)
        for sg in (1, -1):
            puffs += [curl(x * 62 - y * sg * 15, y * 62 + x * sg * 15, q - sg * 0.25, 58, -sg * 6.4, 1.3), curl(x * 62 - y * sg * 16, y * 62 + x * sg * 16, q + sg * 0.8, 31, sg * 5.6, 1.0)]
    a = np.arctan2(Y, X)
    wave = np.maximum.reduce([np.exp(-(((r - R - 2.2 * np.abs(np.cos(a * 10))) / 1.0) ** 2)) for R in (53, 104)])
    g = np.maximum.reduce([blur(shapes(w, w, puffs), 0.25), carve(around(10, 88, 15, 0, 0.32), w, 1.0), wave * 0.8]) * worn(w, 344, 0.1, 0.36)
    out["veil_0"], out["veil_1"] = lay(relief(g, None, 0.5, 0.9)), lay(ember(g, 0.85, SHADE, 0.28, 0.13))

    w = 212
    X, Y = grid(w, w)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    ring = np.maximum.reduce([np.exp(-(((r - R) / wd) ** 2)) for R, wd in ((74, 1.5), (68, 0.8), (40, 1.2))])
    bead = np.exp(-(((r - 54) / 3.4) ** 2) - ((np.mod(a * 16 / math.tau, 1) - 0.5) / 0.16) ** 2)
    lotus = around(8, 41, 24, 0, 0.32) + around(8, 41, 15, 0, 0.3, 0, 0.5)
    fire = around(16, 77, 24, 1.1, 0.29, 0.5)
    bow = np.linspace(-1.25, 1.25, 41)  # เขากระบือ พาหนะพญายม
    horn = [[(27 * math.sin(q) * 1.1, -10 + 27 * math.cos(q) + e * 4.6 * math.cos(q / 1.25 * math.pi / 2) ** 0.8) for e, qs in ((1, bow), (-1, bow[::-1])) for q in qs]]
    staff = [[(-1.6, -24), (1.6, -24), (1.6, 30), (-1.6, 30)], flame(0, -20, -math.pi / 2, 17, 0, fat=0.42), flame(0, -20, -math.pi / 2 - 0.9, 12, -0.9, fat=0.3), flame(0, -20, -math.pi / 2 + 0.9, 12, 0.9, fat=0.3)]
    g = np.maximum.reduce([ring, bead * 0.8, carve(lotus, w, 1.0), carve(fire, w, 1.2), blur(shapes(w, w, horn + staff), 0.3)])
    g = g * np.maximum(worn(w, 345, 0.06, 0.3), smooth(40, 34, r))
    sunk = smooth(78, 73, r)  # ตราประทับจมลงดิน ขอบดินปลิ้นรอบวง
    lip = np.exp(-(((r - 80) / 4.5) ** 2)) * (0.5 + 0.8 * noise(r.shape, (18, 18), 346))
    out["seal_0"], out["seal_1"] = over(lay(shadow(sunk * 0.36)), lay(relief(g, lip, 0.62, 1.1))), lay(ember(g, 0.9, SHADE, 0.28, 0.13))
    return out


def rogue(a):
    out = {**cuts(), **bites(), **smoke(), **shades(), "glint_0": motes()["glint_0"], **{k: v for k, v in mane().items() if k.startswith("shock")}}
    return {**out, **ghost(a.relics, "ph_naga", SHADE, (0.86, 0.72, 1.0), (36, 18), 351, (0.36, 1.1)), **ghost(a.relics, "ph_yama", SHADE, (1.0, 0.9, 0.6), (4, -30), 353, (0.34, 1.06)), **wraith(a.relics)}


# ---------- ฝ่ายศัตรู ----------
BLOOD = [(0.0, (14, 2, 5)), (0.3, (92, 6, 12)), (0.55, (206, 20, 22)), (0.8, (255, 72, 46)), (1.0, (255, 186, 150))]  # แดงเข้มขอบดำ ไม่มีขอบทอง


def black(a):
    """เงาดำแดงทาบพื้น (วาดจากบน ก่อนแบน)"""
    return np.dstack([np.full((*a.shape, 3), (0.05, 0.004, 0.012), np.float32), np.clip(a, 0, 1)])


def half(im):
    """ภาพเบลออยู่แล้ว (ทางอาวุธ คลื่นคม) เก็บ 1 พิกเซลต่อหน่วย เกมวาดขยายสองเท่า"""
    pre = np.dstack([im[:, :, :3] * im[:, :, 3:], im[:, :, 3]])
    pre = (pre[::2, ::2] + pre[1::2, ::2] + pre[::2, 1::2] + pre[1::2, 1::2]) / 4
    pre[:, :, :3] /= np.maximum(pre[:, :, 3:], 1e-4)
    return pre


def warn():
    """วงเตือนของศัตรูทุกตัว รัศมี 80 หน่วยพอดี = ขอบที่โดนจริง: 0 ขอบแดงบนเส้นดำ 1 เนื้อแดงที่แผ่ออกจนเต็มวงเป็นตัวจับเวลา ลายอยู่ข้างในเท่านั้น"""
    w = 172
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    dark = smooth(75.6, 77.2, r) * smooth(82.6, 81.2, r)
    red = smooth(76.6, 77.6, r) * smooth(80.4, 79.6, r)
    teeth = blur(shapes(w, w, around(24, 76.6, -9, 0, 0.36)), 0.3)
    edge = over(black(np.maximum(dark, blur(teeth, 0.6)) * 0.88), paint(0.62 + 0.2 * red, np.maximum(red, teeth * 0.9), BLOOD))
    curls = carve(around(8, 30, 34, 1.1, 0.28, 0.5) + around(12, 58, 19, -1.0, 0.28, -0.4, 0.5), w, 1.4)
    disc = smooth(80, 78.5, r)
    fill = paint(0.4 + 0.16 * smooth(30, 80, r) - 0.24 * curls, disc * (0.3 + 0.24 * smooth(40, 80, r) + 0.24 * curls), BLOOD)
    return {"warn_0": lay(edge), "warn_1": lay(fill)}


def coal():
    """แสงถ่านแดงที่หัวอาวุธตอนศัตรูง้าง (เกมวาดบวกแสง) · dent = หลุมเล็กของการตีธรรมดา"""
    X, Y = grid(72, 72)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    ray = np.exp(-r / 11) * (0.5 + 0.5 * np.cos(a * 8)) ** 5
    al = np.clip(np.exp(-((r / 5) ** 2)) + 0.5 * np.exp(-((r / 14) ** 2)) + 0.7 * ray, 0, 1) * smooth(35, 24, r)
    w = 76
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    g = np.maximum(carve(around(8, 11, 19, 0.8, 0.28, 0.3), w, 1.0) * worn(w, 402, 0.1, 0.34), smooth(12, 4, r) * 0.8)
    lip = np.exp(-(((r - 13) / 4) ** 2)) * noise(r.shape, (9, 9), 403) * 1.4
    return {"coal_0": paint(0.42 + 0.45 * al, al, BLOOD), "dent_0": lay(relief(g, lip, 0.7, 1.05)), "dent_1": lay(ember(g, 0.8, BLOOD, 0.45, 0.3))}


# กระบองของ Red Cliff Yaksha ตั้งแต่ภาพง้างสุดถึงฟาด วัดจาก boss_badlands.blend (หน่วยโลก ไปหน้า ขวามือ สูงบนจอ): ms, มือ, ปลาย
MAUL = [(-33, 0.6, 13.9, 85, -32, 5, 109), (0, 4.4, 13.8, 82.6, -25.7, 2.8, 108.6), (33, 34.5, 14.3, 58.2, 65.1, 17.1, 85.4), (67, 45.6, 5.9, 40.8, 82.4, -2.9, 21.3)]


def haul(path, d, now, keep, stops, size=(210, 260), seed=411, fat=9.5):
    """ทางหัวกระบอง: แถบหนักหัวกว้าง ขอบนอกดำ ในแดง ขาดเป็นริ้วทางหาง (ไม่ใช่คมบางแบบดาบ)"""
    w, h = size
    t = np.array([p[0] for p in path], float)
    cols = [np.array([p[i] for p in path], float) for i in range(1, 7)]
    c, s = math.cos(d * math.pi / 4), math.sin(d * math.pi / 4)
    n, m = 60, 16
    t0, t1 = max(t[0], now - keep), min(now, t[-1])
    im = [Image.new("L", (w * 2 * SS, h * 2 * SS)) for _ in range(2)]
    if t1 - t0 < 1:
        return np.zeros((h * 2 * SS, w * 2 * SS, 4), np.float32)
    da, dh = (ImageDraw.Draw(q) for q in im)
    streak = noise((n + 1, m), (26, 2.2), seed + d)
    P = np.zeros((n + 1, m + 1, 2))
    for i in range(n + 1):
        q = t0 + (t1 - t0) * i / n
        hf, hr, hz, tf, tr, tz = (curve(q, t, k) for k in cols)
        for j in range(m + 1):
            k = 0.5 + 0.56 * j / m
            f, r, z = hf + (tf - hf) * k, hr + (tr - hr) * k, hz + (tz - hz) * k
            P[i, j] = (c * f - s * r + w / 2) * 2 * SS, ((s * f + c * r) * 0.5 - z + h / 2) * 2 * SS
        age = max(0.0, 1 - (now - q) / keep)  # หัวกระบองเป็นก้อน: มองทางสันก็ยังหนา
        for k, v in ((1.0, 0.1), (0.75, 0.32), (0.42, 0.56)):
            b, (x, y) = fat * k * age**0.6 * 2 * SS, P[i, 11]
            box = (x - b, y - b, x + b, y + b)
            da.ellipse(box, fill=int(255 * min(1, 0.25 + age)))
            dh.ellipse(box, fill=int(255 * v * age))
    for i in range(n):
        age = max(0.0, 1 - (now - (t0 + (t1 - t0) * (i + 0.5) / n)) / keep)
        for j in range(m):
            u = (j + 0.5) / m
            mid = math.exp(-(((u - 0.66) / 0.24) ** 2))
            a = min(1.0, max(0.0, age**0.8 * (0.35 + 0.9 * mid) - (1 - age) * 0.9 * float(streak[i, j])) * 1.25)
            quad = [tuple(P[i, j]), tuple(P[i + 1, j]), tuple(P[i + 1, j + 1]), tuple(P[i, j + 1])]
            da.polygon(quad, fill=int(255 * a))
            dh.polygon(quad, fill=int(255 * min(1, max(0, 0.08 + 0.75 * mid * age + 0.3 * float(streak[i, j]) * mid))))
    A = blur(np.asarray(im[0], np.float32) / 255, 0.9)
    return over(paint(np.full_like(A, 0.06), blur(A, 3) * 0.55, BLOOD), paint(blur(np.asarray(im[1].filter(ImageFilter.MaxFilter(5)), np.float32) / 255, 0.6), A, BLOOD))


def rent(ln, wd, seed, size):
    """รอยแยกยาวตามแกน +X (มองจากบน ยังไม่แบน เกมหมุนในระนาบพื้นเอง) มีแขนงแตกข้าง"""
    w, h = size
    rng = np.random.default_rng(seed)
    polys = []

    def limb(x, y, a, ln, wd, deep):
        n = max(5, int(ln / 7))
        up, lo = [], []
        for k in range(n + 1):
            t = k / n
            q = wd * (math.sin(math.pi * min(1, 0.16 + t * 0.95)) ** 0.7) * (1 - 0.35 * t) * rng.uniform(0.6, 1.25) if k < n else 0.1
            up.append((x, y - q))
            lo.append((x, y + q))
            if deep and 0 < k < n - 1 and rng.random() < 0.62:
                limb(x, y, a + rng.choice((-1, 1)) * rng.uniform(0.6, 1.05), ln * rng.uniform(0.14, 0.26), wd * 0.42, deep - 1)
            turn = a + rng.uniform(-0.55, 0.55)
            x, y = x + math.cos(turn) * ln / n, y + math.sin(turn) * ln / n - (y * 0.3 if deep else 0)
        polys.append(up + lo[::-1])

    limb(-ln / 2, 0, 0, ln, wd, 1)
    return blur(shapes(w, h, polys), 0.25)


def badlands(a):
    """Red Cliff Yaksha: หน้ายักษ์ทวารบาลสลักในรอยแตก (yak) รอยผ่าผา (rent) แผ่นผาแดงผุด (cliff) ทางกระบอง (maul)"""
    import fx_bosses as fb

    out = {k: relic(a.relics, k) for k in ("cliff_0", "cliff_1", "cliff_2", "cliff_3")}

    w = 176  # หน้ายักษ์มองตรง ยืดแนวตั้งชดเชยพื้นที่แบนครึ่งหนึ่ง
    both = lambda ps: [*ps, *[[(-x, y) for x, y in p] for p in ps]]
    oval = lambda cx, cy, rx, ry, k=0.0: [(cx + rx * math.cos(q) - k * ry * math.sin(q), cy + ry * math.sin(q)) for q in np.linspace(0, math.tau, 40)]
    brow = both([flame(5, -4, -0.36, 50, -0.9, fat=0.17), flame(26, -24, -0.85, 27, -1.0, fat=0.2)])
    eyes = both([oval(23, 1, 14.5, 10.5, -0.35)])
    pupil = both([oval(21, 1.5, 6.2, 7.2)])
    nose = [[(-5, -10), (5, -10), (8, 13), (17, 20), (13, 28), (0, 31), (-13, 28), (-17, 20), (-8, 13)]]
    hole = both([oval(8, 23, 3.4, 2.6)])
    arc = np.linspace(-1, 1, 31)
    lip = [[(44 * q, 40 - 9 * abs(q) ** 2.2) for q in arc] + [(44 * q, 66 - 34 * abs(q) ** 2.0) for q in arc[::-1]]]
    tusk = both([flame(27, 57, -1.2, 36, 0.8, fat=0.24)])
    teeth = [[(x - 4, 42), (x + 4, 42), (x + 3.4, 50), (x - 3.4, 50)] for x in (-17, -8.5, 0, 8.5, 17)]
    mane_ = both([flame(48 * math.cos(q) + 4, 44 * math.sin(q) + 4, q + 0.25, ln, 1.0, fat=0.26) for q, ln in ((-0.62, 25), (-0.2, 28), (0.22, 27), (0.62, 24), (1.02, 20))])
    crown = [flame(0, -29, -math.pi / 2, 47, 0, fat=0.25), *both([flame(12, -31, -1.25, 31, 0.7, fat=0.24), flame(25, -34, -0.98, 26, 0.9, fat=0.24)])]
    face = [oval(0, 12, 50, 56)]
    cheek = both([flame(24, 30, -0.1, 24, -1.2, fat=0.24), flame(26, 22, -0.55, 21, -1.2, fat=0.22)])
    lid = both([flame(7, 5, -0.5, 36, 1.0, fat=0.2)])
    third = [flame(0, -20, -math.pi / 2, 24, 0, fat=0.26)]
    jowl = both([flame(50 * math.cos(q), 46 * math.sin(q) + 6, q + 0.2, 26, 0.9, fat=0.28) for q in (-0.9, -0.45, 0.0, 0.45, 0.9)])
    out |= fb.inlay("yak", w, 79, [(jowl, fb.CHAD, 0.6), (mane_, fb.KABANG, 0.58), (crown, fb.CHAD, 0.7), (face, BLOOD, 0.34), (lip, fb.KABANG, 0.42), ([[(x * 0.93, 52 + (y - 52) * 0.8) for x, y in lip[0]]], fb.CHAD, 0.1), (teeth, fb.KABANG, 0.76), (tusk, fb.KABANG, 0.86), (nose, fb.CHAD, 0.66), (hole, fb.CHAD, 0.1), (cheek, fb.CHAD, 0.74), (lid, fb.CHAD, 0.12), (third, fb.KABANG, 0.7), (eyes, fb.KABANG, 0.84), (pupil, fb.CHAD, 0.2), (brow, fb.KABANG, 0.66)], 421)

    c = rent(176, 7.5, 431, (196, 90))
    wide = blur(c, 1.6)
    out["rent_0"] = over(black(np.clip(wide * 1.3 + blur(c, 5) * 0.7, 0, 0.92)), np.dstack([np.full((*c.shape, 3), (0.5, 0.17, 0.09), np.float32), np.clip(wide - c, 0, 1) * 0.55]))
    out["rent_1"] = ember(c, 1.0, BLOOD, 0.62, 0.32)

    for d in range(8):
        for i, now in enumerate((26, 52, 74, 104)):
            out[f"maul{d}_{i}"] = half(haul(MAUL, d, now, 78, BLOOD))
    return out


def common(a):
    """ท่ากลางของบอสทุกตัว: ทุบสะท้านดิน (quake = ดอกกนกแตกในวง 80) กวาดล้างไพรี (score, reap) และศาสตราปักดินของคลังอาวุธ (blade)"""
    import fx_bosses as fb

    out = {k: relic(a.relics, k) for k in ("blade_0", "blade_1", "blade_2")}
    ice = np.zeros((100 * 2 * SS, 76 * 2 * SS, 4), np.float32)  # ถูกแช่แข็ง: ผลึกน้ำแข็งล้อมขาถึงเอว เห็นตัวด้านบน
    for name, x, y, k in (("rime_1", -13, -2, 0.62), ("rime_3", 14, -1, 0.62), ("rime_2", -7, 4, 0.62), ("rime_1", 9, 5, 0.42), ("rime_3", 0, 7, 0.5)):
        one = Image.open(Path(a.relics) / f"{name}.png").convert("RGBa")
        one = np.asarray(one.resize((int(one.width * k), int(one.height * k)), Image.LANCZOS).convert("RGBA"), np.float32) / 255
        full, y0, x0 = np.zeros_like(ice), ice.shape[0] // 2 + y * 2 * SS - one.shape[0] // 2, ice.shape[1] // 2 + x * 2 * SS - one.shape[1] // 2
        full[y0 : y0 + one.shape[0], x0 : x0 + one.shape[1]] = one * (1, 1, 1, 0.86)
        ice = over(ice, full)
    out["ice_0"] = ice
    w = 176
    petals = around(8, 22, 34, 0.7, 0.3, 0.1), around(8, 20, 26, -0.7, 0.3, -0.1, 0.5)
    out |= fb.inlay("quake", w, 79, [*fb.hem(79, BLOOD, 24, 0.5), *fb.girdle(w, 55, fb.CHAD, 38), (fb.hoop(w, 0, 51), fb.CHAD, 0.26), (petals[1], fb.KABANG, 0.6), (petals[0], fb.CHAD, 0.72), *fb.lotus(fb.CHAD, 0.62)], 406)

    w = 252  # กวาดล้างไพรี: ร่องกระบองสามชุดวนออกจากตัว ปลายแตกเป็นกนก อยู่ในวง 122 หน่วย
    X, Y = grid(w, w)
    r = np.hypot(X, Y)
    cut, tips = [], []
    for k in range(3):
        for o, wd in ((0, 4.4), (11, 2.6), (19, 1.5)):
            a0, span, L, R = k / 3 * math.tau, 1.75 - 0.012 * o, [], []
            for i in range(49):
                t = i / 48
                q, rr = a0 + span * t, 62 + 44 * t**0.8 - o * (0.75 + 0.25 * t)
                b = wd * math.sin(math.pi * min(1, 0.06 + t * 0.96)) ** 0.6
                L.append((math.cos(q) * (rr + b), math.sin(q) * (rr + b)))
                R.append((math.cos(q) * (rr - b), math.sin(q) * (rr - b)))
            cut.append(L + R[::-1])
        for t in (0.3, 0.46, 0.62, 0.78, 0.94):
            q, rr = a0 + 1.75 * t, 62 + 44 * t**0.8 + 5
            tips.append(flame(math.cos(q) * rr, math.sin(q) * rr, q + 1.05, 10 + 13 * t * (1.25 - t), 1.0, fat=0.28))
    out |= fb.inlay("score", w, 121, [*fb.hem(121, fb.CHAD, 32, 0.5), (cut, fb.CHAD, 0.7), (tips, fb.KABANG, 0.62), (around(20, 36, 26, 0.9, 0.25, 0.4), fb.CHAD, 0.62), *fb.girdle(w, 38, fb.CHAD, 28)], 441, 28)

    a0 = np.mod(-np.arctan2(Y, X), math.tau) / math.tau  # 0 = หัวคลื่น (ชี้ +X วิ่งตามเข็ม) ไล่ไปหาง
    reach = 0.62
    t = np.clip(a0 / reach, 0, 1)
    wd = 25 * (1 - t) ** 1.3 * smooth(0, 0.03, a0) + 0.5
    mid = 119 - wd
    streak = pull(noise((256, 2048), (150, 9), 451, True), a0 * 2047, np.clip((r - 60) * 4, 0, 255))
    q = np.exp(-(np.abs((r - mid) / wd) ** 3)) * (a0 < reach) * np.clip(1.15 - 0.95 * t * (0.4 + 1.2 * streak), 0, 1)
    fringe = [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 2.5, ln, -1.0, fat=0.3) for i in range(9) for v in [0.1 + i * 0.3] for ln in [30 - 2.4 * i] for R in [92 + i * 2.2]]
    f = blur(shapes(w, w, fringe), 0.6) * np.clip(1 - t, 0, 1)
    body = np.maximum(q, f * 0.9)
    heat = np.clip(q * (0.25 + 0.75 * np.exp(-(((r - mid - wd * 0.35) / (wd * 0.42 + 0.5)) ** 2)) * (0.45 + 0.75 * streak)) + 0.34 * f, 0, 1)
    out["reap_0"] = half(over(black(blur(body, 3) * 0.8), paint(heat, body * 0.95, BLOOD)))
    return out


SETS = {
    "foe": lambda a: {**warn(), **coal(), **common(a), **{k: v for k, v in mane().items() if k.startswith("shock")}},
    "boss_badlands": badlands,
    "rogue": rogue,
    "archer": archer,
    "mage": mage,
    "knight": lambda a: {**blades(), **scratch(), **crack(), **mane(), **skid(), **spirits(a.spirits)},
    "hit": lambda a: {**impact(6, "hit"), **impact(12, "boom", 38), **rocks(), **dust(), **spark(), **yant()},
}


def pack(items):
    """จัดเฟรมเป็นชั้นๆ จากสูงไปเตี้ย"""
    order, best = sorted(items, key=lambda k: -items[k][1].shape[0]), None
    for width in range(512, 2049, 64):
        x = y = row = 0
        pos = {}
        for k in order:
            h, w = items[k][1].shape[:2]
            if x + w + 2 > width:
                x, y, row = 0, y + row, 0
            pos[k] = (x, y)
            x, row = x + w + 2, max(row, h + 2)
        if max(p[0] + items[k][1].shape[1] for k, p in pos.items()) <= width and y + row <= 2048 and (best is None or width * (y + row) < best[1] * best[2]):
            best = (pos, width, y + row)
    return best


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="assets/rpg/fx")
    ap.add_argument("--only", default="")
    ap.add_argument("--spirits", default="E:/rpg-build/out/c2/spirits", help="โฟลเดอร์ภาพจาก spirits.py")
    ap.add_argument("--relics", default="E:/rpg-build/out/c2/relics", help="โฟลเดอร์ภาพจาก relics.py, garuda.py, phantoms.py (ชุด mage, archer, rogue)")
    ap.add_argument("--stones", default="E:/rpg-build/out/c2/boss2/stone", help="โฟลเดอร์ร่างหินทวารบาลจาก spirits.py --stone (ชุด boss_*)")
    ap.add_argument("--earth", default="E:/rpg-build/out/t2/relics", help="โฟลเดอร์ภาพจาก relics.py --only earth (ชุด earth)")
    ap.add_argument("--quality", type=int, default=84)
    ap.add_argument("--preview", default="", help="บันทึกแผ่นบนพื้นหญ้าไว้ตรวจ (ต่อท้ายชื่อชุด)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    import fx_bosses  # ไฟล์นั้นใช้พู่กันจากไฟล์นี้ จึงโหลดตอนรัน
    import fx_earth
    import fx_mobs

    for name, make in {**SETS, **fx_bosses.SETS, **fx_mobs.SETS, **fx_earth.SETS}.items():
        if a.only and name not in a.only.split(","):
            continue
        items = {}
        for k, im in make(a).items():
            full = Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
            # ย่อแบบคูณอัลฟา ขอบจึงไม่มีเส้นดำ
            size = (full.width // SS, full.height // SS)
            px = np.asarray(full.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA"))
            ys, xs = np.nonzero(px[:, :, 3] > 5)
            x0, x1, y0, y1 = (int(v) for v in (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1))
            items[k] = ((x0, y0, *size), px[y0:y1, x0:x1])
        pos, w, h = pack(items)
        sheet, frames = Image.new("RGBA", (w, h)), {}
        for k, ((x0, y0, fw, fh), px) in items.items():
            sheet.paste(Image.fromarray(px, "RGBA"), pos[k])
            box = {"w": px.shape[1], "h": px.shape[0]}
            frames[k] = {"frame": {"x": pos[k][0], "y": pos[k][1], **box}, "rotated": False, "trimmed": True, "spriteSourceSize": {"x": x0, "y": y0, **box}, "sourceSize": {"w": fw, "h": fh}}
        sheet.save(out / f"{name}.webp", quality=a.quality, method=6)
        meta = {"image": f"{name}.webp", "size": {"w": w, "h": h}, "scale": "1"}
        (out / f"{name}.json").write_text(json.dumps({"frames": frames, "meta": meta}, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
        print(f"{name}: {len(items)} frames {w}x{h} {(out / f'{name}.webp').stat().st_size / 1024:.0f} KB, {w * h * 4 / 1048576:.1f} MB in memory")
        if a.preview:
            bg = Image.new("RGBA", (w, h), (92, 122, 50, 255))
            bg.alpha_composite(sheet)
            bg.convert("RGB").save(a.preview.replace(".png", f"_{name}.png"))


if __name__ == "__main__":
    main()
