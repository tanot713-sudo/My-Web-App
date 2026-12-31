"""Numeric checks of the motions: python toon_check.py (no Blender needed).

Prints the worst values per motion: how far a planted foot misses its target or
slides, how deep hands, forearms and racket enter the body or head, wrist bend,
largest joint step between frames and the gap at the loop.
"""

import math

import numpy as np
import toon_motion as T
import toon_shape as S

Rest = {n: v[0] for n, v in T.BONES.items()}


def to_rest(P, bone, pts):
    r, p = P[bone]
    return (pts - p) @ r + Rest[bone]


def racket_points(P):
    r, p = P["racket"]
    a = np.linspace(0, 2 * np.pi, 24, endpoint=False)
    loc = [
        S.V(0.128 * math.cos(k), 0.445 + 0.158 * math.sin(k) - S.GRIP_AT, 0) for k in a
    ]
    y, z = T.MX @ S.GRIP_DIR, T.MX @ S.PALM
    f = np.stack([np.cross(y, z), y, z], axis=1)
    return np.array([p + r @ f @ q for q in loc])


def arm_points(P, s):
    e, w, h = P[f"elbow.{s}"][1], P[f"hand.{s}"][1], P[f"middle_1.{s}"][1]
    return np.array(
        [e + (w - e) * t for t in (0.4, 0.7, 1)] + [w + (h - w) * t for t in (0.5, 1)]
    )


def head(p):
    return S.head_sdf(S.small(p)) * S.HEAD_BIG


def torso(p):
    r = S.curve(S.TORSO_Z, S.TORSO_R, p[:, 2])
    q = np.hypot(p[:, 0] / r[:, 0], (p[:, 1] - r[:, 2]) / r[:, 1])
    d = (q - 1) * np.minimum(r[:, 0], r[:, 1])
    return np.where((p[:, 2] > 0.8) & (p[:, 2] < 1.27), d, 1.0)


def main():
    for name, (fn, length) in T.MOTIONS.items():
        worst = {}

        def note(key, value, t, worst=worst):
            if key not in worst or value > worst[key][0]:
                worst[key] = (value, t)

        prev, first = None, None
        n = round(length * T.FPS)
        for f in range(n + 1):
            t = f / T.FPS
            st = fn(t if f < n or name == "forehand" else 0)
            P, info = T.solve(st)
            for s, m in (("L", 1), ("R", -1)):
                x, y, z, yaw, pitch = st[f"foot.{s}"]
                r, a = P[f"foot.{s}"]
                sole = (
                    S.V(0.1 * m, S.BALL[1], 0)
                    if pitch >= 0
                    else S.V(0.1 * m, S.HEEL_Y, 0)
                )
                got = a + r @ (sole - Rest[f"foot.{s}"])
                want = S.V(x, y, z)
                if pitch < 0:
                    want = want + T.ypr(yaw) @ (sole - S.V(0.1 * m, S.BALL[1], 0))
                note("foot off target mm", np.linalg.norm(got - want) * 1000, t)
                note("sole under floor mm", -got[2] * 1000, t)
                arm = arm_points(P, s)
                note(
                    "arm in torso mm",
                    (0.036 - torso(to_rest(P, "chest", arm)).min()) * 1000,
                    t,
                )
                note(
                    "arm in head mm",
                    (0.036 - head(to_rest(P, "head", arm)).min()) * 1000,
                    t,
                )
                note(f"wrist {s} deg", info[f"wrist.{s}"], t)
            q = racket_points(P)
            note(
                "racket in torso mm",
                (0.01 - torso(to_rest(P, "chest", q)).min()) * 1000,
                t,
            )
            note(
                "racket in head mm",
                (0.035 - head(to_rest(P, "head", q)).min()) * 1000,
                t,
            )
            if prev:
                for b, (r, p) in P.items():
                    par = T.BONES[b][2]
                    if not par:
                        continue
                    a = prev[par][0].T @ prev[b][0]
                    c = P[par][0].T @ r
                    step = math.degrees(
                        math.acos(np.clip((np.trace(a.T @ c) - 1) / 2, -1, 1))
                    )
                    note(
                        f"step deg ({'arm.R' if b.endswith('.R') and 'arm' in b or b in ('hand.R', 'elbow.R') else 'other'})",
                        step,
                        t,
                    )
            prev, first = P, first or P
        gap = max(np.linalg.norm(P[b][0] - first[b][0]) for b in P)
        print(name, f"loop gap {gap:.4f}")
        for k, (v, t) in worst.items():
            print(f"   {k:24s} {v:7.1f} at {t:.2f}s")


if __name__ == "__main__":
    main()
