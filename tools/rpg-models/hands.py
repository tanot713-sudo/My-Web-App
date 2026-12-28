"""มือตัวหญิง: นิ้วแยกจริง 5 นิ้ว กระดูกนิ้วข้างละ 15 ชิ้น และรูปมือ (ผ่อน กำ แบ หยิบ)

รูปมือไม่อยู่ในแอ็กชัน เพราะท่าเดินเดียวกันใช้ทั้งตอนถือดาบ ถือธนู และมือเปล่า
render_sprites.py และ check_fit.py จึงเรียก pose() ทุกเฟรมตามของที่ถือ
พิกัดในไฟล์นี้ = แกนแขน (u หลังมือ+, v นิ้วโป้ง+, w ปลายนิ้ว+) นับ w จากข้อมือ
"""

import math
from functools import lru_cache
from itertools import pairwise

import body as B
import numpy as np
import sculpt as S
from mathutils import Matrix, Vector
from sculpt import cap, ell, smax, smin, smoothstep

# ชี้ กลาง นาง ก้อย: โคนนิ้ว, ความยาวสามข้อ, รัศมีโคน→ปลาย, กาง (องศา), งอตอนผ่อน (สามข้อ)
FINGERS = (
    ((0.0035, 0.0305, 0.084), (0.036, 0.0225, 0.0175), (0.0099, 0.0091, 0.0082, 0.0066), 5, (16, 26, 14)),
    ((0.0055, 0.0100, 0.087), (0.040, 0.0255, 0.0185), (0.0101, 0.0093, 0.0084, 0.0068), 1, (20, 30, 16)),
    ((0.0040, -0.0105, 0.083), (0.037, 0.0240, 0.0180), (0.0096, 0.0089, 0.0080, 0.0065), -3, (24, 34, 18)),
    ((0.0010, -0.0295, 0.075), (0.029, 0.0185, 0.0160), (0.0088, 0.0080, 0.0072, 0.0058), -8, (28, 36, 20)),
)
THUMB = ((-0.003, 0.025, 0.020), (-0.014, 0.0445, 0.049), (-0.0225, 0.0505, 0.077), (-0.030, 0.0495, 0.100))
THUMB_R = (0.0135, 0.0108, 0.0096, 0.0074)
HOLD = (B.GRIP[0], B.GRIP[2] - B.WRIST_AT)  # แกนด้ามอาวุธ (u, w)
LIMIT = (85, 108, 72)  # งอได้มากสุดของแต่ละข้อ


# ---------- รูปมือ = ทิศของกระดูกนิ้วแต่ละชิ้น ----------
def ray(bend, splay):
    """ทิศนิ้วเมื่องอเข้าฝ่ามือ bend องศา"""
    a, s = math.radians(bend), math.radians(splay)
    return Vector((-math.sin(a) * math.cos(s), math.sin(s), math.cos(a) * math.cos(s)))


def curl(bends, spread=1.0):
    """bends = งอสามข้อของแต่ละนิ้ว → ทิศสะสม"""
    out = []
    for (_, _, _, splay, _), b in zip(FINGERS, bends):
        out.append([ray(sum(b[: j + 1]), splay * spread) for j in range(3)])
    return out


def axis(radius):
    """ของที่หนากว่าด้ามอาวุธอยู่ห่างฝ่ามือออกไป"""
    return HOLD[0] - max(0.0, radius - 0.0165)


@lru_cache(None)
def wrap(radius):
    """งอสามข้อของแต่ละนิ้วให้แนบรอบด้ามรัศมีนี้ที่สุด โดยยังดูเป็นมือคน"""
    a, b, c = np.meshgrid(np.arange(30, LIMIT[0], 3.0), np.arange(61, LIMIT[1], 3.0), np.arange(20, LIMIT[2], 3.0), indexing="ij")
    out = []
    for base, long, r, _, _ in FINGERS:
        x, y, total = base[0] - axis(radius), base[2] - HOLD[1], 0.0
        cost = ((a - 58) / 40) ** 2 + ((b - 85) / 40) ** 2 + ((c - 45) / 40) ** 2
        for j, bend in enumerate((a, b, c)):
            total = total + np.radians(bend)
            for t in (0.35, 0.65, 1.0):
                gap = np.hypot(x - np.sin(total) * long[j] * t, y + np.cos(total) * long[j] * t) - radius - r[j] - (r[j + 1] - r[j]) * t
                cost = cost + (gap / 0.004) ** 2 * np.where(gap < 0, 4.0, 1.0)
            x, y = x - np.sin(total) * long[j], y + np.cos(total) * long[j]
        k = np.unravel_index(np.argmin(cost), cost.shape)
        out.append((float(a[k]), float(b[k]), float(c[k])))
    return out


def chain(points):
    return [(Vector(b) - Vector(a)).normalized() for a, b in pairwise(points)]


def thumb_to(first, tip, pole):
    """นิ้วโป้ง: ข้อโคนชี้ไปทาง first แล้วสองข้อปลายงอให้ปลายนิ้วถึงจุด tip พอดี"""
    a, b, c = ((Vector(q) - Vector(p)).length for p, q in pairwise(THUMB))
    d = (Vector(first) - Vector(THUMB[0])).normalized()
    return [d, *S.two_bone(Vector(THUMB[0]) + d * a, tip, b, c, pole)]


def grip(radius):
    """กำด้าม: สี่นิ้วโอบจากหลังมือ นิ้วโป้งอ้อมอีกด้านมาทับนิ้วชี้กับนิ้วกลาง"""
    u, w = axis(radius), HOLD[1]
    r = radius + THUMB_R[3]
    return curl(wrap(radius), 0.35), thumb_to((u - 0.008, 0.043, w - 0.036), (u - r - 0.0075, 0.014, w - 0.006), (-0.6, 0.6, -0.5))


def fist():
    """กำมือเปล่า ปลายนิ้วแตะอุ้งมือ"""
    bends = [(76, 98, 58), (78, 100, 58), (80, 100, 60), (80, 98, 60)]
    return curl(bends, 0.2), thumb_to((-0.026, 0.043, 0.046), (-0.0480, 0.006, 0.078), (-0.6, 0.6, -0.3))


def pinch():
    """หยิบของชิ้นเล็ก: ปลายนิ้วโป้งแตะปลายนิ้วชี้ นิ้วที่เหลืองอผ่อน"""
    dirs = curl([(52, 52, 16), (49, 46, 20), (40, 42, 22), (34, 40, 22)], 0.5)
    base, long, r, _, _ = FINGERS[0]
    end = Vector(base) + sum((d * n for d, n in zip(dirs[0], long)), Vector())
    pad = Vector((dirs[0][2].x, 0, dirs[0][2].z)).cross(Vector((0, 1, 0))).normalized()  # ด้านท้องนิ้ว
    pad = pad if pad.z < 0 else -pad
    tip = end + pad * (r[3] + THUMB_R[3] - 0.0012) + Vector((0, 0.002, 0))
    return dirs, thumb_to((-0.028, 0.044, 0.044), tip, (-0.5, 0.8, -0.2))


REST = curl([f[4] for f in FINGERS]), chain(THUMB)
SHAPES = {
    "relax": lambda: REST,
    "open": lambda: (curl([(2, 6, 4), (0, 6, 4), (2, 7, 4), (4, 8, 4)], 2.0), chain((THUMB[0], (-0.012, 0.050, 0.044), (-0.013, 0.069, 0.066), (-0.012, 0.081, 0.086)))),
    "loose": lambda: (curl([(38, 52, 26), (42, 56, 28), (46, 58, 28), (48, 58, 28)], 0.5), chain((THUMB[0], (-0.018, 0.044, 0.048), (-0.034, 0.046, 0.072), (-0.045, 0.040, 0.092)))),
    "ready": lambda: (curl([(30, 30, 10), (32, 30, 12), (30, 30, 14), (28, 30, 14)], 1.0), thumb_to((-0.022, 0.050, 0.042), (-0.056, 0.066, 0.086), (-0.5, 0.8, -0.2))),  # อ้านิ้วก่อนหยิบ
    "fist": fist,
    "pinch": pinch,
}
HANDLE = {"royal_arms": 0.0172, "sword": 0.0165, "axe": 0.0148, "dagger": 0.0152, "staff": 0.0146, "bow": 0.0165}  # รัศมีด้ามตรงที่กำ


def shape(name):
    """ชื่อรูปมือ, ชื่ออาวุธ (= กำด้ามนั้นพอดี) หรือ "hold:0.03" (= จับของทรงกระบอกรัศมี 3 ซม.)"""
    if name.startswith("hold:"):
        return grip(float(name[5:]))
    return grip(HANDLE[name]) if name in HANDLE else SHAPES[name]()


# ---------- กระดูก ----------
def joints():
    """จุดข้อของทุกนิ้วในท่าพัก: [(ชื่อ, จุด 4 จุด, รัศมี)]"""
    out = [("t", [Vector(p) for p in THUMB], THUMB_R)]
    for i, ((base, long, r, _, _), dirs) in enumerate(zip(FINGERS, REST[0])):
        pts = [Vector(base)]
        for d, n in zip(dirs, long):
            pts.append(pts[-1] + d * n)
        out.append((f"f{i}", pts, r))
    return out


JOINTS = joints()


def bones():
    out = {}
    for n, pts, _ in JOINTS:
        for j in range(3):
            a, b = (tuple(B.ARM.world(p.x, p.y, p.z + B.WRIST_AT)) for p in pts[j : j + 2])
            out[f"{n}{j}.L"] = (a, b, f"{n}{j - 1}.L" if j else "hand.L")
    return out


def is_finger(name):
    return name[0] in "tf" and name[1:-2].isdigit() and len(name) <= 5


def turns(name):
    """การหมุนของกระดูกนิ้วซ้ายแต่ละชิ้นเทียบกับมือ (แกนตัวละคร)"""
    axes = Matrix((B.ARM.u, B.ARM.v, B.ARM.w)).transposed()
    fingers, thumb = shape(name)
    out = {}
    for key, now, rest in [("t", thumb, REST[1])] + [(f"f{i}", d, REST[0][i]) for i, d in enumerate(fingers)]:
        g = Matrix.Identity(3)
        for j in range(3):  # หมุนน้อยที่สุดต่อจากข้อก่อนหน้า นิ้วจึงไม่บิด
            g = (g @ rest[j]).rotation_difference(now[j]).to_matrix() @ g
            out[f"{key}{j}"] = axes @ g @ axes.transposed()
    return out


def apply(rig, side, name, other=None, k=0.0):
    """ตั้งรูปมือข้างหนึ่ง (side = ".L"/".R") · ผสมไปหารูปมือ other ได้ด้วย k"""
    if "f00" + side not in rig.pose.bones:
        return
    if B.SEX != "f":  # เรียกจากสคริปต์เรนเดอร์ที่ยังไม่ได้ตั้งโครง
        B.shape("f")
    flip = Matrix.Diagonal((-1, 1, 1))
    a, b = turns(name), turns(other) if other else None
    for n in a:
        p = f"{n[:-1]}{int(n[-1]) - 1}" if n[-1] != "0" else None

        def local(t, n=n, p=p):
            m = (t[p].transposed() if p else Matrix.Identity(3)) @ t[n]
            m = flip @ m @ flip if side == ".R" else m
            rest = rig.data.bones[n + side].matrix_local.to_3x3()
            return (rest.transposed() @ m @ rest).to_quaternion()

        q = local(a)
        pb = rig.pose.bones[n + side]
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = q.slerp(local(b), k) if b else q


LEFT = {"k_cleave": "open", "k_bash": "fist", "k_cry": "fist", "k_slam": "fist", "m_fire": "open", "m_ice": "open", "m_heal": "open", "m_meteor": "open", "r_dash": "open", "r_poison": "open", "r_smoke": "open", "r_kill": "loose"}  # มือซ้ายของท่าสกิล (skills.py)

STRING = {"a_multi": (0, 2, 4), "a_power": (0, 1), "a_rain": (0, 1), "a_focus": ()}  # เฟรมที่มือขวากำสายธนู (skills.py) นอกนั้นแบ


def held(wear, action, i):
    """รูปมือ (ซ้าย, ขวา) ของชุดที่สวม ณ เฟรมเกมที่ i"""
    arm = next((w for w in wear if w in HANDLE), None)
    if arm == "bow":
        left = "relax" if action == "die" and i >= 3 else "bow"
        if action == "atk_bow":
            return left, "fist" if 0.5 <= i < 4.5 else "open" if i < 5.5 else "relax"
        if action in STRING:
            return left, "fist" if round(i) in STRING[action] else "open" if i < 9.5 else "relax"
        return left, "relax"
    left = LEFT.get(action, "fist" if arm == "royal_arms" else "open" if action == "atk_staff" and 2 < i < 6.5 else "loose" if action in ("atk", "walk", "hit") else "relax")
    return left, arm or "relax"


def ease_wrist(rig, amount):
    """มือขวาว่าง: ข้อมือคลายมาตามแนวแขน ไม่หักแบบตอนถืออาวุธ · เป็นคอนสเตรนต์ จึงไม่แก้คีย์ของท่า"""
    pb = rig.pose.bones["hand.R"]
    c = pb.constraints.get("ease") or pb.constraints.new("COPY_ROTATION")
    c.name, c.target, c.subtarget, c.influence = "ease", rig, "forearm.R", amount


def pose(rig, wear, action, i):
    """เรียกหลังตั้งเฟรมทุกครั้ง · ชายไม่มีกระดูกนิ้วจึงไม่มีผล"""
    if "f00.R" not in rig.pose.bones:
        return
    ease_wrist(rig, 0.0 if action in ("pick", "atk_bow", *STRING) or any(w in HANDLE and w != "bow" for w in wear) else 0.9)
    if action == "pick":  # แบมือเข้าหา → หยิบ → ยกขึ้น
        apply(rig, ".L", "relax")
        apply(rig, ".R", "ready", "pinch", float(smoothstep(2.2, 4, np.float64(i))))
        return
    left, right = held(wear, action, i)
    apply(rig, ".L", left)
    apply(rig, ".R", right)


# ---------- ผิว ----------
def local(P):
    u, v, w = B.ARM.local(P)
    return u, v, w - B.WRIST_AT


def digits(L):
    """ระยะถึงแต่ละนิ้ว"""
    return [S.path(L, *S.curve([tuple(p) for p in pts], r, 4), 0.0008) for _, pts, r in JOINTS]


def palm(P, L):
    d = smax(B.arm(P) + 0.0007 - 0.0013 * smoothstep(-0.022, -0.008, L[2]), L[2] - 0.010, 0.012)  # ข้อมือต่อเนื่องจากผิวแขน
    d = smin(d, cap(L, (0.001, 0, 0.004), (0.002, 0, 0.020), 0.0185, 0.0185), 0.010)
    for (base, _, r, _, _), root in zip(FINGERS, (0.014, 0.005, -0.005, -0.013)):
        d = smin(d, cap(L, (0.003, root, 0.012), (base[0] - 0.0005, base[1], base[2] - 0.002), 0.0145, r[0] + 0.0012), 0.012)
    d = smin(d, ell(L, (-0.006, 0.021, 0.033), (0.0145, 0.0145, 0.027)), 0.012)  # เนินโป้ง
    d = smin(d, ell(L, (-0.0045, -0.0195, 0.032), (0.012, 0.0125, 0.030)), 0.012)  # สันมือ
    return d + 0.0035 * np.exp(-(((L[1] + 0.002) / 0.013) ** 2) - ((L[2] - 0.048) / 0.02) ** 2) * (L[0] < 0)  # อุ้งมือ


def nails(L):
    """เล็บ 0–1 บนหลังปลายนิ้ว"""
    k = np.zeros(np.shape(L[0]), np.float32)
    for n, pts, r in JOINTS:
        a, b = pts[2], pts[3]
        w = (b - a).normalized()
        side = Vector((0.75, 0.66, 0)) if n == "t" else Vector((1, 0, 0))
        up = (side - w * side.dot(w)).normalized()
        q = [x - y for x, y in zip(L, b)]
        s, h = (sum(x * y for x, y in zip(q, ax)) for ax in (w, up))
        c = sum(x * y for x, y in zip(q, w.cross(up)))
        e = ((s + 0.0002) / 0.0072) ** 2 + (c / (r[3] * 0.80)) ** 2
        k = np.maximum(k, smoothstep(1.12, 0.92, e) * (h > r[3] * 0.35))
    return k


def hand(P):
    L = local(P)
    d = palm(P, L)
    ds = digits(L)
    out = smin(d, ds[0], 0.012)
    for e in ds[1:]:  # นิ้วกลมกลืนกับฝ่ามือ แต่ไม่ติดกันเอง
        out = np.minimum(out, smin(d, e, 0.007))
    for _, pts, r in JOINTS[1:]:  # ข้อนิ้วนูนบนหลังมือ
        out = smin(out, ell(L, (pts[0].x + 0.0022, pts[0].y, pts[0].z - 0.002), (0.0085, 0.0075, 0.0120)), 0.008)
        for j in (1, 2):
            crease = S.length(*[a - b for a, b in zip(L, pts[j] + Vector((r[j], 0, r[j] * 0.3)))])
            out = out - 0.0005 * np.exp(-((crease / 0.005) ** 2))
    return np.maximum(out - 0.0004 * nails(L), -0.022 - L[2])


def glove_edge(P):
    """ขอบถุงมือเปิดนิ้ว (ลบ = ใต้ถุงมือ): สี่นิ้วตัดที่โคนนิ้ว นิ้วโป้งตัดตั้งฉากเหนือข้อปลาย"""
    L = local(P)
    a, b = THUMB[2], THUMB[3]
    along = sum((x - p) * d for x, p, d in zip(L, a, (Vector(b) - Vector(a)).normalized()))
    return np.maximum(L[2] - 0.094, along - 0.003 - 8 * np.maximum(0, digits(L)[0] - 0.007))


def paint(P):
    """ปลายนิ้วและข้อนิ้วอมชมพู เล็บสีอ่อน"""
    L = local((np.abs(P[0]), P[1], P[2]))
    warm = np.zeros(np.shape(L[0]), np.float32)
    for _, pts, r in JOINTS:
        tip = S.length(*[a - b for a, b in zip(L, pts[3])])
        warm = np.maximum(warm, smoothstep(0.018, 0.004, tip))
        for j in (0, 1):
            knuckle = S.length(*[a - b for a, b in zip(L, pts[j] + Vector((r[j], 0, 0)))])
            warm = np.maximum(warm, 0.45 * smoothstep(0.010, 0.003, knuckle))
    col = np.array(B.skin_tone(), np.float32) * (1 - warm[..., None] * np.array((0.0, 0.10, 0.10), np.float32))
    k = nails(L)[..., None]
    return col * (1 - k) + np.array((0.86, 0.62, 0.52), np.float32) * k


def weights(P):
    """ผิวแต่ละจุดตามนิ้วที่ใกล้สุด ไล่น้ำหนักนุ่มตรงข้อ · ถุงมือใช้ชุดเดียวกัน"""
    L = local(P)
    gaps = digits(L)
    near = [1 / (np.maximum(e, 0) + 0.0022) ** 5 for e in gaps]
    total = sum(near)
    # ห่างนิ้วออกไปบนหลังมือค่อยๆ เป็นของมือ ผิวจึงไม่ย่นตอนนิ้วโป้งหุบ
    near = [m * smoothstep(0.015, 0.001, e) for m, e in zip(near, gaps)]
    out, left = {}, 1 - sum(near) / total
    for (n, pts, r), m in zip(JOINTS, near):
        m = m / total
        dirs = chain(pts)
        ks = []
        for j in range(3):
            back = dirs[j - 1] if j else Vector((0, 0, 1)) if n != "t" else dirs[0]
            t = (back + dirs[j]).normalized()
            reach = r[j] * (1.15 if j else 1.25)
            ks.append(smoothstep(-reach, reach, sum((a - b) * c for a, b, c in zip(L, pts[j], t))))
        run = m
        left = left + m * (1 - ks[0])
        for j in range(3):
            run = run * ks[j]
            out[f"{n}{j}.L"] = run * (1 - ks[j + 1]) if j < 2 else run
    k = smoothstep(-0.022, 0.024, L[2])
    out = {n: w * k for n, w in out.items()}
    out["hand.L"], out["forearm.L"] = left * k, 1 - k
    return out


def plate(P):
    """แผ่นทองหลังมือ แนบถุงมือ รูปกลีบบัว (หญิง)"""
    u, v, w = local(P)
    leaf = S.length(v / 0.034, (w - 0.045) / 0.040) - 1 - 0.10 * np.abs(np.cos(3 * np.arctan2(v, w - 0.045)))
    return smax(S.shell(hand(P), 0.0012, 0.0068), np.maximum(leaf * 0.030, 0.002 - u), 0.004)
