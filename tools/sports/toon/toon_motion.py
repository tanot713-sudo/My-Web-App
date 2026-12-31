"""Motions of the toon tennis player: pure numpy, any time in seconds -> pose.

A pose is {bone: (3x3 rotation away from rest, head position)} in the space of
the armature. The player faces -Y; its right hand (racket) is on -X.
"""

import math

import numpy as np
import toon_shape as S
from toon_shape import V, curve, rot, smooth, unit

FPS = 30
WRIST_SOFT, WRIST_MAX = 34, 50
BONES = S.skeleton()
MX = np.diag([-1.0, 1, 1])
X, Y, Z = np.eye(3)
GRIP = S.grip_pose()
RELAX = S.relaxed_pose()
FIST = S.relaxed_pose((48, 62, 40))


# ---- rotations ---------------------------------------------------------------
def ypr(yaw, pitch=0.0, roll=0.0):
    """Degrees. yaw + = turn to the player's left, pitch + = lean forward."""
    return (
        rot(Z, math.radians(yaw))
        @ rot(X, math.radians(pitch))
        @ rot(Y, math.radians(roll))
    )


def to_quat(m):
    w = math.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    x = math.sqrt(max(0, 1 + m[0, 0] - m[1, 1] - m[2, 2])) / 2
    y = math.sqrt(max(0, 1 - m[0, 0] + m[1, 1] - m[2, 2])) / 2
    z = math.sqrt(max(0, 1 - m[0, 0] - m[1, 1] + m[2, 2])) / 2
    k = int(np.argmax((w, x, y, z)))
    if k == 0:
        q = (
            w,
            (m[2, 1] - m[1, 2]) / 4 / w,
            (m[0, 2] - m[2, 0]) / 4 / w,
            (m[1, 0] - m[0, 1]) / 4 / w,
        )
    elif k == 1:
        q = (
            (m[2, 1] - m[1, 2]) / 4 / x,
            x,
            (m[0, 1] + m[1, 0]) / 4 / x,
            (m[0, 2] + m[2, 0]) / 4 / x,
        )
    elif k == 2:
        q = (
            (m[0, 2] - m[2, 0]) / 4 / y,
            (m[0, 1] + m[1, 0]) / 4 / y,
            y,
            (m[1, 2] + m[2, 1]) / 4 / y,
        )
    else:
        q = (
            (m[1, 0] - m[0, 1]) / 4 / z,
            (m[0, 2] + m[2, 0]) / 4 / z,
            (m[1, 2] + m[2, 1]) / 4 / z,
            z,
        )
    return np.array(q)


def to_mat(q):
    w, x, y, z = q / np.linalg.norm(q)
    return np.array(
        [
            (1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)),
            (2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)),
            (2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)),
        ]
    )


def slerp(a, b, t):
    q = to_quat(a.T @ b)
    if q[0] < 0:
        q = -q
    ang = 2 * math.acos(min(1, q[0]))
    return a if ang < 1e-6 else a @ rot(q[1:], ang * t)


def swing_twist(m, axis):
    q = to_quat(m)
    tw = np.array([q[0], *(axis * (q[1:] @ axis))])
    n = np.linalg.norm(tw)
    tw = tw / n if n > 1e-6 else np.array([1.0, 0, 0, 0])
    if tw[0] < 0:
        tw = -tw
    t = to_mat(tw)
    return m @ t.T, t, 2 * math.atan2(tw[1:] @ axis, tw[0])


def frame(a, b):
    a = unit(a)
    b = unit(np.asarray(b, float) - (np.asarray(b, float) @ a) * a)
    return np.stack([a, b, np.cross(a, b)], axis=1)


# ---- body solver -------------------------------------------------------------
def rest(name):
    return BONES[name][0]


def off(child, parent):
    return rest(child) - rest(parent)


def racket_hand(r, s):
    """Rotation of the right hand for racket direction r and palm direction s."""
    return frame(r, s) @ frame(MX @ S.GRIP_DIR, MX @ S.PALM).T


def left_hand(fingers, palm):
    return frame(fingers, palm) @ frame(S.ARM, S.PALM).T


GRIP_OFF = MX @ (S.GRIP_C - S.WRIST)
SHOULDER_MID = V(0, 0.004, 1.197)


def solve(st):
    P = {"root": (np.eye(3), V(0, 0, 0))}
    H, C, N = st["hips_r"], st["chest_r"], st["head_r"]
    hips = rest("hips") + st["hips_p"]
    P["hips"] = (H, hips)
    mid = slerp(H, C, 0.5)
    spine = hips + H @ off("spine", "hips")
    P["spine"] = (mid, spine)
    chest = spine + mid @ off("chest", "spine")
    P["chest"] = (C, chest)
    neck = chest + C @ off("neck", "chest")
    P["neck"] = (slerp(C, N, 0.45), neck)
    head = neck + P["neck"][0] @ off("head", "neck")
    P["head"] = (N, head)
    P["band_tail"] = (
        N @ st.get("tail", np.eye(3)),
        head + N @ off("band_tail", "head"),
    )
    for s, sg in (("L", 1), ("R", -1)):
        ax = S.EYE_AXIS * V(1, sg, sg)
        lid = N @ rot(ax, math.radians(st.get("lid", 0)))
        P[f"eyelid.{s}"] = (lid, head + N @ off(f"eyelid.{s}", "head"))

    info = {}
    centre = chest + C @ (SHOULDER_MID - rest("chest"))
    yaw = st["frame_r"]
    for s in ("R", "L"):  # racket first: the left hand may hold it
        m = np.eye(3) if s == "L" else MX
        clav0 = chest + C @ off(f"clavicle.{s}", "chest")
        sh0 = off(f"upper_arm.{s}", f"clavicle.{s}")
        hand = st[f"hand_r.{s}"]
        loose = None if isinstance(hand, np.ndarray) else hand
        tgt = centre + yaw @ st[f"hand_p.{s}"]
        if s == "R":
            tgt = tgt - hand @ GRIP_OFF
        else:
            k = st.get("throat", 0.0)
            if k > 0:  # the left hand cradles the throat of the racket
                rr, grip = P["racket"]
                on = grip + rr @ (MX @ S.GRIP_DIR) * 0.125
                lh = rr @ left_hand_on_throat()
                tgt = (
                    tgt * (1 - k)
                    + (on - lh @ (S.hand_point(0.085, 0, -0.034) - S.WRIST)) * k
                )
        # shoulder blade follows the arm
        d = C.T @ (tgt - (clav0 + C @ sh0))
        d = m @ d / (S.UPPER + S.FORE)
        up = float(np.clip(4 + 28 * (d[2] + 0.35), 0, 32))
        fw = float(np.clip(-24 * d[1] - 14 * min(d[0], 0), -14, 32))
        cl = rot(Z, -math.radians(fw)) @ rot(Y, -math.radians(up))
        CL = C @ (m @ cl @ m)
        P[f"clavicle.{s}"] = (CL, clav0)
        sh = clav0 + CL @ sh0
        U, F, el, wr = two_bone(
            sh, tgt, yaw @ st[f"pole.{s}"], m @ S.ARM, -Y, S.UPPER, S.FORE
        )
        axis = m @ S.ARM
        sw, tw, _ = swing_twist(CL.T @ U, axis)
        P[f"deltoid.{s}"] = (
            CL @ slerp(np.eye(3), sw @ slerp(np.eye(3), tw, 0.2), 0.5),
            sh,
        )
        P[f"upper_arm.{s}"] = (U, sh)
        P[f"upper_arm_twist.{s}"] = (CL @ sw @ slerp(np.eye(3), tw, 0.3), sh)
        P[f"elbow.{s}"] = (slerp(U, F, 0.5), el)
        P[f"forearm.{s}"] = (F, el)
        if loose:  # free hand: (forearm turn, wrist bend) in degrees
            local = rot(S.ARM, math.radians(loose[0])) @ rot(
                S.CURL, math.radians(loose[1])
            )
            hand = F @ m @ local @ m
            if s == "L" and st.get("throat", 0) > 0:
                hand = slerp(hand, lh, st["throat"])
        bend, tw, ang = swing_twist(F.T @ hand, axis)
        deg = math.degrees(math.acos(np.clip((np.trace(bend) - 1) / 2, -1, 1)))
        if deg > WRIST_SOFT:  # the wrist gives way gently, the racket follows
            room = WRIST_MAX - WRIST_SOFT
            keep = WRIST_SOFT + room * (1 - math.exp(-(deg - WRIST_SOFT) / room))
            hand = F @ slerp(np.eye(3), bend, keep / deg) @ tw
        P[f"forearm_twist.{s}"] = (
            F @ slerp(np.eye(3), tw, 0.85),
            el + F @ off(f"forearm_twist.{s}", f"forearm.{s}"),
        )
        P[f"hand.{s}"] = (hand, wr)
        fore = F @ axis
        info[f"wrist.{s}"] = math.degrees(
            math.acos(np.clip(fore @ (hand @ axis), -1, 1))
        )
        info[f"twist.{s}"] = math.degrees(ang) * (1 if s == "L" else -1)
        info[f"elbow.{s}"] = math.degrees(math.acos(np.clip((U @ axis) @ fore, -1, 1)))
        info[f"reach.{s}"] = np.linalg.norm(tgt - sh) / (S.UPPER + S.FORE)
        fingers = GRIP if s == "R" else st.get("fingers.L", RELAX)
        for f in ("thumb", *S.FINGERS):
            pos = wr + hand @ off(f"{f}_1.{s}", f"hand.{s}")
            for k in (1, 2, 3):
                r = hand @ (m @ fingers[f"{f}_{k}"] @ m)
                P[f"{f}_{k}.{s}"] = (r, pos)
                if k < 3:
                    pos = pos + r @ off(f"{f}_{k + 1}.{s}", f"{f}_{k}.{s}")
        if s == "R":
            P["racket"] = (hand, wr + hand @ GRIP_OFF)

    for s in ("L", "R"):
        x, y, z, fyaw, pitch = st[f"foot.{s}"]
        m = 1 if s == "L" else -1
        yw = ypr(fyaw)
        R = yw @ rot(X, math.radians(pitch))
        ballp, heel = V(0.1 * m, S.BALL[1], 0), V(0.1 * m, S.HEEL_Y, 0)
        ank = rest(f"foot.{s}")
        if pitch >= 0:
            a = V(x, y, z) + R @ (ank - ballp)
        else:
            a = V(x, y, z) + yw @ (heel - ballp) + R @ (ank - heel)
        hip = hips + H @ off(f"thigh.{s}", "hips")
        pole = yw @ -Y * 0.65 + H @ -Y * 0.35 + V(0.10 * m, 0, 0)
        ax = unit(S.KNEE - S.HIP) * V(m, 1, 1)
        l1, l2 = np.linalg.norm(S.KNEE - S.HIP), np.linalg.norm(S.ANKLE - S.KNEE)
        info[f"leg.{s}"] = np.linalg.norm(a - hip) / (l1 + l2)
        ax2 = unit(S.ANKLE - S.KNEE) * V(m, 1, 1)
        U, F, kn, an = two_bone(hip, a, pole, ax, Y, l1, l2, ax2, 0.03)
        P[f"thigh.{s}"] = (U, hip)
        P[f"thigh_mid.{s}"] = (slerp(H, U, 0.5), hip)
        P[f"knee.{s}"] = (slerp(U, F, 0.5), kn)
        P[f"shin.{s}"] = (F, kn)
        P[f"foot.{s}"] = (R, an)
        bend = min(max(pitch, 0), 50) * float(smooth(0.20, 0.0, z))
        P[f"toe.{s}"] = (
            R @ rot(X, -math.radians(bend)),
            an + R @ off(f"toe.{s}", f"foot.{s}"),
        )
    return P, info


def two_bone(root, target, pole, axis, flex, l1, l2, axis2=None, soft=0.07):
    """pole = where the middle joint points; flex = rest side the limb folds to."""
    axis2 = axis if axis2 is None else axis2
    d = target - root
    dist = np.linalg.norm(d)
    full = l1 + l2
    lim = (1 - soft) * full  # soft stop: the limb never snaps straight
    if dist > lim:
        dist = lim + 0.9 * soft * full * (
            1 - math.exp(-(dist - lim) / (0.9 * soft * full))
        )
    dist = max(dist, 0.25 * full)
    d = unit(d)
    c = np.clip((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)
    p = unit(pole - (pole @ d) * d)
    u = d * c + p * math.sqrt(1 - c * c)
    mid = root + u * l1
    end = root + d * dist
    low = unit(end - mid)
    U = frame(u, -p) @ frame(axis, flex).T
    F = frame(low, -p) @ frame(axis2, flex).T
    return U, F, mid, end


def left_hand_on_throat():
    """Left hand relative to the racket hand (rest axes): palm against the throat."""
    return left_hand((-0.861, -0.145, 0.487), (0.490, -0.493, 0.719))


# ---- key helpers -------------------------------------------------------------
def track(keys, t):
    ks = sorted(keys)
    return curve(ks, [keys[k] for k in ks], t)


def loop(keys, p):
    """Periodic track over phase 0..1."""
    ks = sorted(keys)
    x = [k + o for o in (-1, 0, 1) for k in ks]
    return curve(x, [keys[k] for _ in (0, 1, 2) for k in ks], p % 1)


def quat_track(keys, t, periodic=False):
    ks = sorted(keys)
    q = [to_quat(keys[k]) for k in ks]
    if periodic:
        ks, q = [k + o for o in (-1, 0, 1) for k in ks], q * 3
        t = t % 1
    q = [np.array(v) for v in q]
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0:
            q[i] = -q[i]
    return to_mat(curve(ks, q, t))


READY_P = (-0.045, -0.285, -0.215)
READY_R = racket_hand((0.34, -0.66, 0.66), (0.80, 0.55, 0.05))
LEFT_P = (0.10, -0.30, -0.12)
LEFT_R = (-20, 0)
POLE_R, POLE_L = (-0.62, 0.42, -0.72), (0.62, 0.42, -0.72)


def blink(t, *at):
    return S.LID_CLOSE * max(
        [0] + [float(smooth(0, 0.07, t - a) * smooth(0.19, 0.09, t - a)) for a in at]
    )


# ---- 1. ready stance ---------------------------------------------------------
IDLE = 2.0


def idle(t):
    w = 2 * math.pi * t / IDLE
    bob = 0.5 - 0.5 * math.cos(2 * w)  # two small bounces per loop
    sway = math.sin(w)
    late = math.sin(w - 0.5)
    breathe = math.sin(2 * w - 1.1)
    st = {
        "hips_p": V(0.020 * sway, 0.045, -0.090 + 0.026 * bob),
        "hips_r": ypr(2.5 * sway, 15, 2.0 * sway),
        "chest_r": ypr(-2.0 * late, 21 + 1.4 * breathe - 1.6 * bob, -1.5 * late),
        "head_r": ypr(-1.0 * late, 2 + 1.2 * math.sin(2 * w - 0.9), -1.5 * late),
        "hand_p.R": V(*READY_P) + V(0.006 * late, 0, 0.010 * math.sin(2 * w - 0.8)),
        "hand_r.R": rot(Y, math.radians(3 * late)) @ READY_R,
        "hand_p.L": V(*LEFT_P),
        "hand_r.L": LEFT_R,
        "pole.R": V(*POLE_R),
        "pole.L": V(*POLE_L),
        "throat": 1.0,
        "lid": blink(t, 1.18),
        "tail": rot(X, math.radians(-8 * math.sin(2 * w - 1.6)))
        @ rot(Y, math.radians(7 * math.sin(w - 1.2))),
    }
    st["frame_r"] = ypr(-2.0 * late)
    for s, sg in (("L", 1), ("R", -1)):
        heel = 9 + 9 * bob + 3 * sg * -sway
        st[f"foot.{s}"] = (0.205 * sg, -0.10, 0.0, 16 * sg, heel)
    return st


# ---- 2. run ------------------------------------------------------------------
RUN = 20 / FPS
RUN_SPEED = 2.8
STANCE = 0.34
STRIDE = RUN_SPEED * RUN


def run_foot(p, sg):
    p = p % 1
    front = -0.292
    back = front + STRIDE * STANCE
    if p <= STANCE:
        y, z = front + STRIDE * p, 0.0
    else:
        s = STANCE
        y = curve(
            [s, s + 0.07, 0.50, 0.62, 0.74, 0.86, 0.95, 1.0],
            [back, back + 0.085, back + 0.10, 0.17, -0.15, -0.395, -0.358, front],
            p,
        )
        z = curve(
            [s, s + 0.07, 0.50, 0.62, 0.74, 0.86, 0.95, 1.0],
            [0, 0.085, 0.27, 0.30, 0.23, 0.125, 0.035, 0],
            p,
        )
        y = float(y)
    pitch = loop(
        {
            0.0: -7,
            0.06: 0,
            0.16: 2,
            0.26: 24,
            STANCE: 52,
            0.43: 84,
            0.54: 88,
            0.68: 48,
            0.82: 8,
            0.93: -8,
        },
        p,
    )
    return (0.072 * sg, float(y), float(z), 3 * sg, float(pitch))


def run(t):
    p = (t / RUN) % 1  # right foot lands at 0, left foot at 0.5
    w = 2 * math.pi * p
    z = loop(
        {
            0.0: -0.036,
            0.10: -0.066,
            0.34: -0.014,
            0.42: 0.0,
            0.5: -0.036,
            0.60: -0.066,
            0.84: -0.014,
            0.92: 0.0,
        },
        p,
    )
    twist = math.cos(w - 0.15)
    arm = math.cos(w - 0.35)
    ya, yb = 13 * twist, -17 * math.cos(w - 0.35)
    fa, ba = 0.5 + 0.5 * arm, 0.5 - 0.5 * arm  # left arm forward / right arm forward
    st = {
        "hips_p": V(-0.012 * math.sin(w + 0.6), 0.0, float(z)),
        "hips_r": ypr(ya, 9, -3.5 * math.sin(w + 0.6)),
        "chest_r": ypr(yb, 15 + 2 * math.cos(2 * w - 1), 2.5 * math.sin(w + 0.3)),
        "head_r": ypr(-3 * math.cos(w - 0.6), 3 + 1.5 * math.cos(2 * w - 1.4), 0),
        "frame_r": ypr(yb),
        "hand_p.L": V(0.255, 0.145, -0.215) * (1 - fa)
        + V(0.115, -0.300, -0.045) * fa
        + V(0.03, 0, -0.05) * 4 * fa * ba,
        "hand_r.L": (15, 0),
        "pole.L": V(0.40, 0.85, -0.45),
        "hand_p.R": V(-0.300, -0.030, -0.235) * (1 - ba)
        + V(-0.170, -0.275, -0.165) * ba
        + V(-0.03, 0, -0.035) * 4 * fa * ba,
        "hand_r.R": slerp(
            racket_hand((-0.28, -0.80, 0.42), (0.95, -0.25, 0.1)),
            racket_hand((-0.20, -0.92, 0.26), (0.975, -0.20, 0.06)),
            ba,
        ),
        "pole.R": V(-0.42, 0.85, -0.42),
        "fingers.L": FIST,
        "lid": blink(t, 0.25) if t > RUN else 0,
        "tail": rot(X, math.radians(58 + 14 * math.sin(2 * w - 1.0)))
        @ rot(Y, math.radians(12 * math.sin(w - 1.0))),
    }
    st["foot.R"] = run_foot(p, -1)
    st["foot.L"] = run_foot(p + 0.5, 1)
    return st


# ---- 3. forehand -------------------------------------------------------------
HIT = 33 / FPS
SWING = 2.6

HIP_YAW = {
    0: 0,
    0.25: 0,
    0.42: -28,
    0.62: -52,
    0.86: -58,
    0.98: -34,
    HIT: -6,
    1.28: 20,
    1.5: 30,
    1.75: 26,
    2.15: 6,
    2.45: 0,
    SWING: 0,
}
CHEST_YAW = {
    0: 0,
    0.25: 0,
    0.42: -38,
    0.62: -80,
    0.88: -100,
    0.99: -76,
    HIT: -24,
    1.28: 24,
    1.5: 48,
    1.75: 44,
    2.15: 10,
    2.45: 0,
    SWING: 0,
}


def forehand_hand_keys():
    """time -> (grip position in the chest-yaw frame, racket dir, palm dir)."""
    w = {
        0.42: ((-0.115, -0.295, -0.13), (-0.04, -0.78, 0.62), (0.80, -0.20, -0.1)),
        0.52: ((-0.200, -0.275, -0.050), (-0.24, -0.48, 0.84), (0.45, -0.75, -0.1)),
        0.62: (
            (-0.265, -0.225, 0.005),
            (-0.170, -0.050, 0.984),
            (-0.105, -0.993, 0.054),
        ),
        0.8: ((-0.358, -0.085, 0.043), (-0.092, 0.566, 0.819), (-0.861, -0.458, 0.220)),
        0.93: (
            (-0.367, -0.051, -0.172),
            (-0.234, 0.972, 0.017),
            (-0.966, -0.234, 0.111),
        ),
        1.02: (
            (-0.352, -0.145, -0.269),
            (-0.747, 0.665, -0.004),
            (-0.654, -0.733, 0.187),
        ),
        1.06: (
            (-0.337, -0.213, -0.261),
            (-0.894, 0.270, 0.357),
            (-0.222, -0.960, 0.171),
        ),
        HIT: (
            (-0.308, -0.288, -0.226),
            (-0.889, -0.127, 0.440),
            (0.138, -0.990, -0.006),
        ),
        1.19: (
            (-0.173, -0.410, -0.061),
            (-0.257, -0.621, 0.740),
            (0.948, -0.309, 0.070),
        ),
        1.25: ((-0.058, -0.401, 0.038), (0.272, -0.309, 0.911), (0.962, 0.086, -0.258)),
        1.31: ((0.037, -0.374, 0.109), (0.495, -0.200, 0.846), (0.852, 0.303, -0.427)),
        1.38: ((0.093, -0.319, 0.142), (0.668, 0.462, 0.583), (0.741, -0.344, -0.576)),
        1.47: ((0.137, -0.246, 0.158), (0.786, 0.611, -0.096), (0.594, -0.789, -0.161)),
        1.62: ((0.160, -0.221, 0.142), (0.651, 0.716, -0.253), (0.649, -0.698, -0.304)),
        1.8: ((0.149, -0.226, 0.117), (0.669, 0.718, -0.193), (0.645, -0.689, -0.330)),
        2.08: ((0.028, -0.315, -0.076), (0.615, -0.131, 0.778), (0.668, 0.611, -0.425)),
    }
    pos, ori = {0: READY_P, 0.25: READY_P}, {0: READY_R, 0.25: READY_R}
    for t, (p, r, s) in w.items():
        pos[t], ori[t] = p, racket_hand(r, s)
    for t in (2.42, SWING):
        pos[t], ori[t] = READY_P, READY_R
    return pos, ori


HAND_P, HAND_R = forehand_hand_keys()


def forehand(t):
    hop = float(track({0: 0, 0.08: 0, 0.17: 1, 0.27: 0, SWING: 0}, t))
    base = {
        0: (0, 0.045, -0.090),
        0.09: (0, 0.045, -0.112),
        0.17: (0, 0.040, -0.030),
        0.31: (-0.01, 0.045, -0.125),
        0.50: (-0.085, 0.050, -0.092),
        0.84: (-0.120, 0.035, -0.132),
        0.98: (-0.060, -0.035, -0.118),
        HIT: (0.000, -0.105, -0.078),
        1.30: (0.035, -0.165, -0.048),
        1.52: (0.045, -0.185, -0.060),
        1.78: (0.040, -0.150, -0.072),
        2.12: (0.010, -0.020, -0.088),
        2.40: (0, 0.045, -0.100),
        SWING: (0, 0.045, -0.090),
    }
    hy, cy = float(track(HIP_YAW, t)), float(track(CHEST_YAW, t))
    pitch = float(
        track(
            {
                0: 21,
                0.17: 15,
                0.31: 24,
                0.62: 12,
                0.88: 14,
                HIT: 15,
                1.30: 8,
                1.52: 9,
                1.8: 12,
                2.4: 21,
                SWING: 21,
            },
            t,
        )
    )
    lean = float(
        track({0: 0, 0.5: 3, 0.88: 9, HIT: -7, 1.35: -6, 1.6: -3, 2.3: 0, SWING: 0}, t)
    )
    head_y = {
        0: 0,
        0.42: -14,
        0.86: -30,
        HIT: -30,
        1.24: -24,
        1.45: 6,
        1.8: 6,
        2.4: 0,
        SWING: 0,
    }
    head_p = {0: 2, 0.42: 2, 0.86: 8, HIT: 15, 1.22: 13, 1.45: 1, 2.4: 2, SWING: 2}
    lh_p = {
        0: LEFT_P,
        0.62: (0.10, -0.30, 0.00),
        0.86: (0.175, -0.345, -0.010),
        1.00: (0.235, -0.270, -0.050),
        HIT: (0.190, -0.215, -0.120),
        1.30: (0.215, -0.150, -0.180),
        1.50: (0.215, -0.170, -0.160),
        1.85: (0.170, -0.250, -0.140),
        2.40: LEFT_P,
        SWING: LEFT_P,
    }
    lh_r = {
        0: LEFT_R,
        0.62: (-45, -10),
        0.86: (-60, -25),
        1.02: (-55, -30),
        HIT: (-20, -15),
        1.32: (0, 5),
        1.85: (-10, 0),
        2.4: LEFT_R,
        SWING: LEFT_R,
    }
    pole = {
        0: POLE_R,
        0.42: (-0.65, 0.40, -0.55),
        0.62: (-0.723, 0.397, -0.565),
        0.8: (-0.609, 0.654, -0.448),
        0.93: (-0.501, 0.769, -0.396),
        1.02: (-0.341, 0.746, -0.572),
        1.06: (-0.150, 0.560, -0.760),
        HIT: (0.002, 0.408, -0.911),
        1.19: (-0.060, 0.191, -0.973),
        1.25: (-0.100, 0.446, -0.880),
        1.31: (-0.503, 0.761, -0.410),
        1.38: (-0.614, 0.116, -0.781),
        1.47: (-0.557, -0.807, -0.198),
        1.62: (-0.552, -0.817, -0.169),
        1.8: (-0.556, -0.799, -0.230),
        2.08: (-0.673, 0.091, -0.734),
        2.4: POLE_R,
        SWING: POLE_R,
    }
    lag = curve([0, 0.05, SWING], [0, 0, SWING - 0.09], t)
    whip = float(track(CHEST_YAW, t) - track(CHEST_YAW, max(0, t - 0.09)))
    st = {
        "hips_p": V(*track(base, t)),
        "hips_r": ypr(hy, 12 - 0.06 * abs(hy), lean * 0.6),
        "chest_r": ypr(cy, pitch, lean),
        "head_r": ypr(track(head_y, t), track(head_p, t), 0.5 * lean),
        "frame_r": ypr(cy),
        "hand_p.R": V(*track(HAND_P, t)),
        "hand_r.R": quat_track(HAND_R, t),
        "hand_p.L": V(*track(lh_p, t)),
        "hand_r.L": tuple(track(lh_r, t)),
        "pole.R": V(*track(pole, t)),
        "pole.L": V(
            *track(
                {
                    0: POLE_L,
                    0.86: (0.6, 0.2, -0.8),
                    1.3: (0.75, 0.5, -0.5),
                    2.4: POLE_L,
                    SWING: POLE_L,
                },
                t,
            )
        ),
        "throat": float(1 - smooth(0.46, 0.68, t) + smooth(2.0, 2.4, t)),
        "lid": blink(t, 2.05) + 9 * float(smooth(0.95, 1.08, t) * smooth(1.35, 1.2, t)),
        "tail": rot(
            X, math.radians(20 * hop + 0.35 * abs(whip) + 6 * math.sin(lag * 5))
        )
        @ rot(Y, math.radians(np.clip(-0.9 * whip, -45, 45))),
    }
    fl = {
        0: (0.205, -0.10, 0, 16, 9),
        0.08: (0.205, -0.10, 0, 16, 5),
        0.17: (0.215, -0.10, 0.045, 14, 24),
        0.27: (0.235, -0.10, 0, 12, 14),
        0.36: (0.235, -0.10, 0, 4, 12),
        0.60: (0.235, -0.10, 0, -22, 30),
        0.66: (0.225, -0.13, 0.03, -24, 28),
        0.77: (0.165, -0.33, 0.060, -26, 4),
        0.89: (0.115, -0.430, 0, -28, -9),
        0.96: (0.115, -0.430, 0, -28, 0),
        1.80: (0.115, -0.430, 0, -24, 0),
        1.90: (0.115, -0.430, 0.0, -18, 12),
        2.02: (0.160, -0.30, 0.045, 0, 10),
        2.16: (0.205, -0.10, 0, 16, 9),
        SWING: (0.205, -0.10, 0, 16, 9),
    }
    fr = {
        0: (-0.205, -0.10, 0, -16, 9),
        0.08: (-0.205, -0.10, 0, -16, 5),
        0.17: (-0.215, -0.10, 0.045, -14, 24),
        0.27: (-0.235, -0.10, 0, -14, 14),
        0.33: (-0.240, -0.10, 0.012, -25, 14),
        0.41: (-0.290, -0.02, 0.050, -52, 6),
        0.51: (-0.330, 0.050, 0, -72, 0),
        0.88: (-0.330, 0.050, 0, -72, 0),
        1.00: (-0.330, 0.050, 0, -58, 16),
        HIT: (-0.328, 0.045, 0, -42, 32),
        1.30: (-0.310, 0.020, 0, -14, 56),
        1.52: (-0.300, 0.000, 0, -2, 62),
        1.66: (-0.300, 0.000, 0, -2, 58),
        1.76: (-0.285, -0.03, 0.045, -4, 40),
        1.90: (-0.205, -0.10, 0, -14, 12),
        SWING: (-0.205, -0.10, 0, -16, 9),
    }
    st["foot.L"] = tuple(track(fl, t))
    st["foot.R"] = tuple(track(fr, t))
    return st


# ---- still: racket back, reaching for the ball ------------------------------
def reach(_t):
    return {
        "hips_p": V(0.05, 0.02, -0.085),
        "hips_r": ypr(-6, 10, 9),
        "chest_r": ypr(-16, 6, 10),
        "head_r": ypr(18, 0, 6),
        "frame_r": ypr(-14),
        "hand_p.R": V(-0.385, -0.090, 0.070),
        "hand_r.R": racket_hand((0.36, 0.16, 0.92), (0.10, -0.98, 0.12)),
        "pole.R": V(-0.35, 0.25, -0.90),
        "hand_p.L": V(0.580, -0.200, 0.150),
        "hand_r.L": left_hand((0.82, -0.12, 0.56), (0.12, -0.98, -0.10)),
        "pole.L": V(0.2, 0.5, -0.8),
        "fingers.L": S.spread_pose(),
        "foot.R": (-0.400, -0.230, 0.0, -14, -6),
        "foot.L": (0.300, 0.160, 0.170, 6, 34),
        "tail": rot(Y, math.radians(35)) @ rot(X, math.radians(15)),
    }


POSES = {"reach": (reach, 1.0)}
MOTIONS = {"idle": (idle, IDLE), "run": (run, RUN), "forehand": (forehand, SWING)}


def pose(name, t):
    fn, length = (MOTIONS | POSES)[name]
    t = t % length if name != "forehand" else min(max(t, 0), length)
    return solve(fn(t))


def mouth(name, t):
    """Weight of the closed smile: 0 = open laugh."""
    if name == "forehand":
        return float(smooth(0.10, 0.24, t) * (1 - smooth(1.02, 1.14, t)))
    return 0.0


def racket_point(P, along):
    r, p = P["racket"]
    return p + r @ (MX @ S.GRIP_DIR) * (along - S.GRIP_AT)


def ball_at(t):
    """Incoming ball bounces, meets the strings at HIT, flies back."""
    P, _ = pose("forehand", HIT)
    hit = racket_point(P, S.SWEET) + V(0, -0.045, 0)
    d = t - HIT
    if d >= 0:
        return hit + V(0.6, -15, 2.6) * d + V(0, 0, -4.9) * d * d
    bounce = 0.36
    if d > -bounce:
        vz = (hit[2] - 0.04 + 4.9 * bounce**2) / bounce
        u = d + bounce
        return V(hit[0] - 0.8 * d * 0.3, hit[1] + 7.5 * d, 0.04 + vz * u - 4.9 * u * u)
    u = -d - bounce
    return V(
        hit[0] + 0.24 * bounce + 0.24 * u,
        hit[1] - 7.5 * bounce - 10 * u,
        0.04 + 5.2 * u - 4.9 * u * u,
    )
