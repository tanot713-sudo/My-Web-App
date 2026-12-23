"""เส้นผมจริงของตัวฐาน: คืนแนวเส้น (n, m, 3) ในแกนหัว + รัศมี (n, m) ให้ sculpt.Strands ทำเป็นท่อเล็กๆ คลุมก้อนผม body.hair

หวีเสยขึ้นรวบจุก/มวยสูง · ชาย: ปอยข้างหน้าผาก · หญิง: ผมข้างหน้ารวบลงเปีย · ใช้เฉพาะตอนไม่สวมหมวก
"""

import math

import body as B
import numpy as np

RADIUS = 0.00032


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


def swept(rnd, n, goal, m=26):
    """ผมหวีจากไรผมรอบหัวไปหา goal (จุดรวบ)"""
    k = n // 6  # ส่วนหนึ่งไว้หลังหู ที่ไรผมชันจนเส้นห่าง
    phi = np.sort(np.concatenate((rnd.uniform(-np.pi, np.pi, n - k), rnd.normal(1.98, 0.09, k) * rnd.choice((-1, 1), k))))
    if B.SEX == "m":  # ไรผมขมับชันเช่นกัน เติมเส้นให้แน่น
        j = rnd.choice(n, n // 5, replace=False)
        phi[j] = rnd.normal(1.2, 0.13, len(j)) * rnd.choice((-1, 1), len(j))
        phi = np.sort(phi)
    low = B.mf(0.103, 0.111)
    zs = np.linspace(0.038 - low, 0.075, 160)[:, None]  # จุดแรกบนก้อนผมที่พ้นไรผม ไล่จากล่างขึ้นบน
    k = np.clip(1 - np.abs((zs - 0.034) / low) ** 2.25, 0, 1) ** (1 / 2.25)
    ys = 0.0155 - np.cos(phi) * 0.1015 * k
    i = np.argmax(zs >= B.hairline(ys) + 0.002, axis=0)
    r = np.arange(n)
    x, y, z = (np.sin(phi) * B.mf(0.091, 0.088) * k)[i, r], ys[i, r], zs[i, 0]
    z = np.where((y > B.mf(0.042, 0.046)) & (y < B.mf(0.062, 0.066)), z + (0.02 - z) * rnd.uniform(0, 1, n), z)  # หลังหูไรผมเกือบตั้ง โคนผมกระจายตามสูง
    z = z + np.abs(rnd.normal(0, 0.0035, n))
    if B.SEX == "m":  # ด้านหน้าและขมับโคนผมซ่อนใต้ผ้าคาด ส่วนใต้ผ้าคาดเป็นหน้าที่ของ temple()
        z = np.where(y < 0.036, np.maximum(z, B.band_mid(y) - 0.009), z)
    c = np.array((0, 0.02, 0.04))
    a, b = np.stack((x, y, z), -1) - c, np.array(goal) - c
    a, b = a / np.linalg.norm(a, axis=1, keepdims=True), b / np.linalg.norm(b)
    t = np.linspace(0, 1, m)[None, :, None]
    mid = 0.62 * a + 0.62 * b + np.array((0, 0.42, 0.04)) * (np.sin(phi) ** 2)[:, None]  # ผมข้างเสยไปข้างหลังเหนือหูก่อนขึ้นจุก
    d = (1 - t) ** 2 * a[:, None] + 2 * t * (1 - t) * mid[:, None] + t**2 * b
    side = np.cross(a, b)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 0.35)  # ใกล้แนวกลางหัวไม่เบน จึงไม่เกิดแสก
    # ช่อผม: เส้นในช่อเดียวกันเบนเข้าหากลางช่อ
    many = B.mf(17, 21)
    lock = np.floor((phi + 0.12 * np.sin(phi * 9)) * many)
    shift = np.array([rnd.uniform(-1, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    puff = np.array([rnd.uniform(0, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    mid = mid_lock = (lock + 0.5) / many - phi
    under = rnd.random(n) < 0.5  # ครึ่งหนึ่งเป็นผมชั้นล่างเรียบแนบ ปิดช่องระหว่างช่อ
    mid, mid_lock = np.where(under, 0, mid), np.where(under, 1, mid_lock)
    u = np.linspace(0, 1, m)[None]
    d = d + side[:, None] * ((B.mf(0.055, 0.035) * shift[:, None] + B.mf(0.26, 0.3) * mid[:, None]) * np.sin(np.pi * u) + wave(rnd, n, m, B.mf(0.005, 0.008)))[..., None]
    curl = np.random.default_rng(12).normal(0, B.mf(0.036, 0.03), 200)[(lock.astype(int) + 100) % 200]  # แต่ละช่อโค้งเป็นตัว S ไม่เท่ากัน
    d = d + side[:, None] * (curl[:, None] * np.sin(2 * np.pi * u))[..., None]
    lift = 0.0004 + (0.0016 + B.mf(0.0045, 0.003) * puff[:, None]) * np.sin(np.pi * u) ** B.mf(0.8, 1.0) * rnd.uniform(B.mf(0.82, 0.8), 1, (n, 1))
    lift = lift + B.mf(0.0024, 0.0017) * np.clip(1 - (2 * many * mid_lock[:, None]) ** 2, 0, 1) * np.clip(u * 6, 0, 1) * np.sqrt(1 - u) * (0.4 + 0.6 * puff[:, None])
    lift = lift * np.where(under, 0.45, 1)[:, None]
    if B.SEX == "f":  # ก่อนถึงที่รัดผมแนบลงใต้ผ้า
        lift = lift * smooth(1.0, 0.72, u)
    own = np.random.default_rng(11)  # ตัวสุ่มแยก ลำดับสุ่มของทรงผมส่วนอื่นจึงไม่ขยับ
    glow = own.uniform(0, 1, 200)[(lock.astype(int) + 100) % 200][:, None]  # แต่ละช่อรับแสงไม่เท่ากัน
    at = u - B.mf(0.13, 0.05) * shift[:, None] - B.mf(0.075, 0.02) * np.where(lock % 2, 1, -1)[:, None] + own.normal(0, B.mf(0.022, 0.05), (n, 1))  # ขอบแสงเป็นเส้นไม่เท่ากัน
    shine = (
        B.mf(0.17, 0.3)
        + B.mf(2.3, 1.7) * (0.12 + 0.88 * glow**1.3) * np.exp(-(((at - 0.44) / B.mf(0.07, 0.1)) ** 2))
        + (0.35 + 0.5 * (1 - glow)) * np.exp(-(((at - 0.2) / 0.065) ** 2))
        + 0.9 * glow * np.exp(-(((at - 0.78) / 0.08) ** 2))
    )
    return over_ear(on_cap(d, lift * clear_band(on_cap(d, 0 * lift)))), shine


def over_ear(q):
    """ผมที่ผ่านใบหูอ้อมขึ้นเหนือหู"""
    yc, zc, size = B.mf((0.0225, -0.0065, 0.0335), (0.019, -0.0118, 0.0325))
    t = np.clip(1 - ((q[..., 1] - yc) / 0.0235) ** 2, 0, None)
    top = np.where((t > 0) & (np.abs(q[..., 0]) > 0.055), zc + size * np.sqrt(t), -1)
    q[..., 2] = np.maximum(q[..., 2], top)
    return q


def clear_band(q, low=0.35):
    """0.05 ใต้ผ้าคาด → 1 นอกผ้าคาด: ผมไม่โผล่ทะลุผ้า"""
    h = np.abs(q[..., 2] - B.band_mid(q[..., 1]))
    if B.SEX == "m":  # เหนือผ้าผมพองขึ้นทันที ใต้ผ้าแนบกว่า
        return np.where(q[..., 2] > B.band_mid(q[..., 1]), 0.05 + 0.95 * smooth(0.0105, 0.019, h), 0.05 + low * smooth(0.0135, 0.035, h))
    return 0.05 + 0.95 * smooth(0.015, 0.032, h)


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


def bundle(rnd, pts, n, spread, m=16, tip=0.25, belly=0.0):
    """ปอยผม: n เส้นวิ่งตามแนว pts (จุด 3 มิติ) ปลายรวบแหลม"""
    c = np.array(B.S.curve(pts, [1] * len(pts), 8)[0])
    s = np.linspace(0, len(c) - 1, m)
    mid = np.stack([np.interp(s, np.arange(len(c)), c[:, i]) for i in range(3)], -1)
    t = np.linspace(0, 1, m)[None, :, None]
    off = rnd.normal(0, 1, (n, 1, 3))
    off /= np.maximum(np.linalg.norm(off, axis=-1, keepdims=True), 1)
    ends = rnd.uniform(0.78, 1, (n, 1))  # ปลายยาวไม่เท่ากัน
    q = mid[None] + off * spread * (1 - (1 - tip) * t - belly * np.cos(np.pi * np.clip(t * 1.4, 0, 0.5)))  # belly = โคนรัดแน่นแล้วพองกลางปอย
    idx = np.linspace(0, 1, m)[None] * ends * (m - 1)
    i = np.minimum(idx.astype(int), m - 2)
    f = (idx - i)[..., None]
    r = np.arange(n)[:, None]
    return q[r, i] * (1 - f) + q[r, i + 1] * f


def bun(rnd, n, m=26):
    """จุก/มวย: ช่อผมพุ่งจากที่รัด โค้งออกแล้วม้วนกลับลงบุ๋มกลางยอด มีลูกผมชี้บ้าง"""
    t = np.linspace(0, 1, m)[None]
    a0 = rnd.uniform(0, 6.28, (n, 1))
    lock = np.floor(a0 / 6.28 * 13)
    twist = rnd.uniform(B.mf(-0.2, 0.3), B.mf(0.9, 0.62), 13)[lock.astype(int) % 13]
    a = a0 + t * (twist + rnd.normal(0, 0.06, (n, 1)))
    b = -1.15 + t * rnd.uniform(2.4, 2.75, (n, 1))
    inlock = (a0 / 6.28 * 13 - lock) * 2 - 1
    k = 0.93 + 0.085 * np.sqrt(np.clip(1 - inlock**2, 0, 1)) - rnd.uniform(0, 0.05, (n, 1))
    k = k + (rnd.random((n, 1)) < 0.02) * rnd.uniform(0.04, 0.14, (n, 1)) * np.sin(np.pi * t)
    dip = 1 - 0.42 * np.exp(-(((np.pi / 2 - b) / 0.5) ** 2))
    q = np.stack((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b) * dip), -1) * np.array(B.knot()[1]) * k[..., None]
    return B.knot_world(q)


def braid(rnd, per, side, m=16):
    """เปีย: ปอยอ้วนซ้ายขวาสลับกัน เฉียงจากขอบบนลงมาซ้อนกันกลางเปีย ลายก้างปลาเห็นได้ทั้งด้านหน้าและด้านข้าง"""
    c = np.array(B.S.curve(B.BRAID, [1] * 4, 6)[0])[::-1]
    flat, across = np.array((0.7, -0.714, 0)), np.array((0.714, 0.7, 0))  # หน้าแบนของเปียหันเฉียงออกหน้า
    t, out = np.linspace(0, 1, m), []
    for k, z in enumerate(np.linspace(0.024, -0.075, 14)):
        g, s = 0.62 + 0.38 * smooth(-0.085, 0.015, z), 1 - 2 * (k % 2)
        zs = z + 0.0105 - 0.0235 * t
        mid = np.stack((np.interp(zs, c[:, 2], c[:, 0]), np.interp(zs, c[:, 2], c[:, 1]), zs), -1)
        mid += (s * g * 0.0078 * np.cos(np.pi * (0.86 * t - 0.2)))[:, None] * across
        a = rnd.uniform(0, 2 * np.pi, (per, 1, 1))
        rad = 0.0072 * g * np.sqrt(rnd.uniform(0.72, 1, (per, 1, 1))) * np.sin(np.pi * (0.1 + 0.8 * t))[None, :, None] ** 0.7
        tilt = across * 0.93 + np.array((0, 0, 0.36 * s))
        out.append(mid[None] + rad * (np.cos(a) * 0.86 * tilt + np.sin(a) * flat))
    q = np.concatenate(out)
    q[..., 0] *= side
    return q


def on_side(fn, y, z):
    """x ของผิว fn (แกนโลก) ที่ตำแหน่ง y, z มองจากด้านข้าง"""
    lo, hi, h = np.full_like(y, 0.03), np.full_like(y, 0.12), B.HEAD
    for _ in range(16):
        x = (lo + hi) / 2
        out = fn((np.float32(x + h.x), np.float32(y + h.y), np.float32(z + h.z))) > 0
        lo, hi = np.where(out, lo, x), np.where(out, x, hi)
    return hi


def cap_at(P):
    return B.hair_cap([p - c for p, c in zip(P, B.HEAD)])


def nape_at(a, z, off):
    """จุดนอกสุดของผม/คอชายที่ความสูง z มุม a จากข้างหลัง ลอยจากผิว off"""
    r = np.linspace(0.03, 0.14, 221)
    q = np.float32(r * math.sin(a)), np.float32(0.02 + r * math.cos(a)), np.full(221, z, np.float32)
    P = [c + h for c, h in zip(q, B.HEAD)]
    solid = np.minimum(np.minimum(B.skull(P), B.skin(P)), B.hair_cap(q)) < 0
    k = r[np.nonzero(solid)[0].max()] + off
    return k * math.sin(a), 0.02 + k * math.cos(a), z


def temple(rnd, n=11000, m=26, locks=30, ahead=0.0024):
    """ผมขมับชาย: ขึ้นจากไรผม เสยเป็นช่อโค้งไปข้างหลังเหนือใบหู แล้วลอดใต้ผ้าคาด (ฝั่ง +x)"""
    line = np.array(((-0.0465, 0.068), (-0.0425, 0.058), (-0.0392, 0.05), (-0.04, 0.042), (-0.0365, 0.032), (-0.028, 0.0268), (-0.0215, 0.022), (-0.0175, 0.014), (-0.0165, 0.007)))
    k = np.linspace(0, 1, len(line))
    s = np.sort(rnd.uniform(0, 1, n))
    wavy = s * locks + 0.18 * np.sin(s * 47)
    lock = np.clip(np.floor(wavy), 0, locks - 1)
    v = np.clip((wavy - lock - 0.5) * 2, -1, 1)
    point = np.abs(v)  # กลางช่อยาวล้ำไรผมกว่าขอบช่อ ไรผมจึงเป็นปลายแหลมไม่เท่ากัน
    under = rnd.uniform(0, 1, n) < 0.5  # ชั้นล่างเรียบแนบ ปิดช่องระหว่างช่อ
    v = np.where(under, 0, v)
    puff, bend = rnd.uniform(0.45, 1, locks)[lock.astype(int)], rnd.uniform(-1, 1, locks)[lock.astype(int)]
    t = np.linspace(0, 1, m)[None]
    pull = np.clip(s[:, None] - v[:, None] / locks * 0.24 * np.sin(np.pi * np.clip(t * 1.15, 0, 1)), 0, 1)  # เส้นในช่อรวบเข้าหากลางช่อ
    y0, z0 = np.interp(pull, k, line[:, 0]), np.interp(pull, k, line[:, 1])
    y0 = y0 + np.abs(rnd.normal(0, 0.0035, (n, 1))) - ahead + (0.0016 - 0.0042 * (1 - 0.55 * s) * (1 - point) * puff)[:, None] + 0.0016 * bend[:, None] * (1 - under[:, None])
    y3 = y0 + 0.074 + 0.005 * bend[:, None]
    z3 = B.band_mid(y3) - 0.006
    y1, z1, y2, z2 = y0 + 0.026, z0 - 0.0115 + 0.0016 * bend[:, None], y0 + 0.056, z0 + 0.22 * (z3 - z0)
    q = 1 - t
    y = q**3 * y0 + 3 * q**2 * t * y1 + 3 * q * t**2 * y2 + t**3 * y3
    z = q**3 * z0 + 3 * q**2 * t * z1 + 3 * q * t**2 * z2 + t**3 * z3
    ear = np.clip(1 - ((y - 0.0225) / 0.0205) ** 2, 0, None)
    z = np.maximum(z, np.where(ear > 0, -0.0065 + 0.0328 * np.sqrt(ear) + 0.004 * (1 - s[:, None]), -1))
    for _ in range(5):
        z[:, 1:-1] = (z[:, :-2] + 2 * z[:, 1:-1] + z[:, 2:]) / 4
    z = np.minimum(z, B.band_mid(y) - 0.004)
    skin, cap = on_side(B.skull, y, z), on_side(cap_at, y, z)
    lift = (0.0008 + 0.0036 * puff[:, None] * (1 - v[:, None] ** 2)) * np.sin(np.pi * np.clip(t * 0.98 + 0.02, 0, 1)) ** 0.8 * rnd.uniform(0.2, 1, (n, 1)) ** 0.5
    lift = np.where(under[:, None], 0.25 * lift, lift)
    x = skin + np.maximum(cap - skin, 0) * smooth(0.02, 0.5, t) + 0.0003 + lift * clear_band(np.stack((skin, y, z), -1), 0.95)
    return np.stack((x, y, z), -1)


def sideburn(rnd, n=1900, m=12):
    """จอน: ลิ่มแหลมหน้าใบหู โคนกว้างปลายสอบ (ฝั่ง +x)"""
    a = rnd.uniform(-1, 1, n)
    y0, z0 = -0.0085 + 0.0078 * a, 0.013 - 0.003 * a + rnd.uniform(-0.009, 0.02, n)
    y0 = y0 + rnd.normal(0, 0.0013, n) - 0.95 * np.clip(z0 - 0.014, 0, None)  # โคนบนไล่ตามไรผมขมับ จอนจึงต่อเนื่องกับผมข้าง
    y1, z1 = -0.0075 + 0.0024 * a + rnd.normal(0, 0.0006, n), -0.0272 + 0.013 * np.abs(a) ** 1.2 + rnd.uniform(0, 0.011, n)
    t = np.linspace(0, 1, m)[None]
    y = y0[:, None] + (y1 - y0)[:, None] * (1 - (1 - t) ** 2.4)  # เสยหลังก่อนแล้วจึงลง ขอบหน้าจอนจึงเว้า
    z = z0[:, None] + (z1 - z0)[:, None] * t
    x = on_side(B.skull, y, z) + 0.0002 + 0.0019 * np.sin(np.pi * np.clip(t, 0, 1)) * (1 - 0.6 * a[:, None] ** 2) * rnd.uniform(0.2, 1, (n, 1))
    return np.stack((x, y, z), -1)


def tone(q):
    """ผมส่วนอื่นสว่างกลางเส้นนิดหน่อย"""
    return np.broadcast_to(B.mf(0.3, 0.32) + B.mf(0.3, 0.48) * np.sin(np.pi * np.linspace(0, 1, q.shape[1])) ** 2, q.shape[:2])


def strands():
    """ทุกเส้นของทรงผม → รายการ (แนวเส้น, รัศมีโคน)"""
    rnd = np.random.default_rng(7)
    _, _, _, level = B.knot()
    cap, shine = swept(rnd, B.mf(24000, 22000), tuple(B.knot_world(np.array((0.0, 0.0, level - 0.004)))))
    out = [(cap, B.mf(0.00021, 0.00022)), (flyaway(rnd, cap, B.mf(0.008, 0.012), B.mf(0.006, 0.0045)), 0.0002), (bun(rnd, B.mf(3200, 6500)), B.mf(RADIUS, 0.00022))]
    if B.SEX == "m":
        for s, wide, low, n in ((1, 0.86, 0.034, 420), (-1, 0.96, 0.024, 440), (1, 0.8, 0.046, 12), (-1, 0.88, 0.04, 12)):  # ปอยข้างหน้าผาก พาดทับผ้าคาด
            pts = [
                B.on_head(s * a * wide, z, off)
                for a, z, off in ((0.3, 0.07, 0.003), (0.35, 0.0815, 0.0095), (0.46, 0.0885, 0.0165), (0.59, 0.0855, 0.0205), (0.7, 0.072, 0.0205), (0.765, 0.05, 0.0155), (0.785, low - 0.004, 0.01))
            ]
            out.append((bundle(rnd, pts, n, 0.0066 if n > 20 else 0.0016, m=26, tip=0.12), 0.00021 if n > 20 else 0.0003))
        for s in (1, -1):  # จอนและลูกผมขมับ
            for q, r in ((temple(rnd), 0.00027), (temple(rnd, 900, ahead=0.005), 0.00013), (sideburn(rnd), 0.00022)):
                out.append((q * np.array((s, 1, 1)), r))
        for a in np.linspace(-1.45, 1.45, 130):  # ปลายผมสั้นไล่ตามไรผมเฉียงจากหลังหูลงท้ายทอย ชี้ลงและไปข้างหลัง
            z = -0.03
            for _ in range(12):
                z = 0.5 * z + 0.5 * float(B.hairline(nape_at(a, z, 0)[1]))
            r, long = rnd.uniform(-1, 1, 2), rnd.uniform(0.005, 0.0165)
            tip = np.array(nape_at(a, z - long, 0.0036 + 0.0014 * r[0])) + np.array((0.0025 * r[1], 0.0065, 0))
            out.append((bundle(rnd, [nape_at(a, z + 0.018, 0.0008), nape_at(a, z + 0.004, 0.0028), tuple(tip)], 36, 0.0032, m=10, tip=0.05), 0.0002))

        return [(q, r, shine if q is cap else tone(q)) for q, r in out]
    for s in (1, -1):
        out.append((braid(rnd, 210, s), 0.00021))
        top = [(s * 0.06, -0.044, 0.058), (s * 0.075, -0.038, 0.041), (s * 0.083, -0.025, 0.024), (s * 0.0855, -0.0165, 0.006)]
        out.append((bundle(rnd, top, 700, 0.0088, tip=0.6), 0.00022))
        for _ in range(9):  # ลูกผมท้ายทอยหลุดลงมาโค้งงอน
            a, long = s * rnd.uniform(0.1, 1.0), rnd.uniform(0.008, 0.018)
            z = -0.05
            for _ in range(12):
                z = 0.5 * z + 0.5 * float(B.hairline(nape_at(a, z, 0)[1]))
            tip = np.array(nape_at(a, z - long, 0.003)) + np.array((0, rnd.uniform(0.002, 0.009), 0))
            out.append((bundle(rnd, [nape_at(a, z + 0.014, 0.001), nape_at(a, z, 0.002), tuple(tip)], 7, 0.0016, m=12, tip=0.4), 0.00011))
        out.append((bundle(rnd, [(s * 0.079, -0.017, -0.085), (s * 0.0785, -0.017, -0.098), (s * 0.0772, -0.0175, -0.115)], 700, 0.0085, tip=0.2, belly=0.62), 0.0002))
    return [(q, r, shine if q is cap else tone(q)) for q, r in out]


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
    """คิ้วและขนตาเป็นเส้น (body.brows เป็นฐานสีใต้ขนคิ้ว)"""
    rnd, out = np.random.default_rng(3), []
    for s in (1, -1):
        out += [(e * np.array((s, 1, 1)), r) for e, r in [*lashes(rnd), brow_hair(rnd)]]
    return out


def brow_hair(rnd):
    """ขนคิ้ว: หัวคิ้วตั้งขึ้น แล้วค่อยๆ เอนไปทางหางคิ้ว ขนบนล่างลู่เข้าหากัน"""
    n, m = B.mf(3000, 1150), 10
    pts, rad = B.S.curve(*B.brow_line())
    pts, k = np.array(pts), np.linspace(0, 1, len(pts))
    s, v = rnd.uniform(0, B.mf(0.95, 0.97), n), rnd.uniform(-1, 1, n)
    v = np.clip(rnd.normal(0, 0.55, n), -1.12, 1.12)  # กลางคิ้วหนาแน่น ขอบบางลงเป็นขน
    x, z, r = (np.interp(s, k, c) for c in (pts[:, 0], pts[:, 2], rad))
    dx, dz = (np.interp(s, k, np.gradient(c)) for c in (pts[:, 0], pts[:, 2]))
    turn = (
        np.arctan2(dz, dx)
        + B.mf(1.0, 0.8) * np.clip(1 - s * 4, 0, 1)
        + 0.2 * (1 - s)
        - B.mf(0.2 - 0.14 * np.clip(v, 0, 1) * np.clip(2.2 - 2.6 * s, 0, 1) + 0.3 * np.clip(s * 4 - 3, 0, 1), 0.24) * v
        + rnd.normal(0, B.mf(0.02, 0.04), n)
    )
    t = np.linspace(0, 1, m)[None]
    long = (
        B.mf(0.0135, 0.0105)
        * (1 - B.mf(0.35 + 0.35 * np.clip(s * 3 - 2, 0, 1), 0.35) * s)
        * B.mf(0.65 + 0.35 * np.clip(s * 5, 0, 1), 0.55 + 0.45 * np.clip(s * 4, 0, 1))
        * rnd.uniform(B.mf(0.5, 0.75), B.mf(1.2, 1.1), n)
    )[:, None] * (t - B.mf(0.38 - 0.26 * np.clip(-v, 0, 1)[:, None], 0.45))  # กลางเส้นอยู่ที่จุดสุ่ม ปลายจึงไม่ล้นรูปคิ้ว
    z = z + v * r * B.mf(0.82, 0.8)
    if B.SEX == "f":  # หัวคิ้วตัดตั้ง
        x = x - 0.3 * v * r * np.clip(1 - 5 * s, 0, 1)
    q = on_brow(x[:, None] + long * np.cos(turn)[:, None], z[:, None] + long * np.sin(turn)[:, None])
    q[..., 1] -= B.mf(0.0003, 0.0004) + B.mf(0.0008, 0.0007) * np.sin(np.pi * t)
    return q, B.mf(0.00015, 0.00013)


def lashes(rnd):
    n, m = B.mf(120, 330), 8
    c, sn, wide, *_, dx, dz = B.lid()
    out = []
    for up, count, size in ((1, n, B.mf(0.0012, 0.0047)), (-1, B.mf(80, 30), 0.0028))[: B.mf(1, 2)]:
        u = np.linspace(B.mf(-0.6, -0.75) if up > 0 else -0.2, B.mf(0.86, 1.1) if up > 0 else 0.9, count) + rnd.normal(0, 0.015, count)
        top, low = B.lid_edge(u, np.clip(np.abs(u), 0, 1))
        v = top if up > 0 else -low
        a, w = u * wide, B.eye_at()[0]
        root = on_brow(w + dx + a * c - v * sn, dz + a * sn + v * c)
        t = np.linspace(0, 1, m)[None]
        long = (size * (0.6 + 0.4 * smooth(-0.6, 0.8, u)) * rnd.uniform(0.85, 1.1, count))[:, None]
        q = root[:, None] + np.stack((long * t * (0.1 + B.mf(0.75, 1.05) * np.clip(u, -0.4, 1))[:, None], -long * (t - 0.25 * t**2) * 0.85, up * long * (0.05 * t + B.mf(0.4, 0.75) * t**2)), -1)
        out.append((q, B.mf(0.00011, 0.00012)))
    return out
