"""แผ่นเอฟเฟกต์ของบอสที่เหลือ (render_fx.py เรียกใช้): ลายสลักในวงเตือน 80 หน่วย (seal) กับวงกวาด 122 หน่วย (ring) ทางอาวุธ/กรงเล็บ/ปากต่อทิศ (maul) และของประจำตัว
สีเนื้อในตามตัวบอส แต่ทุกตัวขอบแดงเข้มไล่เข้าดำเหมือนกัน ไม่มีขอบทอง (docs/rpg-classes-plan.md หัวข้อ 8)"""

import math
from pathlib import Path

import numpy as np
import render_fx
from PIL import Image
from render_fx import BLOOD, SS, around, black, blaze, blur, carve, curl, flame, grid, half, haul, kranok, lay, noise, over, paint, pull, relic, relief, rim_of, shapes, smooth

EDGE = [(0.0, (14, 2, 5)), (0.26, (92, 6, 14))]
# สีฝุ่นไทย: ครามหม่น เขียวตั้งแช ชาด ดินเหลือง ม่วงมะปราง ขาวกะบัง (ไม่มีขาวจ้าหรือสีเรืองแสง)
RIME = [*EDGE, (0.52, (34, 60, 104)), (0.78, (92, 136, 164)), (1.0, (212, 222, 216))]
TIDE = [*EDGE, (0.5, (16, 58, 104)), (0.76, (52, 120, 146)), (1.0, (204, 220, 204))]
NAGA = [*EDGE, (0.5, (12, 74, 70)), (0.76, (64, 138, 108)), (1.0, (202, 214, 166))]
HOWL = [*EDGE, (0.5, (168, 32, 12)), (0.76, (216, 94, 26)), (1.0, (244, 194, 118))]
SAND = [*EDGE, (0.5, (146, 58, 18)), (0.76, (202, 126, 42)), (1.0, (238, 208, 146))]
GALE = [*EDGE, (0.5, (66, 36, 88)), (0.76, (124, 92, 146)), (1.0, (212, 192, 202))]
GHOUL = [*EDGE, (0.5, (20, 72, 58)), (0.76, (86, 140, 108)), (1.0, (206, 214, 172))]
VOID = [*EDGE, (0.5, (80, 14, 42)), (0.76, (146, 42, 56)), (1.0, (234, 172, 136))]
CHAD = [*EDGE, (0.5, (112, 18, 14)), (0.78, (168, 46, 28)), (1.0, (220, 136, 92))]
KABANG = [(0.0, (34, 10, 8)), (0.4, (122, 82, 62)), (0.75, (196, 170, 134)), (1.0, (234, 216, 182))]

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


def inlay(name, w, R, layers, seed, hole=0.0):
    """ดาวเพดานลงสีฝังดิน: layers จากล่างขึ้นบน = (รูปหลายเหลี่ยมหรือหน้ากาก, สี, น้ำหนัก) ทุกชิ้นนูนรับแสงซ้ายบน ขอบเป็นร่องดำแดง ผิวกะเทาะ
    <ชื่อ>_0 ร่องในดิน (ค้างหลังสีหลุด) <ชื่อ>_1 เนื้อสี · hole = เว้นกลางวงให้ตัวบอส"""
    X, _, r, _ = polar(w)
    rgb, al, seam = np.zeros((*X.shape, 3), np.float32), np.zeros_like(X), np.zeros_like(X)
    grit = noise(X.shape, (6, 6), seed) * 0.6 + noise(X.shape, (18, 18), seed + 1) * 0.4
    for form, stops, tone in layers:
        m = form if isinstance(form, np.ndarray) else solid(w, form, 0.2)
        gy, gx = np.gradient(blur(m, 1.5) * 2.4 * SS * 2)
        lit = np.clip((gx * 0.6 + gy * 0.8) * 1.1, -0.34, 0.3)
        rim = np.clip(m - blur(m, 0.75), 0, 1) * 2.0
        heat = np.clip(tone + lit + 0.2 * (grit - 0.5) - 0.62 * rim, 0.02, 1)
        rgb = rgb * (1 - m[..., None]) + paint(heat, m, stops)[..., :3] * m[..., None]
        al, seam = np.maximum(al, m), np.maximum(seam * (1 - m), rim * m)
    keep = disc(w, R) * (smooth(hole - 4, hole + 6, r) if hole else 1)
    chip = np.maximum(smooth(0.2, 0.34, noise(X.shape, (20, 20), seed + 2)), 0.25)
    bed = black(blur(al, 4) * 0.62 * keep)
    paint_ = np.dstack([rgb / np.maximum(al, 1e-3)[..., None], al * keep * chip * 0.96])
    return {f"{name}_0": over(lay(bed), lay(relief(np.clip(seam, 0, 1) * keep, None, 0.8, 1.15))), f"{name}_1": lay(over(bed, paint_))}


def hoop(w, r0, r1):
    r = polar(w)[2]
    return smooth(r0, r0 + 0.7, r) * smooth(r1, r1 - 0.7, r)


def beads(n, r, k, off=0.0):
    """ไข่ปลา: เม็ดกลมเรียงรอบวง"""
    return [[(math.cos(q) * r + k * math.cos(v), math.sin(q) * r + k * math.sin(v)) for v in np.linspace(0, math.tau, 12)] for i in range(n) for q in [(i + off) / n * math.tau]]


def lotus(stops, k=1.0):
    """ดอกกลางวง: กลีบบัวสองชั้นกับเกสร"""
    return [(around(8, 3, 25 * k, 0, 0.27, 0, 0.5), CHAD, 0.62), (around(8, 2, 19 * k, 0, 0.27), stops, 0.72), (beads(1, 0, 4.4 * k), KABANG, 0.72)]


def hem(R, stops, n=24, spin_=0.0):
    """ชายวง: กระจังใบเทศชี้ออก สลับสองสี จบพอดีขอบ R"""
    return [(around(n, R - 24, 23, spin_, 0.24, spin_ * 0.5, 0.5), CHAD, 0.6), (around(n, R - 21, 20, spin_, 0.25, spin_ * 0.5), stops, 0.7)]


def girdle(w, r, stops, n=36):
    """หน้ากระดาน: แถบสองเส้นคั่นด้วยไข่ปลา"""
    return [(hoop(w, r - 4.6, r + 4.6), KABANG, 0.6), (hoop(w, r - 3.4, r + 3.4), stops, 0.34), (beads(n, r, 1.7), KABANG, 0.82)]


def guard(a, name):
    """ร่างหินทวารบาลของบอส (spirits.py --stone): guard = องค์ใหญ่หันหน้าออกจอ warden_<ทิศ> = องค์เล็ก 5 ทิศ (3 4 5 = พลิก 1 0 7)"""
    load = lambda d: Image.open(Path(a.stones) / f"{name}_{d}_0.png").convert("RGBa")
    out = {}
    for key, d, k in [("guard_0", 2, 2), *[(f"warden_{d}", d, 1) for d in (0, 1, 2, 6, 7)]]:
        im = load(d)
        im = np.asarray(im.resize((im.width * k * SS // 2, im.height * k * SS // 2), Image.LANCZOS).convert("RGBA"), np.float32) / 255
        out[key] = im
    return out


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
    star = around(8, 6, 58, 0, 0.13), around(8, 14, 46, 0, 0.15, 0, 0.5)
    spur = [p for k in range(8) for q in [k / 8 * math.tau] for s in (1, -1) for p in [flame(math.cos(q) * 34, math.sin(q) * 34, q + 0.75 * s, 24, 0.5 * s, fat=0.22)]]
    out |= inlay("seal", w, 79, [*hem(79, RIME, 24), *girdle(w, 54, RIME), (hoop(w, 0, 49), CHAD, 0.3), (star[1], KABANG, 0.62), (spur, TIDE, 0.6), (star[0], RIME, 0.76), *lotus(RIME, 0.7)], 511)
    w = 252
    spikes = around(16, 54, 66, 0.25, 0.1, 0.12), around(16, 58, 50, 0.25, 0.12, 0.12, 0.5)
    out |= inlay("ring", w, 121, [*hem(121, TIDE, 32), (spikes[1], KABANG, 0.6), (spikes[0], RIME, 0.74), *girdle(w, 52, RIME), (around(20, 46, -17, 0, 0.26), CHAD, 0.62)], 521, 28)
    out["reap_0"] = crescent(RIME, 0.7, [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 2.2, 34 - 2.2 * i, 0, fat=0.2) for i in range(11) for v in [0.06 + i * 0.27] for R in [84 + i * 2.6]], 551)
    return {**out, **swings("snow", 10.5)}


# ---------- Golden Hera Queen: ปีกทองและแผงคอ ----------
def desert(a):
    """ทุบ: แผงคอเหราคลี่เป็นพัด มีรอยเขี้ยวกลางวง · ปีกทองกวาดฟ้า: ปีกสองข้างหมุนกวาดรอบตัว ขนปีกครูดทราย"""
    w = 176
    rays = [around(20, 24, 54, 0.12, 0.085, 0.04), around(20, 22, 44, 0.12, 0.1, 0.04, 0.5), around(20, 20, 28, 0.12, 0.13, 0.04)]
    fang = both([flame(5, -9, 1.15, 25, 0.8, fat=0.2)])
    out = inlay("seal", w, 79, [(rays[1], CHAD, 0.62), (rays[0], SAND, 0.72), (rays[2], KABANG, 0.64), *girdle(w, 21, SAND, 16), (hoop(w, 0, 17), CHAD, 0.3), (fang, KABANG, 0.84)], 531)
    w = 252
    quills = [around(26, 66, 54, 0.8, 0.12, 0.75, 0.5 * i) for i in (0, 1)] + [around(22, 42, 40, 0.8, 0.14, 0.75)]
    out |= inlay("ring", w, 121, [(quills[1], CHAD, 0.62), (quills[0], SAND, 0.72), (quills[2], KABANG, 0.62), *girdle(w, 40, SAND, 28)], 541, 28)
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


def blob(w, parts):
    """เงาทึบของท่อ (เร็วกว่า tubes เมื่อไม่ต้องแรเงา)"""
    return solid(w, [[(x + r * math.cos(v), y + r * math.sin(v)) for v in np.linspace(0, math.tau, 14)] for t in parts for x, y, r in t], 0.3)


def north(a):
    """ทุบ: รอยฝ่ามือเปรตจมลงดิน มือควันผุดขึ้นคว้า · กรยาวคว้าวิญญาณ: แขนควันแปดแขนพุ่งออกรอบตัวแล้วลากกลับ"""
    w = 176
    H = blob(w, palm(-3, 22, -math.pi / 2, 1.35, 1.5))
    flares = around(16, 50, 27, 0.9, 0.26, 0.2), around(16, 47, 19, -0.9, 0.26, -0.2, 0.5)
    out = inlay("seal", w, 79, [(flares[1], CHAD, 0.64), (flares[0], GHOUL, 0.7), *girdle(w, 45, GHOUL, 30), (hoop(w, 0, 41), CHAD, 0.24), (H, KABANG, 0.72)], 581)
    w = 252
    H = blob(w, [t for k in range(8) for q in [(k + 0.5) / 8 * math.tau] for t in palm(math.cos(q) * 74, math.sin(q) * 74, q, 1.05, 1.5)])
    out |= inlay("ring", w, 121, [(around(8, 62, 58, 0.6, 0.17, 0.1), CHAD, 0.6), (around(24, 40, 26, 0.9, 0.24, 0.3), GHOUL, 0.66), *girdle(w, 40, GHOUL, 28), (H, KABANG, 0.7)], 591, 28)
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
    s_ = scales(q0 / math.tau * 34, (r - 28) / 7.2)
    body = hoop(w, 28, 58)
    crest = around(18, 55, 24, 0.9, 0.27, 0.6)
    out = inlay("seal", w, 79, [(crest, CHAD, 0.62), (around(18, 52, 20, 0.9, 0.27, 0.6, 0.5), KABANG, 0.6), (body, NAGA, 0.3), (body * smooth(0.92, 0.78, s_), NAGA, 0.72), *girdle(w, 28, NAGA, 20), (hoop(w, 0, 24), CHAD, 0.28), *lotus(NAGA, 0.78)], 631)
    w = 252
    swell = [[curl(math.cos(q) * R, math.sin(q) * R, q + 1.5, ln, -4.0, wd) for k in range(n) for q in [(k + o) / n * math.tau]] for n, R, ln, wd, o in ((16, 84, 62, 4.4, 0), (16, 62, 50, 3.6, 0.5), (12, 44, 38, 3.0, 0))]
    out |= inlay("ring", w, 121, [*hem(121, NAGA, 36, 0.5), (swell[0], NAGA, 0.72), (swell[1], KABANG, 0.6), (swell[2], CHAD, 0.62)], 641, 28)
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
    mane_ = around(18, 44, 36, 0.9, 0.24, 0.35), around(18, 42, 27, -0.9, 0.25, -0.3, 0.5), around(14, 28, 24, 0.9, 0.26, 0.35)
    out = inlay("seal", w, 79, [(mane_[1], CHAD, 0.62), (mane_[0], HOWL, 0.72), (mane_[2], KABANG, 0.6), (hoop(w, 0, 36), CHAD, 0.26), (claws, HOWL, 0.84)], 661)
    w = 252
    rows = [(around(26, 84, 38, 1.0, 0.24, 0.35, 0.5), CHAD, 0.62), (around(26, 82, 34, 1.0, 0.25, 0.35), HOWL, 0.74), (around(22, 60, 34, -1.0, 0.24, -0.35), KABANG, 0.6), (around(18, 40, 30, 1.0, 0.25, 0.35), HOWL, 0.62)]
    out |= inlay("ring", w, 121, [*rows, *girdle(w, 40, HOWL, 28)], 671, 28)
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
    _X, _, r, q0 = polar(w)
    s = scales(q0 / math.tau * 26, (r - 22) / 9)
    body = hoop(w, 22, 60)
    tail = [flame(math.cos(q) * 16, math.sin(q) * 16, q + 0.42 * o, 40 - 8 * abs(o), 0.5 * o, fat=0.2) for k in range(4) for q in [(k + 0.5) / 4 * math.tau] for o in (-1, 1)]
    out |= inlay("seal", w, 79, [*hem(79, TIDE, 28), (body, CHAD, 0.3), (body * smooth(0.95, 0.8, s), TIDE, 0.68), (body * smooth(0.5, 0.34, s), KABANG, 0.62), *girdle(w, 58, TIDE, 40), (tail, RIME, 0.8), *lotus(TIDE, 0.8)], 701)
    w = 252
    swell = [[curl(math.cos(q) * R, math.sin(q) * R, q + 1.2, ln, 4.2, wd) for k in range(n) for q in [(k + o) / n * math.tau]] for n, R, ln, wd, o in ((18, 80, 64, 4.4, 0), (18, 60, 48, 3.4, 0.5))]
    _, _, r, q0 = polar(w)
    s = scales(q0 / math.tau * 30, (r - 34) / 8.5)
    out |= inlay("ring", w, 121, [*hem(121, TIDE, 36, -0.5), (swell[0], TIDE, 0.74), (swell[1], KABANG, 0.6), (hoop(w, 34, 60), CHAD, 0.3), (hoop(w, 34, 60) * smooth(0.95, 0.8, s), RIME, 0.62), *girdle(w, 60, TIDE, 40)], 712, 28)
    out |= surge("wave", TIDE, 20, 40, 1.4, 0.26, 0.5, 0.75)
    fin = [flame(math.cos(-v) * R, math.sin(-v) * R, -v + 1.9, 38 - 3 * i, -0.8, fat=0.24) for i in range(8) for v in [0.04 + i * 0.2] for R in [82 + i * 3]]
    out["reap_0"] = crescent(TIDE, 0.6, fin, 721)
    return {**out, **swings("frost", 8)}


# ---------- Asura Paksa: ปีกอสูร ----------
def wastes(a):
    """ทุบ: รอยกรงเล็บสองมือจิกเข้าหากัน · ปีกอสูรพัดกัลป์: ปีกใหญ่สามปีกหมุนเป็นลมหมุน พื้นถูกลมไถเป็นวน"""
    w = 176
    fan = both([p for row, (n, r0, ln) in enumerate(((7, 13, 56), (5, 10, 34))) for i in range(n) for q in [-1.05 + 2.0 * (i + 0.4 * row) / (n - 1)] for p in [flame(math.cos(q) * r0, math.sin(q) * r0, q, ln * (1 - 0.05 * i), 0.7, fat=0.13)]])
    fan = [[(x * 0.72, y * 0.72) for x, y in p] for p in fan]
    out = inlay("seal", w, 79, [*hem(79, GALE, 24, 0.6), *girdle(w, 55, GALE, 38), (hoop(w, 0, 51), CHAD, 0.26), (fan, GALE, 0.74), *lotus(GALE, 0.62)], 731)
    w = 252
    out |= inlay("ring", w, 121, [(coils(7, 56, 104, 0.9, 30, 1.0, 0.5, 4), CHAD, 0.62), (coils(7, 34, 94, 1.5, 46, 1.0, 0, 5), GALE, 0.72), (coils(7, 38, 90, 1.5, 24, 1.0, 0.06, 5), KABANG, 0.6), *girdle(w, 36, GALE, 26)], 741, 28)
    out["wing_0"] = pinion(GALE, 1.75, 13, 36, 751, 0.75, 0.24)
    for i in range(2):
        out[f"plume_{i}"] = feather(GALE, 34 - 8 * i, 760 + i)
    return {**out, **swings("wastes", 7.5)}


# ---------- Badan Asura Lord: วงจักรและบาดาล ----------
def abyss(a):
    """ทุบ: วงจักรสลักในวง จักรหมุนกรีดพื้น · บาดาลกลืนภพ: พื้นยุบเป็นวังวนดำ ดูดเข้าแล้วระเบิดออก"""
    w = 176
    teeth = around(12, 48, 31, 0.8, 0.29, 0.5), around(12, 46, 22, 0.8, 0.29, 0.5, 0.5)
    spokes = around(8, 12, 32, 0, 0.17), around(8, 40, -19, 0, 0.24, 0, 0.5)
    out = inlay("seal", w, 79, [(teeth[1], KABANG, 0.6), (teeth[0], VOID, 0.74), *girdle(w, 46, VOID, 32), (hoop(w, 0, 41), CHAD, 0.22), (spokes[1], VOID, 0.56), (spokes[0], KABANG, 0.66), *lotus(VOID, 0.6)], 771)
    w = 252
    _, _, r, q0 = polar(w)
    out |= inlay("ring", w, 121, [*hem(121, VOID, 32, 0.8), (coils(8, 98, 30, 1.3, 42, -1.0), VOID, 0.72), (coils(8, 94, 34, 1.3, 24, -1.0, 0.08), KABANG, 0.6)], 781, 28)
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


SETS = {f"boss_{f.__name__}": lambda a, f=f: {**f(a), **guard(a, f.__name__)} for f in (render_fx.badlands, snow, desert, north, swamp, volcano, frost, wastes, abyss)}
