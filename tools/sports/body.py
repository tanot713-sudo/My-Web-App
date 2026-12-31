#!/usr/bin/env python3
"""ชุดกีฬาจากรูปอ้างอิง (หน้า/ข้าง/หลัง) → assets/sports/wear-*.webp + sport-body.js (ร่างคนอยู่ที่ human.py)
รูปต้นฉบับไม่อยู่ใน repo: โฟลเดอร์ที่มี mh fh ms fs + <ชุด>.jpg <ชุด>-m.jpg (2576×1449)
  python3 tools/sports/body.py <โฟลเดอร์รูป> [ชุด,ชุด,…]
ทุกชิ้นเป็นท่อหน้าตัดรี: แต่ละแถว = [y, กลางx, กลางz, ขวา(+x), ซ้าย(-x), หน้า(+z), หลัง(-z), นูนกลางหน้า, กว้างของนูน] (เมตร พิกัดของข้อต่อ)
sheet() เก็บรูปหน้า|หลังทั้งตัวเป็น wear-*.webp ให้ sport-human.js ฉายลงร่าง (หารด้วยสีเฉลี่ย จึงย้อมสีผิว/ชุดได้) · put() ทำแผ่นช่องแบบท่อเฉพาะชุดว่ายน้ำ = ผิวตัวของ human.py · alpha 255 = ผิว, 200 = ผ้าหรือผม"""
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter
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

# ── ชุดกีฬา (หญิง): ลำตัว/แขน/ขาทั้งท่อนวัดจากรูปชุดนั้นตรงๆ · alpha 255 = ผิว (ย้อมสีผิว), 200 = ผ้าสีจริง (แดงในรูป = สีทีม, เทาขาว = สีพื้น — แยกใน shader)
WC = {'trunk': (0, 0, 512, 512), 'arm': (512, 0, 256, 512), 'leg': (768, 0, 256, 512)}
# เครื่องหมายการค้าในรูป → ระบายทับด้วยสีข้างเคียง (x0, y0, x1, y1)
LOGO = {'athletics-m': [(506, 408, 562, 440), (574, 820, 616, 858)], 'cycling-m': [(322, 890, 348, 922), (604, 890, 650, 922)]}
def tidy(z, small=.02):
    """ลบเกาะเล็กๆ ของผิว/ผ้าที่แยกผิด (z = 1 ผ้า) → z ใหม่, จุดที่ถูกพลิก"""
    k = 4; q = z[:z.shape[0] // k * k, :z.shape[1] // k * k].reshape(z.shape[0] // k, k, z.shape[1] // k, k).mean((1, 3)) > .5; lab = np.zeros(q.shape, int); n = 0; o = q.copy()
    for y in range(q.shape[0]):
        for x in range(q.shape[1]):
            if lab[y, x]: continue
            n += 1; st = [(y, x)]; lab[y, x] = n; pts = []
            while st:
                a, b = st.pop(); pts.append((a, b))
                for c, d in ((a + 1, b), (a - 1, b), (a, (b + 1) % q.shape[1]), (a, (b - 1) % q.shape[1])):
                    if 0 <= c < q.shape[0] and not lab[c, d] and q[c, d] == q[y, x]: lab[c, d] = n; st.append((c, d))
            if len(pts) < small * q.size:
                for a, b in pts: o[a, b] = not q[y, x]
    f = np.repeat(np.repeat(o != q, k, 0), k, 1); f = np.asarray(Image.fromarray(np.pad(f, ((0, z.shape[0] - f.shape[0]), (0, z.shape[1] - f.shape[1]))).astype('uint8') * 255).filter(ImageFilter.MaxFilter(21))) > 0
    t = np.repeat(np.repeat(o, k, 0), k, 1); t = np.pad(t, ((0, z.shape[0] - t.shape[0]), (0, z.shape[1] - t.shape[1])), 'edge'); return np.where(f, t, z).astype(float), f

# ── แผ่นชุด: ครึ่งซ้าย = ภาพด้านหน้า ครึ่งขวา = ภาพด้านหลัง (ตัดกรอบเดียวกันทุกชุด) → ฉายลงตัว 3D ตรงๆ ลายจึงต่อกันทั้งตัว
BOX = (384, 290, 1362); SW, SH = 640, 896 # ครึ่งกว้างรอบแกนตัว, บน, ล่าง (px ของรูป) → ขนาดต่อครึ่ง
def blobs(z, small):
    """พลิกเกาะที่เล็กกว่า small พิกเซล (หาเกาะบนภาพย่อ 4 เท่า)"""
    k = 4; H, W = z.shape[0] // k, z.shape[1] // k; q = z.reshape(H, k, W, k).mean((1, 3)) > .5; lab = np.zeros(q.shape, bool); o = q.copy()
    for y0, x0 in np.argwhere(q | ~q):
        if lab[y0, x0]: continue
        st = [(y0, x0)]; lab[y0, x0] = 1; pts = []; v = q[y0, x0]
        while st:
            y, x = st.pop(); pts.append((y, x))
            for a, b in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= a < H and 0 <= b < W and not lab[a, b] and q[a, b] == v: lab[a, b] = 1; st.append((a, b))
        if len(pts) * k * k < small: i = np.array(pts); o[i[:, 0], i[:, 1]] = not v
    up = lambda m: np.repeat(np.repeat(m, k, 0), k, 1); f = np.asarray(Image.fromarray((up(o != q) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9))) > 0; return np.where(f, up(o), z)
def near(v):
    """ดัชนีของจุดใน v ที่ใกล้สุดของทุกพิกเซล (jump flooding)"""
    H, W = v.shape; Y, X = np.mgrid[:H, :W]; J = np.where(v, Y, -9999), np.where(v, X, -9999); D = (J[0] - Y) ** 2. + (J[1] - X) ** 2; k = 512
    while k:
        for dy in (-k, 0, k):
            for dx in (-k, 0, k):
                if dy or dx: a, b = np.clip(Y + dy, 0, H - 1), np.clip(X + dx, 0, W - 1); j, i = J[0][a, b], J[1][a, b]; d = (j - Y) ** 2. + (i - X) ** 2; m = d < D; D = np.where(m, d, D); J = np.where(m, j, J[0]), np.where(m, i, J[1])
        k //= 2
    return J
def sheet(id, t, keep, CX, BX, isskin, f, blue, plain):
    X, T, B = BOX; ys = np.linspace(T, B - 1, SH); out = []; med = lambda z, k: np.asarray(Image.fromarray((z * 255).astype('uint8')).filter(ImageFilter.MedianFilter(k))) > 127
    inn = np.asarray(Image.fromarray((t.m * 255).astype('uint8')).filter(ImageFilter.MinFilter(21))) > 0; keep = keep & (inn | (t.a.max(2) < .7) | (t.a.max(2) - t.a.min(2) > .07)) # ริมเงาที่เป็นสีพื้นหลัง
    for cx in (CX, BX):
        dx = np.linspace(-X, X, SW); P = np.repeat((cx + dx)[None], SH, 0), np.repeat(ys[:, None], SW, 1); v = (t.m & keep)[P[1].astype(int), P[0].astype(int)]; v = np.asarray(Image.fromarray((v * 255).astype('uint8')).filter(ImageFilter.MinFilter(9))) > 0
        if cx == CX: # ขอบนอกของลำตัว/ขาแต่ละระดับ (ไม่รวมแขน) → จุดบนตัวจะไม่อ่านสีเลยไปถึงมือ
            E = []
            for yv in range(T, B, 16):
                j = min(SH - 1, int((yv - T) / (B - 1 - T) * (SH - 1))); q = []
                for sg in (-1, 1):
                    x_ = 0 if yv < 800 else 62; last = x_
                    while x_ < 230: x_ += 1; i = int(round((sg * x_ + X) / (2 * X) * (SW - 1))); last = x_ if v[j, i] else last; x_ = 999 if x_ - last > 7 and last > 40 else x_
                    q.append(last)
                E.append(float(min(q)) if yv > 470 and max(q) < 215 else 300.)
        c0 = t.at(*P); z0 = (isskin(c0) < .5) & v
        if id != 'dance': z0 = np.where((ys[:, None] > 400) & (np.abs(dx)[None] > 118), np.asarray(Image.fromarray((z0 * 255).astype('uint8')).filter(ImageFilter.MinFilter(13)).filter(ImageFilter.MaxFilter(13))) > 0, z0) # ขอบแขนในเงาที่ดูเหมือนผ้า
        N_ = near(v); c = c0[N_]; y = ys[:, None]; ax = np.abs(dx)[None]
        z = z0[N_]; hair = (y < 372) & (ax < 95) & (c.max(-1) < .3) & (id.split('-m')[0] not in ('taekwondo', 'dance', 'shooting', 'weightlifting', 'wrestling')) if f else y < 0
        z = z & ~hair & ~((y < 303) & np.ones_like(z)); z = blobs(med(z, 7), 560); z[(ys < 303)] = False
        if f: z &= ~((y < 330) & (ax < 40) & (cx == CX))
        hi, lo = c.max(-1), c.min(-1)
        if blue: q = z & (hi - lo > .3) & (c[..., 0] == hi); q2 = z & ~q & ((hi - lo > .035) & (c[..., 2] == hi) | (hi < .3) & (blue == 1)); c[q] = .93; c[q2] = np.stack([.42 + .58 * hi, lo * .4, lo * .4], -1)[q2]
        if plain: hi, lo = c.max(-1), c.min(-1); q = z & (hi - lo > .1) & (y > 868) & (y < 1040); c[q] = hi[q][:, None] * .5 + .47
        hi, lo = c.max(-1), c.min(-1); q = z & (hi - lo < .1); c[q] = c[q].mean(-1, keepdims=True); q = z & (hi - lo >= .1) & (c[..., 0] == hi) & (np.abs(c[..., 1] - c[..., 2]) < .35 * (hi - lo)); c[q, 1:] = lo[q][:, None]
        w = z.astype(float); g = np.asarray(Image.fromarray((w * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))) / 255. # ขอบผ้าเรียบ + สีผ้าไหลออกนอกขอบ (ไม่มีสีผิวติดชาย)
        e = np.asarray(Image.fromarray((z * 255).astype('uint8')).filter(ImageFilter.MinFilter(5))) > 0; c = c[near(e)] if e.any() else c; out.append(np.dstack([np.clip(c, 0, 1) * 255, 255 - 55 * g]))
    p = os.path.join(ROOT, 'assets/sports/wear-%s.webp' % id); Image.fromarray(np.concatenate(out, 1).round().astype('uint8'), 'RGBA').save(p, quality=82, method=6, exact=True); print(id, os.path.getsize(p)); return E

def wear(id, hem=838, skirt=0, acap=43, gi=0, arm=None, blue=0, plain=0):
    f = not id.endswith('-m'); t = Im(id); CX, BX, Y0, ZX = (459.5, 2117, 744, 1284) if f else (476.5, 2100, 744, 1277); h = Im('fh' if f else 'mh'); skin = lin(np.median(h.a[560:620, 400:460].reshape(-1, 3), 0)); lum = lambda q: q @ np.array([.2126, .7152, .0722])
    from PIL import ImageDraw
    yy, xx = np.mgrid[:t.m.shape[0], :t.m.shape[1]]; a = t.a; body = Im('fs' if f else 'ms').m; W = t.m.shape[1]
    mk = os.path.join(SRC, 'mask-' + id + '.png'); fast = os.environ.get('FAST') and os.path.exists(mk) # FAST=1 ใช้เงาที่หาไว้รอบก่อน
    if fast: t.m = np.asarray(Image.open(mk)) > 127
    elif id[:4] not in ('boxi', 'muay'): # ผ้าขาวใกล้สีพื้นหลัง: ท่วมพื้นหลังจากขอบรูป หดเข้า 4 พิกเซล แล้วรวมกับตัวเปล่า + ด้านกลับซ้ายขวา + หน้า/หลัง (รูปวางตรงกันทุกใบ)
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
    if not fast: Image.fromarray((t.m * 255).astype('uint8')).save(mk)
    pony = (np.abs(xx - BX) < 75) & (yy < 372) & ((a.max(2) < .36) if f and id != 'muay-thai' else (a[..., 1] > a[..., 2] * 1.75) | (a.max(2) < .36) & (yy < 300)); F_ = t.only(~pony) if id[:4] == 'swim' else t
    isskin = lambda c: ((c[..., 1] - c[..., 2] > .2 * (c[..., 0] - c[..., 2])) & (c[..., 0] - c[..., 2] > .13) & (c[..., 1] > c[..., 0] * .44) & (c[..., 0] > .2)).astype(float)
    atlas = np.zeros((512, 1024, 3)); alpha = np.full((512, 1024), 200.); out = {}
    def put(name, c, sleeve=None, X=None):
        if id[:4] != 'swim': return
        z = np.asarray(Image.fromarray(((1 - isskin(c)) * 255).astype('uint8')).filter(ImageFilter.MedianFilter(15))) / 255.; z, fx = tidy(z); c = c.copy(); n_ = len(c)
        if name == 'arm': # มีแขนเสื้อ = เหนือชายแขนเป็นผ้าทั้งวง · ไม่มี = ผิวทั้งแขน (ช่องแขนอยู่ในลายลำตัว)
            fr_ = z.mean(1); sl = np.median(fr_[int(n_ * .16):int(n_ * .26)]) > .6; k_ = np.where(fr_[int(n_ * .2):] < .5)[0]; h_ = int(n_ * .2) + (k_[0] if len(k_) else n_); w_ = z.copy()
            if sl: w_[:max(0, h_ - 14)] = 1
            else: w_[:] = 0
            fx = fx | (w_ != z); z = w_; out['sleeve'] = bool(sl)
        if name == 'trunk' and sleeve: w_ = np.where((np.abs(X) > .07) & (z < .5) & (np.arange(n_) < n_ * .6)[:, None], 1., z); fx = fx | (w_ != z); z = w_
        if name == 'leg': e_ = int(n_ * .945); c[e_:] = c[e_ - 1]; z[e_:] = z[e_ - 1]; fx[e_:] = fx[e_ - 1]  # เศษรองเท้าในรูป

        if blue: # ชุดที่รูปเป็นน้ำเงิน: น้ำเงิน → แดง (จะได้ย้อมสีทีม), แดงเดิม → ขาว
            hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (hi - lo > .3) & (c[..., 0] == hi); c[q] = .93; q = (z > .5) & ((hi - lo > .035) & (c[..., 2] == hi) | (hi < .3) & (blue == 1)); c[q] = np.stack([.42 + .58 * hi, lo * .4, lo * .4], -1)[q]
        if name == 'leg' and id in ('boxing-m', 'muay-thai-m'): # ลายปักข้างกางเกงมวย → ผ้าเรียบ
            n = int(len(c) * .38); o_ = c[:n]; m_ = (o_[..., 1] > o_[..., 0] * .38) | (np.abs(np.linspace(0, 1, c.shape[1])[None, :] - .75) < .07); o_[np.broadcast_to(m_, o_.shape[:2]) & (np.arange(n) < n * .93)[:, None]] = np.median(o_[int(n * .3):int(n * .7)].reshape(-1, 3), 0); z[:int(n * .93)] = 1
        if plain and name != 'arm': # ตัดแถบข้างกางเกง
            v = np.linspace(R0[name][0], R0[name][1], c.shape[0])[:, None]; hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (v > 0) & (v < 1) & (hi - lo > .1); c[q] = hi[q][:, None] * .5 + .47
        hi, lo = c.max(-1), c.min(-1); q = (z > .5) & (hi - lo < .1); c[q] = c[q].mean(-1, keepdims=True) # ผ้าเทาขาว = เทาแท้ ผ้าแดง = แดงแท้ (ย้อมสีเข้มแล้วไม่ด่าง)
        q = (z > .5) & (hi - lo >= .1) & (c[..., 0] == hi) & (np.abs(c[..., 1] - c[..., 2]) < .35 * (hi - lo)); c[q, 1:] = lo[q][:, None]; l = lin(c); b = l / skin * .5; g3 = np.repeat((lum(l) / lum(skin) * .5)[..., None], 3, 2); b = b * .45 + g3 * .55; q = z < .5; b = .5 * (b / (np.median(b[q], 0) if q.sum() > 50 else .5)) ** .7
        b = np.where((fx & (z < .5) & (name != 'trunk'))[..., None], .5, b); m_ = z > .5
        if (fx & m_).any() and (m_ & ~fx).any(): # เกาะผิวในผ้า → สีผ้าในแถวเดียวกัน
            for y_ in np.where((fx & m_).any(1))[0]: g_ = m_[y_] & ~fx[y_]; l[y_, fx[y_] & m_[y_]] = np.median(l[y_, g_] if g_.sum() > 20 else l[m_ & ~fx], 0)
        x, y, w, hh = WC[name]; o = np.clip(np.where(z[..., None] > .5, l, b), 0, 1); H2, W2 = hh - 2 * PAD, w - 2 * PAD; o = o.reshape(H2, 2, W2, 2, 3).mean((1, 3)); z = z.reshape(H2, 2, W2, 2).mean((1, 3)); z = np.clip((np.asarray(Image.fromarray((np.pad(z, 8, 'edge') * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(3)))[8:-8, 8:-8] / 255. - .5) * 2.5 + .5, 0, 1)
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
    e_ = np.interp(y, R[::-1, 0], R[::-1, 3]) * .9; x = np.clip(x, -e_, e_)  # ขอบตัว: ใช้สีข้างในเล็กน้อย ไม่ให้พื้นหลังปน
    fr = F_.at(CX + x / S * .95, py); bk = F_.at(BX - x / S * .95, py); ct = fr * w + bk * (1 - w), x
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
            a_, nn = ax(-y[j, 0]); rr = np.interp(y[j, 0], R[::-1, 0], R[::-1, 3]); mm = np.interp(y[j, 0], R[::-1, 0], R[::-1, 1]); q = (mm + np.clip(x[j] - mm, -.82 * rr, .82 * rr)) / S; px, py = a_[0] + nn[0] * q, a_[1] + nn[1] * q; c[j] = F_.at(px, py) * w[j][:, None] + F_.at(BX + CX - px, py) * (1 - w[j][:, None])
        put(name, c)
    limb('arm', arm or ([(365, 395), (247, 551), (143, 706)] if f else [(372, 395), (252, 559), (146, 726)]), [.28, .27], -.03, .545, 36, lambda d: IP(d, [.04, .17, .55], [acap, acap - 1, 58 if gi else 40 if f else 46]))
    put('trunk', ct[0], out.pop('sleeve', None), ct[1])
    zx = lambda y: IP(y, [744, 1050, 1352], [1294, 1272, 1252] if f else [1294, 1268, 1248])
    def dep(c, r): return min(t.reach((zx(c[1]), c[1]), (1, 0)), r * 1.3), min(t.reach((zx(c[1]), c[1]), (-1, 0)), r * 1.35)
    limb('leg', [(397, 744), (380, 1050), (366, 1352)] if f else [(405, 744), (383, 1050), (360, 1352)], [.42, .41], -.09, .79, 44, lambda d: IP(d, [0, .15, .42, .8], [74, 80, 66, 66] if gi else [74, 74, 52, 46]) if f or gi else IP(d, [0, .15, .29, .32, .45, .8], [80, 90, 94, 62, 56, 52]), dep, 1)
    im = np.dstack([np.clip(srgb(np.clip(atlas, 0, 1)), 0, 1) * 255, alpha]).round().astype('uint8')
    if id[:4] == 'swim': Image.fromarray(im, 'RGBA').save(os.path.join(SRC, 'wear-%s.webp' % id), quality=92, exact=True)
    for x0, y0, x1, y1 in LOGO.get(id, []): pony[y0:y1, x0:x1] = True # ตรา → เติมด้วยผ้าข้างเคียง
    gap = np.zeros(pony.shape, bool) # พื้นหลังระหว่างขา: ไล่จากระดับเข่าขึ้นไปเฉพาะส่วนที่ต่อกัน ผ้าขาวจึงไม่โดน
    for c_ in (CX, BX):
        c_ = int(c_); lo, hi = c_ - 60, c_ + 60; y = 1120; m = np.abs(a[y, lo:hi] - np.median(a[y, c_ - 5:c_ + 6], 0)).max(1) < .045; m &= np.abs(np.arange(120) - 60) < 45
        while y > 740 and m.any():
            g = np.convolve(m, np.ones(7), 'same') > 0; gap[y, lo:hi] = g; ref = a[y, lo:hi][m].mean(0); y -= 1; m = g & (np.abs(a[y, lo:hi] - ref).max(1) < .045)
    if os.environ.get('GAPDBG'): Image.fromarray((np.where(gap[..., None], [1, 0, 1], np.clip(a, 0, 1)) * 255).astype('uint8')[700:1130]).save(os.path.join(SRC, 'gap-%s.png' % id))
    out['edge'] = sheet(id, t, ~pony & ~gap, CX, BX, isskin, f, blue, plain) # แผ่นช่องแบบเดิมของชุดว่ายน้ำ = ผิวตัวให้ human.py
    return {k: v if k == 'edge' else [[round(float(q), 4) for q in r] for r in v] for k, v in out.items()}
J = {'boxing': {}, 'football': {}, 'basketball': {}, 'badminton': {}, 'table-tennis': {}, 'tennis': dict(skirt=1, hem=866), 'taekwondo': dict(gi=1, hem=812, acap=54), 'judo': dict(gi=1, hem=812, acap=58), 'bjj': dict(gi=1, hem=812, acap=58), 'muay-thai': {}}
ARM = [(372, 395), (281, 584), (248, 777)] # รูปชุดยูโด/บีเจเจชาย: แขนแนบตัวกว่ารูปอื่น
J.update({'swim': {}, 'swim-m': dict(acap=50), 'boxing-m': dict(acap=50), 'muay-thai-m': dict(acap=50), 'football-m': dict(acap=52, plain=1), 'basketball-m': dict(acap=50), 'badminton-m': dict(acap=52, blue=1), 'table-tennis-m': dict(acap=52, blue=1), 'tennis-m': dict(acap=52, blue=1),
          'taekwondo-m': dict(gi=1, hem=832, acap=60), 'judo-m': dict(gi=1, hem=846, acap=62, arm=ARM), 'bjj-m': dict(gi=1, hem=816, acap=62, arm=ARM)})
J.update({'dance': dict(skirt=1, hem=985), 'golf': dict(skirt=1, hem=882), 'baseball': dict(gi=1, acap=52), 'shooting': dict(gi=1, acap=56), 'weightlifting': {}, 'cycling': {}, 'gymnastics': {}, 'wrestling': {}, 'athletics': {},
          'dance-m': dict(gi=1, hem=846, acap=54), 'golf-m': dict(gi=1, hem=846, acap=54, blue=1), 'baseball-m': dict(gi=1, hem=846, acap=58, blue=1), 'shooting-m': dict(gi=1, hem=846, acap=60, blue=1), 'gymnastics-m': dict(gi=1, hem=846, acap=50, blue=1), 'weightlifting-m': dict(acap=50, blue=2), 'cycling-m': dict(acap=52, blue=2), 'wrestling-m': dict(acap=50), 'athletics-m': dict(acap=50, blue=1)}); J['swim-m']['blue'] = 1
if len(sys.argv) > 2: J = {k: J[k] for k in sys.argv[2].split(',')}  # ทำเฉพาะบางชุด (ชุดอื่นคงเดิม)
def job(k): return wear(k, **J[k])
from multiprocessing import Pool
part = len(sys.argv) > 2
with Pool(4) as pool: r = pool.map(job, list(J), 1)
OLD = json.loads(open(os.path.join(ROOT, 'sport-body.js')).read().split('BODY = ', 1)[1].rstrip().rstrip(';')) if part else None
rel = lambda C, w, h: {k: [(x + PAD) / w, (y + PAD) / h, (a - 2 * PAD) / w, (b - 2 * PAD) / h] for k, (x, y, a, b) in C.items()}
D = {'wcell': rel(WC, 1024, 512), 'box': BOX, 'wear': dict(OLD['wear'] if part else {}, **dict(zip(J, r)))}
s = '/* สร้างโดย tools/sports/body.py — ห้ามแก้มือ · หน้าตัดของร่างกายที่วัดจากรูปอ้างอิง (เมตร) */\nexport const BODY = ' + json.dumps(D, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'sport-body.js'), 'w').write(s); print(len(s))
