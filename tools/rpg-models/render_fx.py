"""วาดเอฟเฟกต์ต่อสู้ของ Himavanta เป็นแผ่นภาพ (numpy + PIL ไม่ใช้ Blender ไม่มีภาพจากที่อื่น)

ใช้:  python tools/rpg-models/render_fx.py --out assets/rpg/fx [--only knight] [--preview <ไฟล์.png>]

2 พิกเซลต่อ 1 หน่วยโลก (เกมวาดที่ scale 0.5) · ของที่อยู่บนพื้นวาดแบนครึ่งหนึ่งให้ตรงกับกล้องก้ม 30°
ลายประจำเกม = เปลวกนก (kranok) · ชื่อเฟรม <ชื่อ>_<ลำดับ> จุดยึดอยู่กลางเฟรมเสมอ (ขอบว่างถูกตัด แต่ sourceSize คงเดิม)
ทิศของเส้นฟันวาดทิศเดียวแล้วหมุนลำดับมุมในภาพเอง: whirl = ทวนเข็มเมื่อมองจากบน ตรงกับท่า k_cleave
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SS = 2  # วาดใหญ่กว่าจริงแล้วย่อ
GOLD = [(0.0, (120, 26, 14)), (0.35, (222, 84, 22)), (0.65, (255, 184, 62)), (0.86, (255, 238, 176)), (1.0, (255, 255, 246))]
STEEL = [(0.0, (112, 58, 30)), (0.3, (214, 142, 66)), (0.62, (255, 226, 150)), (0.85, (255, 250, 226)), (1.0, (255, 255, 255))]
TIGER = [(0.0, (96, 34, 10)), (0.3, (232, 112, 20)), (0.62, (255, 190, 70)), (0.85, (255, 240, 190)), (1.0, (255, 255, 250))]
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


# ---------- เส้นฟัน ----------
def ribbon(w, h, squash, r_out, r_in, tip, tail, fade, stops, seed, thick=1.0, claws=0, leaf=14):
    """แถบแสงของใบมีด: ขอบนอกคมสว่าง ด้านในเป็นเส้นไหม หางแตกเป็นเปลว · tip/tail = มุมเรเดียน (วิ่งไปทางมุมลดลง = ทวนเข็มบนจอ)"""
    X, Y = grid(w, h, squash)
    r, a = np.hypot(X, Y), np.arctan2(Y, X)
    span = tail - tip
    back = np.mod(a - tip, math.tau)  # ห่างจากปลายดาบเท่าไร
    age = np.minimum(back / max(span, 1e-3), 1)
    inside = back <= span
    polar = noise((256, 1024), (260, 9), seed, True)
    wisps = noise((256, 1024), (70, 22), seed + 1, True)
    ti = (np.mod(a, math.tau) / math.tau * 1023).astype(int)
    ri = np.clip((r - r_in * 0.6) / (r_out * 1.1 - r_in * 0.6) * 255, 0, 255).astype(int)
    silk, wisp = polar[ri, ti], wisps[ri, ti]
    width = (r_out - r_in) * thick * (1 - age) ** 0.7
    d = (r_out + 1.5 * (wisp - 0.5) - r) / np.maximum(width, 1e-3)  # 0 = คมนอก 1 = ขอบใน
    edge = smooth(-0.05, 0.03, d)
    body = edge * smooth(1.0, 0.15, d)
    if claws:  # แยกแถบเป็นรอยกรงเล็บขนานกัน ขอบหยักตามลายเสือ
        cut = np.abs(np.mod(d * claws + 0.5 + 0.35 * (wisp - 0.5), 1) - 0.5) * 2
        stripe = smooth(0.3, 0.62, 1 - cut)
        body = body * (0.3 + 1.5 * stripe)
    near = smooth(0.0, 0.05, age)
    alpha = body * (0.35 + 0.65 * silk) * (1 - age) ** 0.9 * (0.7 + 0.6 * wisp) * inside * near
    core = edge * np.exp(-((d / 0.13) ** 2)) * (1 - age) ** 0.6 * inside * near
    heat = 0.25 + 0.5 * (1 - d) * (1 - age * 0.7) + 0.55 * core
    if claws:
        heat = heat - 0.42 * (1 - stripe) * (1 - core)  # ร่องระหว่างเล็บเป็นลายเสือสีเข้ม
    al = np.maximum(alpha * 1.05, core) * fade
    glow = blur(al, 2.2)
    base = over(paint(np.full_like(al, 0.42), glow * 0.45, stops), paint(heat, al, stops))
    count = int(span * r_out / 19)
    curls = []
    for k in range(count):  # กนกงอกจากคมนอก ปลายลู่ไปทางหาง เล็กลงตามอายุ
        u = (k + 0.7) / count
        a0, size = tip + span * u, leaf * (1 - u) ** 0.6 * (1.25 if k % 2 else 0.8)
        if size < 2.2:
            continue
        x, y = math.cos(a0) * (r_out - 1.5), math.sin(a0) * (r_out - 1.5)
        curls.append([(px, py * squash) for px, py in flame(x, y, a0 + 1.05, size, -1.1, fat=0.27)])
    if not curls:
        return base
    la, lh = inked(w, h, curls, 0.5, 0.8)
    return over(paint(lh, la * fade, CHAD), base)


def split(img):
    """ครึ่งหลังตัว (บนจอ) กับครึ่งหน้าตัว"""
    m = img.shape[0] // 2
    a, b = img.copy(), img.copy()
    a[m:, :, 3], b[:m, :, 3] = 0, 0
    return a, b


def whirl():
    out, n = {}, 9
    for i in range(n):
        t = (i + 1) / n
        run = 1 - (1 - t) ** 1.5
        tip = math.radians(205 - 430 * run)
        tail = tip + math.radians(min(300, 430 * run + 25) * (1 - 0.35 * t))
        img = ribbon(176, 96, 0.5, 66 + 7 * run, 34 + 14 * run, tip, tail, 1 if i < n - 3 else (n - i) / 4, TIGER, 11, 1.35, 3, 21)
        out[f"whirl_b_{i}"], out[f"whirl_f_{i}"] = split(img)
    return out


def slash():
    """ฟันธรรมดา: เสี้ยวกวาดหน้าตัว วาดหันขวา เกมหมุน/กลับด้านตามทิศ"""
    out, n = {}, 6
    for i in range(n):
        t = (i + 1) / n
        run = 1 - (1 - t) ** 2
        tip = math.radians(-105 + 200 * run)
        X = ribbon(120, 120, 0.8, 49 + 3 * run, 24 + 14 * run, -tip, -tip + math.radians(165 * min(1, run + 0.1)) * (1 - 0.45 * t), (1, 1, 1, 0.9, 0.6, 0.28)[i], STEEL, 5)
        out[f"slash_{i}"] = X[::-1]
    return out


# ---------- แรงปะทะ ----------
def impact(stops, seed, name, long=30):
    """โดนตี: ดอกประจำยามบาน สี่กลีบใหญ่ กนกแทรกสี่มุม แล้วกลีบหลุดปลิวออก"""
    out = {}
    rng = np.random.default_rng(seed)
    wob = rng.uniform(0.85, 1.1, 8)
    X, Y = grid(88, 88)
    r = np.hypot(X, Y)
    for i in range(5):
        t = i / 5
        go = 1 - (1 - t) ** 2
        polys = []
        for k in range(8):
            a, big = k / 8 * math.tau, k % 2 == 0
            size = long * (0.95 if big else 0.62) * wob[k] * (0.72 + 0.28 * go) * (1 - 0.45 * max(0, t - 0.4))
            r0 = long * (0.06 + (0.62 if big else 0.75) * go * t)
            polys.append(flame(math.cos(a) * r0, math.sin(a) * r0, a, size, 0.0 if big else (1.0 if k % 4 == 1 else -1.0), fat=(0.3 if big else 0.27) * (1 - 0.45 * t)))
        al, heat = inked(88, 88, polys[1::2] + polys[::2], 0.8, 0.8)
        flash = (1 - t) ** 2
        core = np.exp(-((r / (long * 0.26 * (1 - t) + 0.5)) ** 2)) * (1 - t) ** 0.6
        eye = np.exp(-(((r - long * 0.2 * (1 + t)) / 0.9) ** 2)) * (1 - t)
        al = np.maximum.reduce([al * (1 - t) ** 0.5, core, eye])
        heat = np.maximum(heat + 0.5 * flash, 0.4 + 0.65 * np.maximum(core, eye))
        out[f"{name}_{i}"] = over(paint(np.full_like(al, 0.42), blur(al, 2.5) * 0.5, stops), paint(heat, al, CHAD))
    return out


def crest():
    """โล่แสง: โครงโล่ปลายแหลม ขอบกนก ดอกบัวกลาง → เฟรม 0 ก่อตัว 1 เต็ม 2 แตกออก"""
    w, h = 72, 84

    def outline(k):
        pts = []
        for i in range(61):
            t = i / 60 * math.tau
            x = math.sin(t)
            y = -math.cos(t)
            ex = 25 * k * abs(x) ** 0.85 * math.copysign(1, x) * (1 - 0.18 * max(0, y) ** 2)
            pts.append((ex, k * (y * 29 + 6 * max(0, y) ** 6 - 5 * math.exp(-((x / 0.2) ** 2)) * (y < 0))))
        return pts

    full, rim_in, inner = shapes(w, h, [outline(1)]), shapes(w, h, [outline(0.87)]), shapes(w, h, [outline(0.8)])
    # หน้าช้างศึก: หูกาง กระพอง งวงยาวปลายม้วน งาสองข้างโค้งพ้นขอบโล่
    ears = [[(e * (6 + 13 * math.sin(t) ** 0.8), -10 + 13 * -math.cos(t) + 3 * math.sin(t)) for t in [k / 16 * math.pi for k in range(17)]] for e in (-1, 1)]
    dome = [[(e * 4.5 + 7 * math.cos(t), -13 + 8 * math.sin(t)) for t in [k / 20 * math.tau for k in range(20)]] for e in (-1, 1)]
    path = [(3.2 * math.sin(max(0, t - 0.55) * 5.2), -10 + 34 * t - 9 * max(0, t - 0.72) * 2, 6.2 * (1 - t) ** 0.8 + 1.5) for t in [k / 20 for k in range(21)]]
    trunk = [[(x - r, y) for x, y, r in path] + [(x + r, y) for x, y, r in path[::-1]]]
    tusks = [flame(e * 6.5, 1, math.pi / 2 - e * 0.55, 26, -e * 0.9, fat=0.15) for e in (-1, 1)]
    lotus = [*ears, *dome, *trunk]
    side = [p for s in (-1, 1) for y, a in ((-14, 0.5), (2, 0.25), (16, 0.0)) for p in [flame(s * (23 - abs(y) * 0.12), y, (0 if s > 0 else math.pi) - s * (0.9 + a), 14, s * 1.0)]]
    head = shapes(w, h, lotus)
    gap = blur(head, 0.8) * (1 - head)  # เส้นมืดรอบหัวให้ลอยจากพื้นโล่
    tusk = shapes(w, h, tusks)
    deco = np.maximum.reduce([head * 0.8, tusk, shapes(w, h, side) * (1 - rim_in)])
    _, Y = grid(w, h)
    rim = full * (1 - rim_in)
    glass = inner * (0.6 + 0.14 * smooth(26, -30, Y))
    al = np.maximum.reduce([rim, deco * 0.95, glass])
    skin = np.clip(np.abs(head - blur(head, 0.6)) * 2.4, 0, 1)  # ตัดเส้นหัวช้าง
    eyes = shapes(w, h, [flame(e * 7.5, -7, 0.25 if e > 0 else math.pi - 0.25, 5, 0.0, fat=0.3) for e in (-1, 1)])
    heat = 0.07 + 0.55 * np.maximum(shapes(w, h, side) * (1 - rim_in), rim) + 0.62 * head * (1 - rim) + 0.24 * np.maximum(rim * smooth(30, -30, Y), skin) + 0.4 * np.maximum(tusk, eyes) - 0.25 * gap
    base = over(paint(np.full_like(al, 0.45), blur(np.maximum(full, deco), 3) * 0.5, GOLD), paint(heat, al, CHAD))
    out = {}
    n = noise(al.shape, (30, 30), 8)
    for i, (cut, up) in enumerate(((0.45, 0.25), (-0.2, 0.0), (0.32, 0.2), (0.6, 0.35))):
        im = base.copy()
        im[:, :, 3] *= smooth(cut, cut + 0.12, n)
        im[:, :, :3] = np.clip(im[:, :, :3] + up, 0, 1)
        out[f"crest_{i}"] = im
    return out


# ---------- คลื่นและยันต์บนพื้น ----------
def wave(name, r=60, spikes=16, lotus=0):
    """วงคลื่นบนพื้น: แถวกนกลู่ไปทางเดียวบนเส้นทองคู่ คงลายถึงเฟรมสุดท้าย · lotus = จำนวนกลีบบัวบานข้างใน (ไม้ตาย)"""
    out, w = {}, 180
    for i in range(6):
        t = (i + 0.6) / 6
        R = r * (0.3 + 0.7 * (1 - (1 - t) ** 2))
        size = r * 0.42 * (1 - 0.45 * t)
        polys = [flame(math.cos(a) * R, math.sin(a) * R, a + 0.75, size * (1.15 if k % 2 else 0.75), 1.15, fat=0.3) for k in range(spikes) for a in [k / spikes * math.tau + i * 0.09]]
        if lotus:
            for ring, ln in ((0.5, 0.42), (0.2, 0.36)):
                polys += [flame(math.cos(a) * R * ring, math.sin(a) * R * ring, a, R * ln, 0.0, fat=0.27) for k in range(lotus) for a in [(k + (ring < 0.4) / 2) / lotus * math.tau]]
        al, heat = inked(w, w, polys, 0.9, 0.82)
        X, Y = grid(w, w)
        rr = np.hypot(X, Y)
        band = np.maximum(np.exp(-(((rr - R) / (1.6 * (1 - t) + 0.8)) ** 2)), 0.7 * np.exp(-(((rr - R * 0.91) / 0.8) ** 2)))
        soft = smooth(R * 0.4, R, rr) * (rr < R) * 0.28 * (1 - t)
        al, heat = flat(np.maximum.reduce([al, band, soft])), flat(np.maximum(heat, 0.35 + 0.55 * band))
        al = al * min(1, 1.9 * (1 - t)) ** 0.8
        out[f"{name}_{i}"] = over(paint(np.full_like(al, 0.4), blur(al, 2.5) * 0.4, GOLD), paint(heat + 0.2 * (1 - t), al, CHAD))
    return out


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
    return {"yant_0": over(paint(np.full_like(al, 0.5), blur(al, 1.8) * 0.5, GOLD), paint(heat, al, GOLD))}


def aura():
    """เปลวกนกลุกรอบตัว 8 เฟรมวน: แถวหลังสูง แถวหน้าเตี้ย ตัวละครอยู่ตรงกลาง"""
    out, n, w, h = {}, 8, 84, 112
    _, Y = grid(w, h)
    for i in range(n):
        for part, count, tall, seed in (("b", 9, 50, 3), ("f", 7, 25, 4)):
            polys, rng = [], np.random.default_rng(seed)
            for k in range(count):
                u = (k + 0.5) / count * 2 - 1
                ph = (i / n + rng.random()) % 1
                grow = math.sin(math.pi * ph) ** 0.7
                x, y = u * 28, 40 + (-1 if part == "b" else 1) * 9 * math.sqrt(1 - u * u)
                side = 1 if u > 0 else -1
                polys += kranok(x, y - 6 * ph, -math.pi / 2 + u * 0.25, tall * (0.45 + 0.55 * grow) * (1 - 0.4 * abs(u)), side) if grow > 0.12 else []
            m, warm = inked(w, h, polys, 0.7, 0.62)
            up = smooth(48, 40 - tall, Y)
            al = m * (0.95 - 0.35 * up) * smooth(54, 44, Y)
            out[f"aura_{part}_{i}"] = over(paint(np.full_like(al, 0.4), blur(al, 2.5) * 0.3 * (1 - 0.6 * up), GOLD), paint(warm + 0.12 * (1 - up), al, CHAD))
    return out


def lion():
    """หน้าราชสีห์แสงลอยหลังตัวตอนคำราม: แผงคอเปลวกนก คิ้วขมวด ปากอ้า → 0 ปากหุบ 1 คำราม"""
    out, w, h = {}, 108, 104

    def ball(x, y, rx, ry):
        return [(x + rx * math.cos(t), y + ry * math.sin(t)) for t in [k / 28 * math.tau for k in range(28)]]

    _, Y = grid(w, h)
    for i, jaw in enumerate((2.0, 13.0)):
        mane = []
        for k in range(17):
            u = k / 16 * 2 - 1
            t = -math.pi / 2 + u * 2.35
            e = 1 if u > 0 else -1
            mane += [flame(20 * math.cos(t), 20 * math.sin(t) - 2, t, (25 + 5 * i) * (1 - 0.3 * abs(u)), e * 1.0, fat=0.3), flame(17 * math.cos(t + 0.09), 17 * math.sin(t + 0.09) - 2, t + 0.1, 17, -e * 0.8, fat=0.3)]
        face = [ball(0, -6, 17, 16), flame(-11, -17, -math.pi / 2 - 0.5, 15, -0.5, fat=0.3), flame(11, -17, -math.pi / 2 + 0.5, 15, 0.5, fat=0.3), ball(-6.5, 6, 9, 7), ball(6.5, 6, 9, 7), ball(0, 8 + jaw, 10, 6)]
        if i:
            face.append([(-13, 6), (13, 6), (10, 20), (-10, 20)])
        dark = [flame(e * 3, -9, -0.5 if e > 0 else math.pi + 0.5, 16, e * 0.7, fat=0.2) for e in (-1, 1)] + [[(-5, -1), (5, -1), (0, 4)]]
        if i:
            dark.append([(-9, 11), (9, 11), (7, 19), (0, 21), (-7, 19)])
        eyes = [flame(e * 4.5, -5.5, -0.3 if e > 0 else math.pi + 0.3, 8, 0.0, fat=0.24) for e in (-1, 1)]
        fang = [[(e * 7.6, 10), (e * 4.2, 10), (e * 6, 17)] for e in (-1, 1)] + [[(e * 5.6, 21), (e * 3, 21), (e * 4.2, 16.5)] for e in (-1, 1)] if i else []
        fang += eyes
        m, f, k, g = (blur(shapes(w, h, q), 0.25) for q in (mane, face, dark, fang))

        def edge(mask, wd=0.7):  # เส้นขอบเรืองแสง ข้างในโปร่ง
            return np.clip(np.abs(mask - blur(mask, wd)) * 2.6, 0, 1)

        leaf = np.maximum.reduce([edge(blur(shapes(w, h, [q]), 0.25)) for q in mane])  # เห็นใบกนกทุกใบ
        lines = np.maximum.reduce([leaf * (1 - f) * 0.85, edge(f, 0.9), edge(k, 0.6), g])
        al = np.maximum.reduce([m * 0.16, f * 0.2, k * 0.42 * (1 - g), lines]) * smooth(46, 12, Y)
        heat = 0.5 + 0.42 * lines + 0.2 * g - 0.42 * k * (1 - lines)
        out[f"lion_{i}"] = over(paint(np.full_like(al, 0.4), np.clip(blur(lines, 1.6) * 0.8 + blur(np.maximum(m, f), 3) * 0.14, 0, 1) * smooth(48, 16, Y), GOLD), paint(heat, al, GOLD))
    return out


# ---------- พื้นแตก หิน ฝุ่น ----------
def crack():
    """รอยแยกบนพื้น: hot = ไฟในรอย, cold = รอยดำที่ค้าง"""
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
            if depth and rng.random() < 0.5:
                limb(nx, ny, a + rng.choice((-1, 1)) * rng.uniform(0.5, 1.0), ln * (1 - k / steps) * 0.55, w1 * 0.75, depth - 1)
            x, y = nx, ny

    for k in range(9):
        limb(0, 0, k / 9 * math.tau + rng.uniform(-0.2, 0.2), rng.uniform(58, 84), rng.uniform(2.6, 4.2), 2)
    m = np.asarray(im.resize((w * 2 * SS, w * SS), Image.LANCZOS), np.float32) / 255
    X, Y = grid(w, w // 2, 0.5)
    r = np.hypot(X, Y)
    scorch = smooth(62, 8, r + 16 * noise(m.shape, (40, 24), 4)) * 0.42
    dark = np.dstack([np.full((*m.shape, 3), (0.13, 0.08, 0.06), np.float32), np.maximum(np.maximum(m * 0.9, blur(m, 1.0) * 0.5), scorch)])
    lip = np.clip(np.roll(m, 3, 0) - m, 0, 1)  # ขอบล่างของรอยรับแสง
    dark = over(dark, np.dstack([np.full((*m.shape, 3), (0.72, 0.6, 0.44), np.float32), lip * 0.5]))
    heat = m * smooth(86, 10, r)
    hot = over(paint(np.full_like(m, 0.34), blur(m, 3.2) * 1.1 * smooth(90, 20, r), EMBER), paint(0.45 + 0.6 * heat, m, EMBER))
    return {"crack_0": dark, "crack_1": hot}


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
    """ฝุ่นม้วน 6 เฟรม สีดินอ่อน"""
    out = {}
    X, Y = grid(64, 52)
    rng = np.random.default_rng(9)
    puffs = [(rng.uniform(-1, 1), rng.uniform(-0.6, 0.5), rng.uniform(0.6, 1)) for _ in range(9)]
    for i in range(6):
        t = i / 6
        al, shade = np.zeros_like(X), np.zeros_like(X)
        for px, py, s in puffs:
            R = s * (6 + 9 * t)
            x, y = px * (8 + 15 * t), 6 + py * (5 + 8 * t) - 10 * t * s
            dx, dy = (X - x) / R, (Y - y) / R
            q = np.sqrt(dx * dx + dy * dy) + 0.4 * (noise(X.shape, (26, 26), int(s * 1000)) - 0.5)
            a = smooth(1.05, 0.45, q)
            lit = 0.62 + 0.38 * np.clip(-0.6 * dx - 0.8 * dy, -1, 1)
            shade = shade * (1 - a) + lit * a
            al = al + a * (1 - al)
        al *= 0.85 * (1 - t) ** 0.8
        col = np.array((0.93, 0.83, 0.66), np.float32) * np.clip(shade / np.maximum(al / max(0.85 * (1 - t) ** 0.8, 1e-3), 0.05), 0.3, 1.0)[:, :, None]
        out[f"dust_{i}"] = np.dstack([col, al])
    return out


def spark():
    """ประกายไฟเล็ก + เศษกนกปลิว"""
    X, Y = grid(16, 16)
    r = np.hypot(X, Y)
    al = np.exp(-((r / 1.7) ** 2)) + 0.35 * np.exp(-((r / 4.2) ** 2))
    leaf = blur(shapes(16, 16, [flame(-5, 0, 0, 11, 0.9)]), 0.15)
    return {"spark_0": paint(0.5 + 0.6 * np.exp(-((r / 1.5) ** 2)), al, GOLD), "spark_1": paint(0.72 + 0 * X, leaf, GOLD)}


SETS = {
    "knight": lambda: {**whirl(), **slash(), **crest(), **wave("cry", 66), **wave("quake", 68, 16, 8), **aura(), **lion(), **crack()},
    "hit": lambda: {**impact(GOLD, 6, "hit"), **impact(EMBER, 12, "boom", 38), **rocks(), **dust(), **spark(), **yant()},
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
    ap.add_argument("--quality", type=int, default=84)
    ap.add_argument("--preview", default="", help="บันทึกแผ่นบนพื้นหญ้าไว้ตรวจ (ต่อท้ายชื่อชุด)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, make in SETS.items():
        if a.only and name not in a.only.split(","):
            continue
        items = {}
        for k, im in make().items():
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
