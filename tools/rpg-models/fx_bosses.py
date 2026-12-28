"""แผ่นเอฟเฟกต์ของบอสที่เหลือ (render_fx.py เรียกใช้): ลายสลักในวงเตือน 80 หน่วย (seal) กับวงกวาด 122 หน่วย (ring) ทางอาวุธ/กรงเล็บ/ปากต่อทิศ (maul) และของประจำตัว
สีเนื้อในตามตัวบอส แต่ทุกตัวขอบแดงเข้มไล่เข้าดำเหมือนกัน ไม่มีขอบทอง (docs/rpg-classes-plan.md หัวข้อ 8)"""

import math

import numpy as np
from render_fx import BLOOD, SS, around, black, blaze, blur, carve, curl, ember, flame, grid, half, haul, kranok, lay, noise, over, paint, pull, relic, relief, rim_of, shapes, smooth, worn

EDGE = [(0.0, (14, 2, 5)), (0.26, (92, 6, 14))]
RIME = [*EDGE, (0.52, (52, 98, 172)), (0.78, (142, 208, 242)), (1.0, (238, 250, 255))]
TIDE = [*EDGE, (0.5, (16, 96, 168)), (0.76, (64, 196, 226)), (1.0, (222, 252, 255))]
NAGA = [*EDGE, (0.5, (16, 100, 116)), (0.76, (60, 200, 168)), (1.0, (216, 255, 226))]
HOWL = [*EDGE, (0.5, (220, 46, 14)), (0.76, (255, 136, 34)), (1.0, (255, 226, 150))]
SAND = [*EDGE, (0.5, (198, 78, 20)), (0.76, (248, 168, 56)), (1.0, (255, 236, 178))]
GALE = [*EDGE, (0.5, (104, 48, 128)), (0.76, (164, 128, 200)), (1.0, (232, 212, 240))]
GHOUL = [*EDGE, (0.5, (20, 112, 96)), (0.76, (86, 222, 180)), (1.0, (228, 255, 242))]
VOID = [*EDGE, (0.5, (84, 18, 84)), (0.76, (158, 48, 92)), (1.0, (246, 178, 140))]

# ทางอาวุธตั้งแต่ภาพง้างสุดถึงฟาด วัดจาก boss_<ชื่อ>.blend: ms, มือ (ไปหน้า ขวามือ สูงบนจอ), ปลาย · ตัวที่ใช้สองข้างมีสองทาง
ARMS = [
    [(-67, 0.6, s * -17.8, 90.6, 0, s * -20.6, 109.8), (0, 7, s * -16.7, 84.9, 8.9, s * -19.5, 104), (33, 45.9, s * -14.5, 62.9, 67.6, s * -15.3, 66.3), (67, 55.5, s * -9.9, 26.6, 65.6, s * -9.4, 10)]
    for s in (1, -1)
]
PATH = {
    "snow": [[(-67, -2.9, 11.9, 61.3, -36.8, 6.8, 84.2), (0, 4.3, 10.7, 57.3, -29.1, -0.8, 78.9), (33, 27.1, 9.7, 34.4, 53.7, 7.4, 63.9), (67, 30.7, 5, 22.3, 70.6, -5.6, 11)]],
    "abyss": [[(-67, 0.6, 14, 85.1, -40.7, 2.4, 115.6), (0, 4.4, 13.8, 82.5, -33.7, -0.2, 115.4), (33, 34.5, 14.3, 58.2, 73, 17.7, 92.7), (67, 45.6, 5.9, 40.8, 92.1, -5.2, 16.4)]],
    "desert": [[(-67, 11.5, 0, 46.7, 33.8, 0, 40.5), (0, 17.8, 0, 45.9, 39.5, 0, 38.3), (33, 49.3, 0, 33.1, 66.8, 0, 19.6), (67, 66.2, 0, 14.3, 78.7, 0, -2.8)]],
    "swamp": [[(-67, -4.9, -1.4, 51.5, 9.3, -1.4, 46.8), (0, -1, -1.3, 48.5, 12.8, -1.3, 43.1), (33, 19.3, -0.6, 34.3, 31.4, -0.6, 26.5), (67, 36.7, 0, 22.3, 46.9, 0, 13)]],
    "frost": [[(-67, 3, 0, 79.8, 21.6, 0, 72.9), (0, 9.8, 0, 77.2, 27.7, 0, 69.1), (33, 36.5, 0, 58.4, 49.6, 0, 45.1), (67, 48.5, 0, 36.9, 56.1, 0, 20.7)]],
    "volcano": [
        [(-67, 11.5, -13.1, 40.1, 35.7, -13.3, 31.5), (0, 12.8, -13.2, 37.1, 37.5, -13.4, 29.2), (33, 17.4, -12.9, 23.3, 44.2, -13.2, 13.6), (67, 16.7, -12.7, 12.3, 44.6, -13.4, 2.1)],
        [(-67, 7.5, 12.7, 39.5, 29.2, 13.3, 26.1), (0, 9.1, 12.8, 36.9, 31.6, 13.4, 24.2), (33, 14.3, 12.6, 24, 39.7, 13.3, 11.3), (67, 14.3, 12.5, 13.5, 41.6, 13.4, 2.1)],
    ],
    "north": ARMS,
    "wastes": ARMS,
}


def swings(name, fat):
    out = {}
    for d in range(8):
        for i, now in enumerate((26, 52, 74, 104)):
            im = None
            for k, p in enumerate(PATH[name]):
                q = haul(p, d, now, 78, BLOOD, seed=411 + 9 * k, fat=fat)
                im = q if im is None else over(im, q)
            out[f"maul{d}_{i}"] = half(im)
    return out


def etch(name, g, stops, heave=None, dark=0.7, hot=0.5, soil=0.74):
    """ร่องสลักลงดินกับแสงในร่อง: <ชื่อ>_0 ดิน <ชื่อ>_1 บวกแสง"""
    return {f"{name}_0": over(lay(black(blur(g, 6) * dark)), lay(relief(g, heave, soil, 1.15))), f"{name}_1": lay(ember(g, 1.0, stops, hot, 0.36))}


def polar(w):
    X, Y = grid(w, w)
    return X, Y, np.hypot(X, Y), np.mod(np.arctan2(Y, X), math.tau)


def disc(w, R):
    return smooth(R, R - 4, polar(w)[2])


def solid(w, polys, soft=0.35):
    return blur(shapes(w, w, polys), soft)


def spin(p, a, x=0.0, y=0.0):
    c, s = math.cos(a), math.sin(a)
    return [(c * u - s * v + x, s * u + c * v + y) for u, v in p]


def both(ps):
    return [*ps, *[[(-x, y) for x, y in p] for p in ps]]


def scales(u, v):
    """เกล็ดซ้อนเป็นแถว (หนึ่งหน่วย = หนึ่งเกล็ด): 0 กลางเกล็ด → 1 ขอบโค้ง"""
    tone = np.ones_like(u)
    done = np.zeros(u.shape, bool)
    for k in (0, 1):  # แถวหน้าทับแถวถัดไป
        row = np.floor(v) + k
        off = 0.5 * np.mod(row, 2)
        d = np.hypot((u - np.floor(u - off) - off - 0.5) * 1.9, v - row)
        on = (d <= 1) & ~done
        tone = np.where(on, d, tone)
        done |= on
    return tone


def spiral(q, r0, r1, twist, wd, n=60):
    """ร่องวนจากรัศมี r0 ไป r1 รอบจุดกลาง หัวท้ายเรียว"""
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        r = r0 * (r1 / r0) ** t
        a, b = q + twist * t, wd * math.sin(math.pi * min(1, 0.08 + t * 0.92)) ** 0.6 * (0.5 + 0.5 * r / max(r0, r1))
        left.append((math.cos(a) * (r + b), math.sin(a) * (r + b)))
        right.append((math.cos(a) * (r - b), math.sin(a) * (r - b)))
    return left + right[::-1]


def tubes(w, h, list_):
    """ท่อซ้อนกัน [(x, y, รัศมี)] แรเงาเป็นทรงกลมมน → (หน้ากาก, แสง, ขอบ)"""
    X, Y = grid(w, h)
    H, lit, edge = np.zeros_like(X), np.zeros_like(X), np.zeros_like(X)
    for tube in list_:
        best, side, up = np.full_like(X, 9.0), np.zeros_like(X), np.zeros_like(X)
        for x, y, r in tube:
            dx, dy = (X - x) / r, (Y - y) / r
            q = np.hypot(dx, dy)
            m = q < best
            best, side, up = np.where(m, q, best), np.where(m, dx, side), np.where(m, dy, up)
        on = smooth(1.1, 0.88, best)
        lit = lit * (1 - on) + np.clip(0.62 * np.sqrt(np.clip(1 - best**2, 0, 1)) - 0.3 * side - 0.46 * up + 0.05, 0, 1) * on
        edge = edge * (1 - on) + smooth(0.55, 0.95, best) * on
        H = np.maximum(H, on)
    return H, lit, edge


def limb(pts, n=46):
    """เส้นโค้งผ่านจุด [(x, y, รัศมี)] → จุดถี่"""
    p = np.array(pts, float)
    t = np.linspace(0, len(p) - 1, n)
    k = np.arange(len(p))
    m = np.gradient(p, axis=0)
    i = np.clip(t.astype(int), 0, len(p) - 2)
    u = (t - k[i])[:, None]
    q = p[i] * (2 * u**3 - 3 * u**2 + 1) + m[i] * (u**3 - 2 * u**2 + u) + p[i + 1] * (3 * u**2 - 2 * u**3) + m[i + 1] * (u**3 - u**2)
    return [(x, y, max(0.5, r)) for x, y, r in q]


def crescent(stops, reach, fringe, seed):
    """คลื่นคมหมุนรอบตัว (มองจากบน) หัวชี้ +X วิ่งตามเข็ม หางเรียว"""
    _, _, r, a = polar(252)
    a0 = np.mod(-a, math.tau) / math.tau
    t = np.clip(a0 / reach, 0, 1)
    wd = 25 * (1 - t) ** 1.3 * smooth(0, 0.03, a0) + 0.5
    mid = 119 - wd
    streak = pull(noise((256, 2048), (150, 9), seed, True), a0 * 2047, np.clip((r - 60) * 4, 0, 255))
    q = np.exp(-(np.abs((r - mid) / wd) ** 3)) * (a0 < reach) * np.clip(1.15 - 0.95 * t * (0.4 + 1.2 * streak), 0, 1)
    f = solid(252, fringe, 0.6) * np.clip(1 - t, 0, 1) * disc(252, 122)
    body = np.maximum(q, f * 0.9)
    heat = np.clip(q * (0.3 + 0.75 * np.exp(-(((r - mid - wd * 0.35) / (wd * 0.42 + 0.5)) ** 2)) * (0.45 + 0.75 * streak)) + 0.5 * f, 0, 1)
    return half(over(black(blur(body, 3) * 0.8), paint(heat, body * 0.95, stops)))


def surge(name, stops, n, ln, bend, fat, tilt, body=0.55):
    """คลื่นวงขยายออกถึง 122 หน่วย ยอดคลื่นเป็นตัวกนกเรียงรอบวง (นอนบนพื้น)"""
    out, w = {}, 252
    _, _, r, a = polar(w)
    wob = noise((64, 1024), (40, 20), 77, True)[20, (a / math.tau * 1023).astype(int)]
    for i in range(6):
        t = (i + 0.6) / 6
        R = 122 * (0.24 + 0.72 * (1 - (1 - t) ** 1.6))
        k = ln * (0.7 + 0.5 * t)
        big, small = around(n, R - k * 0.72, k, bend, fat, tilt), around(n, R - k * 0.95, k * 0.62, -bend, fat, tilt * 0.5, 0.5)
        m, line = np.maximum(solid(w, big), solid(w, small) * 0.8), np.maximum(carve(big, w, 1.1), carve(small, w, 0.9) * 0.7)
        crest = np.exp(-(np.abs((r - R + 7 + 5 * wob) / (9 + 5 * t)) ** 2.2)) * body
        al = np.maximum(m, crest) * disc(w, 122) * (1 - t) ** 0.55 * 1.1
        heat = np.clip(0.34 + 0.3 * crest + 0.45 * line + 0.16 * smooth(R - k, R, r) - 0.2 * t, 0, 1)
        out[f"{name}_{i}"] = half(lay(over(black(blur(al, 3.5) * 0.75), paint(heat, al, stops))))
    return out


def pinion(stops, span, n, inner, seed, lean=0.5, lift=0.0):
    """ปีกกางนอนบนพื้น: ขนปีกซ้อนกันเรียงตามส่วนโค้ง ขอบหน้าชี้ +X หมุนตามเข็ม"""
    w = 252
    X, _, r, _ = polar(w)
    heat, al = np.zeros_like(X), np.zeros_like(X)
    grain = noise(X.shape, (40, 5), seed)
    for row, (r0, ln, fat, tone) in enumerate(((inner, 122 - inner, 0.075, 0.0), (inner - 6, (122 - inner) * 0.62, 0.1, 0.1), (inner - 12, (122 - inner) * 0.34, 0.14, 0.2))):
        for i in range(n - 1, -1, -1):  # ใบหน้าทับใบหลัง
            u = (i + 0.35 * row) / n
            v = -span * u - 0.04
            k = ln * (1 - 0.5 * u**1.6)
            p = flame(math.cos(v) * r0, math.sin(v) * r0, v - lean * (0.25 + u), k, 0.35, fat=fat * (1.25 - 0.3 * u))
            m = solid(w, [p], 0.3)
            rim = np.clip(m - blur(m, 1.0), 0, 1) * 1.9
            tip = smooth(r0 + k * 0.2, r0 + k, r)
            h_ = 0.3 + lift + tone + 0.3 * tip + 0.22 * grain - 0.34 * rim
            heat, al = heat * (1 - m) + h_ * m, np.maximum(al, m * (1 - 0.55 * u))
    al = al * disc(w, 122)
    return half(over(black(blur(al, 3) * 0.8), paint(np.clip(heat, 0, 1), al, stops)))


# ---------- Kumbhan Chieftain: กระบองน้ำแข็ง ----------
def snow(a):
    """ทุบ: ดอกประจำยามน้ำแข็งแตกจากกลางวง · กระบองล้างทัพ: ดินแยกเป็นซี่รอบตัว ผลึกน้ำแข็งแดงเข้มผุดไล่ตามหัวกระบอง"""
    out = {k: relic(a.relics, k) for k in ("rime_0", "rime_1", "rime_2", "rime_3")}
    w = 176
    petals = around(4, 14, 60, 0, 0.34) + around(4, 20, 50, 0, 0.26, 0, 0.5)
    small = around(8, 44, 28, 0.9, 0.26, 0.45, 0.25) + around(8, 44, 28, -0.9, 0.26, -0.45, 0.75)
    core = around(8, 3, 14, 0, 0.4)
    rng = np.random.default_rng(512)
    rays = [flame(math.cos(q) * 10, math.sin(q) * 10, q, rng.uniform(44, 68), rng.uniform(-0.2, 0.2), fat=0.035) for q in np.linspace(0, math.tau, 24, endpoint=False) + rng.uniform(-0.08, 0.08, 24)]
    g = np.maximum.reduce([carve(petals, w, 1.6), carve(small, w, 1.2), carve(core, w, 1.4), solid(w, rays) * 0.8]) * disc(w, 79) * np.maximum(worn(w, 511, 0.05, 0.3), 0.4)
    out |= etch("seal", g, RIME, blur(solid(w, petals), 2) * 0.8)
    w = 252
    ribs = [flame(math.cos(q) * 34, math.sin(q) * 34, q + 0.3, 84 if k % 2 else 66, 0.5, fat=0.075) for k in range(16) for q in [k / 16 * math.tau]]
    beads = [spin(p, q, math.cos(q) * 98, math.sin(q) * 98) for k in range(8) for q in [(k + 0.5) / 8 * math.tau] for p in around(4, 1, 13, 0, 0.36)]
    g = np.maximum.reduce([solid(w, ribs), carve(beads, w, 1.1), carve(around(12, 30, 22, 0.8, 0.28, 0.3), w, 1.2)]) * disc(w, 121) * np.maximum(worn(w, 521, 0.08, 0.34), 0.3)
    out |= etch("ring", g, RIME)
    out["reap_0"] = crescent(RIME, 0.7, [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 2.2, 34 - 2.2 * i, 0, fat=0.2) for i in range(11) for v in [0.06 + i * 0.27] for R in [84 + i * 2.6]], 551)
    return {**out, **swings("snow", 10.5)}


# ---------- Golden Hera Queen: ปีกทองและแผงคอ ----------
def desert(a):
    """ทุบ: แผงคอเหราคลี่เป็นพัด มีรอยเขี้ยวกลางวง · ปีกทองกวาดฟ้า: ปีกสองข้างหมุนกวาดรอบตัว ขนปีกครูดทราย"""
    w = 176
    fan = [flame(math.cos(q) * 16, math.sin(q) * 16 + 18, q, 62 - 26 * abs(k) ** 1.6, 0.25 * k, fat=0.1) for k in np.linspace(-1, 1, 15) for q in [-math.pi / 2 + 1.75 * k]]
    inner = [flame(math.cos(q) * 12, math.sin(q) * 12 + 18, q, 34 - 10 * abs(k), 0.4 * k, fat=0.13) for k in np.linspace(-1, 1, 10) for q in [-math.pi / 2 + 1.6 * k]]
    fang = both([flame(9, 14, 1.25, 38, -0.7, fat=0.2), flame(21, 16, 1.0, 26, -0.7, fat=0.2)])
    g = np.maximum.reduce([carve(fan, w, 1.3), carve(inner, w, 1.1), solid(w, fang)]) * disc(w, 79) * np.maximum(worn(w, 531, 0.04, 0.26), 0.45)
    out = etch("seal", g, SAND, blur(solid(w, inner), 2))
    w = 252
    rake = [flame(math.cos(q) * R, math.sin(q) * R, q + 0.95, ln, 0.7, fat=0.09) for s in (0, math.pi) for R, ln, n in ((42, 52, 9), (66, 58, 11)) for k in range(n) for q in [s + k / n * 2.5]]
    g = carve(rake, w, 1.2) * disc(w, 121) * np.maximum(worn(w, 541, 0.08, 0.34), 0.3)
    out |= etch("ring", g, SAND)
    out["wing_0"] = pinion(SAND, 2.3, 17, 44, 561)
    for i in range(2):
        out[f"plume_{i}"] = feather(SAND, 30 - 6 * i, 570 + i)
    return {**out, **swings("desert", 8)}


def feather(stops, ln, seed):
    """ขนปีกหนึ่งเส้น: ใบเรียวโค้งแบบกนก แกนกลางสว่าง"""
    X, _ = grid(ln + 10, 22)
    leaf = blur(shapes(ln + 10, 22, [flame(-ln / 2, 3, -0.1, ln, 0.5, fat=0.17)]), 0.3)
    t = np.clip((X + ln / 2) / ln, 0, 1)
    barb = noise(X.shape, (7, 2), seed)
    quill = blur(shapes(ln + 10, 22, [flame(-ln / 2, 3, -0.1, ln * 0.9, 0.5, fat=0.028)]), 0.3)
    heat = np.clip(0.42 + 0.22 * t + 0.16 * (barb - 0.5) + 0.36 * quill - 0.5 * np.clip(leaf - blur(leaf, 1.0), 0, 1), 0, 1)
    return over(black(blur(leaf, 1.4) * 0.8), paint(heat, leaf, stops))


def coils(n, r0, r1, twist, size, bend, off=0.0, m=6):
    """แขนวนเป็นช่อกนก: ใบกนกเรียงต่อกันตามเส้นวน ใบโตขึ้นเมื่อออกห่างกลาง"""
    out = []
    for k in range(n):
        for i in range(m):
            t = i / (m - 1)
            r, a = r0 * (r1 / r0) ** t, (k + off) / n * math.tau + twist * t
            go = a + math.atan2(twist, math.log(r1 / r0))
            out += [flame(math.cos(a) * r, math.sin(a) * r, go, size * (0.45 + 0.6 * r / max(r0, r1)), bend, fat=0.27)]
    return out


# ---------- Pret Lord: มือควันยาว ----------
def palm(x, y, a, k, spread=1.0, curl_=0.0):
    """มือเปรต: ฝ่ามือแคบ นิ้วยาวข้อปูด เล็บแหลม ชี้ไปทาง a"""
    parts = [limb([(-6 * k, 0, 3.4 * k), (0, 0, 5.4 * k), (8 * k, 0, 6.2 * k), (13 * k, 0, 4.6 * k)], 44)]
    for f, (o, ln) in enumerate(((-0.42, 22), (-0.15, 27), (0.12, 26), (0.38, 21))):
        q, y0 = o * spread, (f - 1.5) * 3.4 * k
        p = [(10 * k + ln * k * u * math.cos(q + curl_ * u), y0 + ln * k * u * math.sin(q + curl_ * u), k * r) for u, r in ((0, 2.5), (0.34, 1.7), (0.42, 2.2), (0.7, 1.4), (0.76, 1.7), (1.0, 0.45))]
        parts.append(limb(p, 64))
    parts.append(limb([(2 * k, 4 * k, 2.6 * k), (8 * k, 11 * k, 2 * k), (16 * k, 15 * k, 1.5 * k), (22 * k, 14 * k, 0.45 * k)], 60))
    c, s = math.cos(a), math.sin(a)
    return [[(c * u - s * v + x, s * u + c * v + y, r) for u, v, r in t] for t in parts]


def smoke(w, h, parts, seed, gone):
    """เนื้อควันดำอมเขียว ขอบแดงเข้ม ขาดเป็นริ้วตามหน้ากาก gone (0 = เต็ม)"""
    H, lit, edge = tubes(w, h, parts)
    n = noise(H.shape, (26, 9), seed) * 0.65 + noise(H.shape, (8, 5), seed + 1) * 0.35
    al = blur(H, 0.35) * smooth(gone - 0.12, gone + 0.14, n)
    lit = blur(lit, 0.5)
    trail = np.maximum(blur(al, 4) * 0.9, np.roll(blur(al, 7), 14 * SS, axis=0) * 0.6)
    return over(black(trail), paint(np.clip(0.02 + 0.95 * lit**1.7 + 0.3 * lit * n - 0.1 * edge, 0, 1), al * 0.96, GHOUL))


def north(a):
    """ทุบ: รอยฝ่ามือเปรตจมลงดิน มือควันผุดขึ้นคว้า · กรยาวคว้าวิญญาณ: แขนควันแปดแขนพุ่งออกรอบตัวแล้วลากกลับ"""
    w = 176
    H, _, edge = tubes(w, w, palm(-4, 34, -math.pi / 2, 1.95, 1.5))
    wisps = [curl(math.cos(q) * 70, math.sin(q) * 70, q + 2.0, 40, 3.6 * s, 1.5) for k in range(10) for s in [1 if k % 2 else -1] for q in [k / 10 * math.tau + 0.2]]
    g = np.maximum(np.maximum(H * 0.62, edge * H), solid(w, wisps)) * disc(w, 79) * np.maximum(worn(w, 581, 0.04, 0.26), 0.5)
    out = etch("seal", g, GHOUL, None, 0.95, 0.42)
    w = 252
    drag = [flame(math.cos(q + o) * 116, math.sin(q + o) * 116, q + o * 0.4 + math.pi, 78 - 9 * abs(j - 1.5), 0.12, fat=0.03) for k in range(8) for q in [(k + 0.5) / 8 * math.tau] for j in range(4) for o in [(j - 1.5) * 0.075]]
    pits = [spin([(3.2 * math.cos(v), 2.2 * math.sin(v)) for v in np.linspace(0, math.tau, 14)], q + o, math.cos(q + o) * 114, math.sin(q + o) * 114) for k in range(8) for q in [(k + 0.5) / 8 * math.tau] for j in range(4) for o in [(j - 1.5) * 0.075]]
    g = np.maximum(np.maximum(solid(w, drag), solid(w, pits)), carve(around(12, 22, 24, 1.0, 0.24, 0.6), w, 1.2)) * disc(w, 121) * np.maximum(worn(w, 591, 0.08, 0.34), 0.3)
    out |= etch("ring", g, GHOUL, None, 0.9)
    X, _ = grid(256, 60)
    for i, u in enumerate((0.34, 0.62, 0.86, 1.0, 1.0)):  # แขนพุ่งออกไปทาง +X (จุดกลางภาพ = เท้าบอส) มือกำตอนสุด
        L = 88 * u
        arm = limb([(10, 0, 5.5), (10 + (L - 10) * 0.33, 6 * math.sin(i * 1.3 + 1), 4.2), (10 + (L - 10) * 0.6, -5 * math.sin(i * 1.3 + 1), 5.2), (L, 0, 3.6)], 150)
        im = smoke(256, 60, [arm, *palm(L, 0, 0, 0.92, 1.5 if i < 4 else 0.6, 0 if i < 4 else 0.5)], 601 + i, 0.16)
        im[:, :, 3] *= smooth(6, 40, X)
        out[f"arm_{i}"] = half(im)
    for i, (k, lean, c) in enumerate(((1.2, 0.18, 0.25), (1.0, 0.34, 0.4), (0.86, -0.05, 0.3), (0.74, 0.42, 0.5))):
        y0 = 30 * k
        arm = limb([(-2, 3, 6.4 * k), (1 * lean * 10, -y0 * 0.5, 4.4 * k), (lean * 18, -y0, 3.8 * k)], 90)
        im = smoke(76, 150, [arm, *palm(lean * 18, -y0, -math.pi / 2 + lean, k, 1.3, c)], 621 + i, 0.14)
        _, Y = grid(76, 150)
        im[:, :, 3] *= smooth(4, -5, Y)
        out[f"hand_{i}"] = im
    return {**out, **swings("north", 7.5)}


# ---------- Mire Naga King: ขนดนาคและน้ำ ----------
def swamp(a):
    """ทุบ: ขดนาคสลักรอบรอยเขี้ยว น้ำลายไทยพุ่ง · ขนดหางนาคราช: ลำตัวมีเกล็ดหมุนฟาดรอบตัว คลื่นน้ำวิ่งออก"""
    w = 176
    X, _, r, q0 = polar(w)
    turn = q0 / math.tau
    g = np.zeros_like(X)
    for k in range(3):  # ก้นหอยเข้าใน ตัวหนาวงนอก
        rr = 70 - 20 * (turn + k)
        wd = 8.6 - 1.7 * (turn + k)
        q = (r - rr) / wd
        band = smooth(1.05, 0.95, np.abs(q))
        s = scales((turn + k) * math.tau * rr / 7.2, q * 1.5)
        g = np.maximum(g, band * np.maximum(smooth(0.72, 0.95, s) * 0.75, smooth(0.76, 0.96, np.abs(q))))
    fins = [flame(math.cos(q) * R, math.sin(q) * R, q + 0.9, 15, 0.8, fat=0.3) for k in range(20) for q in [k / 20 * math.tau] for R in [68 - 20 * k / 20 + 8]]
    pits = both([flame(8, -11, 1.25, 27, -0.6, fat=0.22)])
    g = np.maximum(np.maximum(g, carve(fins, w, 1.0)) * smooth(8, 16, r), solid(w, pits)) * disc(w, 79) * np.maximum(worn(w, 631, 0.04, 0.26), 0.45)
    out = etch("seal", g, NAGA)
    w = 252
    waves = [curl(math.cos(q) * R, math.sin(q) * R, q + 1.7, ln, -4.4, wd) for n, R, ln, wd in ((14, 84, 74, 2.6), (10, 50, 56, 2.0)) for k in range(n) for q in [k / n * math.tau]]
    g = solid(w, waves) * disc(w, 121) * np.maximum(worn(w, 641, 0.08, 0.32), 0.3)
    out |= etch("ring", g, NAGA)
    X, _, r, q0 = polar(w)
    a0 = np.mod(-q0, math.tau) / math.tau
    reach = 0.86
    t = np.clip(a0 / reach, 0, 1)
    wd = 17 * smooth(-0.02, 0.34, t) * (1 - 0.72 * smooth(0.5, 1.0, t)) + 1.2  # ปลายหางนำหน้า
    q = (r - (98 - 10 * t)) / wd
    band = smooth(1.04, 0.94, np.abs(q)) * (a0 < reach)
    s = scales(a0 * math.tau * 98 / 7.5, q * 2.1 + 20)
    belly = smooth(-0.35, -0.6, q)
    z = np.sqrt(np.clip(1 - q * q, 0, 1))
    heat = 0.24 + 0.5 * z * (1 - 0.45 * smooth(0.6, 0.98, s)) + 0.14 * belly - 0.22 * smooth(0.72, 1.0, np.abs(q))
    fin = kranok(97, 3, math.pi / 2 - 0.25, 30, 0.9) + [flame(math.cos(-v) * 112, math.sin(-v) * 112, -v - 0.9, 12, -0.6, fat=0.3) for v in np.linspace(0.6, 4.4, 24)]
    f = solid(w, fin) * disc(w, 122)
    gone = smooth(1.0, 0.72, t + 0.25 * (noise(X.shape, (20, 20), 645) - 0.5))
    al = np.maximum(band, f) * np.where(a0 < 0.95, gone, 1)
    heat = np.where(band > 0.5, heat, 0.42 + 0.3 * carve(fin, w, 1.0))
    out["coil_0"] = half(over(black(blur(al, 4) * 0.85), paint(np.clip(heat, 0, 1), al, NAGA)))
    out |= surge("wave", NAGA, 22, 30, 1.3, 0.24, 0.7, 0.4)
    jet = [flame(x, rim_of(x, 11) - 1, q, ln, bd, fat=ft) for x, q, ln, bd, ft in ((-8, -2.0, 24, -1.2, 0.18), (8, -1.14, 26, 1.2, 0.18), (-4, -1.75, 38, -1.0, 0.15), (4, -1.4, 42, 1.0, 0.15), (0, -1.57, 50, 0.8, 0.13))]
    out |= blaze("jet", 651, 52, 60, jet, 11, 6, NAGA)
    return {**out, **swings("swamp", 7)}


# ---------- Ember Rajasiha: เปลวกนกและคำราม ----------
def volcano(a):
    """ราชสีห์ตะปบเพลิง: รอยอุ้งเล็บสี่เส้นไหม้กลางวง เปลวกนกลุก · กวาด: แผงคอเปลวรอบตัว คลื่นคำรามวิ่งออก"""
    w = 176
    claws = [[(x + bow * (1 - v * v) + wd * (1 - v * v) ** 0.7 * s, 58 * v + dy) for s, vs in ((1, np.linspace(-1, 1, 30)), (-1, np.linspace(1, -1, 30))) for v in vs] for x, bow, wd, dy in ((-33, -7, 3.6, 5), (-11, -3, 4.8, -2), (11, 3, 4.8, -2), (33, 7, 3.6, 5))]
    fire = around(16, 56, 26, 0.9, 0.28, 0.35) + around(16, 50, 17, -0.9, 0.28, -0.3, 0.5)
    barbs = [flame(x + s * 3, y, -math.pi / 2 + s * 0.9, 15, s * 0.8, fat=0.26) for x in (-36, -13, 13, 36) for s in (-1, 1) for y in (-14, 14, 38)]
    g = np.maximum.reduce([solid(w, claws), carve(fire, w, 1.3), carve(barbs, w, 0.9) * 0.8]) * disc(w, 79) * np.maximum(worn(w, 661, 0.03, 0.24), 0.5)
    out = etch("seal", g, HOWL, None, 0.95, 0.58)
    w = 252
    mane_ = [p for R, ln, n, o, b in ((30, 34, 14, 0, 1.0), (58, 38, 20, 0.5, 1.0), (88, 34, 28, 0, 1.0)) for p in around(n, R, ln, b, 0.24, 0.35, o)]
    g = carve(mane_, w, 1.2) * disc(w, 121) * np.maximum(worn(w, 671, 0.08, 0.34), 0.3)
    out |= etch("ring", g, HOWL)
    out |= surge("wave", HOWL, 26, 34, 1.0, 0.24, 0.3)
    small = [flame(x, rim_of(x, 13) - 2, q, ln, bd, fat=ft) for x, q, ln, bd, ft in ((-9, -1.98, 28, 1.2, 0.17), (9, -1.2, 32, -1.2, 0.17), (-4, -1.72, 43, 0.9, 0.15), (5, -1.44, 38, -0.9, 0.16), (0, -1.55, 55, -0.7, 0.14))]
    big = [flame(x, rim_of(x, 24) - 2, q, ln, bd, fat=ft) for x, q, ln, bd, ft in ((-20, -2.05, 30, 1.3, 0.17), (20, -1.1, 33, -1.3, 0.17), (-13, -1.9, 48, 1.1, 0.15), (13, -1.24, 52, -1.1, 0.15), (-5, -1.7, 70, 0.9, 0.13), (6, -1.45, 76, -0.9, 0.13), (0, -1.57, 46, 0.4, 0.2))]
    out |= {**blaze("jet", 681, 52, 60, small, 13, 6, HOWL), **blaze("fury", 691, 72, 82, big, 24, 6, HOWL)}
    return {**out, **swings("volcano", 6.5)}


# ---------- Makara of Anotatta: น้ำแข็งลายเกล็ด ----------
def frost(a):
    """ทุบ: พื้นแข็งเป็นลายเกล็ดมกร · หางมกรพลิกสมุทร: คลื่นลายไทยยกตัวรอบตัวแล้วแข็งเป็นครีบน้ำแข็ง"""
    out = {k: relic(a.relics, k) for k in ("floe_0", "floe_1", "floe_2", "floe_3")}
    w = 176
    X, _, r, q0 = polar(w)
    s = scales(q0 / math.tau * 18, r / 13.5)
    patch = smooth(0.3, 0.42, noise(X.shape, (24, 24), 701) + 0.22 * smooth(80, 20, r))
    tail = both([flame(3, 16, -0.72, 50, -0.55, fat=0.2), flame(3, 16, -0.2, 34, -0.7, fat=0.22)]) + [flame(0, 18, -math.pi / 2, 44, 0, fat=0.2), flame(0, 14, math.pi / 2, 36, 0, fat=0.16)]
    keep = 1 - solid(w, tail, 1.2)
    g = np.maximum(smooth(0.72, 0.92, s) * patch * keep * smooth(6, 14, r), carve(tail, w, 1.6)) * disc(w, 79)
    out |= etch("seal", g, TIDE, (1 - s) * 0.7 * patch * keep * disc(w, 76))
    glaze = paint(np.clip(0.66 + 0.3 * (1 - s) - 0.3 * smooth(0.8, 1, s), 0, 1), patch * disc(w, 78) * 0.36, TIDE)  # ผิวน้ำแข็งบางทาบพื้น
    out["seal_0"] = over(lay(glaze), out["seal_0"])
    w = 252
    waves = [curl(math.cos(q) * R, math.sin(q) * R, q + 1.15, ln, 4.6, wd) for n, R, ln, wd in ((16, 78, 78, 2.8), (12, 46, 52, 2.0)) for k in range(n) for q in [k / n * math.tau]]
    X, _, r, q0 = polar(w)
    s = scales(q0 / math.tau * 30, r / 11)
    g = np.maximum(solid(w, waves), smooth(0.8, 0.96, s) * 0.5 * smooth(0.45, 0.62, noise(X.shape, (30, 30), 711)) * smooth(24, 34, r)) * disc(w, 121) * np.maximum(worn(w, 712, 0.08, 0.32), 0.3)
    out |= etch("ring", g, TIDE)
    out |= surge("wave", TIDE, 20, 40, 1.4, 0.26, 0.5, 0.75)
    fin = [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 1.9, 38 - 3 * i, -0.8, fat=0.24) for i in range(8) for v in [0.04 + i * 0.2] for R in [82 + i * 3]]
    out["reap_0"] = crescent(TIDE, 0.6, fin, 721)
    return {**out, **swings("frost", 8)}


# ---------- Asura Paksa: ปีกอสูร ----------
def wastes(a):
    """ทุบ: รอยกรงเล็บสองมือจิกเข้าหากัน · ปีกอสูรพัดกัลป์: ปีกใหญ่สามปีกหมุนเป็นลมหมุน พื้นถูกลมไถเป็นวน"""
    w = 176
    fan = both([p for row, (n, r0, ln) in enumerate(((7, 13, 56), (5, 10, 34))) for i in range(n) for q in [-1.05 + 2.0 * (i + 0.4 * row) / (n - 1)] for p in [flame(math.cos(q) * r0, math.sin(q) * r0, q, ln * (1 - 0.05 * i), 0.7, fat=0.13)]])
    veins = both([flame(math.cos(q) * 19, math.sin(q) * 19, q, 40 - 2 * i, 0.7, fat=0.022) for i in range(7) for q in [-1.05 + i / 3]])
    lip = around(20, 65, 15, 0.9, 0.26, 0.9)
    core = around(8, 3, 11, 0, 0.3)
    g = np.maximum.reduce([carve(fan, w, 1.3), solid(w, veins) * 0.7, carve(lip, w, 1.0), carve(core, w, 0.9)]) * disc(w, 79) * np.maximum(worn(w, 731, 0.03, 0.24), 0.5)
    out = etch("seal", g, GALE, None, 0.62)
    w = 252
    g = np.maximum(carve(coils(7, 32, 92, 1.5, 44, 1.0, 0, 5), w, 1.5), solid(w, coils(7, 36, 92, 1.5, 30, 1.0, 0, 5)) * 0.4, carve(coils(7, 56, 102, 0.9, 22, 1.0, 0.5, 4), w, 1.1) * 0.8) * disc(w, 121) * np.maximum(worn(w, 741, 0.08, 0.34), 0.4)
    out |= etch("ring", g, GALE)
    out["wing_0"] = pinion(GALE, 1.75, 13, 36, 751, 0.75, 0.24)
    for i in range(2):
        out[f"plume_{i}"] = feather(GALE, 34 - 8 * i, 760 + i)
    return {**out, **swings("wastes", 7.5)}


# ---------- Badan Asura Lord: วงจักรและบาดาล ----------
def abyss(a):
    """ทุบ: วงจักรสลักในวง จักรหมุนกรีดพื้น · บาดาลกลืนภพ: พื้นยุบเป็นวังวนดำ ดูดเข้าแล้วระเบิดออก"""
    w = 176
    r = polar(w)[2]
    hoop = np.maximum(np.exp(-(((r - 50) / 1.6) ** 2)), np.exp(-(((r - 40) / 1.0) ** 2)) * 0.8) + np.exp(-(((r - 15) / 1.4) ** 2))
    teeth = around(12, 51, 27, 0.7, 0.3, 0.5)
    spokes = around(8, 15, 24, 0, 0.2) + around(8, 40, -17, 0, 0.2, 0, 0.5)
    g = np.maximum.reduce([np.clip(hoop, 0, 1), carve(teeth, w, 1.5), carve(spokes, w, 1.1), smooth(6, 3, r)]) * disc(w, 79) * np.maximum(worn(w, 771, 0.03, 0.24), 0.5)
    out = etch("seal", g, VOID, None, 0.65)
    w = 252
    _, _, r, q0 = polar(w)
    lip = around(24, 100, 20, 0.9, 0.27, 0.9)
    g = np.maximum(carve(coils(8, 98, 26, 1.3, 38, -1.0), w, 1.5), solid(w, coils(8, 96, 26, 1.3, 26, -1.0)) * 0.35, carve(lip, w, 1.1)) * disc(w, 121) * np.maximum(worn(w, 781, 0.06, 0.3), 0.4)
    out |= etch("ring", g, VOID, None, 0.6)
    n = noise((256, 2048), (120, 14), 791, True)  # วังวน: ริ้วบิดตามระยะจากกลาง
    sw = np.mod(q0 / math.tau + 0.9 * np.log(np.maximum(r, 3) / 122), 1)
    streak = pull(n, sw * 2047, np.clip(r * 2, 0, 255))
    ray = np.clip(1.6 * np.abs(np.mod(sw * 6, 1) - 0.5) * 2 - 0.75, 0, 1)
    al = smooth(122, 100, r + 14 * (streak - 0.5)) * (0.6 + 0.4 * smooth(80, 20, r))
    heat = np.clip((0.2 + 0.55 * ray * streak + 0.22 * np.exp(-(((r - 108) / 8) ** 2))) * smooth(10, 60, r), 0, 1)
    out["maw_0"] = half(paint(heat, al * 0.94, VOID))
    w = 72  # จักร: วงแหวนรีดลาย ใบกนกคมรอบขอบ ดุมดอกประจำยาม
    r = polar(w)[2]
    rim = around(12, 20, 15, 0.8, 0.3, 0.7)
    hub = around(8, 3, 11, 0, 0.27)
    band = smooth(24, 23, r) * smooth(14, 15, r)
    m = np.maximum.reduce([solid(w, rim), band, solid(w, hub)])
    line = np.maximum.reduce([carve(rim, w, 0.8), carve(hub, w, 0.7), carve(around(16, 15.5, 8, 0.6, 0.3, 0.4), w, 0.6) * band])
    out["chak_0"] = over(black(blur(m, 1.6) * 0.9), paint(np.clip(0.4 + 0.42 * line + 0.16 * smooth(24, 34, r) - 0.3 * np.clip(m - blur(m, 0.8), 0, 1), 0, 1), m, VOID))
    out["reap_0"] = crescent(VOID, 0.5, [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 2.5, 28 - 2 * i, -1.0, fat=0.3) for i in range(8) for v in [0.1 + i * 0.26] for R in [92 + i * 2]], 795)
    return {**out, **swings("abyss", 7)}


SETS = {f"boss_{f.__name__}": f for f in (snow, desert, north, swamp, volcano, frost, wastes, abyss)}
