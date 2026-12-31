#!/usr/bin/env python3
"""ร่างกายนักกีฬา: ฐานตาข่าย MakeHuman (CC0, github.com/makehumancommunity/makehuman) + ผิว/หน้า/ผมจากรูปอ้างอิงของเจ้าของ
  python3 tools/sports/human.py <โฟลเดอร์ makehuman/makehuman/data> <โฟลเดอร์รูป>   (รัน body.py ก่อน: ใช้ wear-swim*.webp เป็นผิวตัว)
→ assets/sports/human.bin (gzip: หัว JSON + อาร์เรย์) + human-{m,f}.webp (บน = หัว 1024×512, ล่าง = ลำตัว/แขน/ขา ช่องเดียวกับ wear-*)
พิกัด = เชิงกราน (0,0,0) เมตร · แขนกาง 36° ขาตรงลง · กระดูกตรงกับ Athlete ใน sport-3d.js"""
import sys, os, json, gzip, heapq
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
D, SRC = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); OUT = os.path.join(ROOT, 'assets/sports/')
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - .055)
IP = np.interp; NV = 14742; A36 = np.arctan2(120, 164)

# ── MakeHuman ──
V0, F, G, g = [], [], [], ''
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V0.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f' and g in ('body', 'helper-l-eye', 'helper-r-eye'): F.append([int(x.split('/')[0]) - 1 for x in p[1:]])
V0 = np.array(V0); F = np.array(F); TRI = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
SK = json.load(open(D + 'rigs/default.mhskel')); WT = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
B = ['pel', 'sp', 'nk', 'hd', 'aL', 'eL', 'hL', 'aR', 'eR', 'hR', 'tL', 'kL', 'fL', 'tR', 'kR', 'fR']; IX = {k: i for i, k in enumerate(B)}
def group(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; q = n.split('.')[0]
    for a, k in (('upperarm', 'a'), ('lowerarm', 'e'), ('wrist', 'h'), ('finger', 'h'), ('metacarpal', 'h'), ('upperleg', 't'), ('lowerleg', 'k'), ('foot', 'f'), ('toe', 'f')):
        if q.startswith(a): return k + s
    if q in ('root', 'spine05') or q.startswith('pelvis'): return 'pel'
    if q.startswith(('spine', 'breast', 'clavicle', 'shoulder')): return 'sp'
    return 'nk' if q.startswith('neck') else 'hd'
W = np.zeros((len(V0), 16)); BR = np.zeros(len(V0)); FING = {}
for n, L in WT.items():
    for i, w in L:
        W[int(i), IX[group(n)]] += w
        if n.startswith('breast'): BR[int(i)] += w
        if n.startswith(('finger', 'metacarpal')): FING.setdefault(n, []).append((int(i), w))
W[14598:NV] = 0; W[14598:NV, 3] = 1; W[W.sum(1) == 0, 1] = 1; W /= W.sum(1, keepdims=True)
J = lambda v: (lambda k, e='head': v[SK['joints'][k + '____' + e]].mean(0))
def tgt(n):
    a = np.zeros((len(V0), 3))
    for l in open(D + 'targets/macrodetails/' + n + '.target'):
        if l.strip() and l[0] != '#': p = l.split(); a[int(p[0])] = [float(x) for x in p[1:4]]
    return a
NB = [set() for _ in range(NV)]
for q in F:
    for i in range(4): NB[q[i]].update((q[(i + 1) % 4], q[i - 1]))
def smooth(v, k, n):
    idx = np.where(k > .02)[0]
    for _ in range(n): m = np.array([v[list(NB[i])].mean(0) for i in idx]); v[idx] += (m - v[idx]) * k[idx][:, None]
def shape(f):
    s = 'female' if f else 'male'; v = V0 + tgt('asian-%s-young' % s); m = .5 if f else .85
    for q, k in (('maxmuscle', m), ('averagemuscle', 1 - m)): v += k * tgt('universal-%s-young-%s-averageweight' % (s, q)) + k * .8 * tgt('proportions/%s-young-%s-averageweight-idealproportions' % (s, q))
    E_ = np.array([np.mean([np.linalg.norm(v[i] - v[j]) for j in NB[i]]) if BR[i] > .3 else 9 for i in range(NV)]); v0 = v[:NV].copy()
    if f: smooth(v, np.clip(BR[:NV] * 1.6, 0, 1), 34)
    for sg in (1, -1): # ปลายอก → ผิวโค้งเรียบ (พหุนามกำลังสองจากผิวรอบๆ ไม่เกลี่ยจุดที่ถี่มากจนพับทับกัน)
        c = np.where((BR[:NV] > .3) & (v[:NV, 0] * sg > 0))[0]; t = v0[c[np.argsort(E_[c])[:12]]].mean(0); d = v0 - t; r = np.hypot(d[:, 0], d[:, 1]); q = np.abs(d[:, 2]) < 1; r1 = .34 if f else .18; Q = lambda k: np.c_[np.ones(k.sum()), d[k, 0], d[k, 1], d[k, 0] ** 2, d[k, 0] * d[k, 1], d[k, 1] ** 2]
        a = q & (r > r1) & (r < r1 * 2.2); x = np.linalg.lstsq(Q(a), v[:NV][a, 2], rcond=None)[0]; a = q & (r < r1 * 1.6); w = np.clip((r1 * 1.6 - r[a]) / (r1 * .6), 0, 1)[:, None]; w = w * w * (3 - 2 * w); v[:NV][a] = v[:NV][a] * (1 - w) + np.c_[v0[a, :2], Q(a) @ x] * w
    return v
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); K = skew(c); return np.eye(3) + K + K @ K / (1 + a @ b)
skew = lambda c: np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
def about(u, t): K = skew(u / np.linalg.norm(u)); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def fist(v, curl):
    """งอนิ้วรอบแกนข้อ (ในร่างเดิมของ MakeHuman) → ตำแหน่งใหม่"""
    j = J(v); o = v.copy()
    for s, sg in (('L', 1), ('R', -1)):
        ac = j('finger5-1.' + s) - j('finger2-1.' + s); T = {}
        for k in range(1, 6):
            M = np.eye(4)
            for b in (1, 2, 3):
                n = 'finger%d-%d.%s' % (k, b, s); p = j(n); ang = np.radians((curl[k - 1] if k == 1 else curl[1])[b - 1]) * sg
                ax = ac if k > 1 else np.cross(j('finger3-1.' + s) - j('wrist.' + s), ac) * .55 + ac * .55 * np.linalg.norm(j('finger3-1.' + s) - j('wrist.' + s))
                R = about(ax, -ang); X = np.eye(4); X[:3, :3] = R; X[:3, 3] = p - R @ p; M = M @ X; T[n] = M.copy()
        acc = np.zeros_like(v); tot = np.zeros(len(v))
        for n, M in T.items():
            for i, w in FING.get(n, []): acc[i] += w * (M[:3, :3] @ v[i] + M[:3, 3] - v[i]); tot[i] += w
        o += acc
    return o
def frames(v, f):
    j = J(v); sx, hx = (.163, .083) if f else (.183, .09); z = .1075 if f else .1045; hs = z * (1.06 if f else 1.08); M = {}
    hp = (j('upperleg01.L') + j('upperleg01.R')) / 2; nb = j('neck01'); ky = .61 / (nb[1] - hp[1])
    M['pel'] = M['sp'] = (hp, np.array([0, -.05, 0]), np.diag([z, ky, z]))
    M['nk'] = (nb, np.array([0, .56, -.012]), np.diag([z, z * 1.1, z])); M['hd'] = (np.array([0, nb[1] + 1.6, nb[2] + .1]), np.array([0, .73, 0]), np.diag([hs] * 3))
    def seg(p, q, o, u, k, z=z): return p, o, (np.outer(u, u) * k + (np.eye(3) - np.outer(u, u)) * z) @ rot(q - p, u)
    for s, sg in (('L', 1), ('R', -1)):
        a, e, w, m = (j(k + '.' + s) for k in ('upperarm01', 'lowerarm01', 'wrist', 'finger3-1')); u = np.array([sg * np.sin(A36), -np.cos(A36), 0]); P = np.array([sg * sx, .475, 0])
        M['a' + s] = seg(a, e, P, u, .28 / np.linalg.norm(e - a)); M['e' + s] = seg(e, w, P + u * .28, u, .27 / np.linalg.norm(w - e)); M['h' + s] = seg(w, m, P + u * .55, u, z * 1.1, z * 1.1)
        h, k, n = (j(q + '.' + s) for q in ('upperleg01', 'lowerleg01', 'foot')); u = np.array([0, -1., 0]); P = np.array([sg * hx, -.05, 0])
        M['t' + s] = seg(h, k, P, u, .42 / np.linalg.norm(k - h)); M['k' + s] = seg(k, n, P + u * .42, u, .41 / np.linalg.norm(n - k)); M['f' + s] = (n, P + u * .83, np.diag([z, .055 / (n[1] - v[:13380, 1].min()), z]))
    return M
def rest(v, M):
    o = np.zeros((NV, 3))
    for n, (p, q, m) in M.items(): o += W[:NV, [IX[n]]] * ((v[:NV] - p) @ m.T + q)
    return o
def normals(o):
    n = np.zeros_like(o); c = np.cross(o[TRI[:, 1]] - o[TRI[:, 0]], o[TRI[:, 2]] - o[TRI[:, 0]])
    for i in range(3): np.add.at(n, TRI[:, i], c)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

# ── ส่วนของตัว: 0 หัว 1 ลำตัว 2 แขน 3 ขา 4 มือ 5 เท้า (ต่อหน้า) ──
S_ = lambda k: W[:NV, [IX[q] for q in k]].sum(1)
PW = np.stack([S_(['hd', 'nk']), S_(['pel', 'sp']), S_(['aL', 'eL', 'aR', 'eR']), S_(['tL', 'kL', 'tR', 'kR']), S_(['hL', 'hR']), S_(['fL', 'fR'])], 1)
def local(o, sx, hx):
    """พิกัดในแกนของส่วน → (x, z, s) ต่อส่วน · แขน/ขาซ้ายกลับด้านให้เหมือนข้างขวา"""
    r = {0: (o[:, 0], o[:, 2], o[:, 1]), 1: (o[:, 0], o[:, 2], o[:, 1] - .09)}; m = np.where(V0[:NV, 0] > 0, -1, 1); x = o[:, 0] * m
    u = np.array([-np.sin(A36), -np.cos(A36)]); n = np.array([np.cos(A36), -np.sin(A36)]); dx, dy = x + sx, o[:, 1] - .475
    r[2] = r[4] = (dx * n[0] + dy * n[1], o[:, 2], -(dx * u[0] + dy * u[1])); r[3] = r[5] = (x + hx, o[:, 2], o[:, 1] + .05); return r
def fields(o, f):
    """ระยะจากระนาบตัดของแต่ละส่วน (บวก = อยู่ในส่วนนั้น) → รอยต่อตัดเรียบระดับพิกเซล ไม่หยักตามสามเหลี่ยม"""
    x, y, z = np.abs(o[:, 0]), o[:, 1], o[:, 2]; a = PW[:, 2] + PW[:, 4]; L = local(o, *((.163, .083) if f else (.183, .09))); xa, ya = (.142, .355) if f else (.16, .352)
    k = np.clip((y - ya + .02) / .03, 0, 1); A_ = (x - np.interp(y, [ya, .54], [xa, xa - .012])) * k + (a - .3) * .1 * (1 - k); A_ = np.where(a > .85, np.maximum(A_, .02), A_)
    H_ = np.minimum(y - (.535 - .35 * z), .09 - x); H_ = np.where(PW[:, 0] > .97, np.maximum(H_, .02), H_); w = L[2][2] + .545; t = L[3][2] + .79; g = -.135 - y
    return np.stack([H_, np.minimum(np.minimum(-H_, -A_), -g), np.minimum(A_, w), np.minimum(np.minimum(g, -A_), t), np.minimum(A_, -w), np.minimum(np.minimum(g, -A_), -t)], 1)
def param(o, f):
    """มุมรอบส่วน (u) เทียบขอบตัวจริงที่ระดับเดียวกัน"""
    L = local(o, *((.163, .083) if f else (.183, .09))); U = {}
    for p in range(6):
        x, z, s = L[p]; k = FD[f][:, p] > -.004; k[14598:] = False; lo, hi = s[k].min(), s[k].max(); n = 40; c = np.linspace(lo, hi, n); w = (hi - lo) / n * 1.4; E = []
        for q in c: m = k & (np.abs(s - q) < w); E.append([x[m].min(), x[m].max(), z[m].min(), z[m].max()] if m.sum() > 3 else E[-1])
        E = np.array(E)
        if p == 0: E[:, 0] = -(np.minimum(E[:, 1], .078)); E[:, 1] = -E[:, 0]
        e = [IP(s, c, E[:, i]) for i in range(4)]; cx, cz = (e[0] + e[1]) / 2, (e[2] + e[3]) / 2 if p != 0 else 0 * s
        a = np.clip((x - cx) / np.maximum((e[1] - e[0]) / 2, 1e-4), -1.3, 1.3); b = (z - cz) / np.maximum(np.where(z > cz, e[3] - cz, cz - e[2]), 1e-4); q = 1 if p == 0 else 1.1
        t = np.arctan2(np.sign(a) * np.abs(a) ** q, -np.sign(b) * np.abs(b) ** q); U[p] = (t / (2 * np.pi)) % 1
        if p == 0: U[p] = (np.arctan2(x, -z) / (2 * np.pi)) % 1
    return L, U

# ── หน้า/ผมจากรูปหัว: จุดคู่ (โมเดล หน่วย px ของ 2600/ม. กลาง (400,.71)) ↔ (รูป) ──
FM = {'m': ([(318, 425), (272, 420), (348, 433), (400, 522), (354, 545), (347, 622), (400, 621), (400, 733), (205, 425), (250, 622), (400, 250), (318, 385), (215, 520)], [(450, 518), (418, 515), (480, 527), (525, 605), (481, 612), (466, 680), (526, 681), (526, 779), (362, 525), (385, 690), (525, 360), (445, 473), (370, 610)]),
      'f': ([(320, 413), (278, 405), (353, 420), (400, 505), (358, 522), (347, 588), (400, 587), (400, 690), (212, 413), (255, 588), (400, 250), (320, 372), (220, 500)], [(437, 535), (402, 530), (467, 547), (505, 610), (467, 618), (455, 683), (505, 682), (505, 767), (360, 540), (380, 690), (505, 370), (435, 490), (367, 610)])}
SM = {'m': ([(735, 425), (780, 522), (750, 550), (735, 622), (765, 600), (733, 690), (700, 728), (480, 475), (475, 405), (500, 545), (748, 370), (600, 745), (195, 340), (500, 130), (310, 650)], [(2290, 520), (2360, 605), (2325, 628), (2292, 682), (2335, 665), (2310, 740), (2270, 770), (2065, 560), (2060, 490), (2100, 622), (2333, 480), (2200, 780), (1880, 420), (2080, 230), (1965, 690)]),
      'f': ([(733, 405), (776, 507), (745, 533), (727, 588), (757, 565), (728, 650), (700, 688), (505, 460), (500, 397), (525, 527), (738, 350), (585, 690), (285, 330), (495, 137), (360, 600)], [(2325, 535), (2377, 612), (2345, 637), (2315, 683), (2355, 668), (2332, 725), (2305, 763), (2130, 565), (2125, 505), (2145, 620), (2352, 490), (2215, 765), (1955, 470), (2130, 262), (2035, 700)])}
def tps(P, Q):
    P, Q = np.array(P, float), np.array(Q, float); n = len(P); k = lambda r: np.where(r > 0, r * r * np.log(r + 1e-9), 0); K = k(np.linalg.norm(P[:, None] - P[None], axis=2)) + np.eye(n) * 30; H = np.c_[np.ones(n), P]
    A = np.block([[K, H], [H.T, np.zeros((3, 3))]]); X = np.linalg.solve(A, np.r_[Q, np.zeros((3, 2))])
    return lambda q: k(np.linalg.norm(q[..., None, :] - P, axis=-1)) @ X[:n] + np.concatenate([np.ones(q.shape[:-1] + (1,)), q], -1) @ X[n:]
def raster(P, Z, T, w, h, A):
    out = np.zeros((h, w, A.shape[1])); zb = np.full((h, w), -1e9)
    for a, b, c in T:
        p, q, r = P[a], P[b], P[c]; x0, x1 = int(max(0, min(p[0], q[0], r[0]))), int(min(w - 1, max(p[0], q[0], r[0]) + 1)); y0, y1 = int(max(0, min(p[1], q[1], r[1]))), int(min(h - 1, max(p[1], q[1], r[1]) + 1)); d = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); u = ((X - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (Y - p[1])) / d; v = ((q[0] - p[0]) * (Y - p[1]) - (X - p[0]) * (q[1] - p[1])) / d; z = Z[a] * (1 - u - v) + Z[b] * u + Z[c] * v; s = zb[y0:y1 + 1, x0:x1 + 1]; m = (u >= -.001) & (v >= -.001) & (u + v <= 1.001) & (z > s)
        s[m] = z[m]; out[y0:y1 + 1, x0:x1 + 1][m] = (A[a] * (1 - u - v)[..., None] + A[b] * u[..., None] + A[c] * v[..., None])[m]
    return out, zb > -1e8
Y1, Y0_ = .845, .505; HW, HH = 1024, 512      # ช่วง y ของช่องหัว
def fillbg(a, m):
    """เติมพื้นหลังด้วยสีในตัวที่ใกล้สุด (พีระมิด)"""
    c, w = a * m[..., None], m.astype(float); st = []
    while min(w.shape) > 4: st.append((c, w)); h2, w2 = w.shape[0] // 2 * 2, w.shape[1] // 2 * 2; c = c[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2, 3).sum((1, 3)); w = w[:h2, :w2].reshape(h2 // 2, 2, w2 // 2, 2).sum((1, 3))
    d = np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], .2)
    for c, w in st[::-1]: up = np.repeat(np.repeat(d, 2, 0), 2, 1); up = np.pad(up, ((0, c.shape[0] - up.shape[0]), (0, c.shape[1] - up.shape[1]), (0, 0)), 'edge'); d = np.where(w[..., None] > 0, c / np.maximum(w, 1e-6)[..., None], up)
    return d
cap_top = lambda yy: (yy > .77) & (yy < .80)   # แถวผมที่เห็นชัดในรูป ใช้คุมความสว่างกระหม่อม
def facefit(o, g):
    """ดัดสัดส่วนหน้าให้ตา จมูก ปาก คาง ท้ายทอยอยู่ตรงตำแหน่งในรูป"""
    P, Q = map(lambda a: np.array(a, float), FM[g]); c = 526 if g == 'm' else 505.5; P2 = np.r_[P, np.c_[800 - P[:, 0], P[:, 1]]]; Q2 = np.r_[Q, np.c_[2 * c - Q[:, 0], Q[:, 1]]]; A, B = map(lambda a: np.array(a, float), SM[g]); K = 2600
    def back(p, P, Q): # จุดในรูป → หน่วยของโมเดล ด้วยสเกลเดียว
        a, b = P.mean(0), Q.mean(0); k = ((P - a) * (Q - b)).sum() / ((Q - b) ** 2).sum(); return (tps(P, Q)(p) - b) * k + a - p
    f = back(np.stack([400 + o[:, 0] * K, 400 - (o[:, 1] - .71) * K], 1), P2, Q2) / K; s = back(np.stack([400 + o[:, 2] * K, 400 - (o[:, 1] - .71) * K], 1), A, B) / K
    w = np.clip(o[:, 2] / .06, 0, 1); d = np.stack([f[:, 0], -(f[:, 1] * w + s[:, 1] * (1 - w)), s[:, 0]], 1).clip(-.016, .016); k = np.clip((o[:, 1] - .545) / .05, 0, 1) * np.clip(PW[:, 0], 0, 1) * (1 - .7 * np.clip((np.abs(o[:, 0]) - .068) / .01, 0, 1)); print(g, 'หน้าเลื่อนเฉลี่ย มม.', (np.abs(d[k > .5]).mean(0) * 1000).round(1)); return o + d * k[:, None]
def calm(o, f):
    """อกโค้งเรียบไม่มีปลายแหลม: กระจายจุดที่ถี่รอบปลายอกให้ห่างเท่ากัน แล้วเกลี่ย z ตามระยะจริง"""
    o = o.copy(); fr = (PW[:, 1] > .5) & (o[:, 1] > .05) & (o[:, 1] < .5) & (o[:, 2] > .02)
    for sg in (1, -1):
        c = o[fr & (o[:, 0] * sg > .035) & (o[:, 0] * sg < .115) & (o[:, 1] > .2) & (o[:, 1] < .42)]; n_ = (np.linalg.norm(c[:, None] - c[None], axis=2) < .012).sum(1); t = c[n_ >= n_.max() - 2].mean(0); # จุดแน่นสุด = ปลายอก
        src = o[fr].copy(); r = np.hypot(o[:, 0] - t[0], o[:, 1] - t[1]); w = np.clip((.085 - r) / .035, 0, 1) * fr; print('ปลายอก', t.round(3), int((w > 0).sum()))
        a = np.zeros(NV); np.add.at(a, TRI.ravel(), np.repeat(np.linalg.norm(np.cross(o[TRI[:, 1]] - o[TRI[:, 0]], o[TRI[:, 2]] - o[TRI[:, 0]]), axis=1), 3)); smooth(o, w, 120); k = np.where(w > 0)[0]
        d = o[k, :2] - o[k][np.argsort(((o[k][:, None] - o[k][None]) ** 2).sum(2).__lt__(6.4e-5).sum(1))[-6:], :2].mean(0); l = np.hypot(d[:, 0], d[:, 1]); q = l < .05; e = np.argsort(np.argsort(l[q])); l2 = l.copy(); l2[q] = .05 * np.sqrt((e + .5) / q.sum()); o[k, :2] += d * (l2 / np.maximum(l, 1e-6) - 1)[:, None] # วงซ้อนที่ถี่ → รัศมีห่างเท่ากัน
        g = np.exp(-((o[k, None, :2] - src[None, :, :2]) ** 2).sum(2) / (2 * .024 ** 2)) * a[fr]; o[k, 2] += ((g @ src[:, 2]) / g.sum(1) - o[k, 2]) * w[k]
    return o
def head(o, n, g, src):
    f = g == 'f'; im = np.asarray(Image.open(SRC + g + 'h.jpg').convert('RGB')).astype(float) / 255; q = im * 255; m = ((q.max(2) - q.min(2)) > 26) | (q.max(2) < 120); red = (im[..., 1] < im[..., 0] * .52) & (np.arange(len(im))[:, None] > 760)
    bg = Image.fromarray(((~m) * 255).astype('uint8')).copy() # พื้นหลัง = ส่วนที่ต่อกับขอบรูปเท่านั้น (ตาขาวไม่ใช่พื้นหลัง)
    for sx in range(3, im.shape[1], 30):
        for sy in (3, im.shape[0] // 3):
            if bg.getpixel((sx, sy)) == 255: ImageDraw.floodfill(bg, (sx, sy), 128)
    m = np.asarray(bg) != 128
    m &= ~red; m = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.MinFilter(5))) > 0; im = fillbg(im, m); ms = np.repeat((m * 1.)[..., None], 3, 2)
    def at(p, im=im): x, y = np.clip(p[..., 0], 0, im.shape[1] - 2), np.clip(p[..., 1], 0, im.shape[0] - 2); i, j = x.astype(int), y.astype(int); a, b = (x - i)[..., None], (y - j)[..., None]; return (im[j, i] * (1 - a) + im[j, i + 1] * a) * (1 - b) + (im[j + 1, i] * (1 - a) + im[j + 1, i + 1] * a) * b
    P, Q = FM[g]; c = 526 if not f else 505.5; P = P + [(800 - x, y) for x, y in P if x != 400]; Q = Q + [(2 * c - x, y) for x, y in Q[:len(FM[g][0])] if abs(x - c) > 4]; fr, sd = tps(P, Q), tps(*SM[g])
    t = TRI[(PW[TRI, 0].mean(1) > .3)]; u = (np.arctan2(o[:, 0], -o[:, 2]) / (2 * np.pi)) % 1; r = np.hypot(o[:, 0], o[:, 2]); X = np.stack([u * HW, (Y1 - o[:, 1]) / (Y1 - Y0_) * HH], 1); T2, E = [], [X]; ex = np.concatenate([src, n], 1)
    a = u[t]; wrap = a.max(1) - a.min(1) > .5; Xb = X.copy(); Xb[:, 0] = np.where(u < .5, X[:, 0] + HW, X[:, 0]); Xa = X.copy(); Xa[:, 0] = np.where(u > .5, X[:, 0] - HW, X[:, 0]); N = len(o)
    T2 = np.concatenate([t[~wrap], t[wrap] + N, t[wrap] + 2 * N]); buf, ok = raster(np.concatenate([X, Xb, Xa]), np.concatenate([r] * 3), T2, HW, HH, np.concatenate([ex] * 3))
    p, nn = buf[..., :3], buf[..., 3:]; nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-9
    a = at(fr(np.stack([400 + p[..., 0] * 2600, 400 - (p[..., 1] - .71) * 2600], -1))); b = at(sd(np.stack([400 + p[..., 2] * 2600, 400 - (p[..., 1] - .71) * 2600], -1)))
    w = np.clip((nn[..., 2] - .25) / .4, 0, 1) * np.clip((p[..., 2] - .02) / .05, 0, 1); w = np.asarray(Image.fromarray((w * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(9))) / 255.; w = np.where(np.abs(p[..., 0]) < .062, np.maximum(w, np.clip((p[..., 2] - .06) / .02, 0, 1)), w)[..., None]
    k = np.clip(at(fr(np.stack([400 + p[..., 0] * 2600, 400 - (p[..., 1] - .71) * 2600], -1)), ms)[..., :1] * 2 - 1, 0, 1); w = w * np.asarray(Image.fromarray((k[..., 0] * 255).astype('uint8')).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(5)))[..., None] / 255.
    c = a * w + b * (1 - w); c = np.where(ok[..., None], c, 0); c = fillbg(c, ok); yy = Y1 - (np.arange(HH) + .5) / HH * (Y1 - Y0_); ang = np.abs((np.arange(HW) + .5) / HW - .5)
    if f: c = fillbg(c, ~(np.asarray(Image.fromarray((((c.max(2) < .5) & (((yy < .672)[:, None] & (ang > .075)[None, :]) | ((yy < .645)[:, None] & (ang > .043)[None, :])) & (ang < .3)[None, :]) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9))) > 0)) # ปอยผมข้างคางในรูป
    hair = c.max(2) < .33
    lab = Image.fromarray((np.asarray(Image.fromarray((hair * 255).astype('uint8')).filter(ImageFilter.MedianFilter(5))))).copy(); ImageDraw.floodfill(lab, (512, 25), 128); ImageDraw.floodfill(lab, (4, 40), 128); cap = (np.asarray(lab) == 128) | (yy > .80)[:, None] | ((yy > .75)[:, None] & (ang > .11)[None, :]) | ((yy > .66)[:, None] & (ang > .33)[None, :]) # เส้นผม = ก้อนเดียวกับกลางหัว (คิ้ว/ตาไม่นับ)
    z = np.asarray(Image.fromarray((cap * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))) / 255.; l = lin(c); sk = np.median(l[260:300, 440:480].reshape(-1, 3), 0); base = l / sk * .5; lum = l @ [.2126, .7152, .0722]; t_ = np.clip((yy - .80) / .02, 0, 1)[:, None]; lum = lum * (1 - t_) + np.minimum(lum, np.median(lum[cap_top(yy)])) * t_; base = base * .65 + (lum / (sk @ [.2126, .7152, .0722]) * .5)[..., None] * .35; hm = np.median(lum[cap]); hh = np.repeat((lum / hm * .02)[..., None], 3, 2) * 9
    yy = Y1 - (np.arange(HH) + .5) / HH * (Y1 - Y0_); k = np.clip((yy - .535) / .05, 0, 1)[:, None, None]; base = base * k + .5 * (1 - k); e_ = np.clip(np.asarray(Image.fromarray((z * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))) / 255. * 4, 0, 1)[..., None]; base = base * (1 - e_) + np.maximum(base @ np.array([.2126, .7152, .0722]), .3)[..., None] * e_; print(g, 'hair', cap.mean().round(2), 'skin', sk.round(3), hm); return np.clip(np.where(z[..., None] > .5, hh, base), 0, 1), z, lum / hm
def bake(g, o, n, src):
    c, z, lum = head(o, n, g, src); H = np.dstack([c, 255 - 55 * z]); w = np.asarray(Image.open(SRC + 'wear-swim%s.webp' % ('' if g == 'f' else '-m')).convert('RGBA')).astype(float); s = w[..., 3] > 235; s = np.asarray(Image.fromarray((s * 255).astype('uint8')).filter(ImageFilter.MinFilter(9))) > 0
    b = fillbg(lin(w[..., :3] / 255), s); b[:, 512:] = np.stack([np.asarray((lambda m: m.resize((m.width // 16, m.height // 16), Image.BOX).resize(m.size, Image.BICUBIC))(Image.fromarray(b[:, 512:, i].astype('float32')))) for i in range(3)], 2) # แขนขา: เหลือเงากล้ามเนื้อ ไม่เอารอยเล็ก
    k = np.asarray(Image.fromarray((s * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(6))) / 255.; b = b * k[..., None] + .5 * (1 - k[..., None]); v_ = np.linspace(0, 1, s.shape[0])[:, None]; k = np.repeat(np.clip(v_ / .12, 0, 1), s.shape[1], 1); k[:, 512:] = np.clip((v_ - .05) / .12, 0, 1) * np.clip((1 - v_) / .06, 0, 1); b = b * k[..., None] + .5 * (1 - k[..., None]); a = np.concatenate([H, np.dstack([b, np.full(s.shape, 255.)])], 0)
    im = np.dstack([np.clip(srgb(a[..., :3]), 0, 1) * 255, a[..., 3]]).round().astype('uint8'); Image.fromarray(im, 'RGBA').save(OUT + 'human-%s.webp' % g, quality=88, method=6, exact=True); print(g, os.path.getsize(OUT + 'human-%s.webp' % g)); return z, lum
def hairlift(o, n, z, lum, f):
    """พองผมออกจากหนังศีรษะตามก้อนผมในรูป"""
    u = (np.arctan2(o[:, 0], -o[:, 2]) / (2 * np.pi)) % 1; i = np.clip((u * HW).astype(int), 0, HW - 1); j = np.clip(((Y1 - o[:, 1]) / (Y1 - Y0_) * HH).astype(int), 0, HH - 1); Z = np.asarray(Image.fromarray((z * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(4))) / 255.; Lb = np.asarray(Image.fromarray(np.clip(lum * 80, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))) / 80.
    k = np.where((PW[:, 0] > .5) & (np.arange(NV) < 13380), np.clip(Z[j, i] * 1.6 - .5, 0, 1), 0); k = np.where(np.abs(o[:, 0]) > (.083 if not f else .08), k * .1, k); h = (o[:, 1] - .73) / .1
    d = (.013 + .012 * np.clip(h, 0, 1)) if f else (.011 + .02 * np.clip(h + .15, 0, 1)); return o + n * (k * d * (.75 + .3 * np.clip(Lb[j, i], 0, 2)))[:, None]

# ── ดัดร่างให้เส้นรอบตัวตรงกับรูป (ชุดว่ายน้ำ หน้า + ข้าง) ──
PX = .00138; JT = {'m': [(343.9, 363.6), (243, 548), (141.3, 729.9), (381, 744), (383, 1050), (368.4, 1330)], 'f': [(341.4, 363.6), (241, 535), (144.1, 699.7), (377, 700), (373.5, 1086.4), (370, 1344.6)]} # ข้อต่อฝั่งซ้ายของรูป (px): ไหล่ ศอก มือ สะโพก เข่า ข้อเท้า
def pixels(P, g, W=None, J=None):
    """ท่าพัก (เมตร) → จุดในรูปด้านหน้า (px) · สูตรเดียวกับ sport-human.js pix()"""
    W = globals()['W'][:NV] if W is None else W; f = g == 'f'; J = np.array(J or JT[g], float); cx = 459.5 if f else 476.5; sx, hx = (.163, .083) if f else (.183, .09); x, y = P[:, 0], P[:, 1]
    a = np.array([-sx, .475]); u = np.array([-np.sin(A36), -np.cos(A36)]); M = [(a, a + u * .28, J[0], J[1]), (a + u * .28, a + u * .55, J[1], J[2]), (np.array([-hx, -.05]), np.array([-hx, -.47]), J[3], J[4]), (np.array([-hx, -.47]), np.array([-hx, -.88]), J[4], J[5])]
    out = W[:, :4].sum(1)[:, None] * np.stack([cx + x / PX, 744 - (y + .05) / PX], 1)
    for sg, ids in ((1, ((7,), (8, 9), (13,), (14, 15))), (-1, ((4,), (5, 6), (10,), (11, 12)))):
        q = np.stack([x * sg, y], 1)
        for (a, b, p, r), k in zip(M, ids):
            l = np.linalg.norm(b - a); d = (b - a) / l; e = r - p; t = (q - a) @ d / l; o = (q - a) @ np.array([-d[1], d[0]]) / PX; e1 = e / np.linalg.norm(e); z = p + np.outer(t, e) + np.outer(o, [e1[1], -e1[0]])
            if sg < 0: z[:, 0] = 2 * cx - z[:, 0]
            out += W[:, list(k)].sum(1)[:, None] * z
    return out
def edge(m):
    """จุดขอบ + ทิศออก"""
    b = np.asarray(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float); gy, gx = np.gradient(b); e = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)); y, x = np.where(e); n = -np.stack([gx[y, x], gy[y, x]], 1); return np.stack([x, y], 1).astype(float), n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def pull(q, tris, m, ok, sig, cap=34):
    """เลื่อนจุด 2 มิติให้เงาของตาข่ายทับเงาในรูป"""
    B, BN = edge(m); k = ok(B); B, BN = B[k][::2], BN[k][::2]; tot = np.zeros_like(q)
    for it in range(5):
        im = Image.new('L', m.shape[::-1]); d = ImageDraw.Draw(im); z = q + tot
        for t in tris: d.polygon([tuple(z[i]) for i in t], fill=255)
        E, EN = edge(np.asarray(im) > 0); k = ok(E); E, EN = E[k][::3], EN[k][::3]; D = np.linalg.norm(E[:, None] - B[None], axis=2) + 60 * (1 - EN @ BN.T); j = D.argmin(1); v = B[j] - E; l = np.linalg.norm(v, axis=1, keepdims=True); k = (l[:, 0] < cap) & ((EN * BN[j]).sum(1) > .5); E, v = E[k], v[k]
        print('   เงาห่างเฉลี่ย', round(float(l.mean()), 1), 'px')
        for c in range(0, len(z), 2000): w = np.exp(-((z[c:c + 2000, None] - E[None]) ** 2).sum(2) / (2 * sig * sig)); tot[c:c + 2000] += .8 * (w @ v) / (w.sum(1, keepdims=True) + .4)
    return tot
def fitbody(o, g):
    f = g == 'f'; m = np.asarray(Image.open(SRC + 'mask-swim%s.png' % ('' if f else '-m'))) > 128; T = TRI[(PW[TRI, 0].mean(1) < .5) & (TRI.max(1) < 13380)]; cx = 459.5 if f else 476.5; o = o.copy()
    q = pixels(o, g); mf = m[:, :950]; ok = lambda p: (p[:, 1] > 318) & (p[:, 1] < 1300) & (f | (p[:, 1] < 655) | (p[:, 1] > 955) | (np.abs(p[:, 0] - cx) > 175)) & ((np.abs(p[:, 0] - cx) < 290) | (p[:, 1] < 690)); d = pull(q, T, mf, ok, 16)
    d = (d + (d[MIR] * [-1, 1])) / 2; fade = np.clip((q[:, 1] - 296) / 30, 0, 1) * np.clip((1330 - q[:, 1]) / 40, 0, 1); o[:, :2] += d * fade[:, None] * [PX, -PX]
    ms = m[:, 1000:1560]; zx = (1284 if f else 1277) - 1000; q = np.stack([zx + o[:, 2] / PX, 744 - (o[:, 1] + .05) / PX], 1); t = T[PW[T, 1].mean(1) + PW[T, 3].mean(1) > .6]; ok = lambda p: (p[:, 1] > 335) & (p[:, 1] < (790 if f else 650)); d = pull(q, t, ms, ok, 18, 60)
    fade = np.clip((q[:, 1] - 325) / 30, 0, 1) * np.clip(((800 if f else 660) - q[:, 1]) / 50, 0, 1) * (1 - PW[:, 2] - PW[:, 4]).clip(0, 1); o[:, 2] += d[:, 0] * fade * PX; return o
_k = {tuple(np.round(a * 200).astype(int)): i for i, a in enumerate(V0[:NV])}; MIR = np.array([_k.get((-a, b, c), i) for i, (a, b, c) in enumerate(np.round(V0[:NV] * 200).astype(int))])

# ── มุมหน้าซ้ำที่รอยต่อส่วน/รอยตะเข็บ → จุดยอดสุดท้าย ──
R, FD = {}, {}
for g in 'mf':
    f = g == 'f'; v = shape(f); M = frames(v, f); o0 = rest(v, M); o1 = fitbody(o0, g); o = calm(facefit(o1, g), f); n = normals(o); FD[f] = fields(o, f); R[g] = dict(o=o, n=n, P=param(o, f), v=v, M=M); z, lum = bake(g, o, n, o1); R[g]['h'] = hairlift(o, n, z, lum, f)
    for k, c in (('fist', [(18, 42, 50), (78, 88, 55)]), ('relax', [(4, 8, 14), (16, 24, 16)])): R[g][k] = rest(fist(v, c), M) + o - o0
key = {}; VI, VP, VH, IDX = [], [], [], np.zeros(TRI.shape, int); um = R['m']['P'][1]; TF = FD[False][TRI]; TP = TF.mean(1).argmax(1); EX = [(t, p) for p in (1, 2, 3) for t in np.where((TF[:, :, p].max(1) > -.001) & (TP != p))[0]]; SH = np.concatenate([np.where((TP == 1) | (TP == 2) | (TP == 3))[0], np.arange(len(TRI), len(TRI) + len(EX))]); IDX = np.zeros((len(TRI) + len(EX), 3), int)
for t, (tri, p) in enumerate(list(zip(TRI, TP)) + [(TRI[t], p) for t, p in EX]):
    a = um[p][tri]; 
    wrap = a.max() - a.min() > .5; side = int(((a + .5) % 1).mean() < .5) if wrap else -1    # 1 = อยู่ฝั่ง u→1
    for c in range(3):
        k = (tri[c], p, side if wrap else 2)
        if k not in key: key[k] = len(VI); VI.append(tri[c]); VP.append(p); VH.append(k[2])
        IDX[t, c] = key[k]
VI, VP, VH = map(np.array, (VI, VP, VH)); MID = np.abs(R['m']['o'][:13380, 0]) < .003; print('crotch', [round(float(R[g]['o'][:13380][MID & (R[g]['o'][:13380, 1] < .2)][:, 1].min()) - .09, 3) for g in 'mf'], 'armpit', [round(float(R[g]['o'][:13380][(PW[:13380, 2] > .4) & (PW[:13380, 1] > .3)][:, 1].min()) - .09, 3) for g in 'mf']); print('จุด', len(VI), 'สามเหลี่ยม', len(TRI))
def pick(g):
    L, U = R[g]['P']; u = np.array([U[p][i] for i, p in zip(VI, VP)]); s = np.array([L[p][2][i] for i, p in zip(VI, VP)]); u = np.where((VH == 1) & (u < .5), 1, np.where((VH == 0) & (u > .5), 0, u)); return u, s

# ── ตาข่ายหยาบ (คนไกล/หลายคน): ยุบขอบแบบ quadric ใช้จุดยอดเดิม ──
def lod(o, target):
    q = np.zeros((NV, 4, 4)); T = [tuple(t) for t in TRI]; alive = [True] * len(T); vt = [set() for _ in range(NV)]
    for k, (a, b, c) in enumerate(T):
        n = np.cross(o[b] - o[a], o[c] - o[a]); l = np.linalg.norm(n)
        for i in (a, b, c): vt[i].add(k)
        if l < 1e-14: continue
        n = n / l; e = np.r_[n, -n @ o[a]]; K = np.outer(e, e) * l
        for i in (a, b, c): q[i] += K
    lock = np.array([len({(p, h) for p, h in s}) > 1 for s in DUP]); map_ = list(range(NV)); cnt = len(T); H = []
    def cost(a, b): e = np.r_[o[b], 1]; return float(e @ (q[a] + q[b]) @ e) + 1e-9 * float(((o[a] - o[b]) ** 2).sum())
    def push(a, b):
        if not lock[a]: heapq.heappush(H, (cost(a, b), a, b, ver[a], ver[b]))
    ver = [0] * NV; T = [list(t) for t in T]; nb = lambda a: {i for k in vt[a] for i in T[k]} - {a}
    for a in range(NV):
        for b in nb(a): push(a, b)
    while H and cnt > target:
        c, a, b, va, vb = heapq.heappop(H)
        if ver[a] != va or ver[b] != vb or not vt[a]: continue
        A, Bb = nb(a), nb(b)
        if b not in A or len(A & Bb) > 2: continue
        bad = False
        for k in vt[a]:
            if b in T[k]: continue
            p = [o[i] for i in T[k]]; r = [o[b] if i == a else o[i] for i in T[k]]; n0 = np.cross(p[1] - p[0], p[2] - p[0]); n1 = np.cross(r[1] - r[0], r[2] - r[0])
            if n0 @ n1 < .3 * np.linalg.norm(n0) * np.linalg.norm(n1): bad = True; break
        if bad: continue
        for k in list(vt[a]):
            if b in T[k]:
                alive[k] = False; cnt -= 1
                for i in T[k]: vt[i].discard(k)
            else: T[k][T[k].index(a)] = b; vt[b].add(k)
        vt[a] = set(); q[b] += q[a]; ver[b] += 1
        for i in nb(b): push(b, i); push(i, b)
    out = []; first = {}
    for i, k in enumerate(VI): first.setdefault(k, i)
    loc = {}
    for k in range(len(T)):
        if not alive[k]: continue
        for i in T[k]:
            c = [key[q] for q in ((i, TP[k], 2), (i, TP[k], 0), (i, TP[k], 1)) if q in key]
            if len(c) > 1: um_ = [abs(({0: 0, 1: 1}.get(VH[x], um[TP[k]][i])) - um[TP[k]][[j for j in T[k] if j != i][0]]) for x in c]; c = [c[int(np.argmin(um_))]]
            out.append(c[0] if c else first[i])
    return np.array(out, 'uint16')
DUP = [set() for _ in range(NV)]
for (i, p, h) in {(VI[c], VP[c], VH[c]) for c in np.unique(IDX[:len(TRI)])}: DUP[i].add((p, h))
L1 = lod(R['m']['o'], 5200); print('LOD', len(L1) // 3)

# ── เขียนไฟล์ ──
head_, blobs, off = {}, [], 0
def add(k, a, t):
    global off
    a = np.ascontiguousarray(a.astype(t)); b = a.tobytes(); head_[k] = [off, a.size, t]; b += b'\0' * (-len(b) % 4); blobs.append(b); off += len(b)
add('idx', IDX[:len(TRI)].ravel(), 'uint16'); add('wear', IDX[SH].ravel(), 'uint16'); add('lod', L1, 'uint16'); add('weld', VI, 'uint16'); add('part', VP + 8 * (V0[VI, 0] > 0), 'uint8')
o4 = np.argsort(-W[VI], 1)[:, :4]; w4 = np.take_along_axis(W[VI], o4, 1); w4 = w4 / w4.sum(1, keepdims=True); add('si', o4, 'uint8'); add('sw', (w4 * 255).round(), 'uint8')
q16 = lambda a: (a * 25000).round(); HV = np.where((R['m']['h'] != R['m']['o']).any(1)[VI] | (R['f']['h'] != R['f']['o']).any(1)[VI])[0]; add('hairv', HV, 'uint16')
for g in 'mf':
    r = R[g]; u, s = pick(g); add('p' + g, q16(r['h'][VI]), 'int16'); add('u' + g, u * 65535, 'uint16'); add('s' + g, q16(s), 'int16')
    add('c' + g, (np.clip(FD[g == 'f'][VI, VP], -.1, .1) * 1000 * 127 / 100).round(), 'int8') ; add('b' + g, q16((r['h'] - r['o'])[VI][HV]), 'int16')
    H = np.where(PW[VI, 4] > .02)[0]
    if g == 'm': add('hand', H, 'uint16')
    for k in ('fist', 'relax'): add(k + g, q16((r[k] - r['o'])[VI[H]]), 'int16')
head_['y'] = [Y1, Y0_]; j = json.dumps(head_).encode(); j += b' ' * (-len(j) % 4); raw = np.uint32(len(j)).tobytes() + j + b''.join(blobs); z = gzip.compress(raw, 9, mtime=0); open(OUT + 'human.bin', 'wb').write(z); print('human.bin', len(raw), len(z))
