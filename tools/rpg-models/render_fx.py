"""วาดเอฟเฟกต์ต่อสู้ของ Himavanta เป็นแผ่นภาพ (numpy + PIL ไม่ใช้ Blender ไม่มีภาพจากที่อื่น)

ใช้:  python tools/rpg-models/render_fx.py --spirits <โฟลเดอร์จาก spirits.py> --out assets/rpg/fx [--only knight] [--preview <ไฟล์.png>]

2 พิกเซลต่อ 1 หน่วยโลก (เกมวาดที่ scale 0.5) · ของที่อยู่บนพื้นวาดแบนครึ่งหนึ่งให้ตรงกับกล้องก้ม 30°
ลายประจำเกม = เปลวกนก (kranok) · ชื่อเฟรม <ชื่อ>_<ลำดับ> จุดยึดอยู่กลางเฟรมเสมอ (ขอบว่างถูกตัด แต่ sourceSize คงเดิม)
ทางดาบคำนวณจากตำแหน่งดาบจริงของโมเดล ร่องบนพื้นเป็นความสูงจริงที่รับแสงทิศเดียวกับฉาก ไม่มีเส้นขอบแบบสติกเกอร์
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SS = 2  # วาดใหญ่กว่าจริงแล้วย่อ
GOLD = [(0.0, (120, 26, 14)), (0.35, (222, 84, 22)), (0.65, (255, 184, 62)), (0.86, (255, 238, 176)), (1.0, (255, 255, 246))]
RELIC = [(0.0, (62, 8, 10)), (0.3, (158, 36, 18)), (0.55, (226, 118, 36)), (0.78, (255, 204, 104)), (1.0, (255, 246, 208))]  # ทองเก่าเงาแดงชาด
EMBER = [(0.0, (70, 14, 10)), (0.3, (196, 48, 14)), (0.6, (255, 132, 28)), (0.85, (255, 214, 110)), (1.0, (255, 250, 220))]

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
        petal = [flame(math.cos(a) * r0, math.sin(a) * r0, a, long * (0.95 if k % 2 == 0 else 0.55) * (0.65 + 0.35 * go) * (1 - 0.5 * t), 0.0, fat=(0.2 if k % 2 == 0 else 0.17) * (1 - 0.6 * t)) for k in range(8) for a in [k / 8 * math.tau] for r0 in [long * 0.5 * go * t]]
        streak = [flame(math.cos(a) * r1, math.sin(a) * r1, a, long * 0.34 * wob[k] * (1 - 0.6 * t), 0.0, fat=0.07) for k in range(26) for a in [k / 26 * math.tau + off[k]] for r1 in [long * (0.3 + 0.95 * go) * wob[k]]]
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


def ember(m, reach=1.0):
    """ถ่านแดงคุในร่อง (เกมวาดแบบบวกแสง): แกนเหลืองทอง ขอบแดงชาด แสงฟุ้งย้อมพื้นรอบร่อง"""
    k = noise(m.shape, (22, 22), 31)
    core = blur(m, 0.4) * smooth(0.12, 0.6, k)
    al = np.clip(core * 0.95 + blur(m, 3.5) * 0.6 + blur(m, 9) * 0.5, 0, 1) * reach
    return paint(0.24 + 0.7 * core, al, EMBER)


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
    blade = {f"grass_{i}": np.dstack([np.full((*X.shape, 3), 0.92 - 0.22 * i, np.float32), blur(shapes(16, 16, [flame(-ln / 2, 0, 0, ln, b, fat=0.11)]), 0.12)]) for i, (ln, b) in enumerate(((9, 0.5), (7, -0.8)))}
    X2, Y2 = grid(150, 150)
    pool = np.exp(-((np.hypot(X2, Y2) / 34) ** 2))
    blade["glow_0"] = lay(np.dstack([np.full((*X2.shape, 3), 1.0, np.float32), pool]))
    return {"spark_0": paint(0.5 + 0.6 * np.exp(-((r / 1.5) ** 2)), al, GOLD), "spark_1": paint(0.72 + 0 * X, leaf, GOLD), **blade}


SETS = {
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
    ap.add_argument("--quality", type=int, default=84)
    ap.add_argument("--preview", default="", help="บันทึกแผ่นบนพื้นหญ้าไว้ตรวจ (ต่อท้ายชื่อชุด)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, make in SETS.items():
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
