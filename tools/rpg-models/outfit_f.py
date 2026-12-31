"""ชุดพื้นของตัวละครหญิง: เสื้อคอตั้งคล้องคอ ผ้านุ่งป้ายขอบทอ เข็มขัดหนังถัก รองเท้าสาน — ปั้นเป็นเปลือกของตัวฐานใน body.py"""

import math

import body as B
import numpy as np
import sculpt as S
from sculpt import cap, ell, shell, smax, smin, smoothstep, union

BELT_Z = 1.056
SKIRT = (
    (1.125, 0.126, 0.092, 0.012),
    (1.07, 0.133, 0.098, 0.012),
    (0.975, 0.176, 0.127, 0.017),
    (0.86, 0.191, 0.138, 0.017),
    (0.6, 0.198, 0.14, 0.012),
    (0.23, 0.215, 0.15, 0.01),
)  # สูง กว้างครึ่ง ลึกครึ่ง กลาง
HEM, EDGE_HALF, HEM_HALF = 0.232, 0.021, 0.026


# ---------- เสื้อ ----------
def bodice(P):
    """ผิวใต้เสื้อ: ลำตัว + อกเรียบเป็นทรงเดียวแบบผ้าตึง"""
    return smin(B.torso(P), ell(P, (0, -0.036, 1.345), (0.114, 0.056, 0.075)), 0.055)


def halter_top(P):
    """ความสูงขอบบนของเสื้อ และช่องหยดน้ำใต้ปก"""
    x, y, z = P
    ax = np.abs(x)
    top = np.interp(ax, (0.0, 0.047, 0.075, 0.105, 0.14, 0.2), (1.535, 1.527, 1.474, 1.43, 1.385, 1.35))
    top = top + (1.295 - top) * smoothstep(-0.03, 0.045, y)  # หลังเปิดถึงใต้สะบัก
    return top, np.maximum((ax - 0.0185 * np.clip((1.504 - z) / 0.05, 0, 2)) * 0.93, np.maximum(1.45 - z, y))


def halter_hold(P):
    """1 = ใต้เสื้อและริมเสื้อ ขยับตามลำตัว ไม่ตามแขน → 0 เมื่อพ้นขอบเสื้อ ผิวกับเสื้อจึงไม่แยกกันตอนยกแขน"""
    top, _ = halter_top(P)
    return smoothstep(0.038, 0.004, (P[2] - top) * 0.72) * smoothstep(0.03, 0.014, bodice(P))


def under_halter(P):
    """< 0 = ผิวตัวที่เสื้อคลุมมิด ซ่อนได้"""
    top, slit = halter_top(P)
    return np.maximum(np.maximum((P[2] - top) * 0.72, -slit) + 0.012, np.maximum(bodice(P) - 0.004, 1.0 - P[2]))


def halter(P):
    x, y, z = P
    ax, th = np.abs(x), np.arctan2(x, -y)
    top, slit = halter_top(P)
    pleat = 0.0013 * np.sin(ax * 330 + 1.4 * np.sin(ax * 90 + 9 * z) + 0.6) * smoothstep(1.43, 1.51, z) * smoothstep(0.012, 0.022, ax) * (y < 0)  # จีบรูดใต้ปก
    crumple = 0.0042 * np.sin((z + 0.018 * np.sin(2 * th + 0.7) + 0.01 * np.sin(5 * th)) * 135) * smoothstep(1.25, 1.14, z)  # ผ้าย่นเหนือเอว
    hem = 0.0012 * smoothstep(0.0075, 0.0055, top - z)  # ขอบพับเย็บ
    for x0, z0, sx, tilt in ((0.1, 1.29, 1, 0.9), (0.1, 1.29, -1, 0.75), (0.085, 1.2, 1, -0.5), (0.09, 1.215, -1, -0.45)):  # รอยดึงจากรักแร้และเอว
        a, b = x * sx - x0, z - z0
        crumple = crumple + 0.0032 * np.exp(-(((b - tilt * a) / 0.008) ** 2) - ((a + 0.02) / 0.035) ** 2) * (y < 0.03)
    d = smax(shell(bodice(P), 0.0005, 0.0068 + pleat + crumple + hem), np.maximum((z - top) * 0.72, 1.07 - z), 0.0018)
    return smax(d, -slit, 0.0016)


def collar(P):
    """ปกตั้งพับแบน เอียงขึ้นไปทางหลังคอ ชายล่างผายออก"""
    x, y, z = P
    h = z - 1.5315 - 0.29 * (y + 0.045)
    flare = 0.002 + 0.0028 * smoothstep(0.013, -0.013, h)
    seam = 0.0006 * np.exp(-(((np.abs(x) - 0.04) / 0.0016) ** 2)) * (y < 0) + 0.0008 * np.exp(-((x / 0.0012) ** 2)) * (y > 0)  # รอยต่อปก
    d = B.torso(P) - flare
    return smax(shell(d, -0.004, 0.0046 - seam), np.maximum(np.abs(h) * 0.96 - 0.0135, S.length(x, y - 0.012) - 0.0655), 0.0014)


def halter_weights(P):
    """น้ำหนักเดียวกับผิวใต้เสื้อ · ชายเสื้อใต้ขอบผ้านุ่งขยับตามสะโพกเหมือนผ้านุ่ง"""
    k = smoothstep(1.17, 1.115, P[2])
    out = {b: w * (1 - k) for b, w in B.skin_weights(P).items()}
    out["hips"] = out["hips"] + k
    return out


# ---------- ผ้านุ่ง ----------
def skirt_base(P):
    """ทรงผ้านุ่งก่อนใส่รอยย่น (ระยะผิวนอก)"""
    x, y, z = P
    zs, rx, ry, cy = zip(*SKIRT)
    order = np.argsort(zs)
    zs, rx, ry, cy = (np.array(v)[order] for v in (zs, rx, ry, cy))

    def at(v):
        near = [np.interp(z + dz, zs, v) for dz in (-0.045, -0.015, 0.015, 0.045)]
        return (sum(near) / 4).astype(np.float32)

    a, b, c = at(rx), at(ry), at(cy)
    k0, k1 = S.length(x / a, (y - c) / b), S.length(x / a**2, (y - c) / b**2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return np.where(z > 0.93, smin(d, np.maximum(bodice(P) - 0.0125, 0.9 - z), 0.012), d)  # เอวคลุมชายเสื้อเสมอ


def edge_at(z):
    """แนวชายผ้าป้ายด้านหน้าซ้ายของตัวละคร"""
    return np.interp(z, (0.2, 0.6, 1.06), (0.104, 0.112, 0.098))


def drape(P):
    """รอยพับของผ้า: เฉียงจากเข็มขัดลงหาชาย + คลื่นชายผ้า"""
    x, y, z = P
    th = np.arctan2(x, -y)
    low = smoothstep(1.0, 0.45, z)
    pull = np.exp(-(((th - 0.1) / 0.9) ** 2)) * smoothstep(1.05, 0.95, z) * smoothstep(0.62, 0.85, z)
    fold = 0
    for z0, lean, size, wide in ((0.985, 0.55, 0.0055, 0.011), (0.93, 0.75, 0.0075, 0.014), (0.855, 0.95, 0.006, 0.017), (0.765, 1.15, 0.005, 0.02)):  # รอยดึงแผ่จากปลายเข็มขัดลงไปทางขวา
        off = z - z0 - lean * (x - 0.09) - 0.012 * np.sin(x * 17 + z0 * 40)
        fold = fold + size * pull * smoothstep(0.1, 0.02, x) * (np.exp(-((off / wide) ** 2)) - 0.7 * np.exp(-(((off + 1.9 * wide) / (1.2 * wide)) ** 2)))
    for th0, lean, size in ((-0.75, 0.5, 0.009), (-0.25, 0.3, 0.007), (1.15, -0.4, 0.008), (1.9, 0.5, 0.008), (2.75, 0.75, 0.01), (-1.7, -0.35, 0.009), (-2.5, -0.6, 0.007)):
        off = (th - th0 - lean * (z - 0.55) + math.pi) % (2 * math.pi) - math.pi
        fold = fold + size * smoothstep(0.78, 0.4, z) * (np.exp(-((off / 0.07) ** 2)) - 0.8 * np.exp(-(((off - 0.13) / 0.08) ** 2)))
    wave = 0.0085 * low * np.sin(4 * th + 1.1 + 2.6 * z) + 0.005 * low * np.sin(9 * th - 5 * z + 1.3 * np.sin(6 * z))
    return fold + wave


def flap_on(P):
    """1 = ผ้าชั้นนอกที่ป้ายทับ (ขอบคมที่ชายหน้า จางหายไปทางหลัง)"""
    x, y, z = P
    over = smoothstep(0.0009, -0.0009, x - edge_at(z))
    side = np.where(y < 0.01, over, 0)
    return np.where(x < 0, smoothstep(0.12, 0.0, y), side)


def skirt_face(P):
    """ผิวนอกของผ้านุ่ง รวมรอยพับและชั้นป้าย"""
    return skirt_base(P) - drape(P) - 0.0052 * flap_on(P)


def hem_at(P):
    return HEM - 0.008 * flap_on(P) * smoothstep(-0.05, 0.1, P[0]) + 0.003 * np.sin(2 * np.arctan2(P[0], -P[1]))


def skirt(P):
    z = P[2]
    d = smax(shell(skirt_face(P), -0.0078, 0.0), np.maximum(hem_at(P) - z, z - 1.112), 0.002)
    return d


def skirt_shell(P):
    """ช่วงสะโพกสำหรับเกราะและของคาดที่พาดทับ"""
    return smax(skirt_base(P) - 0.004, P[2] - 1.09, 0.03)


def trim_uv(P):
    """พิกัดลายขอบ: (ตามยาว, ขวาง, ครึ่งกว้าง, ระยะจากขอบแถบ) แถบชายล่างรอบตัว + แถบตั้งริมผ้าป้าย ชนกันเป็นมุมฉาก"""
    x, y, z = P
    front = (y < 0.01) & (x > 0)
    v1, v2 = z - hem_at(P) - 0.009 - HEM_HALF, edge_at(z) - 0.006 - EDGE_HALF - x
    u1 = np.arctan2(x / 0.215, -(y - 0.01) / 0.15) * 0.186
    r1, r2 = np.abs(v1) - HEM_HALF, np.where(front, np.abs(v2) - EDGE_HALF, 1.0)
    r2 = np.maximum(r2, hem_at(P) + 0.009 - z)
    corner = front & (v2 < EDGE_HALF) & (r2 < 0.004)  # ตรงมุมใช้แถบตั้ง
    gap = np.where(front & (x < edge_at(z) + 0.001) & (v2 < -EDGE_HALF), 1.0, r1)  # ริมนอกแถบตั้งเป็นผ้าพื้น
    use = corner | (r2 < r1)
    return np.where(use, z - 0.25, u1), np.where(use, v2, v1), np.where(use, EDGE_HALF, HEM_HALF), np.minimum(gap, r2)


def skirt_trim(P):
    z = P[2]
    u, v, half, r = trim_uv(P)
    _, relief = motif(u, v, half)
    d = skirt_face(P)
    return smax(shell(d, -0.001, 0.0011 + relief), np.maximum(r, z - BELT_Z), 0.0008)


def motif(u, v, half):
    """ลายจก: ข้าวหลามตัดเส้นหนาเรียงแถว สามเหลี่ยมเล็กคั่น เส้นประสองขอบ → (สี, ความนูน)"""
    t = 0.0013  # หนึ่งเส้นด้าย
    s = half / 0.026
    a, b = (np.floor(u / t) + 0.5) * t / s, (np.floor(v / t) + 0.5) * t / s
    c = np.abs(S.cell(a / 0.0385, 1)) * 0.0385
    q = np.abs(b)
    ring = np.abs(c + q - 0.0136) - 0.0022
    heart = c + q - 0.0058
    wing = np.maximum(np.abs(c + 0.0 - 0.01925) + 0.9 * np.abs(q - 0.0145) - 0.0048, 0.0105 - q)
    dash = np.maximum(np.abs(q - 0.0206) - 0.00095, np.where(S.cell(u / 0.0042, 1) > 0.2, 1, -1))
    gold = np.minimum(np.minimum(ring, wing), dash) < 0
    rim = q > 0.0228
    col = np.stack([np.full(np.shape(u), k, np.float32) for k in (0.47, 0.13, 0.12)], -1)
    for k, on in (((0.4, 0.085, 0.09), heart < 0), ((0.62, 0.17, 0.13), rim), ((0.8, 0.39, 0.2), gold)):
        col = np.where(on[..., None], np.array(k, np.float32), col)
    weft = 0.5 + 0.5 * np.cos(2 * math.pi * v / t) * np.cos(2 * math.pi * u / (2 * t))
    return col * (0.84 + 0.2 * weft)[..., None], 0.0007 * gold + 0.0003 * weft


def trim_paint(P):
    u, v, half, _ = trim_uv(P)
    return motif(u, v, half)[0]


def skirt_weights(P):
    """ชายผ้ากว้างเฉลี่ยสองขา ผ้าหน้าจึงตึงข้ามระหว่างเข่า ไม่แยกเป็นขากางเกง"""
    back = smoothstep(-0.02, 0.07, P[1])  # ผ้าหลังตามหน้าแข้งที่เตะขึ้น
    k = smoothstep(-0.15, 0.15, P[0]) * (1 - back) + smoothstep(-0.09, 0.09, P[0]) * back
    hips = smoothstep(0.8, 1.02, P[2])
    shin = 0.6 * smoothstep(0.6, 0.3, P[2]) * (1 - back) + 0.97 * smoothstep(0.62, 0.42, P[2]) * back
    out = {"hips": hips}
    for s, w in ((".L", k), (".R", 1 - k)):
        out["thigh" + s], out["shin" + s] = (1 - hips) * w * (1 - shin), (1 - hips) * w * shin
    return out


# ---------- เข็มขัด ----------
def belt_uv(P):
    x, y, z = P
    return np.arctan2(x / 0.14, -(y - 0.012) / 0.104) * 0.123, z - BELT_Z + 0.004 * np.cos(np.arctan2(x, -y))


def belt(P):
    """เข็มขัดหนังถักลายก้างปลา ปลายสอดเป็นหนังเรียบ"""
    u, v = belt_uv(P)
    p = 0.0155
    s1, s2 = (u + v) / p, (u - v) / p
    f1, f2 = s1 - np.floor(s1), s2 - np.floor(s2)
    over = (np.floor(s1) + np.floor(s2)) % 2 < 1
    plait = np.where(over, np.sin(math.pi * f1) ** 0.6 * (0.72 + 0.28 * np.sin(math.pi * f2)), np.sin(math.pi * f2) ** 0.6 * (0.72 + 0.28 * np.sin(math.pi * f1)))
    d = skirt_base(P)
    band = smax(shell(d, 0.003, 0.0085 + 0.006 * plait), np.abs(v) - 0.0215 - 0.0014 * np.sin(2 * math.pi * u / p), 0.003)
    front = P[1] < 0
    tip = smax(shell(d, 0.01, 0.0172), np.maximum(S.length(np.maximum(np.abs(u - 0.088) - 0.012, 0) * 1.1, v) - 0.0205, 0.074 - u), 0.0025)
    keeper = smax(shell(d, 0.004, 0.0185), np.maximum(np.abs(u - 0.052) - 0.0055, np.abs(v) - 0.025), 0.003)
    return np.where(front, np.minimum(band, np.minimum(tip, keeper)), band)


def buckle(P):
    """หัวเข็มขัดทองเหลืองสี่เหลี่ยมมนมีเข็มกลัด"""
    u, v = belt_uv(P)
    d = skirt_base(P) - 0.017
    a, b = np.abs(u + 0.004) - 0.0165, np.abs(v) - 0.022
    frame = np.abs(S.length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - 0.0075)
    ring = S.length(frame, d) - 0.0037
    pin = S.length(np.maximum(np.abs(u + 0.002) - 0.021, 0), v, d - 0.0024) - 0.0021
    return np.maximum(np.minimum(ring, pin), P[1])


# ---------- รองเท้าสาน ----------
def sole(P):
    s, _ = B.foot_shape(P)
    shape = union(0.05, cap(s, (0, 0.036, 0.007), (0, -0.04, 0.007), 0.037, 0.04), cap(s, (0, -0.04, 0.007), (0.005, -0.136, 0.007), 0.044, 0.052))
    welt = 0.0012 * smoothstep(0.0012, 0.0, np.abs(P[2] - 0.0085))
    return smax(shape + welt, np.abs(P[2] - 0.0065) - 0.0065, 0.0025)


def sandal(P):
    """สายหนัง: หูหนีบ สายไขว้หลังเท้า พันข้อเท้าสองรอบ"""
    s, _ = B.foot_shape(P)
    x, y, z = s
    leg = B.leg(P)
    toe = np.where((y < -0.045) & (z > 0.012), np.abs(y + 0.128 - 1.05 * np.abs(x + 0.016)) * 0.7 - 0.0042, 1)
    cross = np.where((z > 0.01) & (z < 0.135), np.minimum(np.abs(z - 0.086 - 0.95 * x + 0.42 * y), np.abs(z - 0.086 + 0.95 * x + 0.42 * y)) * 0.7 - 0.0043, 1)
    wrap = np.minimum(np.abs(z - 0.142 - 0.05 * x), np.abs(z - 0.1535 + 0.06 * x)) - 0.0048
    bands = np.minimum(np.minimum(toe, cross), wrap)
    out = smax(shell(leg, 0.0, 0.0036), bands, 0.0012)
    clip = smax(S.box(s, (0.041, 0.012, 0.148), (0.005, 0.009, 0.0085), 0.002), -S.box(s, (0.046, 0.012, 0.148), (0.01, 0.0055, 0.005), 0.001), 0.001)
    return np.minimum(out, np.maximum(clip, leg - 0.0075))


# ---------- วัสดุ ----------
def linen(name, color, slub, grain=0.35, scale=1.0):
    """ผ้าทอ: เส้นด้ายตั้งและนอนจากคลื่นรบกวนที่ยืดคนละแกน จึงไม่ต้องมี UV"""
    m = S.material(name, (color, 0.86, 0.0), sheen=0.12, dirt=0.4)
    nt = m.node_tree
    new, wire = nt.nodes.new, nt.links.new
    bs, co = nt.nodes["Principled BSDF"], new("ShaderNodeTexCoord")
    threads = []
    for size in ((1500, 1500, 55), (45, 45, 1500)):
        place, tex = new("ShaderNodeMapping"), new("ShaderNodeTexNoise")
        place.inputs["Scale"].default_value = [v * scale for v in size]
        tex.inputs["Scale"].default_value, tex.inputs["Detail"].default_value = 1, 1
        wire(co.outputs["Object"], place.inputs["Vector"])
        wire(place.outputs[0], tex.inputs["Vector"])
        threads.append(tex.outputs[0])
    add = new("ShaderNodeMath")
    wire(threads[0], add.inputs[0])
    wire(threads[1], add.inputs[1])
    bump = new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = grain, 0.0015
    wire(add.outputs[0], bump.inputs["Height"])
    wire(bump.outputs[0], bs.inputs["Normal"])
    ramp, mix = new("ShaderNodeMapRange"), new("ShaderNodeMix")
    ramp.inputs[1].default_value, ramp.inputs[2].default_value = 0.98, 1.4
    wire(add.outputs[0], ramp.inputs[0])
    mix.data_type = "RGBA"
    mix.inputs[7].default_value = S.rgb(slub)
    old = bs.inputs["Base Color"].links[0].from_socket
    wire(ramp.outputs[0], mix.inputs[0])
    wire(old, mix.inputs[6])
    wire(mix.outputs[2], bs.inputs["Base Color"])


def materials():
    linen("wrap", "#a34d3a", "#c47d62")
    linen("skirt", "#4c342b", "#79584a")
    S.material("trim", ("#80201d", 0.88, 0.0), tint=True, sheen=0.1, grain=0.25, grain_scale=900, dirt=0.3)
    S.material("plait", ("#54301f", 0.42, 0.0), grain=0.25, grain_scale=260, dirt=0.75, gloss=0.5)
    S.material("sandal", ("#6d4129", 0.55, 0.0), grain=0.25, grain_scale=300, dirt=0.45)
    S.material("brass", ("#8f7550", 0.4, 1.0), grain=0.2, grain_scale=160, dirt=0.5)


def build(wear, add, f):
    """ชุด cloth = เสื้อ ผ้านุ่ง เข็มขัด · sandals แยกชุด เพราะถอดเมื่อสวมรองเท้าอื่น"""
    round_hips = ((-0.26, -0.19, 0.2), (0.26, 0.19, 1.13))
    wear("cloth")
    add("breast_cloth", halter, (-0.2, -0.18, 1.05), (0.2, 0.16, 1.57), 0.0016 * f, "wrap", halter_weights, ratio=0.5, smooth=1)
    add("collar", collar, (-0.1, -0.1, 1.48), (0.1, 0.11, 1.61), 0.0009 * f, "wrap", "neck", smooth=1, ratio=0.6)
    add("skirt", skirt, *round_hips, 0.0019 * f, "skirt", skirt_weights, smooth=3, ratio=0.5)
    add("skirt_trim", skirt_trim, *round_hips, 0.0009 * f, "trim", skirt_weights, paint=trim_paint, smooth=0)
    waist = ((-0.19, -0.15, 1.01), (0.19, 0.16, 1.1))
    add("plait_belt", belt, *waist, 0.0011 * f, "plait", "hips", smooth=1, ratio=0.6)
    add("plait_buckle", buckle, (-0.06, -0.15, 1.01), (0.06, -0.05, 1.1), 0.0008 * f, "brass", "hips", smooth=1)
    wear("sandals")
    foot = ((0.04, -0.2, -0.004), (0.22, 0.12, 0.2))
    add("sandal_sole", sole, *foot, 0.0013 * f, "sandal", "foot.L", mirror=True, smooth=1, ratio=0.5)
    add("sandal_strap", sandal, *foot, 0.0011 * f, "sandal", ["foot.L", "shin.L"], mirror=True, smooth=1, ratio=0.6)
