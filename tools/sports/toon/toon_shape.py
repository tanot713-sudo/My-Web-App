"""Shape of the toon tennis player: pure numpy, no Blender objects.

Everything is built on the +X (left) side, facing -Y, and mirrored. Skin, shirt,
shorts and socks are ONE continuous surface: a hem is a loop that steps inwards
and carries on as skin, so clothes can never be pierced by the body.
"""

import itertools
import math

import numpy as np

C45 = math.sqrt(0.5)
V = lambda *a: np.array(a, float)

# ---- joints (left side) ------------------------------------------------------
ARM = V(C45, 0, -C45)  # rest direction of the arm (A-pose)
ARM_UP = V(C45, 0, C45)  # back of the hand
PALM = -ARM_UP
SHOULDER = V(0.187, 0.004, 1.197)
UPPER, FORE = 0.232, 0.212
ELBOW = SHOULDER + ARM * UPPER
WRIST = SHOULDER + ARM * (UPPER + FORE)
HIP, KNEE, ANKLE = V(0.094, 0, 0.735), V(0.098, -0.004, 0.408), V(0.1, 0.012, 0.09)
BALL, TOE = V(0.1, -0.118, 0.026), V(0.1, -0.2, 0.026)
HEAD_C = V(0, -0.005, 1.515)
EYE = V(0.064, -0.101, 1.493)
EYE_R = 0.056
EYE_YAW = math.radians(13)
EYE_ROLL = math.radians(8)  # outer corner up
EYE_AXIS = np.array([math.cos(EYE_YAW) * math.cos(EYE_ROLL), math.sin(EYE_YAW) * math.cos(EYE_ROLL), math.sin(EYE_ROLL)])
PALM_L = 0.088
HANDLE_R = 0.0155
GRIP_TILT = math.radians(24)

MATS = {
    "skin": (0.80, 0.40, 0.225),
    "blush": (0.72, 0.29, 0.17),
    "hair": (0.095, 0.042, 0.024),
    "shirt": (0.02, 0.40, 0.62),
    "trim": (1.0, 0.68, 0.04),
    "shorts": (0.045, 0.07, 0.20),
    "white": (0.86, 0.87, 0.88),
    "sole": (0.92, 0.17, 0.10),
    "eye": (0.93, 0.94, 0.95),
    "iris": (0.17, 0.075, 0.025),
    "dark": (0.022, 0.012, 0.012),
    "mouth": (0.17, 0.042, 0.030),
    "frame": (0.92, 0.17, 0.10),
    "string": (0.90, 0.90, 0.80),
    "grip": (0.05, 0.055, 0.075),
    "glint": (1.0, 1.0, 1.0),
}
MAT_ID = {n: i for i, n in enumerate(MATS)}


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) + 1e-12)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def quad_blend(s):
    """Two bones with a half-angle helper between them."""
    return (1 - s) ** 2, 2 * s * (1 - s), s**2


def curve(xs, ys, x):
    """Smooth monotone interpolation (PCHIP) of the rows of ys."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    x = np.clip(np.asarray(x, float), xs[0], xs[-1])
    flat = ys.ndim == 1
    ys = ys[:, None] if flat else ys
    h, d = np.diff(xs)[:, None], np.diff(ys, axis=0) / np.diff(xs)[:, None]
    m = np.zeros_like(ys)
    m[0], m[-1] = d[0], d[-1]
    if len(xs) > 2:
        a, b = d[:-1], d[1:]
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        with np.errstate(divide="ignore", invalid="ignore"):
            m[1:-1] = np.where(a * b > 0, (w1 + w2) / (w1 / a + w2 / b), 0)
    i = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
    t = ((x - xs[i]) / (xs[i + 1] - xs[i]))[..., None]
    hh = h[i]
    out = (
        (1 + 2 * t) * (1 - t) ** 2 * ys[i]
        + t * (1 - t) ** 2 * hh * m[i]
        + t * t * (3 - 2 * t) * ys[i + 1]
        + t * t * (t - 1) * hh * m[i + 1]
    )
    return out[..., 0] if flat else out


# ---- distance fields ---------------------------------------------------------
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def cone(p, a, b, ra, rb):
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


def ellipsoid(p, c, r):
    q = (p - c) / r
    k0 = np.linalg.norm(q, axis=1)
    k1 = np.linalg.norm(q / r, axis=1) + 1e-9
    return k0 * (k0 - 1) / k1


TORSO_Z = [0.78, 0.86, 0.93, 1.01, 1.10, 1.17, 1.23, 1.29]
TORSO_R = [
    (0.166, 0.121, 0.004),
    (0.157, 0.113, 0.0),
    (0.155, 0.110, -0.002),
    (0.167, 0.117, -0.003),
    (0.178, 0.122, 0.0),
    (0.165, 0.112, 0.005),
    (0.11, 0.085, 0.012),
    (0.06, 0.055, 0.015),
]


def shirt_sdf(p):
    p = p * V(1, 1, 1)
    p[:, 0] = np.abs(p[:, 0])
    r = curve(TORSO_Z, TORSO_R, p[:, 2])
    w, d, cy = r[:, 0], r[:, 1], r[:, 2]
    q = (np.abs(p[:, 0] / w) ** 2.25 + np.abs((p[:, 1] - cy) / d) ** 2.25) ** (1 / 2.25)
    f = (q - 1) * np.minimum(w, d)
    f = smin(f, cone(p, V(0, 0.016, 1.262), V(0.17, 0.006, 1.205), 0.058, 0.051), 0.05)
    return smin(f, cone(p, SHOULDER, SHOULDER + ARM * 0.17, 0.063, 0.069), 0.035)


def head_sdf(p):
    p = p * V(1, 1, 1)
    p[:, 0] = np.abs(p[:, 0])
    f = ellipsoid(p, V(0, 0.012, 1.538), V(0.158, 0.176, 0.163))
    f = smin(f, ellipsoid(p, V(0, -0.028, 1.452), V(0.119, 0.127, 0.102)), 0.06)
    # jaw: from below the ear to a square chin
    f = smin(f, cone(p, V(0.088, 0.008, 1.425), V(0.030, -0.106, 1.370), 0.032, 0.028), 0.06)
    f = smin(f, ellipsoid(p, V(0, -0.116, 1.367), V(0.044, 0.036, 0.027)), 0.03)
    # cheekbones, eye hollows, brow ridge
    f = smin(f, ellipsoid(p, V(0.082, -0.080, 1.448), V(0.040, 0.044, 0.036)), 0.06)
    f = -smin(-f, ellipsoid(p, V(0.066, -0.205, 1.498), V(0.05, 0.052, 0.034)), 0.03)
    f = smin(f, cone(p, V(0.022, -0.146, 1.538), V(0.088, -0.118, 1.550), 0.012, 0.010), 0.03)
    # nose: straight bridge, defined tip, small wings
    f = smin(f, cone(p, V(0, -0.148, 1.522), V(0, -0.180, 1.462), 0.0075, 0.0125), 0.018)
    return smin(f, ellipsoid(p, V(0.012, -0.164, 1.455), V(0.010, 0.012, 0.009)), 0.012)


def project(f, p, n=4):
    for _ in range(n):
        d, g, e = f(p), np.zeros_like(p), 1e-4
        for k in range(3):
            o = np.zeros(3)
            o[k] = e
            g[:, k] = (f(p + o) - f(p - o)) / (2 * e)
        p = p - (d / (np.sum(g * g, axis=1) + 1e-9))[:, None] * g
    return p


def ray(f, o, dirs, lo=0.02, hi=0.4):
    """Distance along each direction to the surface (from the inside)."""
    lo, hi = np.full(len(dirs), lo), np.full(len(dirs), hi)
    for _ in range(40):
        mid = (lo + hi) / 2
        inside = f(o + dirs * mid[:, None]) < 0
        lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
    return o + dirs * lo[:, None]


def face_point(x, z, lift=0.0):
    """Point on the front of the face at (x, z), lifted off the skin."""
    x, z = np.broadcast_arrays(np.atleast_1d(np.asarray(x, float)), np.asarray(z, float))
    o = np.stack([x, np.full(x.shape, -0.05), z], axis=1)
    p = ray(head_sdf, o, np.tile(V(0, -1, 0), (len(x), 1)), 0.0, 0.3)
    q = project(lambda s: head_sdf(s) - lift, p, 2)
    return q


# ---- mesh builder ------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.v, self.f, self.m, self.w = [], [], [], []

    def add(self, pts, weights):
        base = len(self.v)
        pts = np.atleast_2d(pts)
        for i, p in enumerate(pts):
            self.v.append(np.array(p, float))
            self.w.append(dict(weights[i] if isinstance(weights, list) else weights))
        return list(range(base, base + len(pts)))

    def face(self, idx, mat):
        self.f.append(tuple(idx))
        self.m.append(MAT_ID[mat])

    def bridge(self, a, b, mat, closed=True):
        n = len(a)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            m = mat(i) if callable(mat) else mat
            self.face((a[i], a[j], b[j], b[i]), m)

    def cap(self, ring, mat, lift=(0, 0, 0)):
        """Close an even ring with quads that meet in one centre point."""
        c = np.mean([self.v[i] for i in ring], axis=0) + np.asarray(lift, float)
        k = self.add(c, self.w[ring[0]])[0]
        n = len(ring)
        for i in range(0, n, 2):
            self.face((ring[i], ring[i + 1], ring[(i + 2) % n], k), mat)

    def loft(self, rings, weights, mat, caps=True, closed=True):
        ids = [self.add(r, w) for r, w in zip(rings, weights)]
        for i, (a, b) in enumerate(itertools.pairwise(ids)):
            self.bridge(a, b, mat[i] if isinstance(mat, list) else mat, closed)
        if caps:
            self.cap(ids[0], mat[0] if isinstance(mat, list) else mat)
            self.cap(ids[-1], mat[-1] if isinstance(mat, list) else mat)
        return ids

    def orient(self, start, centre):
        """Make the faces added since `start` point away from `centre`."""
        for i in range(start, len(self.f)):
            p = np.array([self.v[k] for k in self.f[i]])
            n = np.cross(p[1] - p[0], p[2] - p[0]) + np.cross(p[2] - p[0], p[-1] - p[0])
            if n @ (p.mean(axis=0) - centre) < 0:
                self.f[i] = self.f[i][::-1]

    def mirror(self):
        nv, nf = len(self.v), len(self.f)
        other = {}
        for i in range(nv):
            if abs(self.v[i][0]) < 1e-6:
                self.v[i][0] = 0
                other[i] = i
                w = {}
                for b, x in self.w[i].items():
                    w[b] = w.get(b, 0) + x / 2
                    w[flip(b)] = w.get(flip(b), 0) + x / 2
                self.w[i] = w
            else:
                w = {flip(b): x for b, x in self.w[i].items()}
                other[i] = self.add(self.v[i] * V(-1, 1, 1), w)[0]
        for i in range(nf):
            self.f.append(tuple(other[k] for k in reversed(self.f[i])))
            self.m.append(self.m[i])


def flip(name):
    if name.endswith(".L"):
        return name[:-2] + ".R"
    return name[:-2] + ".L" if name.endswith(".R") else name


# ---- skin weights ------------------------------------------------------------
def spine_w(z):
    a = smooth(0.80, 0.93, z)
    b = smooth(0.95, 1.09, z)
    return {"hips": 1 - a, "spine": a * (1 - b), "chest": a * b}


def arm_w(length):
    """Weights of a point on the arm, by distance from the shoulder."""
    u, e, f = quad_blend(smooth(-0.045, 0.045, length - UPPER))
    t = smooth(0.10, 0.19, length)
    k = smooth(0.265, 0.41, length)
    h1, _, h2 = quad_blend(smooth(0.425, 0.46, length))
    hand = 1 - h1 if h2 else 0
    out = {
        "upper_arm_twist.L": u * (1 - t),
        "upper_arm.L": u * t,
        "elbow.L": e,
        "forearm.L": f * (1 - k),
        "forearm_twist.L": f * k,
    }
    out = {b: x * (1 - hand) for b, x in out.items()}
    out["hand.L"] = hand
    return out


def shirt_w(p):
    x, z = abs(p[0]), p[2]
    out = spine_w(z)
    rel = np.array([x, p[1], z]) - SHOULDER
    along = rel @ ARM
    perp = np.linalg.norm(rel - along * ARM)
    s = smooth(-0.055, 0.075, along) * (1 - smooth(0.068, 0.125, perp))
    c, d, a = quad_blend(s)
    clav = smooth(0.03, 0.14, x) * smooth(1.07, 1.18, z)
    out = {b: v * c * (1 - clav) for b, v in out.items()}
    out["clavicle.L"] = c * clav
    out["deltoid.L"] = d
    for b, v in arm_w(max(along, 0)).items():
        out[b] = out.get(b, 0) + a * v
    return out


def leg_w(p):
    x, _, z = p
    s = smooth(0.80, 0.63, z) * smooth(-0.03, 0.055, x)
    h, m, t = quad_blend(s)
    a, k, b = quad_blend(smooth(0.055, -0.055, z - KNEE[2]))
    f = smooth(0.125, 0.085, z)
    out = {"hips": h, "thigh_mid.L": m, "thigh.L": t * a, "knee.L": t * k}
    out["shin.L"] = t * b * (1 - f)
    out["foot.L"] = t * b * f
    return out


# ---- body --------------------------------------------------------------------
def build_body(M):
    th = np.radians(-90 + 15 * np.arange(13))  # front centre -> left side -> back centre
    cs, sn = np.cos(th), np.sin(th)
    cs[0] = cs[-1] = 0

    def ring(z, w, d, cy=0.0, pw=2.25):
        k = (np.abs(cs) ** pw + np.abs(sn) ** pw) ** (-1 / pw)
        zz = np.broadcast_to(z, (13,))
        return np.stack([w * cs * k, cy + d * sn * k, zz], axis=1)

    # shirt: hem, side rows up to the armpit, six rows beside the arm hole, yoke
    rows = [ring(z, *curve(TORSO_Z, TORSO_R, z)) for z in (0.788, 0.80, 0.835, 0.88, 0.93, 0.98, 1.03)]
    A = len(rows)
    lower = ring(1.075, 0.176, 0.12)
    top = np.array(
        [(0, -0.088, 1.215), (0.055, -0.086, 1.222), (0.105, -0.076, 1.232), (0.145, -0.062, 1.243)]
        + [(0.178, -0.042, 1.252), (0.186, -0.021, 1.259), (0.188, 0.003, 1.262)]
        + [(0.186, 0.026, 1.259), (0.178, 0.05, 1.252)]
        + [(0.145, 0.075, 1.245), (0.105, 0.09, 1.238), (0.055, 0.1, 1.232), (0, 0.102, 1.23)]
    )
    for i in range(7):
        rows.append(lower + (top - lower) * i / 6)
    slope = 0.012 * sn  # collar sits a little higher at the back
    collar = ring(1.283 + slope, 0.069, 0.064, 0.008, 2)
    for t in (0.4, 0.75):
        rows.append(top + (collar - top) * t)
    rows.append(collar)
    ids, hole = [], range(5, 8)
    for r, pts in enumerate(rows):
        inside = A < r < A + 6
        ids.append([None if inside and c in hole else M.add(p, {})[0] for c, p in enumerate(pts)])
    faces0 = len(M.f)
    for r in range(len(rows) - 1):
        for c in range(12):
            if A <= r < A + 6 and 4 <= c < 8:
                continue
            m = "trim" if r == 0 else "shorts" if r <= A and c in (5, 6) else "shirt"
            M.face((ids[r][c], ids[r][c + 1], ids[r + 1][c + 1], ids[r + 1][c]), m)

    # arm: the 20 loops of the hole run all the way to the fingers
    loop = [ids[A][c] for c in range(4, 9)] + [ids[A + k][8] for k in range(1, 7)]
    loop += [ids[A + 6][c] for c in (7, 6, 5, 4)] + [ids[A + k][4] for k in range(5, 0, -1)]
    phi = np.radians(216 - 18 * np.arange(20))

    def arm_ring(length, rv, ry, back=0.0):
        c = SHOULDER + ARM * length + V(0, back, 0)
        return c + np.outer(np.cos(phi) * rv, ARM_UP) + np.outer(np.sin(phi) * ry, V(0, 1, 0))

    prev, sleeve = loop, []
    for length, r in ((0.062, 0.066), (0.092, 0.0675), (0.122, 0.069), (0.143, 0.07), (0.158, 0.0705)):
        cur = M.add(arm_ring(length, r, r), {})
        M.bridge(prev, cur, "trim" if length > 0.15 else "shirt")
        sleeve.append(cur)
        prev = cur
    relax_end = len(M.v)
    pinned = set(ids[0] + ids[1] + ids[-1] + sleeve[-1] + sleeve[-2] + sleeve[-3])
    relax(M, faces0, relax_end, pinned, shirt_sdf, set(ids[0]))
    set_weights(M, faces0, relax_end, shirt_w, smooth_steps=4)

    arm_rows = [
        (0.160, 0.066, 0.066, 0, "trim"),
        (0.140, 0.052, 0.052, 0, "shirt"),
        (0.163, 0.0500, 0.0515, 0, "skin"),
        (0.207, 0.0455, 0.0475, 0.001, "skin"),
        (0.222, 0.0442, 0.0465, 0.003, "skin"),
        (0.235, 0.0440, 0.0465, 0.004, "skin"),
        (0.248, 0.0450, 0.0475, 0.002, "skin"),
        (0.270, 0.0475, 0.0495, 0, "skin"),
        (0.335, 0.0435, 0.0465, 0, "skin"),
        (0.368, 0.0375, 0.0415, 0, "skin"),
        (0.371, 0.0425, 0.0460, 0, "trim"),
        (0.378, 0.0445, 0.0480, 0, "trim"),
        (0.424, 0.0420, 0.0455, 0, "trim"),
        (0.429, 0.0390, 0.0425, 0, "trim"),
        (0.427, 0.0310, 0.0350, 0, "skin"),
    ]
    for length, rv, ry, back, mat in arm_rows:
        cur = M.add(arm_ring(length, rv, ry, back), arm_w(length))
        M.bridge(prev, cur, mat)
        prev = cur
    build_hand(M, prev)

    # collar, neck
    prev = ids[-1]
    neck = [
        (collar + V(0, 0, 0.012), "trim", 0.99),
        (collar + V(0, 0, 0.013), "trim", 0.87),
        (collar + V(0, 0, -0.012), "trim", 0.80),
        (ring(1.300 + slope * 0.7, 0.052, 0.050, 0.006, 2), "skin", 1),
        (ring(1.325 + slope * 0.4, 0.051, 0.050, 0.002, 2), "skin", 1),
        (ring(1.347 + slope * 0.6, 0.052, 0.052, -0.003, 2), "skin", 1),
    ]
    for pts, mat, k in neck:
        pts = (pts - V(0, 0.008, 0)) * V(k, k, 1) + V(0, 0.008, 0)
        ws = []
        for p in pts:
            a, b = smooth(1.27, 1.305, p[2]), smooth(1.325, 1.36, p[2])
            ws.append({"chest": 1 - a, "neck": a * (1 - b), "head": a * b})
        cur = M.add(pts, ws)
        M.bridge(prev, cur, mat, closed=False)
        prev = cur
    neck_top = prev

    # shorts: hang from inside the shirt hem, split into two legs
    prev = ids[0]
    drop = [
        (ring(0.7855, 0.159, 0.114, 0.004), "trim"),
        (ring(0.815, 0.148, 0.106, 0.002), "shirt"),
        (ring(0.785, 0.152, 0.110, 0.004), "shorts"),
        (ring(0.75, 0.159, 0.113, 0.007), "shorts"),
        (ring(0.715, 0.166, 0.115, 0.009), "shorts"),
    ]
    split = ring(0.685, 0.171, 0.113, 0.009)
    split[0], split[-1] = V(0, -0.088, 0.68), V(0, 0.098, 0.68)
    drop.append((split, "shorts"))
    f1 = len(M.v)
    for pts, mat in drop:
        cur = M.add(pts, {})
        M.bridge(prev, cur, mat, closed=False)
        prev = cur
    leg = prev + M.add([(0, 0.05, 0.648), (0, 0.003, 0.638), (0, -0.045, 0.648)], {})
    lt = np.radians(-135 + 22.5 * np.arange(16))

    def leg_ring(z, rx, ry, cx, cy):
        return np.stack([cx + rx * np.cos(lt), cy + ry * np.sin(lt), np.full(16, z)], axis=1)

    def stripe(mat):
        return (lambda i: "trim" if i in (5, 6) else "shorts") if mat == "shorts" else mat

    legs = [
        (0.640, 0.0865, 0.104, 0.091, 0.004, "shorts"),
        (0.570, 0.0880, 0.101, 0.095, -0.002, "shorts"),
        (0.537, 0.0895, 0.101, 0.096, -0.004, "shorts"),
        (0.530, 0.0895, 0.101, 0.096, -0.004, "shorts"),
        (0.528, 0.0850, 0.096, 0.096, -0.004, "shorts"),
        (0.560, 0.0690, 0.077, 0.096, -0.003, "shorts"),
        (0.520, 0.0660, 0.074, 0.097, -0.003, "skin"),
        (0.450, 0.0565, 0.062, 0.098, -0.004, "skin"),
        (0.425, 0.0535, 0.059, 0.098, -0.006, "skin"),
        (0.408, 0.0525, 0.058, 0.098, -0.006, "skin"),
        (0.390, 0.0515, 0.056, 0.098, -0.004, "skin"),
        (0.360, 0.0520, 0.057, 0.099, 0.001, "skin"),
        (0.320, 0.0590, 0.066, 0.100, 0.009, "skin"),
        (0.280, 0.0595, 0.067, 0.100, 0.013, "skin"),
        (0.240, 0.0530, 0.060, 0.100, 0.012, "skin"),
        (0.212, 0.0460, 0.051, 0.100, 0.009, "skin"),
        (0.210, 0.0500, 0.055, 0.100, 0.009, "white"),
        (0.204, 0.0515, 0.0565, 0.100, 0.009, "white"),
        (0.180, 0.0485, 0.0535, 0.100, 0.009, "trim"),
        (0.150, 0.0445, 0.049, 0.100, 0.010, "white"),
        (0.075, 0.0380, 0.042, 0.100, 0.010, "white"),
    ]
    prev = leg
    for z, rx, ry, cx, cy, mat in legs:
        cur = M.add(leg_ring(z, rx, ry, cx, cy), {})
        M.bridge(prev, cur, stripe(mat))
        prev = cur
    M.cap(prev, "white")
    for i in range(f1, len(M.v)):
        M.w[i] = leg_w(M.v[i])
        up = smooth(0.78, 0.81, M.v[i][2])
        if up:
            M.w[i] = {b: x * (1 - up) for b, x in M.w[i].items()}
            M.w[i]["hips"] = M.w[i].get("hips", 0) + up
    return neck_top


def neighbours(M, f0):
    nb = {}
    for f in M.f[f0:]:
        for a, b in zip(f, f[1:] + f[:1]):
            nb.setdefault(a, set()).add(b)
            nb.setdefault(b, set()).add(a)
    return nb


def relax(M, f0, end, pinned, sdf, no_project):
    nb = {k: list(s) for k, s in neighbours(M, f0).items() if k < end}
    free = [k for k in nb if k not in pinned]
    p = np.array(M.v[:end])
    mid = [k for k in free if abs(p[k][0]) < 1e-6]
    for _ in range(60):
        avg = np.array([p[nb[k]].mean(axis=0) for k in free])
        p[free] = p[free] * 0.5 + avg * 0.5
        p[mid, 0] = 0
        p[free] = project(sdf, p[free], 1)
        p[mid, 0] = 0
    p[free] = project(sdf, p[free], 3)
    p[mid, 0] = 0
    for k in free:
        M.v[k] = p[k]


def set_weights(M, f0, end, fn, smooth_steps):
    nb = neighbours(M, f0)
    keys = [k for k in nb if k < end]
    w = {k: fn(M.v[k]) for k in keys}
    for _ in range(smooth_steps):
        new = {}
        for k in keys:
            acc = {b: x * 0.5 for b, x in w[k].items()}
            near = [n for n in nb[k] if n < end]
            for n in near:
                for b, x in w[n].items():
                    acc[b] = acc.get(b, 0) + 0.5 * x / len(near)
            new[k] = acc
        w = new
    for k in keys:
        M.w[k] = w[k]


# ---- hand --------------------------------------------------------------------
W_AX = V(0, -1, 0)  # thumb side
FINGERS = {  # across palm (thumb side +), length, radius, spread
    "index": (0.0345, 0.087, 0.0122, 0.08),
    "middle": (0.0115, 0.093, 0.0126, 0.03),
    "ring": (-0.0115, 0.088, 0.0122, -0.03),
    "pinky": (-0.0340, 0.075, 0.0112, -0.10),
}
PHAL = (0.0, 0.42, 0.72, 1.0)


def hand_point(along, across, up):
    return WRIST + ARM * along + W_AX * across + ARM_UP * up


def finger_dir(spread):
    return unit(ARM + W_AX * spread + PALM * 0.10)


def finger_joints(name):
    across, length, _, spread = FINGERS[name]
    o = hand_point(PALM_L - 0.004, across, 0.0)
    return [o + finger_dir(spread) * length * t for t in PHAL]


THUMB_DIR = unit(W_AX * 0.80 + ARM * 0.62 + PALM * 0.34)
THUMB_O = hand_point(0.030, 0.026, -0.004)
THUMB_T = (0.0, 0.034, 0.066, 0.094)


def thumb_joints():
    return [THUMB_O + THUMB_DIR * t for t in THUMB_T]


def build_hand(M, wrist):
    # rows of 20: 8 across the back, 2 on each side, 8 across the palm
    rows = [
        (0.000, 0.0330, 0.0205),
        (0.018, 0.0385, 0.0200),
        (0.036, 0.0440, 0.0205),
        (0.056, 0.0460, 0.0200),
        (0.074, 0.0465, 0.0185),
        (PALM_L, 0.0460, 0.0150),
    ]
    prev, all_rows = wrist, []
    for along, w, t in rows:
        pts = []
        for i in range(20):
            deg = (216 - 18 * i) % 360
            if deg > 180:
                deg -= 360
            if abs(deg) <= 72:  # back of the hand, thumb side is -72
                u = -deg / 72
                pts.append(hand_point(along, w * u, t * (1 - 0.45 * abs(u) ** 3)))
            elif abs(deg) == 90:
                pts.append(hand_point(along, -math.copysign(w * 1.06, deg), 0))
            else:
                u = -math.copysign((180 - abs(deg)) / 72, deg)
                pad = 1.05 - 0.35 * abs(u) ** 3 - 0.18 * math.exp(-((u / 0.45) ** 2))
                pts.append(hand_point(along, w * u, -t * pad))
        ws = arm_w(0.46) if along else arm_w(UPPER + FORE)
        cur = M.add(pts, ws)
        thumb_rows = 0.036 < along <= 0.074
        for i in range(20):
            if thumb_rows and i in (16, 17):  # hole for the thumb
                continue
            j = (i + 1) % 20
            M.face((prev[i], prev[j], cur[j], cur[i]), "skin")
        all_rows.append(cur)
        prev = cur
    a, b, c = all_rows[2], all_rows[3], all_rows[4]
    hole = [a[16], a[17], a[18], b[18], c[18], c[17], c[16], b[16]]
    digit(M, hole, thumb_joints(), 0.0152, "thumb", ARM_UP)
    end = all_rows[-1]
    back = [end[i] for i in range(16, 7, -1)]  # thumb side -> little finger side
    palm = [end[i % 20] for i in (18, 19, 20, 21, 22, 23, 24, 25, 26)]
    mids = [end[17]]
    for k in range(1, 8):
        p = (M.v[back[k]] + M.v[palm[k]]) / 2
        mids.append(M.add(p, arm_w(0.46))[0] if k % 2 == 0 else None)
    mids.append(end[7])
    for k, name in enumerate(FINGERS):
        c = 2 * k
        hole = [back[c], back[c + 1], back[c + 2], mids[c + 2]]
        hole += [palm[c + 2], palm[c + 1], palm[c], mids[c]]
        digit(M, hole, finger_joints(name), FINGERS[name][2], name, ARM_UP)


def digit(M, hole, joints, radius, name, up):
    """8-sided finger grown out of the hole, loops doubled at each joint."""
    axis = unit(joints[-1] - joints[0])
    length = np.linalg.norm(joints[-1] - joints[0])
    j1, j2 = (np.linalg.norm(joints[k] - joints[0]) for k in (1, 2))
    side = unit(np.cross(axis, up))
    upv = np.cross(side, axis)
    centre = np.mean([M.v[i] for i in hole], axis=0)
    pts = np.array([M.v[i] - centre for i in hole])
    ang = np.arctan2(pts @ upv, pts @ side)
    start = ang[1]
    turn = 1 if np.sin(ang[3] - ang[1]) > 0 else -1
    a = start + turn * np.pi / 4 * (np.arange(8) - 1)
    hold = 0.030 if name == "thumb" else 0.011
    cuts = [hold, j1 - 0.009, j1, j1 + 0.008, j2 - 0.007, j2, j2 + 0.007]
    cuts += [length - 0.007, length - 0.001]
    prof = [1.02, 1.0, 1.03, 0.98, 0.95, 0.98, 0.94, 0.86, 0.52]
    prev = hole
    n1, n2, n3 = (f"{name}_{k}.L" for k in (1, 2, 3))
    for k in hole:
        M.w[k] = dict(M.w[k])
        h = M.w[k].get("hand.L", 0)
        share = 0.35 if name != "thumb" else 0.3
        if n1 not in M.w[k] and h > share:
            M.w[k]["hand.L"] = h - share / 1.0
            M.w[k][n1] = share
    for at, pr in zip(cuts, prof):
        r = radius * pr
        ring = joints[0] + axis * at + np.outer(np.cos(a) * r, side) + np.outer(np.sin(a) * r * 0.97, upv)
        p, q = smooth(j1 - 0.009, j1 + 0.009, at), smooth(j2 - 0.008, j2 + 0.008, at)
        w = {n1: 1 - p, n2: p * (1 - q), n3: p * q}
        cur = M.add(ring, w)
        M.bridge(prev, cur, "skin")
        prev = cur
    M.cap(prev, "skin", axis * 0.003)


# ---- head --------------------------------------------------------------------
HEAD = {"head": 1.0}


def build_head(M, neck_top):
    n = 14
    f0 = len(M.f)
    index, dirs, keys = {}, [], []

    def key(ax, sg, i, j):
        c = [0, 0, 0]
        c[ax] = sg * n // 2
        c[(ax + 1) % 3] = i - n // 2
        c[(ax + 2) % 3] = j - n // 2
        return tuple(c)

    quads = []
    for ax in range(3):
        for sg in (1, -1):
            for i in range(n):
                for j in range(n):
                    q = [key(ax, sg, i + a, j + b) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]
                    if any(k[0] < 0 for k in q):
                        continue
                    if ax == 2 and sg < 0 and all(abs(k[0]) <= 3 and abs(k[1]) <= 3 for k in q):
                        continue  # opening for the neck
                    quads.append(q)
    for q in quads:
        for k in q:
            if k not in index:
                index[k] = len(keys)
                keys.append(k)
                g = np.tan(np.array(k) / (n / 2) * math.pi / 4)
                dirs.append(unit(g))
    dirs = np.array(dirs)
    # crowd the grid towards nose and mouth
    front = np.clip(-dirs[:, 1], 0, 1) ** 2
    dirs[:, 0] *= 1 - 0.30 * front
    dirs[:, 2] = dirs[:, 2] * (1 - 0.18 * front) - 0.10 * front
    dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    pts = ray(head_sdf, HEAD_C, dirs)
    rim = [(x, -3) for x in range(4)] + [(3, y) for y in range(-2, 4)] + [(x, 3) for x in (2, 1, 0)]
    rim_ids = {index[(x, y, -n // 2)]: neck_top[i] for i, (x, y) in enumerate(rim)}
    # ease the skin under the jaw into the neck
    nb = {}
    for q in quads:
        for a, b in zip(q, q[1:] + q[:1]):
            nb.setdefault(index[a], set()).add(index[b])
            nb.setdefault(index[b], set()).add(index[a])
    for i, v in rim_ids.items():
        pts[i] = M.v[v]
    low = [i for i, k in enumerate(keys) if k[2] == -n // 2 and i not in rim_ids and max(abs(k[0]), abs(k[1])) < 6]
    for _ in range(25):
        for i in low:
            pts[i] = np.mean([pts[j] for j in nb[i]], axis=0)
    for i, k in enumerate(keys):
        if k[0] == 0:
            pts[i][0] = 0
    ids = [rim_ids[i] if i in rim_ids else M.add(pts[i], HEAD)[0] for i in range(len(keys))]
    for q in quads:
        M.face([ids[index[k]] for k in q], "skin")
    return f0


def build_ear(M):
    c = V(0.158, 0.022, 1.474)
    out = unit(V(0.86, 0.42, 0.05))
    up = unit(V(0.10, 0.12, 1))
    fwd = unit(np.cross(out, up))
    if fwd[1] > 0:
        fwd = -fwd
    rings = []
    # back of the ear -> rim -> bowl
    for d, r in ((-0.012, 0.55), (0.0, 0.86), (0.010, 1.0), (0.017, 0.95), (0.017, 0.74), (0.009, 0.52), (0.006, 0.25)):
        a = np.linspace(0, 2 * np.pi, 12, endpoint=False)
        h = 0.041 * r * (1 + 0.10 * np.sin(a))
        w = 0.027 * r * (1 + 0.18 * np.sin(a))
        rings.append(c + out * d + np.outer(np.cos(a) * w, fwd) + np.outer(np.sin(a) * h, up))
    M.loft(rings, [HEAD] * 7, ["skin"] * 4 + ["blush"] * 2)


def build_eye(M):
    x_ax = EYE_AXIS
    fr = V(math.sin(EYE_YAW), -math.cos(EYE_YAW), 0)
    up = np.cross(x_ax, -fr)

    def cap(centre_dir, angles, r, mat, seg=16, sx=1.0):
        s = len(M.f)
        cd = unit(centre_dir)
        sx_ax = unit(np.cross(cd, up))
        uu = np.cross(sx_ax, cd)
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        rings = []
        for t in angles:
            t = math.radians(t)
            ring = np.outer(np.cos(a) * math.sin(t) * sx, sx_ax) + np.outer(np.sin(a) * math.sin(t), uu)
            rings.append(EYE + r * (ring + cd * math.cos(t)))
        ids = [M.add(q, HEAD) for q in rings]
        for p, q in itertools.pairwise(ids):
            M.bridge(p, q, mat)
        M.cap(ids[-1], mat, cd * r * (1 - math.cos(math.radians(angles[-1]))))
        M.orient(s, EYE)

    gaze = V(0.085, -1, 0.0)
    cap(fr, (72, 48, 24), EYE_R, "eye")
    cap(gaze, (28, 14), EYE_R + 0.0008, "iris")
    cap(gaze, (15,), EYE_R + 0.0016, "dark", 12)
    cap(V(0.085 + 0.15, -1, 0.13), (6,), EYE_R + 0.0019, "glint", 8)

    def lid(betas, r, mats, bone):
        s = len(M.f)
        al = np.radians(np.linspace(-84, 84, 13))
        ids = []
        for b, rr in zip(betas, r):
            b = np.radians(b + 0.0 * al)
            p = np.outer(np.sin(al), x_ax) + (np.cos(al) * np.cos(b))[:, None] * fr
            p = p + (np.cos(al) * np.sin(b))[:, None] * up
            ids.append(M.add(EYE + p * rr, {bone: 1.0}))
        for p, q, m in zip(ids, ids[1:], mats):
            M.bridge(p, q, m, closed=False)
        M.orient(s, EYE)

    R = EYE_R
    lid(
        (26, 22, 20, 29, 46, 64, 80, 98, 118),
        (R + 0.0005, R + 0.0030, R + 0.0072, R + 0.0072, R + 0.0058, R + 0.0058, R + 0.0058, R + 0.0055, R + 0.004),
        ["dark"] * 3 + ["skin"] * 5,
        "eyelid.L",
    )
    lid((-29, -31, -40, -58, -90), (R + 0.0004, R + 0.0014, R + 0.0010, R - 0.001, R - 0.004), ["skin"] * 4, "head")


def ribbon(M, pts, half, thick, mat):
    """Soft pad following points on the face; half = half height per point."""
    rings = []
    tang = np.gradient(pts, axis=0)
    for p, t, h in zip(pts, tang, half):
        n = p - (HEAD_C + V(0, 0.0, 0))
        n = unit(n - (n @ unit(t)) * unit(t))
        b = unit(np.cross(n, t))
        a = np.linspace(0, 2 * np.pi, 8, endpoint=False)
        rings.append(p + np.outer(np.cos(a) * h, b) + np.outer(np.sin(a) * thick * min(1, h / 0.003), n))
    M.loft(rings, [HEAD] * len(rings), mat)


def build_face(M):
    t = np.linspace(0, 1, 8)
    x = 0.024 + 0.088 * t
    z = 1.5465 + 0.0175 * smooth(0, 0.72, t) - 0.0125 * smooth(0.68, 1, t)
    half = 0.0098 * curve([0, 0.10, 0.5, 0.75, 1], [0.55, 1.0, 0.92, 0.62, 0.12], t)
    ribbon(M, face_point(x, z, 0.002), half, 0.0055, "hair")


def build_mouth(M):
    """Confident half smile: a firm line, one corner up, a glimpse of teeth."""
    x = np.linspace(-0.036, 0.044, 13)
    u = (x - x.mean()) / 0.040
    top = 1.4060 + 0.0062 * u**2 + 0.0040 * u + 0.0020 * np.clip(u, 0, 1) ** 2
    gap = 0.0115 * np.clip(1 - np.abs((u - 0.16) / 0.80) ** 2.6, 0, 1)
    low = top - np.maximum(gap, 0.0004)
    s = len(M.f)
    rows = [M.add(face_point(x, top + (low - top) * k, 0.0012), HEAD) for k in (0, 0.72, 1.0)]
    for a, b, m in zip(rows, rows[1:], ("white", "mouth")):
        M.bridge(a, b, m, closed=False)
    M.orient(s, HEAD_C)
    taper = np.sqrt(np.clip(1.04 - u**2, 0, 1))
    ribbon(M, face_point(x, top + 0.0003, 0.0010), 0.0011 + 0.0011 * taper, 0.0022, "mouth")
    ribbon(M, face_point(x, low - 0.0003, 0.0008), 0.0008 + 0.0008 * taper, 0.0018, "mouth")


# ---- hair and headband -------------------------------------------------------
def band_z(az):
    """Centre height of the headband: higher in front (az 0) than behind (pi)."""
    return 1.594 + 0.010 * np.cos(az)


def head_at(az, z, lift):
    d = np.stack([np.sin(az), -np.cos(az), np.zeros_like(az)], axis=1)
    o = np.stack([np.zeros_like(az), np.zeros_like(az), np.broadcast_to(z, az.shape)], axis=1)
    p = ray(head_sdf, o, d, 0.0, 0.3)
    return p + d * np.broadcast_to(lift, az.shape)[:, None]


def build_hair(M):
    az = np.linspace(0, 2 * np.pi, 24, endpoint=False)
    # headband
    rows = []
    for dz, lift in ((-0.0165, 0.004), (-0.0165, 0.016), (0, 0.0195), (0.0165, 0.016), (0.0165, 0.004)):
        rows.append(M.add(head_at(az, band_z(az) + dz, lift), HEAD))
    s = len(M.f)
    for a, b in itertools.pairwise(rows):
        M.bridge(a, b, "trim")
    M.orient(s, HEAD_C)

    # below the band: temples, round the ears, nape
    side = np.linspace(0.40 * np.pi, 1.60 * np.pi, 25)
    a = np.abs(side - np.pi) / np.pi  # 0 behind .. 0.6 temples
    line = curve(
        [0, 0.12, 0.24, 0.33, 0.40, 0.45, 0.49, 0.53, 0.56, 0.60],
        [1.395, 1.402, 1.425, 1.470, 1.522, 1.520, 1.478, 1.474, 1.505, 1.565],
        a,
    )
    rows = []
    for k, lift in ((0, 0.012), (0.3, 0.0155), (0.7, 0.0145), (0.93, 0.010), (1.0, -0.004)):
        rows.append(M.add(head_at(side, band_z(side) + (line - band_z(side)) * k, lift), HEAD))
    s = len(M.f)
    for p, q in itertools.pairwise(rows):
        M.bridge(p, q, "hair", closed=False)
    M.orient(s, HEAD_C)

    # crown
    rows = []
    for k in (0.0, 0.16, 0.36, 0.56, 0.76, 0.92):
        z = band_z(az) + (1.699 - band_z(az)) * k
        rows.append(M.add(head_at(az, z, 0.010 + 0.012 * math.sin(math.pi * min(k + 0.15, 1))), HEAD))
    s = len(M.f)
    for p, q in itertools.pairwise(rows):
        M.bridge(p, q, "hair")
    M.cap(rows[-1], "hair", (0, 0, 0.012))
    M.orient(s, HEAD_C)

    # chunky locks: root azimuth, root height, direction (x, y, z), length, width
    locks = [
        (-0.62, 1.640, (0.50, -0.62, 0.42), 0.175, 0.052),
        (-0.12, 1.640, (0.62, -0.58, 0.46), 0.185, 0.056),
        (0.42, 1.638, (0.85, -0.34, 0.40), 0.165, 0.052),
        (-1.10, 1.650, (0.45, -0.45, 0.42), 0.150, 0.054),
        (-0.40, 1.678, (0.70, -0.25, 0.60), 0.165, 0.060),
        (0.95, 1.640, (0.95, 0.10, 0.22), 0.130, 0.050),
        (-1.75, 1.650, (0.30, 0.62, 0.16), 0.130, 0.056),
        (0.90, 1.682, (0.80, 0.30, 0.42), 0.150, 0.060),
        (1.60, 1.645, (0.70, 0.60, 0.12), 0.130, 0.052),
        (-2.35, 1.655, (0.10, 0.90, 0.12), 0.130, 0.058),
        (2.35, 1.660, (0.40, 0.85, 0.20), 0.140, 0.058),
        (3.14, 1.672, (0.15, 0.95, 0.30), 0.145, 0.060),
    ]
    for la, z, d, length, width in locks:
        root = head_at(np.array([la]), z, -0.022)[0]
        out = unit(root - V(0, 0, 1.56))
        d = unit(d)
        # quadratic bend: leave the scalp, then sweep in the lock's direction
        p1 = root + unit(0.75 * out + 0.9 * d) * length * 0.48
        p2 = p1 + unit(d + V(0.10, 0, -0.38)) * length * 0.62
        rings = []
        for t, k in ((0, 0.90), (0.22, 1.0), (0.45, 0.95), (0.68, 0.74), (0.86, 0.46), (0.98, 0.17)):
            c = (1 - t) ** 2 * root + 2 * t * (1 - t) * p1 + t * t * p2
            tan = unit(2 * (1 - t) * (p1 - root) + 2 * t * (p2 - p1))
            flat = unit(np.cross(tan, out))
            nor = np.cross(flat, tan)
            q = np.linspace(0, 2 * np.pi, 6, endpoint=False)
            rings.append(c + np.outer(np.cos(q) * width * k, flat) + np.outer(np.sin(q) * width * 0.60 * k, nor))
        M.loft(rings, [HEAD] * 6, "hair")

    # knot and two tails behind the head
    knot = head_at(np.array([math.pi]), band_z(math.pi), 0.024)[0]
    q = np.linspace(0, 2 * np.pi, 8, endpoint=False)
    rings = [
        knot + V(x, 0, 0) + np.outer(np.cos(q) * r * 0.8, V(0, 1, 0)) + np.outer(np.sin(q) * r, V(0, 0, 1))
        for x, r in ((-0.016, 0.009), (-0.008, 0.016), (0.008, 0.016), (0.016, 0.009))
    ]
    M.loft(rings, [HEAD] * 4, "trim")
    for sg, ln in ((-1, 0.115), (1, 0.095)):
        rings, ws = [], []
        for t in np.linspace(0, 1, 6):
            c = knot + V(sg * (0.006 + 0.030 * t), 0.008 + 0.034 * math.sin(t * 1.9), -0.004 - ln * t)
            w = 0.010 + 0.007 * t
            rings.append(c + np.outer(np.cos(q) * w, V(1, 0.25 * sg, 0)) + np.outer(np.sin(q) * 0.0035, V(0, 1, 0.3)))
            s = float(smooth(0, 0.5, t))
            ws.append({"head": 1 - s, "band_tail": s})
        M.loft(rings, ws, "trim")


# ---- shoes -------------------------------------------------------------------
def build_shoe(M):
    def fw(y):
        a = float(smooth(-0.085, -0.150, y))
        return {"foot.L": 1 - a, "toe.L": a}

    # y (heel -> toe), half width, centre x, height of upper
    ys = [0.082, 0.072, 0.045, 0.010, -0.030, -0.070, -0.105, -0.140, -0.170, -0.192, -0.200]
    hw = [0.018, 0.034, 0.044, 0.045, 0.045, 0.050, 0.054, 0.053, 0.044, 0.028, 0.014]
    cx = [0.100, 0.100, 0.100, 0.101, 0.103, 0.104, 0.104, 0.102, 0.099, 0.097, 0.096]
    ht = [0.075, 0.098, 0.106, 0.103, 0.098, 0.080, 0.066, 0.057, 0.048, 0.038, 0.028]
    q = np.linspace(0, np.pi, 9)
    rings, ws = [], []
    for y, w, c, h in zip(ys, hw, cx, ht):
        x = c + w * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** 0.72
        z = 0.022 + (h - 0.022) * np.sin(q) ** 0.85
        top = np.stack([x, np.full(9, y), z], axis=1)
        under = np.array([(c - w * k, y, 0.018) for k in (0.6, 0.0, -0.6)])
        rings.append(np.vstack([top, under]))
        ws.append(fw(y))

    def upper_mat(k):
        def pick(i):
            if k >= 7:
                return "trim"
            return "shirt" if k in (3, 4) and i in (1, 2, 5, 6) else "white"

        return pick

    ids = [M.add(r, w) for r, w in zip(rings, ws)]
    for k, (a, b) in enumerate(itertools.pairwise(ids)):
        M.bridge(a, b, upper_mat(k))
    M.cap(ids[0], "white")
    M.cap(ids[-1], "trim")

    # sole: outline stacked upwards
    t = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    yy = -0.0595 + 0.1475 * np.cos(t)
    order = np.argsort(ys)
    wid = curve(np.array(ys)[order], np.array(hw)[order], np.clip(yy, -0.2, 0.082))
    mid = curve(np.array(ys)[order], np.array(cx)[order], np.clip(yy, -0.2, 0.082))
    side = np.sign(np.sin(t)) * np.maximum(wid, 0.001) * (np.abs(np.sin(t)) > 1e-6)
    prev, first = None, None
    for z, k, m in (
        (0.002, 0.88, "sole"),
        (0.0, 0.96, "sole"),
        (0.007, 1.07, "sole"),
        (0.014, 1.09, "sole"),
        (0.024, 1.08, "white"),
        (0.031, 1.04, "white"),
        (0.031, 0.90, "white"),
    ):
        lift = 0.012 * smooth(-0.14, -0.21, yy)
        pts = np.stack([mid + side * k, -0.0595 + (yy + 0.0595) * (0.96 + 0.045 * k), z + lift], axis=1)
        cur = M.add(pts, [fw(y) for y in yy])
        if prev:
            M.bridge(prev, cur, m)
        else:
            first = cur
        prev = cur
    M.cap(first, "sole")
    M.cap(prev, "white")

    # padded collar round the ankle, tongue, laces
    big = np.linspace(0, 2 * np.pi, 12, endpoint=False)
    small = np.linspace(0, 2 * np.pi, 8, endpoint=False)
    six = np.linspace(0, 2 * np.pi, 6, endpoint=False)
    ids = []
    for b in big:
        d = V(math.cos(b), math.sin(b), 0)
        c = V(0.1, 0.014, 0.096 + 0.012 * math.sin(b)) + d * V(0.0385, 0.048, 0)
        ids.append(M.add(c + np.outer(np.cos(six) * 0.0125, d) + np.outer(np.sin(six) * 0.0175, V(0, 0, 1)), fw(0)))
    for i in range(12):
        M.bridge(ids[i], ids[(i + 1) % 12], "shirt")
    rings = []
    for y, z, w in ((-0.030, 0.128, 0.018), (-0.036, 0.122, 0.024), (-0.050, 0.104, 0.024), (-0.072, 0.082, 0.022)):
        n = unit(V(0, -0.7, 0.72))
        rings.append(V(0.102, y, z) + np.outer(np.cos(small) * w, V(1, 0, 0)) + np.outer(np.sin(small) * 0.007, n))
    M.loft(rings, [fw(0)] * 4, "white")
    for y in (-0.058, -0.076, -0.094):
        h = float(np.interp(-y, -np.array(ys), ht))
        rings = []
        for u in np.linspace(-1, 1, 5):
            c = V(0.103 + 0.028 * u, y, h + 0.0035 - 0.012 * u * u)
            rings.append(c + np.outer(np.cos(small[::2]) * 0.0048, V(0, 1, 0)) + np.outer(np.sin(small[::2]) * 0.0045, V(0, 0, 1)))
        M.loft(rings, [fw(y)] * 5, "trim")


# ---- racket ------------------------------------------------------------------
RACKET_LEN = 0.60
GRIP_AT = 0.075  # hand centre, from the butt
SWEET = 0.445


def build_racket():
    """Local axes: +Y from butt to tip, Z = string normal."""
    M = Mesh()
    w = {"racket": 1.0}

    def tube(path, r, mat, seg=6, flat=1.0, closed=False):
        path = np.asarray(path, float)
        n = len(path)
        tan = np.roll(path, -1, 0) - np.roll(path, 1, 0) if closed else np.gradient(path, axis=0)
        q = np.linspace(0, 2 * np.pi, seg, endpoint=False) + np.pi / seg
        rr = np.broadcast_to(r, (n,))
        rings = []
        for p, t, k in zip(path, tan, rr):
            s = unit(np.cross(unit(t), V(0, 0, 1)))
            rings.append(p + np.outer(np.cos(q) * k, s) + np.outer(np.sin(q) * k * flat, V(0, 0, 1)))
        ids = M.loft(rings, [w] * n, mat, caps=not closed)
        if closed:
            M.bridge(ids[-1], ids[0], mat if isinstance(mat, str) else mat[0])

    h = HANDLE_R
    ys = [0, 0.004, 0.014, 0.018, 0.16, 0.172, 0.176]
    tube([(0, y, 0) for y in ys], [h * 1.1, h * 1.25, h * 1.22, h, h, h * 0.95, h * 0.75], "grip", 8)
    tube([(0, 0.168, 0), (0, 0.18, 0)], [h * 1.12, h * 1.08], "trim", 8)
    cy, a, b = 0.445, 0.128, 0.158
    e = np.linspace(0, 2 * np.pi, 32, endpoint=False) - np.pi / 2
    oval = np.stack([a * np.cos(e), cy + b * np.sin(e), 0 * e], axis=1)
    tube(oval, 0.0088, "frame", 6, 1.35, closed=True)
    for sg in (-1, 1):
        t = np.linspace(0, 1, 6)
        x = sg * (0.007 + 0.075 * t**1.35)
        y = 0.174 + (0.325 - 0.174) * t
        tube(np.stack([x, y, 0 * t], axis=1), 0.0088, "frame", 6, 1.2)
    thin = 0.0013
    for x in np.linspace(-a * 0.86, a * 0.86, 11):
        dy = b * math.sqrt(1 - (x / a) ** 2)
        tube([(x, cy - dy, 0), (x, cy + dy, 0)], thin, "string", 4)
    for y in np.linspace(-b * 0.88, b * 0.88, 13):
        dx = a * math.sqrt(1 - (y / b) ** 2)
        tube([(-dx, cy + y, 0), (-0.0, cy + y, 0.0006), (dx, cy + y, 0)], thin, "string", 4)
    return M


# racket frame in the LEFT rest hand (mirrored for the right one)
GRIP_C = hand_point(0.060, 0.0, -(0.0195 + HANDLE_R))
GRIP_DIR = unit(W_AX * math.cos(GRIP_TILT) + ARM * math.sin(GRIP_TILT))


def build_athlete():
    M = Mesh()
    neck = build_body(M)
    build_head(M, neck)
    build_ear(M)
    build_eye(M)
    build_face(M)
    build_shoe(M)
    M.mirror()
    build_mouth(M)
    build_hair(M)
    return M


# ---- skeleton ----------------------------------------------------------------
def skeleton():
    """name -> (head, tail, parent); parents always come first."""
    B = {
        "root": (V(0, 0, 0), V(0, 0.12, 0), None),
        "hips": (V(0, 0.004, 0.76), V(0, 0.004, 0.86), "root"),
        "spine": (V(0, 0.004, 0.88), V(0, 0.002, 1.00), "hips"),
        "chest": (V(0, 0.002, 1.02), V(0, 0.01, 1.24), "spine"),
        "neck": (V(0, 0.012, 1.275), V(0, 0.006, 1.345), "chest"),
        "head": (V(0, 0.006, 1.350), V(0, 0.006, 1.68), "neck"),
        "band_tail": (V(0, 0.195, 1.57), V(0, 0.235, 1.46), "head"),
    }
    left = {
        "eyelid.L": (EYE, EYE + V(0, -0.07, 0), "head"),
        "clavicle.L": (V(0.03, -0.005, 1.225), SHOULDER, "chest"),
        "deltoid.L": (SHOULDER, SHOULDER + ARM * 0.06, "clavicle.L"),
        "upper_arm.L": (SHOULDER, ELBOW, "clavicle.L"),
        "upper_arm_twist.L": (SHOULDER, SHOULDER + ARM * 0.1, "upper_arm.L"),
        "elbow.L": (ELBOW, ELBOW + ARM * 0.05, "upper_arm.L"),
        "forearm.L": (ELBOW, WRIST, "upper_arm.L"),
        "forearm_twist.L": (ELBOW + ARM * 0.1, WRIST, "forearm.L"),
        "hand.L": (WRIST, WRIST + ARM * 0.08, "forearm.L"),
    }
    for f in FINGERS:
        j = finger_joints(f)
        for k in range(3):
            left[f"{f}_{k + 1}.L"] = (j[k], j[k + 1], f"{f}_{k}.L" if k else "hand.L")
    j = thumb_joints()
    for k in range(3):
        left[f"thumb_{k + 1}.L"] = (j[k], j[k + 1], f"thumb_{k}.L" if k else "hand.L")
    left |= {
        "thigh_mid.L": (HIP, HIP + V(0, 0, -0.08), "hips"),
        "thigh.L": (HIP, KNEE, "hips"),
        "knee.L": (KNEE, KNEE + V(0, 0, -0.05), "thigh.L"),
        "shin.L": (KNEE, ANKLE, "thigh.L"),
        "foot.L": (ANKLE, BALL, "shin.L"),
        "toe.L": (BALL, TOE, "foot.L"),
    }
    mx = V(-1, 1, 1)
    B |= left
    B |= {flip(n): (h * mx, t * mx, flip(p)) for n, (h, t, p) in left.items()}
    B["racket"] = (GRIP_C * mx, (GRIP_C + GRIP_DIR * 0.3) * mx, "hand.R")
    return B


# ---- grip: close the fingers until they touch the handle ---------------------
def rot(axis, ang):
    a, c, s = unit(axis), math.cos(ang), math.sin(ang)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) * c + s * K + (1 - c) * np.outer(a, a)


CURL = np.cross(ARM, PALM)


def chain(joints, mats):
    """Points of a finger after applying cumulative rotations to its bones."""
    p, out = joints[0], [joints[0]]
    for k in range(3):
        p = p + mats[k] @ (joints[k + 1] - joints[k])
        out.append(p)
    return out


def handle_gap(p, q, r):
    """Smallest gap between the far part of segment p-q and the handle."""
    pts = p + np.linspace(0.55, 1, 8)[:, None] * (q - p)
    rel = pts - GRIP_C
    al = rel @ GRIP_DIR
    d = np.linalg.norm(rel - al[:, None] * GRIP_DIR, axis=1)
    return d.min() - HANDLE_R - r


def grip_pose():
    """Cumulative rotation matrices (hand space, left side) per finger bone."""
    pose = {}
    for name, (_, _, r, _) in FINGERS.items():
        j = finger_joints(name)
        ang = [0.0, 0.0, 0.0]
        for k, limit in enumerate((95, 105, 80)):
            for deg in range(0, limit + 1, 1):
                ang[k] = math.radians(deg)
                mats = [rot(CURL, sum(ang[: i + 1])) for i in range(3)]
                c = chain(j, mats)
                if handle_gap(c[k], c[k + 1], r * 0.93) < 0 and deg > 8:
                    break
        for k in range(3):
            pose[f"{name}_{k + 1}"] = rot(CURL, sum(ang[: k + 1]))
    # thumb: search the pose that lies on the handle from the other side
    j, r, rng = thumb_joints(), 0.0145, np.random.default_rng(4)
    side = np.cross(GRIP_DIR, PALM)
    if side @ ARM < 0:
        side = -side
    bend = unit(np.cross(THUMB_DIR, PALM))
    best, best_cost = None, 1e9
    for _ in range(9000):
        x = rng.uniform((-60, -60, -40, -10, -5), (80, 60, 60, 60, 60))
        base = rot(ARM, math.radians(x[0])) @ rot(PALM, math.radians(x[1])) @ rot(THUMB_DIR, math.radians(x[2]))
        m1 = base
        m2 = base @ rot(bend, math.radians(x[3]))
        m3 = m2 @ rot(bend, math.radians(x[4]))
        c = chain(j, (m1, m2, m3))
        cost = 0
        for k in range(3):
            g = handle_gap(c[k], c[k + 1], r)
            cost += 400 * max(0, -g - 0.001) + (30 * max(0, g - 0.002) if k else 0)
        tip = c[3] - GRIP_C
        cost += 14 * abs(tip @ PALM - (HANDLE_R + 0.008)) + 14 * abs(tip @ GRIP_DIR - 0.045)
        cost += 14 * abs(tip @ side - 0.012) + 0.0015 * np.abs(x).sum()
        if cost < best_cost:
            best, best_cost = (m1, m2, m3), cost
    for k in range(3):
        pose[f"thumb_{k + 1}"] = best[k]
    return pose


def relaxed_pose(curl=(22, 30, 18)):
    pose = {}
    for i, name in enumerate(FINGERS):
        s = 0
        for k in range(3):
            s += math.radians(curl[k] * (0.8 + 0.12 * i))
            pose[f"{name}_{k + 1}"] = rot(CURL, s)
    ax = unit(np.cross(THUMB_DIR, PALM))
    for k, a in enumerate((8, 20, 34)):
        pose[f"thumb_{k + 1}"] = rot(ax, math.radians(a))
    return pose
