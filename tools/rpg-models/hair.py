"""เส้นผมจริงของตัวฐาน: คืนแนวเส้น (n, m, 3) ในแกนหัว + รัศมี (n, m) ให้ sculpt.Strands ทำเป็นท่อเล็กๆ คลุมก้อนผม body.hair

ชาย: หวีเสยขึ้นรวบจุก ปอยข้างหน้าผาก · หญิง: หวีเสยไปมวยต่ำ ผมข้างหน้ารวบลงเปีย · ใช้เฉพาะตอนไม่สวมหมวก
"""

import body as B
import numpy as np

RADIUS = 0.00042


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def on_cap(d, lift):
    """จุดบนก้อนผมตามทิศ d จากกลางหัว ลอยจากผิว lift"""
    c = np.array((0, 0.02, 0.04))
    d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    lo, hi = np.full(d.shape[:-1], 0.04), np.full(d.shape[:-1], 0.2)
    for _ in range(16):
        r = (lo + hi) / 2
        q = c + d * r[..., None]
        out = B.hair_cap((q[..., 0], q[..., 1], q[..., 2])) > 0
        lo, hi = np.where(out, lo, r), np.where(out, r, hi)
    return c + d * (hi + lift)[..., None]


def wave(rnd, n, m, amp, cycles=2.0):
    """ความหยักของเส้นผม: ช่อเดียวกันหยักคล้ายกัน"""
    t = np.linspace(0, 1, m)[None]
    ph = rnd.uniform(0, 6.28, (n, 1))
    return amp * np.sin(t * cycles * 6.28 + ph) * np.sin(np.pi * t)


def swept(rnd, n, goal, m=16):
    """ผมหวีจากไรผมรอบหัวไปหา goal (จุดรวบ)"""
    phi = np.sort(rnd.uniform(-np.pi, np.pi, n))
    x, y, z = np.sin(phi) * 0.08, 0.021 - np.cos(phi) * 0.1, np.zeros(n)
    for _ in range(8):
        z = B.hairline(y) + 0.002
        k = np.sqrt(np.clip(1 - ((z - 0.034) / 0.103) ** 2, 0.05, 1))
        x, y = np.sin(phi) * 0.083 * k, 0.021 - np.cos(phi) * 0.105 * k
    z = z + np.abs(rnd.normal(0, 0.005, n))
    c = np.array((0, 0.02, 0.04))
    a, b = np.stack((x, y, z), -1) - c, np.array(goal) - c
    a, b = a / np.linalg.norm(a, axis=1, keepdims=True), b / np.linalg.norm(b)
    t = np.linspace(0, 1, m)[None, :, None]
    front = np.clip(0.35 - a[:, 1], 0, 1)[:, None] if goal[2] < 0.1 else 0  # มวยหลัง: ผมหน้าต้องเสยขึ้นข้ามกระหม่อมก่อน
    mid = 0.62 * a + 0.62 * b + np.array((0, -0.25, 1.5)) * front
    d = (1 - t) ** 2 * a[:, None] + 2 * t * (1 - t) * mid[:, None] + t**2 * b
    side = np.cross(a, b)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    # ช่อผม: เส้นในช่อเดียวกันเบนเข้าหากลางช่อ
    lock = np.floor((phi + 0.12 * np.sin(phi * 9)) * 11)
    shift = np.array([rnd.uniform(-1, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    puff = np.array([rnd.uniform(0, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    mid = (lock + 0.5) / 11 - phi
    u = np.linspace(0, 1, m)[None]
    d = d + side[:, None] * ((0.05 * shift[:, None] + 0.4 * mid[:, None]) * np.sin(np.pi * u) + wave(rnd, n, m, 0.008))[..., None]
    lift = 0.0004 + (0.0012 + 0.0042 * puff[:, None]) * np.sin(np.pi * u) ** 1.4 * rnd.uniform(0.25, 1, (n, 1))
    return on_cap(d, lift * clear_band(on_cap(d, 0 * lift)))


def clear_band(q):
    """0.2 ใต้ผ้าคาด → 1 นอกผ้าคาด: ผมไม่โผล่ทะลุผ้า"""
    h = np.abs(q[..., 2] - 0.052 + 0.16 * (q[..., 1] - 0.02))
    return 0.2 + 0.8 * smooth(0.014, 0.032, h)


def flyaway(rnd, paths, share, lift):
    """ลูกผมหลุดจากทรง: เลือกบางเส้นแล้วยกขึ้น/สั้นลง"""
    q = paths[rnd.random(len(paths)) < share].copy()
    n, m = q.shape[:2]
    t = np.linspace(0, 1, m)[None]
    out = q - np.array((0, 0.02, 0.04))
    out /= np.linalg.norm(out, axis=-1, keepdims=True)
    amp = rnd.uniform(0.2, 1, (n, 1)) * lift
    keep = clear_band(q)
    return q + out * (amp * np.sin(np.pi * t) * keep)[..., None] + rnd.normal(0, 0.0022, (n, 1, 3)) * (t * keep)[..., None]


def bundle(rnd, pts, n, spread, m=16, tip=0.25):
    """ปอยผม: n เส้นวิ่งตามแนว pts (จุด 3 มิติ) ปลายรวบแหลม"""
    c = np.array(B.S.curve(pts, [1] * len(pts), 8)[0])
    s = np.linspace(0, len(c) - 1, m)
    mid = np.stack([np.interp(s, np.arange(len(c)), c[:, i]) for i in range(3)], -1)
    t = np.linspace(0, 1, m)[None, :, None]
    off = rnd.normal(0, 1, (n, 1, 3))
    off /= np.maximum(np.linalg.norm(off, axis=-1, keepdims=True), 1)
    ends = rnd.uniform(0.78, 1, (n, 1))  # ปลายยาวไม่เท่ากัน
    q = mid[None] + off * spread * (1 - (1 - tip) * t)
    idx = np.linspace(0, 1, m)[None] * ends * (m - 1)
    i = np.minimum(idx.astype(int), m - 2)
    f = (idx - i)[..., None]
    r = np.arange(n)[:, None]
    return q[r, i] * (1 - f) + q[r, i + 1] * f


def coil(rnd, n, c, r, axis, turns, m=22, fuzz=0.0015):
    """มวย/จุก: เส้นม้วนรอบแกน axis (1 = หลัง, 2 = ตั้ง) บนทรงรี"""
    t = np.linspace(0, 1, m)[None]
    a = rnd.uniform(0, 6.28, (n, 1)) + t * turns * 6.28 * rnd.uniform(0.7, 1.2, (n, 1))
    h0 = rnd.uniform(-1, 1, (n, 1))
    h = np.clip(h0 + 0.35 * np.sin(t * 3.14 + rnd.uniform(0, 6.28, (n, 1))), -0.998, 0.998)
    k = np.sqrt(1 - h**2)
    q = np.stack((np.cos(a) * k, np.sin(a) * k, h), -1)
    q = q[..., [0, 2, 1]] if axis == 1 else q
    groove = 1 + 0.05 * np.sin(h * 9 + a * 1.0)
    return np.array(c) + q * np.array(r) * groove[..., None] + rnd.normal(0, fuzz, (n, 1, 3)) * np.sin(np.pi * t)[..., None]


def tuft(rnd, n, c, r, m=18):
    """จุกบนกระหม่อม: ผมพุ่งขึ้นจากที่รัดแล้วโค้งพับลงรอบๆ ปลายชี้บ้าง"""
    t = np.linspace(0, 1, m)[None]
    a = rnd.uniform(0, 6.28, (n, 1)) + t * rnd.uniform(0.3, 1.6, (n, 1))
    b = -1.35 + t * rnd.uniform(2.2, 3.4, (n, 1))  # มุมเงย: ใต้ → บน → พับลง
    k = rnd.uniform(0.82, 1.03, (n, 1)) * (1 + 0.05 * np.sin(5 * a + 2 * b))
    stray = (rnd.random((n, 1)) < 0.12) * rnd.uniform(0, 0.22, (n, 1)) * t**3
    k = k + stray
    return np.array(c) + np.stack((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)), -1) * np.array(r) * k[..., None]


def braid(rnd, per, side):
    """เปียสามปอย: เส้นผมในแต่ละปอยของ body.braid"""
    z = np.linspace(0.016, -0.081, 50)
    grow = smooth(0, 1, (0.016 - z) / 0.026)  # โคนเปียค่อยๆ ไขว้ กลืนกับผมข้างหน้า
    c = np.array(B.S.curve(B.BRAID, [1] * 4, 6)[0])[::-1]
    cx, cy = np.interp(z, c[:, 2], c[:, 0]), np.interp(z, c[:, 2], c[:, 1])
    out = []
    for k in range(3):
        t = z * 2 * np.pi / 0.034 + k * 2 * np.pi / 3
        mid = np.stack((cx - 0.003 * (1 - grow) + 0.004 * grow * np.sin(t), cy - 0.0026 * grow * np.sin(2 * t), z), -1)
        a = rnd.uniform(0, 6.28, (per, 1)) + z[None] * 60
        rad = 0.0037 * np.sqrt(rnd.uniform(0.6, 1.1, (per, 1)))
        out.append(mid[None] + np.stack((np.cos(a) * rad, np.sin(a) * rad, np.sin(a * 0.5) * 0.001), -1))
    q = np.concatenate(out)
    q[..., 0] *= side
    return q


def resample(q, m):
    s, i = np.linspace(0, q.shape[1] - 1, m), None
    i = np.minimum(s.astype(int), q.shape[1] - 2)
    f = (s - i)[None, :, None]
    return q[:, i] * (1 - f) + q[:, i + 1] * f


def strands():
    """ทุกเส้นของทรงผม → รายการ (แนวเส้น, รัศมีโคน)"""
    rnd = np.random.default_rng(7)
    out = []
    if B.SEX == "m":
        cap = swept(rnd, 5200, (0, 0.045, 0.15))
        out += [(cap, RADIUS), (flyaway(rnd, cap, 0.035, 0.006), 0.00022)]
        out.append((tuft(rnd, 1500, B.KNOT[0], B.KNOT[1]), RADIUS))
        for s, wide, low, n in ((1, 0.9, 0.012, 44), (-1, 0.93, 0.002, 58), (1, 0.8, 0.03, 12), (-1, 0.74, 0.03, 10)):  # ปอยข้างหน้าผาก พาดทับผ้าคาด
            pts = [B.on_head(s * a * wide, z, off) for a, z, off in ((0.22, 0.122, -0.006), (0.42, 0.103, 0.004), (0.66, 0.07, 0.0112), (0.86, 0.04, 0.0085), (0.97, low, 0.003))]
            out.append((bundle(rnd, pts, n, 0.0032 if n > 20 else 0.002, m=22), 0.00036))
        for s in (1, -1):  # จอนและลูกผมขมับ
            pts = [(s * 0.0745, -0.034, 0.04), (s * 0.0765, -0.033, 0.018), (s * 0.0765, -0.029, -0.014)]
            out.append((bundle(rnd, pts, 90, 0.006, tip=0.45), 0.0003))
        return out
    cap = swept(rnd, 5200, (0, 0.125, 0.0))
    out += [(cap, RADIUS), (flyaway(rnd, cap, 0.028, 0.0045), 0.00022)]
    out.append((coil(rnd, 1300, (0, 0.135, 0.0), (0.045, 0.034, 0.042), 1, 0.9), RADIUS))
    for s in (1, -1):
        out.append((resample(braid(rnd, 64, s), 50), 0.00036))
        top = [B.on_head(s * a, z, off) for a, z, off in ((0.62, 0.07, -0.002), (0.78, 0.05, 0.001), (0.9, 0.026, 0.005))] + [(s * 0.0808, -0.046, -0.003)]
        out.append((bundle(rnd, top, 170, 0.0068, tip=0.62), 0.00036))
        out.append((bundle(rnd, [(s * 0.0745, -0.053, -0.081), (s * 0.075, -0.053, -0.094), (s * 0.0745, -0.054, -0.112)], 110, 0.0052, tip=0.5), 0.00034))
        wisp = [B.on_head(s * a, z, off) for a, z, off in ((0.5, 0.07, -0.002), (0.62, 0.05, 0.001), (0.78, 0.024, 0.0025), (0.84, -0.008, 0.002))]
        out.append((bundle(rnd, wisp, 14, 0.0026), 0.00024))
    return out


def on_brow(x, z):
    """จุดบนผิวหน้า (แกนหัว) ที่ตำแหน่ง x, z มองจากด้านหน้า"""
    lo, hi = np.full_like(x, -0.12), np.full_like(x, -0.02)
    h = B.HEAD
    for _ in range(16):
        y = (lo + hi) / 2
        out = B.brow_base((np.float32(x + h.x), np.float32(y + h.y), np.float32(z + h.z))) > 0
        lo, hi = np.where(out, y, lo), np.where(out, hi, y)
    return np.stack((x, hi, z), -1)


def face_hair():
    """ขนคิ้วและขนตาเป็นเส้น"""
    rnd, out = np.random.default_rng(3), []
    pts, rad = B.S.curve(*B.brow_line(), 10)
    pts, rad = np.array(pts), np.array(rad)
    n, m = B.mf(260, 200), 7
    k = rnd.uniform(0, 0.97, n) * (len(pts) - 1)
    at = lambda v, q: np.interp(q, np.arange(len(pts)), v)
    v = rnd.uniform(-1, 1, n)
    x0, z0, w = at(pts[:, 0], k), at(pts[:, 2], k), at(rad, k)
    size = rnd.uniform(0.0055, 0.0085, n) * (0.55 + 0.45 * w / rad.max())
    lean = 1.05 - 1.0 * k / len(pts) - 0.35 * v  # หัวคิ้วตั้งขึ้น หางคิ้วนอนออก
    t = np.linspace(0, 1, m)[None]
    ang = lean[:, None] * (1 - 0.55 * t)
    q = on_brow((x0 - 0.0015)[:, None] + size[:, None] * np.cos(ang) * t, (z0 + v * w * 0.85)[:, None] + size[:, None] * np.sin(ang) * t * 0.6)
    q[..., 1] -= 0.0007 + 0.0009 * np.sin(np.pi * t)
    lash = lashes(rnd)
    for s in (1, -1):
        out += [(e * np.array((s, 1, 1)), r) for e, r in ((q, 0.00026), *lash)]
    return out


def lashes(rnd):
    n, m = B.mf(26, 40), 8
    c, sn = B.mf((0.989, 0.148), (0.982, 0.19))
    out = []
    for up, count, size in ((1, n, B.mf(0.0034, 0.0066)), (-1, n * 2 // 3, B.mf(0.0014, 0.0026))):
        u = np.linspace(-0.75, 1.0, count) + rnd.normal(0, 0.015, count)
        k = np.clip(np.abs(u), 0, 1)
        v = B.mf(0.0071, 0.0113) * (1 - k ** B.mf(2.4, 2.3)) * (1 + 0.1 * np.clip(-u, -1, 1)) if up > 0 else -B.mf(0.0058, 0.0076) * (1 - k**2)
        a, w = u * B.mf(0.0148, 0.0178), B.eye_at()[0]
        root = on_brow(w + a * c - v * sn, a * sn + v * c)
        t = np.linspace(0, 1, m)[None]
        long = (size * (0.6 + 0.4 * smooth(-0.6, 0.8, u)) * rnd.uniform(0.85, 1.1, count))[:, None]
        q = root[:, None] + np.stack((long * t * (0.1 + 0.75 * np.clip(u, -0.4, 1))[:, None], -long * (t - 0.25 * t**2) * 0.85, up * long * (0.05 * t + 0.62 * t**2)), -1)
        out.append((q, 0.00022))
    return out
