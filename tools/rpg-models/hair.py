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


def tie(phi):
    """จุดใต้ขอบที่รัดมวยหญิงในทิศ phi"""
    return B.knot_world(np.stack((0.026 * np.sin(phi), -0.026 * np.cos(phi), np.full_like(phi, B.knot()[3] - 0.005)), -1))


def fan(root, phi, m):
    """แนวเส้นผมหญิง: เห็นบานเป็นพัดออกจากที่รัดมวย โก่งออกเล็กน้อย → (จุดบนก้อนผม (n, m, 3), ระยะที่ปลายต้องลอยขึ้นไปหาที่รัด (n,))"""
    far, goal = np.abs(phi), tie(phi)
    chord = goal - root
    line = chord / np.linalg.norm(chord, axis=1, keepdims=True)
    turn = 0.5 * np.pi * (smooth(0.75, 1.5, far) + smooth(1.9, 2.8, far)) * np.sign(phi)  # มองจากหน้า ข้าง หลัง เห็นเป็นพัดเหมือนกัน
    out = np.stack((np.sin(turn), -np.cos(turn), 0.12 * smooth(0.8, 1.5, far) - 0.05), -1)
    out -= (out * line).sum(-1, keepdims=True) * line
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    p = root[:, None] + np.linspace(0, 1, m)[None, :, None] * chord[:, None]
    lo, hi = np.full(p.shape[:2], -0.03), np.full(p.shape[:2], 0.12)
    for _ in range(18):
        h = (lo + hi) / 2
        q = p + h[..., None] * out[:, None]
        far = B.hair_cap((q[..., 0], q[..., 1], q[..., 2])) > 0
        lo, hi = np.where(far, lo, h), np.where(far, h, hi)
    q = p + hi[..., None] * out[:, None]
    c = np.array((0, 0.02, 0.04))
    return q, np.linalg.norm(goal - c, axis=1) - np.linalg.norm(on_cap(goal - c, 0) - c, axis=1)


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
    z = np.where((y > B.mf(0.042, 0.052)) & (y < B.mf(0.062, 0.071)), z + (0.02 - z) * rnd.uniform(0, 1, n), z)  # หลังหูไรผมเกือบตั้ง โคนผมกระจายตามสูง
    z = z + np.abs(rnd.normal(0, 0.0035, n))
    if B.SEX == "m":  # ด้านหน้าและขมับโคนผมซ่อนใต้ผ้าคาด ส่วนใต้ผ้าคาดเป็นหน้าที่ของ temple()
        z = np.where(y < 0.036, np.maximum(z, B.band_mid(y) - 0.009), z)
    c = np.array((0, 0.02, 0.04))
    a, b = np.stack((x, y, z), -1) - c, np.array(goal) - c
    a, b = a / np.linalg.norm(a, axis=1, keepdims=True), b / np.linalg.norm(b)
    if B.SEX == "f":  # แต่ละเส้นไปหาขอบที่รัดฝั่งของตัวเอง
        b = tie(phi) - c
        b = (b / np.linalg.norm(b, axis=1, keepdims=True))[:, None]
    t = np.linspace(0, 1, m)[None, :, None]
    mid = 0.62 * a + 0.62 * B.mf(b, b.reshape(-1, 3)) + np.array((0, 0.42, 0.04)) * (np.sin(phi) ** 2)[:, None]  # ผมข้างเสยไปข้างหลังเหนือหูก่อนขึ้นจุก
    d = (1 - t) ** 2 * a[:, None] + 2 * t * (1 - t) * mid[:, None] + t**2 * b
    side = np.cross(a, B.mf(b, b.reshape(-1, 3)))
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 0.35)  # ใกล้แนวกลางหัวไม่เบน จึงไม่เกิดแสก
    # ช่อผม: เส้นในช่อเดียวกันเบนเข้าหากลางช่อ
    many = B.mf(17, 15)
    lock = np.floor((phi + 0.12 * np.sin(phi * 9)) * many)
    middle = (lock + 0.5) / many
    if B.SEX == "f":  # ช่อกว้างไม่เท่ากัน มีช่อหนึ่งอยู่กึ่งกลางหน้าผากพอดี
        grid = np.linspace(-3.3, 3.3, 2000)
        lock = np.floor(phi * many + 0.5 + 0.35 * np.sin(phi * 9))
        middle = np.interp(lock + 0.5, grid * many + 0.5 + 0.35 * np.sin(grid * 9), grid)
    shift = np.array([rnd.uniform(-1, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    puff = np.array([rnd.uniform(0, 1) for _ in range(200)])[(lock.astype(int) + 100) % 200]
    if B.SEX == "f":  # ค่าต่อเนื่องข้ามช่อ เส้นจึงไม่แยกเป็นร่อง
        knots = np.linspace(-np.pi, np.pi, 28)
        shift, puff = (np.interp(phi, knots, np.random.default_rng(k).uniform(lo, 1, 28)) for k, lo in ((31, -1), (32, 0)))
    mid = mid_lock = middle - phi
    under = rnd.random(n) < 0.5  # ครึ่งหนึ่งเป็นผมชั้นล่างเรียบแนบ ปิดช่องระหว่างช่อ
    mid, mid_lock = np.where(under, 0, mid), np.where(under, 1, mid_lock)
    u = np.linspace(0, 1, m)[None]
    d = d + side[:, None] * ((B.mf(0.055, 0.035) * shift[:, None] + B.mf(0.26, 0.12) * mid[:, None]) * np.sin(np.pi * u) + wave(rnd, n, m, B.mf(0.005, 0.004)))[..., None]
    curl = np.random.default_rng(12).normal(0, B.mf(0.036, 0.055), 200)[(lock.astype(int) + 100) % 200]  # แต่ละช่อโค้งเป็นตัว S ไม่เท่ากัน
    if B.SEX == "f":  # ผมหน้าสองข้างเสยออกก่อนแล้วโค้งกลับเข้าหามวย
        curl = np.interp(phi, knots, np.random.default_rng(33).normal(0, 0.03, 28)) * smooth(0.05, 0.3, np.abs(phi))
        far = np.abs(phi)
        front, rise = fan(np.stack((x, y, z), -1), phi, m)
        front, near = front - c, (smooth(1.8, 1.3, far) * np.where(under & (far > 0.95), 0, 1))[:, None, None]  # หลังหูใช้แนวเดิม ผมคลุมท้ายทอยแน่น
        d = (
            near * front / np.linalg.norm(front, axis=-1, keepdims=True)
            + (1 - near) * d / np.linalg.norm(d, axis=-1, keepdims=True)
            + side[:, None] * (0.12 * mid[:, None] * np.sin(np.pi * u))[..., None]
        )
    d = d + side[:, None] * (curl[:, None] * np.sin(2 * np.pi * u) * B.mf(1, smooth(1.0, 0.7, u)))[..., None]
    lift = 0.0004 + (0.0016 + B.mf(0.0045, 0.0045) * puff[:, None]) * np.sin(np.pi * u) ** B.mf(0.8, 1.0) * rnd.uniform(B.mf(0.82, 0.92), 1, (n, 1))
    lift = lift + B.mf(0.0024, 0.0034) * np.clip(1 - (2 * many * mid_lock[:, None]) ** 2, 0, 1) * np.clip(u * 6, 0, 1) * np.sqrt(1 - u) * (0.4 + 0.6 * puff[:, None])
    lift = lift * np.where(under, 0.45, 1)[:, None]
    if B.SEX == "f":  # ก่อนถึงที่รัดผมแนบลงใต้ผ้า ด้านหน้าสองข้างฟูบังที่รัดไว้
        lobes = np.abs(np.sin(np.pi * (5 * u + 0.35 * np.sin(5 * phi)[:, None]))) * np.sin(np.pi * u) * (smooth(0.25, 0.6, np.abs(phi)) * smooth(1.9, 1.4, np.abs(phi)))[:, None]
        lift = (
            lift * smooth(1.0, 0.86 - 0.14 * smooth(0.9, 0.5, far)[:, None], u)
            + 0.0026 * np.exp(-(((u - 0.9) / 0.1) ** 2)) * smooth(0.8, 1.4, far)[:, None]
            + 0.0002 * lobes
            + rise[:, None] * smooth(0.45, 1.0, u)
            + 0.0078 * np.exp(-(((u - 0.83) / 0.13) ** 2)) * np.exp(-(((far - 0.6) / 0.33) ** 2))[:, None]
        )
    own = np.random.default_rng(11)  # ตัวสุ่มแยก ลำดับสุ่มของทรงผมส่วนอื่นจึงไม่ขยับ
    glow = own.uniform(0, 1, 200)[(lock.astype(int) + 100) % 200][:, None]  # แต่ละช่อรับแสงไม่เท่ากัน
    at = u - B.mf(0.13, 0.05) * shift[:, None] - B.mf(0.075, 0.02) * np.where(lock % 2, 1, -1)[:, None] + own.normal(0, B.mf(0.022, 0.028), (n, 1))  # ขอบแสงเป็นเส้นไม่เท่ากัน
    shine = (
        B.mf(0.17, 0.12)
        + B.mf(2.3, 2.1) * (0.12 + 0.88 * glow**1.3) * np.exp(-(((at - 0.44) / B.mf(0.07, 0.1)) ** 2))
        + B.mf(1, 0.9) * (0.35 + 0.5 * (1 - glow)) * np.exp(-(((at - 0.2) / B.mf(0.065, 0.08)) ** 2))
        + 0.9 * glow * np.exp(-(((at - 0.78) / 0.08) ** 2))
    )
    if B.SEX == "f":  # ประกายกว้างต่อเนื่องข้ามช่อ เหนือผ้าคาดและกลางโดม
        at = u + (0.05 * np.sin(3 * phi + 0.6) + 0.07 * shift)[:, None] + own.normal(0, 0.05, (n, 1))
        soft = 0.35 + 0.65 * np.clip(1 - (2 * many * (middle - phi)) ** 2, 0, 1)[:, None]  # กลางช่อสว่าง ขอบช่อมืด
        soft = soft + (0.8 - soft) * 0.6 * smooth(1.0, 0.5, far)[:, None]
        glow = np.interp(phi, knots, own.uniform(0, 1, 28))[:, None]
        shine = (
            0.24
            + 0.55 * (0.3 + 0.7 * soft) * np.exp(-(((at - 0.22) / 0.12) ** 2))
            + (0.6 + 1.6 * glow) * soft * np.exp(-(((at - 0.44) / 0.12) ** 2))
            + (0.12 + 0.3 * glow * smooth(0.6, 1.2, np.abs(phi))[:, None]) * np.exp(-(((at - 0.8) / 0.1) ** 2))
        )
        rear = smooth(0.8, 1.4, far)[:, None]  # ด้านข้าง: ริ้วสว่างบานออกจากที่รัดมวย กลางโดมมืด
        shine = shine * (1 - 0.35 * rear * np.exp(-(((u - 0.5) / 0.2) ** 2))) + rear * (0.2 + 0.7 * glow) * (0.4 + 0.6 * soft) * np.exp(-(((at - 0.84) / 0.075) ** 2))
        shine = shine + 0.15 * smooth(1.0, 1.7, np.abs(phi))[:, None] * soft * np.exp(-(((at - 0.25) / 0.2) ** 2))
        shine = 0.68 * shine * one_by_one(own, n) * (1 - 0.12 * np.exp(-((phi / 0.16) ** 2)))[:, None]  # กลางหัวมืดกว่า ไม่เป็นแถบแสก
    q = over_ear(on_cap(d, lift * clear_band(on_cap(d, 0 * lift))))
    if B.SEX == "f":  # ผมที่แนบติดขอบบนผ้าคาดไม่ขึ้นเป็นแถบเทา
        h = q[..., 2] - B.band_mid(q[..., 1])
        shine = shine * np.where(h > 0, 0.65 + 0.35 * smooth(0.014, 0.034, h), 0.2 + 0.8 * smooth(0.016, 0.045, -h))
    return q, shine


def one_by_one(rnd, n):
    """ความสว่างต่างกันทีละเส้น: ส่วนใหญ่ใกล้กัน มีเส้นเด่นแซม"""
    return rnd.uniform(0.6, 1.15, (n, 1)) * np.where(rnd.random((n, 1)) < 0.06, 1.9, 1)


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
    return 0.05 + 0.95 * np.where(
        q[..., 2] > B.band_mid(q[..., 1]), smooth(0.0125, 0.036 - 0.016 * smooth(0.045, 0.075, np.abs(q[..., 0])), h), smooth(0.013, 0.032 + 0.034 * smooth(0.03, 0.06, q[..., 1]), h)
    )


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
    twist = rnd.uniform(-0.2, 0.9, 13)[lock.astype(int) % 13]
    a = a0 + t * (twist + rnd.normal(0, 0.06, (n, 1)))
    b = -1.15 + t * rnd.uniform(2.4, 2.75, (n, 1))
    inlock = (a0 / 6.28 * 13 - lock) * 2 - 1
    k = 0.93 + 0.085 * np.sqrt(np.clip(1 - inlock**2, 0, 1)) - rnd.uniform(0, 0.05, (n, 1))
    k = k + (rnd.random((n, 1)) < 0.02) * rnd.uniform(0.04, 0.14, (n, 1)) * np.sin(np.pi * t)
    dip = 1 - 0.42 * np.exp(-(((np.pi / 2 - b) / 0.5) ** 2))
    q = np.stack((np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b) * dip), -1) * np.array(B.knot()[1]) * k[..., None]
    return B.knot_world(q)


def bun_f(rnd, n, m=30):
    """มวยหญิง: ช่อใหญ่พุ่งจากที่รัด โค้งออกแล้วม้วนไปบุ๋มรวมกันที่จุดเดียวค่อนไปข้างหลัง → (แนวเส้น, ความสว่าง)"""
    t, a0 = np.linspace(0, 1, m)[None, :, None], rnd.uniform(0, 1, (n, 1, 1))
    edge = np.cumsum(rnd.uniform(0.6, 1.4, 11))
    edge = np.concatenate(((0,), edge / edge[-1]))
    lock = np.clip(np.searchsorted(edge, a0) - 1, 0, 10)
    inlock = 2 * (a0 - edge[lock]) / (edge[lock + 1] - edge[lock]) - 1
    under = rnd.random((n, 1, 1)) < 0.5
    dome = np.where(under, 0, np.sqrt(np.clip(1 - inlock**2, 0, 1)))
    swirl = np.interp(a0, (edge[1:] + edge[:-1]) / 2, rnd.uniform(0.35, 0.6, 11), period=1)  # ม้วนไม่เท่ากันแต่ต่อเนื่องข้ามช่อ ไม่แยกเป็นร่องดำ
    half = np.pi * (edge[lock + 1] - edge[lock])
    ahead = smooth(-0.3, 0.6, -np.sin(2 * np.pi * a0 + 0.25))  # ด้านหน้าเป็นพัดเดียวต่อเนื่อง ไม่มีร่องกลาง
    calm = smooth(0.0, 0.8, -np.sin(2 * np.pi * a0 + 0.25))
    dome = dome * (1 - 0.6 * calm) + 0.6 * calm * ~under
    lean = rnd.uniform(-0.16, 0.16, 11)[lock]  # แต่ละช่อเอนไม่เท่ากันจึงซ้อนกัน เส้นในช่อรวบเข้ากลางช่อ เห็นร่องมืดระหว่างช่อ
    gather = np.where(under, 0, (1.4 * lean * t - 0.34 * half * inlock * np.sin(np.pi * t)) * (1 - 0.8 * calm))
    a = 2 * np.pi * a0 + swirl * t + gather + rnd.normal(0, 0.04, (n, 1, 1)) + (0.1 + 0.22 * (1 - ahead)) * np.sin(2 * np.pi * t) * np.where(under, 0.6, 1)
    turn = (a + np.pi / 2 + np.pi) % (2 * np.pi) - np.pi
    a = a - turn * 0.78 * ahead * (1 - t) ** 1.4  # โคนช่อหน้าเบียดกันที่ที่รัด แล้วบานออกเป็นพัด

    def vec(x, y, z):
        return np.stack(np.broadcast_arrays(x, y, z), -1)[:, :, 0]

    root, side = vec(0.41 * np.cos(a), 0.41 * np.sin(a), -0.91), vec(np.cos(a), np.sin(a), 0.3)
    pit = np.array((0.12, 0.56, 0.78))
    over = 0.5 - 0.5 * np.sin(a)  # ช่อหน้าต้องข้ามยอดมวยไปหาจุดม้วน
    d = (1 - t) * root + t * (pit + rnd.normal(0, 0.05, (n, 1, 3))) + np.sin(np.pi * t) * (1.1 * side + 0.4 * over * t * np.array((0, -0.2, 1)))
    b = 2.6 * t - 1.15  # ชั้นล่างพุ่งตรงขึ้นยอด ปิดช่องที่ช่อบนแยกจากกัน
    d = np.where(under, vec(np.cos(a) * np.cos(b), np.sin(a) * np.cos(b), np.sin(b)), d)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    near = np.arccos(np.clip(d @ (pit / np.linalg.norm(pit)), -1, 1))[..., None]
    up = pit / np.linalg.norm(pit)
    along = np.cross(up, (0, 0.9, -0.44))
    along /= np.linalg.norm(along)
    fold = np.where(d @ up > 0, np.hypot(d @ np.cross(up, along), 0.4 * (d @ along)), 2)[..., None]  # ร่องพาดขวางผ่านจุดม้วน แบ่งมวยเป็นลอนบนกับลอนล่าง
    k = 0.92 + 0.22 * dome * np.sin(np.pi * np.clip(0.95 * t, 0, 1)) ** 0.9 - rnd.uniform(0, 0.03, (n, 1, 1))
    k = k * (1 - 0.2 * np.exp(-((near / 0.15) ** 2)) - 0.24 * np.exp(-((fold / 0.19) ** 2))) * (1 + 0.045 * np.exp(-(((fold - 0.6) / 0.26) ** 2)))
    k = k + (rnd.random((n, 1, 1)) < 0.008) * rnd.uniform(0.02, 0.08, (n, 1, 1)) * np.sin(np.pi * t)  # ลูกผม
    glow = rnd.uniform(0.3, 1, 11)[lock]
    glow = glow + (0.62 - glow) * 0.75 * calm
    at = t + rnd.normal(0, 0.05, (n, 1, 1)) + 0.05 * inlock
    deep = np.where(under, 0.22 + 0.45 * calm, 0.2 + 0.8 * dome)  # ร่องระหว่างช่อมืด
    shine = deep * (0.36 + 1.6 * glow**1.5 * np.exp(-(((at - 0.33) / 0.13) ** 2)) + (0.8 + 2.4 * glow) * np.exp(-(((near - 0.44) / 0.17) ** 2)))  # แสงกระจุกก่อนถึงจุดม้วน กลางช่อมืด
    shine = shine * one_by_one(rnd, n)[..., None]
    return B.knot_world(d * np.array(B.knot()[1]) * k), shine[..., 0]


def curls(rnd, paths, middle, n, size, m=14):
    """ลูกผมโค้งสั้นตามแนวเส้น ผุดจากผิวทรงผมแล้ววกกลับ เห็นเป็นห่วงบางที่ขอบเงา"""
    i, j = rnd.integers(0, len(paths), n), rnd.integers(2, paths.shape[1] - 6, n)
    p = paths[i, j]
    out, along = p - np.array(middle), paths[i, j + 2] - p
    out /= np.linalg.norm(out, axis=-1, keepdims=True)
    along = along / np.linalg.norm(along, axis=-1, keepdims=True) + rnd.normal(0, 0.3, (n, 3))
    turn = np.linspace(0, 1, m)[None] * rnd.uniform(0.7, 1.35, (n, 1)) * np.pi
    r = rnd.uniform(0.25, 1, (n, 1)) * size
    return p[:, None] + (0.5 * r * np.sin(turn))[..., None] * out[:, None] + (r * (1 - np.cos(turn)))[..., None] * along[:, None]


def braid(rnd, per, side, m=16):
    """เปีย: ปอยอ้วนซ้ายขวาสลับกัน เฉียงจากขอบบนลงมาซ้อนกันกลางเปีย ลายก้างปลาเห็นได้ทั้งด้านหน้าและด้านข้าง"""
    c = np.array(B.S.curve(B.BRAID, [1] * 4, 6)[0])[::-1]
    flat, across = np.array((0.7, -0.714, 0)), np.array((0.714, 0.7, 0))  # หน้าแบนของเปียหันเฉียงออกหน้า
    t, out = np.linspace(0, 1, m), []
    step = np.linspace(0.0102, 0.0062, 12)  # ปอยบนยาวกว่าปอยล่าง
    for k, (z, size) in enumerate(zip(0.0135 - np.concatenate(((0,), np.cumsum(step[1:]))), step)):
        g, s = 0.62 + 0.38 * smooth(-0.085, 0.015, z), 1 - 2 * (k % 2)
        zs = z + size * (1.35 - 3.0 * t)
        mid = np.stack((np.interp(zs, c[:, 2], c[:, 0]), np.interp(zs, c[:, 2], c[:, 1]), zs), -1)
        mid += (s * g * 0.0078 * np.cos(np.pi * (0.86 * t - 0.2)))[:, None] * across
        a = rnd.uniform(0, 2 * np.pi, (per, 1, 1))
        rad = 0.0072 * g * np.sqrt(rnd.uniform(0.72, 1, (per, 1, 1))) * np.sin(np.pi * (0.1 + 0.8 * t))[None, :, None] ** 0.7
        tilt = across * 0.93 + np.array((0, 0, 0.36 * s))
        out.append(mid[None] + rad * (np.cos(a) * 0.86 * tilt + np.sin(a) * flat))
    q = np.concatenate(out)
    q[..., 0] *= side
    return q


def braid_tip(rnd, s):
    """ปลายเปียใต้ที่รัด แตกเป็นเส้น"""
    return [
        (bundle(rnd, [(s * 0.079, -0.017, -0.085), (s * 0.0785, -0.017, -0.098), (s * 0.0772, -0.0175, -0.115)], 700, 0.0082, tip=0.2, belly=0.62), 0.0002),
        (bundle(rnd, [(s * 0.079, -0.017, -0.085), (s * 0.079, -0.017, -0.1), (s * 0.0762, -0.018, -0.1175)], 24, 0.0078, tip=0.5, belly=0.45), 0.00014),
    ]


def plaits():
    """เปียสองข้างที่โผล่ใต้หมวก"""
    rnd = np.random.default_rng(7)
    out = [g for s in (1, -1) for g in ((braid(rnd, 380, s), 0.00016), *braid_tip(rnd, s))]
    return [(q, r, tone(q)) for q, r in out]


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


def nape_at(a, z, off, cap=True):
    """จุดนอกสุดของผม/คอชายที่ความสูง z มุม a จากข้างหลัง ลอยจากผิว off"""
    r = np.linspace(0.03, 0.14, 221)
    q = np.float32(r * math.sin(a)), np.float32(0.02 + r * math.cos(a)), np.full(221, z, np.float32)
    P = [c + h for c, h in zip(q, B.HEAD)]
    solid = np.minimum(B.skull(P), B.skin(P))
    solid = (np.minimum(solid, B.hair_cap(q)) if cap else solid) < 0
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
    cap, shine = swept(rnd, B.mf(24000, 30000), tuple(B.knot_world(np.array((0.0, 0.0, level - 0.004)))))
    fly = flyaway(rnd, cap, B.mf(0.008, 0.009), B.mf(0.006, 0.004))
    for _ in range(B.mf(0, 2)):  # ลูกผมโค้งมน ไม่หักเป็นท่อน
        a, b = fly[:, :-1], fly[:, 1:]
        cut = np.stack((0.75 * a + 0.25 * b, 0.25 * a + 0.75 * b), 2).reshape(len(fly), -1, 3)
        fly = np.concatenate((fly[:, :1], cut, fly[:, -1:]), 1)
    out = [(cap, B.mf(0.00021, 0.00018)), (fly, B.mf(0.0002, 0.00014))]
    if B.SEX == "m":
        out.append((bun(rnd, 3200), RADIUS))
    else:
        knot, gloss = bun_f(rnd, 11500)
        out.append((knot, 0.00017))
        out.append((curls(rnd, knot, B.knot()[0], 950, 0.0068), 0.0001))
        out.append((curls(rnd, cap[:, 4:20], (0, 0.02, 0.04), 420, 0.0068), 0.0001))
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
    sweep, edge, own = [], [], np.random.default_rng(22)
    for s in (1, -1):
        out.append((braid(rnd, 380, s), 0.00016))
        r, t = np.random.default_rng(21).uniform(0, 1, (2, 2600, 1)), np.linspace(0, 1, 16)[None]  # ผมหวีเสยเหนือใบหูไปข้างหลัง ปิดหนังศีรษะ
        y, z = -0.022 + 0.012 * r[1] + (0.075 + 0.02 * r[1]) * t, 0.018 + 0.017 * r[0]
        z = z + (B.band_mid(y) - 0.011 - z) * (0.25 * t + 0.75 * t**2.2)  # ปลายลอดขึ้นใต้ผ้าคาด
        z = over_ear(np.stack((np.full_like(z, 0.08), y, z), -1))[..., 2] + 0.0008 * r[0]
        skin = on_side(B.skull, y, z)
        x = skin + np.maximum(on_side(cap_at, y, z) - skin, 0) + 0.0006 + (0.0022 + 0.0016 * r[1]) * np.sin(np.pi * t) ** 0.6
        sweep.append(np.stack((s * x, y, z), -1))
        out.append((sweep[-1], 0.00018))
        z0, y1, r = np.random.default_rng(23).uniform(0, 1, (3, 4200, 1))  # ผมหลังใบหูหวีจากไรผมขึ้นไปใต้ผ้าคาด ปิดหนังศีรษะ
        z0 = -0.064 + 0.08 * z0
        y0 = np.interp(-z0, (-0.018, 0.036, 0.068), (0.029, 0.0505, 0.062)) + 0.0008 + 0.006 * r**2
        y = y0 + (0.066 + 0.026 * y1 - y0) * t**0.8
        z = z0 + (B.band_mid(y) - 0.012 - z0) * t**1.25
        skin = on_side(lambda P: np.minimum(B.skull(P), B.torso(P)), y, z)
        x = skin + np.maximum(on_side(cap_at, y, z) - skin, 0) + 0.0004 + (0.0014 + 0.0012 * r) * np.sin(np.pi * t) ** 0.7
        sweep.append(np.stack((s * x, y, z), -1))
        out.append((sweep[-1], 0.00018))
        back = [(s * 0.085, 0.03, 0.0375), (s * 0.089, 0.012, 0.0345), (s * 0.089, -0.003, 0.03), (s * 0.088, -0.0105, 0.016)]  # ผมเหนือหูรวบมาเป็นปอยหลัง
        out.append((bundle(rnd, back, 1200, 0.0086, tip=0.78), 0.00018))
        top = [(s * 0.06, -0.044, 0.058), (s * 0.075, -0.038, 0.041), (s * 0.083, -0.025, 0.024), (s * 0.0862, -0.0205, 0.004)]
        out.append((bundle(rnd, top, 1200, 0.0098, tip=0.74), 0.00018))
        for z in np.linspace(-0.074, -0.012, 95):  # ตีนผมท้ายทอย: ปลายสั้นแหลมเรียงตามไรผมจากปลายล่างขึ้นหลังหู
            near, far = 0.0, 1.9
            for _ in range(18):
                a = 0.5 * (near + far)
                near, far = (a, far) if float(B.hairline(nape_at(a, z, 0)[1])) < z else (near, a)
            if near < 0.01:
                continue
            root, long = np.array(nape_at(near, z, 0.001)), rnd.uniform(0.001, 0.0065)
            up, mid = np.array(nape_at(near - 0.12, z + 0.012, 0.0018)), np.array(nape_at(near - 0.02, z + 0.002, 0.0016))
            ang = np.linspace(near, near + 0.7, 15)  # ปลายผมแตะผิวคอหน้าไรผม บังขอบก้อนผมที่ลอยจากคอ
            skin = np.array([nape_at(a, z - 0.7 * long, 0.0005, cap=False) for a in ang])
            tip = skin[np.argmax(skin[:, 1] < root[1] - long)]
            for k in (0.35, 1.0):
                end = root + k * (tip - root)
                q = bundle(rnd, [tuple(up), tuple(mid), tuple(0.5 * (root + end) + np.array((0.0006, 0, 0))), tuple(end)], 30, 0.0022, m=10, tip=0.08)
                edge.append(q * np.array((s, 1, 1)))
                out.append((edge[-1], 0.00013))
        for _ in range(4):  # ลูกผมหลุดโค้งงอน
            a, long, z = s * rnd.uniform(0.05, 0.7), rnd.uniform(0.01, 0.019), -0.068
            p = np.array(nape_at(a, z, 0.002))
            curl = [tuple(p + np.array((0, 0, 0.012))), tuple(p), tuple(p + np.array((0, 0.62 * long, -0.3 * long))), tuple(p + np.array((0.004 * s, rnd.uniform(0.7, 1.05) * long, -1.05 * long)))]
            out.append((bundle(rnd, curl, 3, 0.0016, m=20, tip=0.8), 0.00013))
        out += braid_tip(rnd, s)
    dim = {id(q): 0.6 * tone(q) * one_by_one(own, len(q)) for q in sweep} | {id(q): 0.3 * tone(q) for q in edge}  # ไรผมท้ายทอยมืด ไม่รับแสงสะท้อนจากคอเป็นสีน้ำตาล
    return [(q, r, shine if q is cap else gloss if q is knot else dim.get(id(q), tone(q))) for q, r in out]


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
        hairs = [(*k, 0.42) for k in lashes(rnd)] + [B.mf(lambda: (*brow_hair(rnd), 1.0), lambda: brow_f(rnd))()]  # ขนตาดำกว่าขนคิ้ว (ความสว่างใช้เฉพาะหญิง)
        out += [(e * np.array((s, 1, 1)), r) + B.mf((), (np.broadcast_to(glow, e.shape[:2]),)) for e, r, glow in hairs]
    return out


def brow_hair(rnd):
    """ขนคิ้ว: หัวคิ้วตั้งขึ้น แล้วค่อยๆ เอนไปทางหางคิ้ว ขนบนล่างลู่เข้าหากัน"""
    n, m = B.mf(3000, 3400), 10
    pts, rad = B.S.curve(*B.brow_line())
    pts, k = np.array(pts), np.linspace(0, 1, len(pts))
    s, v = rnd.uniform(0, B.mf(0.95, 0.97), n), rnd.uniform(-1, 1, n)
    v = np.clip(rnd.normal(0, 0.55, n), -1.12, 1.12)  # กลางคิ้วหนาแน่น ขอบบางลงเป็นขน
    x, z, r = (np.interp(s, k, c) for c in (pts[:, 0], pts[:, 2], rad))
    dx, dz = (np.interp(s, k, np.gradient(c)) for c in (pts[:, 0], pts[:, 2]))
    turn = (
        np.arctan2(dz, dx)
        + B.mf(1.0, 1.05) * np.clip(1 - s * 4, 0, 1)
        + 0.2 * (1 - s)
        - B.mf(0.2 - 0.14 * np.clip(v, 0, 1) * np.clip(2.2 - 2.6 * s, 0, 1) + 0.3 * np.clip(s * 4 - 3, 0, 1), 0.24) * v
        + rnd.normal(0, B.mf(0.02, 0.014), n)
    )
    t = np.linspace(0, 1, m)[None]
    long = (
        B.mf(0.0135, 0.0125)
        * (1 - B.mf(0.35 + 0.35 * np.clip(s * 3 - 2, 0, 1), 0.35) * s)
        * B.mf(0.65 + 0.35 * np.clip(s * 5, 0, 1), 0.55 + 0.45 * np.clip(s * 4, 0, 1))
        * rnd.uniform(B.mf(0.5, 0.75), B.mf(1.2, 1.1), n)
    )[:, None] * (t - B.mf(0.38 - 0.26 * np.clip(-v, 0, 1)[:, None], 0.45))  # กลางเส้นอยู่ที่จุดสุ่ม ปลายจึงไม่ล้นรูปคิ้ว
    z = z + v * r * B.mf(0.82, 0.8)
    if B.SEX == "f":  # หัวคิ้วตัดตั้ง
        x = x - 0.1 * v * r * np.clip(1 - 5 * s, 0, 1)
    q = on_brow(x[:, None] + long * np.cos(turn)[:, None], z[:, None] + long * np.sin(turn)[:, None])
    q[..., 1] -= B.mf(0.0003, 0.0004) + B.mf(0.0008, 0.0007) * np.sin(np.pi * t)
    if B.SEX == "f":  # หัวคิ้วขนบาง เห็นผิวระหว่างเส้น
        q = q[np.random.default_rng(5).random(n) < 0.2 + 0.55 * smooth(0.02, 0.25, s)]
    return q, B.mf(0.00015, 0.00008)


def brow_f(rnd, n=460, m=14):
    """ขนคิ้วหญิง: เส้นเรียวโค้งแยกกัน หัวคิ้วตั้งขึ้นแล้วลู่ไปหางคิ้ว เห็นผิวระหว่างเส้นที่หัวคิ้ว → (แนวเส้น, รัศมี, ความสว่าง)"""
    pts, rad = B.S.curve(*B.brow_line())
    pts, k = np.array(pts), np.linspace(0, 1, len(pts))
    s = (0.93 * np.linspace(0, 1, n) ** 0.95 + rnd.normal(0, 0.003, n)).clip(0, 1)
    v = (1.7 * (np.arange(n) * 0.618034 % 1) - 1.3) * smooth(-0.1, 0.15, s) - 0.95 * smooth(0.15, 0, s)  # โคนขน: หัวคิ้วขึ้นจากขอบล่าง ที่อื่นกระจายทั่ว
    t = np.linspace(0, 1, m)[None]
    go = 0.0105 * (1 - 0.35 * s) * rnd.uniform(0.75, 1.1, n)  # ความยาวตามแนวคิ้ว
    span = np.linalg.norm(np.diff(pts, axis=0), axis=1).sum()
    at = s[:, None] + (go * (0.45 + 0.55 * smooth(0, 0.25, s)) / span)[:, None] * t ** (1 + 0.9 * smooth(0.3, 0, s))[:, None]
    top = (1.15 - 0.25 * rnd.random(n))[:, None]
    up = v[:, None] + (top - v[:, None]) * (1 - (1 - t) ** 1.5) * (0.35 + 0.65 * smooth(0.45, 0.0, s) + 0.12 * rnd.normal(0, 1, n))[:, None].clip(0.1, 1)
    x, z, r = (np.interp(at, k, c) for c in (pts[:, 0], pts[:, 2], rad))
    dx, dz = (np.interp(at, k, np.gradient(c)) for c in (pts[:, 0], pts[:, 2]))
    size = np.hypot(dx, dz)
    q = on_brow(x - up * r * dz / size, z + up * r * dx / size)
    q[..., 1] -= 0.0003 + 0.0006 * np.sin(np.pi * t)
    return q, 0.00011, np.broadcast_to(rnd.uniform(0.8, 2.3, (n, 1)), (n, m))


def lashes(rnd):
    n, m = B.mf(120, 460), 8
    c, sn, wide, *_, dx, dz = B.lid()
    out = []
    for up, count, size in B.mf(((1, n, 0.0012),), ((1, 460, 0.0019), (1, 190, 0.0046), (-1, 85, 0.0021))):  # หญิงแนวโคนสั้นแน่น แซมเส้นยาวงอน
        u = np.linspace(B.mf(-0.6, -0.86) if up > 0 else B.mf(-0.2, -0.05), B.mf(0.86, 1.1) if up > 0 else 0.9, count) + rnd.normal(0, B.mf(0.015, 0.015 if up > 0 else 0.03), count)
        top, low = B.lid_edge(u, np.clip(np.abs(u), 0, 1))
        v = top if up > 0 else -low - B.mf(0, 0.0003)
        a, w = u * wide, B.eye_at()[0]
        root = on_brow(w + dx + a * c - v * sn, dz + a * sn + v * c)
        t, lean = np.linspace(0, 1, m)[None], np.random.default_rng(count).normal(0, 0.13, count)
        long = (
            size
            * B.mf(
                0.6 + 0.4 * smooth(-0.6, 0.8, u),
                B.mf(1, smooth(-1.6, 0.1, u) ** (1 if size < 0.004 else 0.5)) * (1 - 0.25 * smooth(0.35, 0.9, u)) * (1 if size < 0.004 else 0.35 + 0.65 * smooth(-0.95, -0.5, u))
                if up > 0
                else 0.25 + 0.75 * smooth(-0.62, 0.8, u),
            )
            * rnd.uniform(B.mf(0.85, 0.6 if up > 0 else 0.45), 1.1, count)
        )[:, None]
        q = (
            root[:, None]
            - np.array((0, 0 if up > 0 else B.mf(0, 0.0005), 0))
            + np.stack(
                (
                    long * t * (0.1 + B.mf(0.75, 1.25) * np.clip(u, B.mf(-0.4, -0.3), 1) + B.mf(0, 1) * lean + B.mf(0, 0.25 if up > 0 else 0.5))[:, None],
                    -long * (t - 0.25 * t**2) * (0.85 if size < 0.004 else 1.55),
                    up * long * (0.05 * t + B.mf(0.4, 0.75 if 0.003 < size else 0.55) * t**2),
                ),
                -1,
            )
        )
        out.append((q, B.mf(0.00011, 0.00013 if up > 0 else 0.00011)))
    return out
