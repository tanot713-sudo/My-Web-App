#!/usr/bin/env python3
"""ปั้นตัวนักกีฬาจากรูปอ้างอิง (หน้า/ข้าง/หลัง) → assets/sports/body-{m,f}.webp + sport-body.js
รูปต้นฉบับไม่อยู่ใน repo: ส่งโฟลเดอร์ที่มี mt mh mb ft fh fb .jpg (m/f × เสื้อยืด t, หัว h, มวย b; 2576×1449)
  python3 tools/sports/body.py <โฟลเดอร์รูป>
ทุกชิ้นเป็นท่อหน้าตัดรี: แต่ละแถว = [y, กลางx, กลางz, ขวา(+x), ซ้าย(-x), หน้า(+z), หลัง(-z), นูนกลางหน้า, กว้างของนูน] (เมตร พิกัดของข้อต่อ)
ลายถูกฉายจากรูปลงท่อ แล้วหารด้วยสีเฉลี่ย จึงย้อมสีผิว/ชุดได้ · alpha 255 = ผิว, 200 = ผ้าหรือผม"""
import sys, json, os
import numpy as np
from PIL import Image
SRC = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
S, H = .00138, .000485   # เมตรต่อพิกเซล: รูปเต็มตัว, รูปหัว
A = 1024                 # ขนาดแผ่นลาย
CELL = {'head': (0, 0, 512, 512), 'shirt': (512, 0, 512, 320), 'bare': (512, 320, 512, 320), 'arm': (0, 512, 256, 384), 'leg': (256, 512, 256, 384),
        'sleeve': (512, 640, 256, 160), 'short': (768, 640, 256, 192), 'hip': (512, 832, 512, 128), 'plain': (960, 976, 48, 32)}
PAD = 6
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)

class Im:
    def __init__(s, n):
        s.a = np.asarray(Image.open(os.path.join(SRC, n + '.jpg')).convert('RGB')).astype(float) / 255
        b = s.a * 255; s.m = ((b.max(2) - b.min(2)) > 22) | (b.max(2) < 150)
    def only(s, valid):
        """สำเนาที่พิกเซลนอก valid ถูกเติมจากสีข้างเคียง (พีระมิด) กันพื้นหลัง/ผ้าปนลาย"""
        v = valid & s.m; e = v.copy()
        for _ in range(3): e = e & np.roll(e, 1, 0) & np.roll(e, -1, 0) & np.roll(e, 1, 1) & np.roll(e, -1, 1)
        def fill(c, w):
            if min(w.shape) < 4: return np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], .5)
            hh, ww = (w.shape[0] + 1) // 2, (w.shape[1] + 1) // 2; cp = np.pad(c, ((0, hh * 2 - c.shape[0]), (0, ww * 2 - c.shape[1]), (0, 0))); wp = np.pad(w, ((0, hh * 2 - w.shape[0]), (0, ww * 2 - w.shape[1])))
            d = fill(cp.reshape(hh, 2, ww, 2, 3).sum((1, 3)), np.minimum(1e6, wp.reshape(hh, 2, ww, 2).sum((1, 3)))); up = np.repeat(np.repeat(d, 2, 0), 2, 1)[:w.shape[0], :w.shape[1]]
            k = np.clip(w, 0, 1)[..., None]; return up * (1 - k) + np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], 0) * k
        o = Im.__new__(Im); o.m = s.m; o.a = fill(s.a * e[..., None], e.astype(float)); return o
    def at(s, x, y):
        h, w = s.m.shape; x = np.clip(x, 0, w - 1.01); y = np.clip(y, 0, h - 1.01); i = x.astype(int); j = y.astype(int); f = (x - i)[..., None]; g = (y - j)[..., None]
        return (s.a[j, i] * (1 - f) + s.a[j, i + 1] * f) * (1 - g) + (s.a[j + 1, i] * (1 - f) + s.a[j + 1, i + 1] * f) * g
    def reach(s, p, d, cap=400):
        """ระยะจากจุด p ไปทางทิศ d จนพ้นตัว"""
        k = 0; miss = 0
        while k < cap:
            x, y = int(round(p[0] + d[0] * k)), int(round(p[1] + d[1] * k))
            if not (0 <= x < s.m.shape[1] and 0 <= y < s.m.shape[0]): break
            miss = 0 if s.m[y, x] else miss + 1
            if miss > 4: return k - 4
            k += 1
        return k

def sm(a, n=2):
    a = np.array(a, float)
    for _ in range(n): b = np.r_[a[:1], a, a[-1:]]; a = (b[:-2] + 2 * b[1:-1] + b[2:]) / 4
    return a
IP = lambda y, xs, ys: np.interp(y, xs, ys)

def tube(rows, nu, nv, n):
    """จุดบนผิวและทิศตั้งฉากโดยประมาณ (u รอบตัว เริ่มหลัง → +x → หน้า → -x)"""
    R = np.array(rows); v = np.linspace(0, len(R) - 1, nv); r = np.stack([np.interp(v, np.arange(len(R)), R[:, k]) for k in range(9)], 1)[:, None, :]
    t = np.linspace(0, 2 * np.pi, nu)[None, :]; c, s = np.sin(t), -np.cos(t); q = lambda w: np.sign(w) * np.abs(w) ** (2 / n)
    rx = np.where(c > 0, r[..., 3], r[..., 4]); rz = np.where(s > 0, r[..., 5], r[..., 6]); x = q(c) * rx; z = q(s) * rz
    b = np.where(s > 0, r[..., 7] * np.exp(-(x / np.maximum(r[..., 8], 1e-4)) ** 2), 0)
    nx, nz = c / np.maximum(rx, .01), s / np.maximum(rz, .01); l = np.hypot(nx, nz)
    return r[..., 0] + 0 * t, x + r[..., 1], z + r[..., 2] + b, nx / l, nz / l

def build(g):
    f = g == 'f'; t, b, h = Im(g + 't'), Im(g + 'b'), Im(g + 'h'); out = {}; atlas = np.zeros((A, A, 3)); alpha = np.full((A, A), 255.)
    CX, BX = (459.5, 2117) if f else (476.5, 2100); Y0 = 744   # y ของข้อสะโพกในรูป = -.05 ในพิกัดเชิงกราน
    ZX = 1284 if f else 1277
    skin = lin(np.median(h.a[560:620, 400:460].reshape(-1, 3), 0))
    def put(name, col, zone, mean2):
        x, y, w, hh = CELL[name]; l = lin(col); lum = lambda q: q @ np.array([.2126, .7152, .0722])
        base = l / skin * .5; g3 = np.repeat((lum(l) / lum(skin) * .5)[..., None], 3, 2)
        if name == 'head':
            q = zone < .3; q[:int(len(q) * .4)] = False; base = .5 * (base / np.median(base[q], 0)) ** .92
        else: base = base * .45 + g3 * .55; base = .5 * (base / (np.median(base[zone < .5], 0) if (zone < .5).any() else .5)) ** .7
        if name == 'head': two = l
        else: g2 = lum(l) / max(1e-4, mean2) * .5; two = np.repeat((.5 * (g2 / .5) ** .85)[..., None], 3, 2)
        o = np.where(zone[..., None] > .5, two, base); o = np.clip(o, 0, 1).reshape(hh - 2 * PAD, 2, w - 2 * PAD, 2, 3).mean((1, 3)); zone = zone.reshape(hh - 2 * PAD, 2, w - 2 * PAD, 2).mean((1, 3)); W = np.pad(o, ((PAD, PAD), (PAD, PAD), (0, 0)), 'edge'); Z = np.pad(zone, PAD, 'edge')
        atlas[y:y + hh, x:x + w] = W; alpha[y:y + hh, x:x + w] = 255 - 55 * Z
    size = lambda name: (CELL[name][2] - 2 * PAD, CELL[name][3] - 2 * PAD)
    cloth = lambda c: (c[..., 1] < c[..., 0] * .52) | (c[..., 2] > c[..., 0])
    ss = lambda v, w: np.clip(v / w / 2 + .5, 0, 1) ** 2 * (3 - 2 * np.clip(v / w / 2 + .5, 0, 1))
    skinly = lambda im: im.only(~cloth(im.a) & (im.a[..., 1] < im.a[..., 0] * .9) & (im.a.max(2) > .3)); T_, B_ = t.only(t.a.max(2) > .3), b.only((b.a.max(2) > .3) & ~((b.a[..., 1] > b.a[..., 0] * .72) & (b.a[..., 2] < b.a[..., 1] * .5))); TS, BS = skinly(t), skinly(b); redh = h.a[..., 1] < h.a[..., 0] * .42; redh[:760] = False; Hh = h.only(~redh)
    lum0 = lambda im, m: np.median((lin(im.a[m]) @ np.array([.2126, .7152, .0722])))
    red = lum0(t, cloth(t.a) & t.m & (t.a[..., 0] > .4))

    # ── ลำตัว (พิกัดกระดูกสันหลัง: เอว = 0) ──
    def trunk(im, y0, y1, n):
        rows = []
        for y in np.linspace(y0, y1, n):
            w = (im.reach((CX, y), (1, 0)) + im.reach((CX, y), (-1, 0))) / 2
            w = min(w, IP(y, [300, 318, 345, 375, 420, 470, 505, 530], [42, 62, 108, 124, 124, 118, 107, 101] if f else [46, 74, 124, 140, 141, 138, 131, 126]) if y < 530 else w)
            F = im.reach((ZX, y), (1, 0)); B = im.reach((ZX, y), (-1, 0))
            if y < 330: F = min(F, IP(y, [295, 330], [32, 52]))
            rows.append([(Y0 - y) * S - .05 - .09, 0, 0, w * S, w * S, F * S, B * S, 0, .1])
        R = np.array(rows); R[:, 3:7] = np.stack([sm(R[:, k], 2) for k in range(3, 7)], 1); return R
    def paint(name, rows, fr, bk, sides=None, n=2.0, mean=1, zf=cloth, pw=2.5):
        nu, nv = [2 * q for q in size(name)]; y, x, z, nx, nz = tube(rows, nu, nv, n); a, wa = 0, 0
        for fn, w in [(fr, ss(nz, .5) * (np.clip(nz, 0, 1) ** pw if sides else 1)), (bk, ss(-nz, .5) * (np.clip(-nz, 0, 1) ** pw if sides else 1))] + (sides(nx, nz, pw) if sides else []):
            c = fn(x, y, z); a = a + c * (w[..., None] + 1e-4); wa = wa + w[..., None] + 1e-4
        c = a / wa; put(name, c, (np.ones(c.shape[:2]) if name in ('hip', 'sleeve', 'short') else zf(c).astype(float)), mean); return c
    inset = lambda rows, k=.94: k
    def trunk_paint(name, im, rows, mean, zf=cloth):
        yy = lambda y: Y0 - (y + .14) / S
        paint(name, rows, lambda x, y, z: im.at(CX + x / S * .95, yy(y)), lambda x, y, z: im.at(BX - x / S * .95, yy(y)), n=2.35, mean=mean, pw=1.5, zf=zf)
    hem = 708 if f else 752; waist = 612 if f else 664; crotch = 850
    out['shirt'] = trunk(t, 300, hem, 26); 
    def shz(c): # ผิวโผล่เฉพาะคอเสื้อด้านหน้า
        z = cloth(c); u = np.linspace(0, 1, c.shape[1])[None, :]; v = np.linspace(0, 1, c.shape[0])[:, None]; return z | (np.abs(u - .5) > .19) & (v > .03) | (v > .3)
    trunk_paint('shirt', T_, out['shirt'], red, shz)
    out['bare'] = trunk(b, 300, waist + 6, 26); trunk_paint('bare', B_, out['bare'], red, cloth if f else (lambda c: cloth(c) & (np.arange(c.shape[0])[:, None] > c.shape[0] * .86)))
    out['hip'] = trunk(b, waist - 6, crotch, 12); hipm = lum0(b, cloth(b.a) & b.m); trunk_paint('hip', b.only(cloth(b.a)), out['hip'], hipm)
    k = np.linspace(0, 1, 12); out['hip'][:, 3:7] *= (1 - .55 * np.clip((k - .72) / .28, 0, 1) ** 2)[:, None]

    # ── แขน (รูปซ้ายมือคนดู = แขนขวาของตัวละคร, ใช้กลับด้านกับแขนซ้าย) ──
    P = [(365, 395), (247, 551), (143, 706)] if f else [(372, 395), (252, 559), (146, 726)]; L = [.28, .27]
    def axis(P, L, d):
        """ระยะตามแกน d (เมตร ลงล่าง) → จุดในรูป + ทิศตั้งฉาก"""
        i = 0 if d < L[0] else 1; p, q = np.array(P[i], float), np.array(P[i + 1], float); e = (d - (L[0] if i else 0)) / L[i]; u = (q - p) / np.hypot(*(q - p))
        k = np.clip((d - L[0] + .06) / .12, 0, 1); u0 = (np.array(P[1], float) - P[0]); u1 = (np.array(P[2], float) - P[1]); m = u0 / np.hypot(*u0) * (1 - k) + u1 / np.hypot(*u1) * k; m /= np.hypot(*m)
        return p + (q - p) * e, np.array([m[1], -m[0]])
    def limb(im, P, L, d0, d1, n, inner, cap=None, depth=None):
        rows = []
        for d in np.linspace(d0, d1, n):
            c, nn = axis(P, L, d); out_ = im(d).reach(c, -nn if nn[0] > 0 else nn, 130); inn = im(d).reach(c, nn if nn[0] > 0 else -nn, 130)
            if d < inner: inn = min(inn, out_)
            if cap: out_ = min(out_, cap(d)); inn = min(inn, cap(d))
            r = (out_ + inn) / 2; F, B = depth(d, r) if depth else (r * .97, r * .97)
            rows.append([-d, (inn - out_) / 2 * S, 0, r * S, r * S, F * S, B * S, 0, .1])
        R = np.array(rows); R[:, 1:7] = np.stack([sm(R[:, k], 3) for k in range(1, 7)], 1); return R
    def limb_paint(name, rows, im, P, L, mean=1, side=None):
        def g_(back):
            def fn(x, y, z):
                o = np.zeros(x.shape + (3,))
                for j in range(x.shape[0]):
                    d = -y[j, 0]; c, nn = axis(P, L, d); nn = nn if nn[0] > 0 else -nn; q = x[j] / S * .9; px, py = c[0] + nn[0] * q, c[1] + nn[1] * q
                    if back: px = BX + (CX - px)
                    o[j] = im(d).at(px, py)
                return o
            return fn
        zf = cloth if name in ('sleeve', 'short') else (lambda c: np.zeros(c.shape[:2]))
        if name in ('sleeve', 'short'): zf = lambda c: np.ones(c.shape[:2])
        paint(name, rows, g_(0), g_(1), side, mean=mean, zf=zf, pw=1.2)
    both = lambda d: b if d < .24 else t
    top = lambda d: IP(d, [.04, .1, .16], [45, 43, 41]) * (.88 if f else 1) if d < .16 else 400
    def dome(R, k):
        for q in R:
            d = -q[0]
            if d < .035: q[3:7] = k * (.88 if f else 1) * np.sqrt(max(.002, 1 - ((.035 - d) / (.035 - R[0][0] * -1 + .0005)) ** 2)); q[1] = 0
        R[0][3:7] = .0005; return R
    out['arm'] = dome(limb(both, P, L, -.03, .55, 34, .16, top), .062); limb_paint('arm', out['arm'], lambda d: BS if d < .24 else TS, P, L)
    top2 = lambda d: IP(d, [.04, .2], [49, 51]) * (.88 if f else 1)
    out['sleeve'] = dome(limb(lambda d: t, P, L, -.036, .165 if f else .196, 14, .16, top2), .068); limb_paint('sleeve', out['sleeve'], lambda d, q=t.only(cloth(t.a)): q, P, L, red)
    for q in (3, 4, 5, 6): out['sleeve'][:, q] = np.maximum(out['sleeve'][:, q], IP(-out['sleeve'][:, 0], -out['arm'][:, 0], out['arm'][:, q]) + .006)

    # ── ขา ──
    Q = [(397, 744), (380, 1050), (366, 1352)] if f else [(405, 744), (383, 1050), (360, 1352)]; LL = [.42, .41]
    zx = lambda d: IP(d, [0, .42, .83], [1294, 1272, 1252] if f else [1294, 1268, 1248])
    def dep(d, r):
        y = axis(Q, LL, d)[0][1]; F, B = t.reach((zx(d), y), (1, 0)), t.reach((zx(d), y), (-1, 0)); return min(F, r * 1.35), min(B, r * 1.4)
    h0 = .1 if f else .25
    out['leg'] = limb(lambda d: t, Q, LL, h0, .8, 30, 0, None, dep)
    hm = .128 if f else .285; ref = [q for q in out['leg'] if -q[0] > hm + .012][0].copy()
    for q in out['leg']:
        if -q[0] < hm + .012: q[1:7] = ref[1:7]; q[3:7] *= .97
    limb_paint('leg', out['leg'], lambda d: TS, Q, LL)
    hemd = .128 if f else .285
    def capS(d): return IP(d, [-.1, -.08, -.03, .02], [10, 45, 70, 76]) if d < .02 else 90
    def depS(d, r):
        y = axis(Q, LL, d)[0][1]; return min(t.reach((zx(d), y), (1, 0)), r * 1.15), min(t.reach((zx(d), y), (-1, 0)), r * 1.15)
    out['short'] = limb(lambda d: t, Q, LL, -.1, hemd, 14, .06, capS, depS)
    navy = lum0(t, (t.a[..., 2] > t.a[..., 0]) & t.m); limb_paint('short', out['short'], lambda d, q=t.only(t.a[..., 2] > t.a[..., 0] * 1.05): q, Q, LL, navy)

    # ── หัว + คอ (พิกัดหัว: กลางหัว = 0) ──
    HX, HY = (504, 470) if f else (526.5, 443); EL, ER = (1338, 2118) if f else (1397, 2070); top_, bot = (247, 850) if f else (193, 810)
    ys = np.linspace(top_ + 1, bot, 60); prof, back, wid = [], [], []
    for y in ys:
        e = EL - 60 if y < 700 else EL + 40
        prof.append(EL - (e - h.reach((e, y), (-1, 0), 500))); bb = h.reach((e, y), (1, 0), 500) + e - EL
        if f and y > 300: bb = min(bb, IP(y, [300, 330, 420, 480, 560, 620, 660, 720, 850], [130, 160, 178, 184, 178, 158, 118, 95, 130]))
        back.append(bb); wid.append((h.reach((HX, y), (1, 0)) + h.reach((HX, y), (-1, 0))) / 2)
    prof, back, wid = map(np.array, (prof, back, wid))
    e0, e1 = (500, 660) if f else (480, 650); w0, w1 = np.interp(e0, ys, wid), np.interp(e1, ys, wid)
    if f: w1 = 134
    wid = np.where((ys > e0) & (ys < e1), np.interp(ys, [e0, e1], [w0, w1]), wid)
    if f: wid = np.where(ys >= e1, np.minimum(wid, np.interp(ys, [660, 740, 850], [134, 114, 108])), wid)
    b0, b1 = (520, 745) if f else (490, 750); fl = np.interp(ys, [b0, (b0 + b1) / 2, b1], [np.interp(b0, ys, prof), np.interp(b0, ys, prof) + 2, np.interp(b1, ys, prof) - 4])
    inn = (ys > b0) & (ys < b1); base = np.where(inn, np.minimum(prof, fl) * .5 + fl * .5 - 14 * np.sin(np.clip((ys - b0) / (b1 - b0), 0, 1) * np.pi), prof); bump = np.where(inn, prof - base, 0)
    bw = np.interp(ys, [b0, b0 + 40, b0 + 110, b0 + 125, b0 + 160, b1], [24, 24, 40, 50, 70, 80])
    wid, back, base = sm(wid, 3), sm(back, 3), sm(base, 5); bump = np.where(inn, prof - base, 0); bump = sm(np.maximum(bump, 0), 1)
    out['head'] = np.stack([(HY - ys) * H, 0 * ys, 0 * ys, wid * H, wid * H, np.maximum(base, 6) * H, np.maximum(back, 6) * H, bump * H, bw * H], 1)
    hr = lambda y: HY - y / H; by = lambda y: (90 if not f else 97) + (hr(y) - top_) * H / S
    hairz = lambda c: np.maximum(np.clip((.36 - c.max(2)) / .1, 0, 1), np.clip((.1 - (c[..., 0] - c[..., 2])) / .05, 0, 1))
    paint('head', out['head'], lambda x, y, z: Hh.at(HX + x / H * .985, hr(y)), lambda x, y, z, q=t.only(~cloth(t.a) | (t.a.max(2) < .25)): q.at(BX - x / S * .9, by(y)),
          lambda nx, nz, p: [(lambda x, y, z: Hh.at(EL - np.clip(z / H, -1e9, 1e9) * .96, hr(y)), np.clip(nx, 0, 1) ** 4 * 1.3), (lambda x, y, z: Hh.at(ER + z / H * .96, hr(y)), np.clip(-nx, 0, 1) ** 4 * 1.3)], n=2.15, zf=hairz, pw=3)
    x, y, w, hh = CELL['plain']; atlas[y:y + hh, x:x + w] = .5
    im = np.dstack([np.clip(srgb(np.clip(atlas, 0, 1)), 0, 1) * 255, alpha]).round().astype('uint8')
    p = os.path.join(ROOT, 'assets/sports/body-%s.webp' % g); Image.fromarray(im, 'RGBA').save(p, quality=86, method=6, exact=True); print(p, os.path.getsize(p))
    return {k: [[round(float(q), 4) for q in r] for r in v] for k, v in out.items()}


# ── ชุดกีฬา (หญิง): ลำตัว/แขน/ขาทั้งท่อนวัดจากรูปชุดนั้นตรงๆ · alpha 255 = ผิว (ย้อมสีผิว), 200 = ผ้าสีจริง (แดงในรูป = สีทีม, เทาขาว = สีพื้น — แยกใน shader)
WC = {'trunk': (0, 0, 512, 512), 'arm': (512, 0, 256, 512), 'leg': (768, 0, 256, 512)}
def wear(id, hem=838, skirt=0, acap=43, gi=0, arm=None, blue=0, plain=0):
    f = not id.endswith('-m'); t = Im(id); CX, BX, Y0, ZX = (459.5, 2117, 744, 1284) if f else (476.5, 2100, 744, 1277); h = Im('fh' if f else 'mh'); skin = lin(np.median(h.a[560:620, 400:460].reshape(-1, 3), 0)); lum = lambda q: q @ np.array([.2126, .7152, .0722])
    from PIL import ImageDraw, ImageFilter
    yy, xx = np.mgrid[:t.m.shape[0], :t.m.shape[1]]; a = t.a; body = Im('fs' if f else 'ms').m; W = t.m.shape[1]
    if id[:4] not in ('boxi', 'muay'): # ผ้าขาวใกล้สีพื้นหลัง: ท่วมพื้นหลังจากขอบรูป หดเข้า 4 พิกเซล แล้วรวมกับตัวเปล่า + ด้านกลับซ้ายขวา + หน้า/หลัง (รูปวางตรงกันทุกใบ)
        g = np.abs(np.diff(a.mean(2), axis=1, prepend=0)) + np.abs(np.diff(a.mean(2), axis=0, prepend=0))
        flat = Image.fromarray(((g < .012) & (a.max(2) > .7) & (a.max(2) - a.min(2) < .035)).astype('uint8') * 255).filter(ImageFilter.MinFilter(3))
        for sx in range(4, W, 40):
            if flat.getpixel((sx, 8)) == 255: ImageDraw.floodfill(flat, (sx, 8), 128)
        for sy in range(4, 1200, 40):
            for sx in (4, 900, 1680, W - 5):
                if flat.getpixel((sx, sy)) == 255: ImageDraw.floodfill(flat, (sx, sy), 128)
        c = np.asarray(flat.point(lambda v: 255 if v == 128 else 0).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MaxFilter(9))) == 0; c &= yy < 1290
        for y in range(330, 1290):
            q = np.where(c[y, 1100:1500])[0]
            if len(q): c[y, 1100 + q[0]:1100 + q[-1]] = True
        k = np.arange(-400, 401); fr, bk = c[:, (CX + k).astype(int)], c[:, BX - k]; u = fr | bk; u = u | u[:, ::-1]; c[:, (CX + k).astype(int)] |= u; c[:, BX - k] |= u
        if arm: body = body & (np.minimum(np.abs(xx - CX), np.abs(xx - BX)) < 115)
        t.m = t.m | body | c
    Image.fromarray((t.m * 255).astype('uint8')).save(os.path.join(SRC, 'mask-' + id + '.png'))
    pony = (np.abs(xx - BX) < 75) & (yy < 372) & ((a.max(2) < .36) if f and id != 'muay-thai' else (a[..., 1] > a[..., 2] * 1.75) | (a.max(2) < .36) & (yy < 300)); F_ = t.only(~pony)
    isskin = lambda c: ((c[..., 1] - c[..., 2] > .2 * (c[..., 0] - c[..., 2])) & (c[..., 0] - c[..., 2] > .13) & (c[..., 1] > c[..., 0] * .44) & (c[..., 0] > .2)).astype(float)
    atlas = np.zeros((512, 1024, 3)); alpha = np.full((512, 1024), 200.); out = {}
    def put(name, c):
        z = 1 - isskin(c); c = c.copy()
        if blue: # ชุดที่รูปเป็นน้ำเงิน: น้ำเงิน → แดง (จะได้ย้อมสีทีม), แดงเดิม → ขาว
            hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (hi - lo > .3) & (c[..., 0] == hi); c[q] = .93; q = (z > .5) & ((hi - lo > .035) & (c[..., 2] == hi) | (hi < .3)); c[q] = np.stack([.42 + .58 * hi, lo * .4, lo * .4], -1)[q]
        if name == 'leg' and id in ('boxing-m', 'muay-thai-m'): # ลายปักข้างกางเกงมวย → ผ้าเรียบ
            n = int(len(c) * .38); o_ = c[:n]; m_ = (o_[..., 1] > o_[..., 0] * .38) | (np.abs(np.linspace(0, 1, c.shape[1])[None, :] - .75) < .07); o_[np.broadcast_to(m_, o_.shape[:2]) & (np.arange(n) < n * .93)[:, None]] = np.median(o_[int(n * .3):int(n * .7)].reshape(-1, 3), 0); z[:int(n * .93)] = 1
        if plain and name != 'arm': # ตัดแถบข้างกางเกง
            v = np.linspace(R0[name][0], R0[name][1], c.shape[0])[:, None]; hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (v > 0) & (v < 1) & (hi - lo > .1); c[q] = hi[q][:, None] * .5 + .47
        hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (hi - lo < .1); c[q] = c[q].mean(-1, keepdims=True) # ผ้าเทาขาว = เทาแท้ ผ้าแดง = แดงแท้ (ย้อมสีเข้มแล้วไม่ด่าง)
        q = (z > .5) & (hi - lo >= .1) & (c[..., 0] == hi) & (np.abs(c[..., 1] - c[..., 2]) < .35 * (hi - lo)); c[q, 1:] = lo[q][:, None]; l = lin(c); b = l / skin * .5; g3 = np.repeat((lum(l) / lum(skin) * .5)[..., None], 3, 2); b = b * .45 + g3 * .55; q = z < .5; b = .5 * (b / (np.median(b[q], 0) if q.sum() > 50 else .5)) ** .7
        x, y, w, hh = WC[name]; o = np.clip(np.where(z[..., None] > .5, l, b), 0, 1); H2, W2 = hh - 2 * PAD, w - 2 * PAD; o = o.reshape(H2, 2, W2, 2, 3).mean((1, 3)); z = z.reshape(H2, 2, W2, 2).mean((1, 3))
        atlas[y:y + hh, x:x + w] = np.pad(o, ((PAD, PAD), (PAD, PAD), (0, 0)), 'edge'); alpha[y:y + hh, x:x + w] = 255 - 55 * np.pad(z, PAD, 'edge')
    R0 = {'trunk': (-5.6, .99), 'leg': (.01, 2.25)}  # v ที่อยู่ในช่วงกางเกง (0..1)
    ss = lambda v, w: np.clip(v / w / 2 + .5, 0, 1) ** 2 * (3 - 2 * np.clip(v / w / 2 + .5, 0, 1))
    size = lambda n: [2 * (WC[n][2] - 2 * PAD), 2 * (WC[n][3] - 2 * PAD)]
    # ลำตัว
    rows = []; end = hem if (skirt or gi) else 818 if f else 852
    for y in np.linspace(300, end, 44):
        w = (t.reach((CX, y), (1, 0)) + t.reach((CX, y), (-1, 0))) / 2; cap = IP(y, [300, 318, 345, 375, 420, 470, 530, 600, 700, 800, 870], [30, 62, 110, 126, 126, 122, 112, 112, 138, 152, 178 if skirt else 160] if f else [34, 72, 124, 141, 142, 139, 131, 130, 142, 158, 166]) + (-12 if arm else 6 if gi else 0)
        w = min(w, cap); F = min(t.reach((ZX, y), (1, 0)), IP(y, [295, 330, 360, 470, 900], [32, 52, 80, 125, 125])); B = min(t.reach((ZX, y), (-1, 0)), 112); w = max(w, IP(y, [300, 320, 850], [28, 58, 96] if f else [32, 66, 104])); rows.append([(Y0 - y) * S - .14, 0, 0, w * S, w * S, max(F, IP(y, [300, 325], [18, 34])) * S, max(B, IP(y, [300, 325], [26, 40])) * S, 0, .1])
    R = np.array(rows); R[:, 3:7] = np.stack([sm(R[:, k], 3) for k in range(3, 7)], 1)
    if not (skirt or gi): k = np.linspace(0, 1, len(R)); R[:, 3:7] *= (1 - .3 * np.clip((k - .92) / .08, 0, 1) ** 2)[:, None]
    out['trunk'] = R; nu, nv = size('trunk'); y, x, z, nx, nz = tube(R, nu, nv, 2.35); py = Y0 - (y + .14) / S; w = ss(nz, .5)[..., None]
    fr = F_.at(CX + x / S * .95, py); bk = F_.at(BX - x / S * .95, py); put('trunk', fr * w + bk * (1 - w))
    # แขน ขา
    def limb(name, P, L, d0, d1, n, capf, dep=None, mid=None):
        P = [np.array(p, float) for p in P]
        def ax(d):
            i = 0 if d < L[0] else 1; e = (d - (L[0] if i else 0)) / L[i]; k = np.clip((d - L[0] + .06) / .12, 0, 1); u = (P[1] - P[0]) / np.hypot(*(P[1] - P[0])) * (1 - k) + (P[2] - P[1]) / np.hypot(*(P[2] - P[1])) * k; u /= np.hypot(*u); n_ = np.array([u[1], -u[0]]); return P[i] + (P[i + 1] - P[i]) * e, n_ if n_[0] > 0 else -n_
        rows = []
        for d in np.linspace(d0, d1, n):
            c, nn = ax(d); o = min(t.reach(c, -nn, 130), capf(d)); q = min(t.reach(c, nn, 130), capf(d))
            if mid and c[1] < (830 if f else 880): q = min(q, CX - c[0] + 2)
            if not mid and (arm or d < .17): q = min(q, o)
            r = (o + q) / 2; zf, zb = dep(c, r) if dep else (r * .97, r * .97); rows.append([-d, (q - o) / 2 * S, 0, r * S, r * S, zf * S, zb * S, 0, .1])
        R = np.array(rows); R[:, 1:7] = np.stack([sm(R[:, k], 2) for k in range(1, 7)], 1); K = .035 if not mid else -.0; r0 = np.interp(-K, R[::-1, 0], R[::-1, 3])
        for q in R:
            if -q[0] < K: q[3:7] = r0 * np.sqrt(max(0, 1 - ((K + q[0]) / (K - d0)) ** 2)); q[1] *= .3
        if mid: R[:, 3:7] *= np.interp(-R[:, 0], [-.09, .04, .08], [.9, .985, 1])[:, None] # โคนขาอยู่ใต้ชายกางเกงของลำตัว
        R[0][3:7] = .0005; out[name] = R; nu, nv = size(name); y, x, z, nx, nz = tube(R, nu, nv, 2); c = np.zeros(x.shape + (3,)); w = ss(nz, .5)
        for j in range(nv):
            a_, nn = ax(-y[j, 0]); q = x[j] / S * .92; px, py = a_[0] + nn[0] * q, a_[1] + nn[1] * q; c[j] = F_.at(px, py) * w[j][:, None] + F_.at(BX + CX - px, py) * (1 - w[j][:, None])
        put(name, c)
    limb('arm', arm or ([(365, 395), (247, 551), (143, 706)] if f else [(372, 395), (252, 559), (146, 726)]), [.28, .27], -.03, .545, 36, lambda d: IP(d, [.04, .17, .55], [acap, acap - 1, 58 if gi else 40 if f else 46]))
    zx = lambda y: IP(y, [744, 1050, 1352], [1294, 1272, 1252] if f else [1294, 1268, 1248])
    def dep(c, r): return min(t.reach((zx(c[1]), c[1]), (1, 0)), r * 1.3), min(t.reach((zx(c[1]), c[1]), (-1, 0)), r * 1.35)
    limb('leg', [(397, 744), (380, 1050), (366, 1352)] if f else [(405, 744), (383, 1050), (360, 1352)], [.42, .41], -.09, .79, 44, lambda d: IP(d, [0, .15, .42, .8], [74, 80, 66, 66] if gi else [74, 74, 52, 46]) if f or gi else IP(d, [0, .15, .29, .32, .45, .8], [80, 90, 94, 62, 56, 52]), dep, 1)
    im = np.dstack([np.clip(srgb(np.clip(atlas, 0, 1)), 0, 1) * 255, alpha]).round().astype('uint8'); p = os.path.join(ROOT, 'assets/sports/wear-%s.webp' % id); Image.fromarray(im, 'RGBA').save(p, quality=84, method=6, exact=True); print(id, os.path.getsize(p))
    return {k: [[round(float(q), 4) for q in r] for r in v] for k, v in out.items()}
J = {'boxing': {}, 'football': {}, 'basketball': {}, 'badminton': {}, 'table-tennis': {}, 'tennis': dict(skirt=1, hem=866), 'taekwondo': dict(gi=1, hem=812, acap=54), 'judo': dict(gi=1, hem=812, acap=58), 'bjj': dict(gi=1, hem=812, acap=58), 'muay-thai': {}}
ARM = [(372, 395), (281, 584), (248, 777)] # รูปชุดยูโด/บีเจเจชาย: แขนแนบตัวกว่ารูปอื่น
J.update({'boxing-m': dict(acap=50), 'muay-thai-m': dict(acap=50), 'football-m': dict(acap=52, plain=1), 'basketball-m': dict(acap=50), 'badminton-m': dict(acap=52, blue=1), 'table-tennis-m': dict(acap=52, blue=1), 'tennis-m': dict(acap=52, blue=1),
          'taekwondo-m': dict(gi=1, hem=832, acap=60), 'judo-m': dict(gi=1, hem=846, acap=62, arm=ARM), 'bjj-m': dict(gi=1, hem=816, acap=62, arm=ARM)})
def job(j): return build(j[1]) if j[0] == 'b' else wear(j[1], **J[j[1]])
from multiprocessing import Pool
with Pool(4) as pool: r = pool.map(job, [('b', 'm'), ('b', 'f')] + [('w', k) for k in J], 1)
rel = lambda C, w, h: {k: [(x + PAD) / w, (y + PAD) / h, (a - 2 * PAD) / w, (b - 2 * PAD) / h] for k, (x, y, a, b) in C.items()}
D = {'cell': rel(CELL, A, A), 'wcell': rel(WC, 1024, 512), 'm': r[0], 'f': r[1], 'wear': dict(zip(J, r[2:]))}
s = '/* สร้างโดย tools/sports/body.py — ห้ามแก้มือ · หน้าตัดของร่างกายที่วัดจากรูปอ้างอิง (เมตร) */\nexport const BODY = ' + json.dumps(D, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'sport-body.js'), 'w').write(s); print(len(s))
