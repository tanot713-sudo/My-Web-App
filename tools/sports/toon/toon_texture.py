"""Small tiling pictures for the toon tennis player, computed with numpy only.

Each function gives (colour multiplier, height), both n x n in 0..1, repeating at every edge.
"""

import numpy as np

SIZE = 256


def noise(rng, fx, fy, n=SIZE):
    """Repeating smooth noise with about fx and fy waves across the picture, spread 1."""
    kx, ky = np.fft.fftfreq(n) * n, np.fft.fftfreq(n)[:, None] * n
    gain = np.exp(-((kx / fx) ** 2) - (ky / fy) ** 2)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * gain).real
    return (a - a.mean()) / a.std()


def hair():
    """Strands along v: broad clumps, fine strands and a few dark gaps."""
    rng = np.random.default_rng(3)
    clump, strand, fine = noise(rng, 7, 0.8), noise(rng, 26, 1.0), noise(rng, 70, 1.6)
    h = 0.45 * clump + 0.65 * strand + 0.35 * fine
    gap = np.clip(-h - 0.9, 0, 1)
    return np.clip(0.84 + 0.11 * h - 0.14 * gap, 0.3, 1), 0.5 + 0.16 * h - 0.10 * gap


def cloth():
    """Knitted sports shirt: rows of tiny stitches."""
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE * 2 * np.pi
    k = 16
    stitch = np.cos(k * x) * 0.6 + np.cos(k * y + np.pi * (np.cos(k * x) > 0)) * 0.4
    rng = np.random.default_rng(5)
    h = 0.5 + 0.30 * stitch + 0.05 * noise(rng, 40, 40)
    return np.clip(0.93 + 0.05 * stitch + 0.012 * noise(rng, 5, 5), 0, 1), h


def skin():
    """Soft blotches, pores and a few faint freckles."""
    rng = np.random.default_rng(9)
    blotch, pore = noise(rng, 5, 5), noise(rng, 60, 60)
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    spots = np.zeros((SIZE, SIZE))
    for cx, cy, r, a in zip(
        *rng.uniform(0, SIZE, (2, 26)),
        rng.uniform(1.6, 3.2, 26),
        rng.uniform(0.3, 1, 26),
    ):
        dx, dy = (np.abs((d + SIZE / 2) % SIZE - SIZE / 2) for d in (x - cx, y - cy))
        spots += a * np.exp(-(dx**2 + dy**2) / r**2)
    return np.clip(
        0.955 + 0.014 * blotch + 0.006 * pore - 0.06 * spots, 0, 1
    ), 0.5 + 0.10 * pore + 0.05 * blotch


def normal(height, strength):
    """Tangent space normal map (green up) from a height picture with row 0 at the bottom."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    v = np.stack([-dx, -dy, np.ones_like(dx)], axis=2)
    return v / np.linalg.norm(v, axis=2)[:, :, None] * 0.5 + 0.5


# picture -> (function, bump strength, tint of the dark parts)
PICTURES = {
    "hair": (hair, 1.7, (1.0, 1.0, 1.0)),
    "cloth": (cloth, 1.1, (1.0, 1.0, 1.0)),
    "skin": (skin, 0.22, (0.55, 1.15, 1.3)),
}
USED_BY = {
    "hair": "hair",
    "skin": "skin",
    "shirt": "cloth",
    "shorts": "cloth",
    "trim": "cloth",
    "seam": "cloth",
    "sock": "cloth",
}


def pictures(name):
    """Colour (n x n x 3) and normal map (n x n x 3) for one kind of surface."""
    fn, strength, dark = PICTURES[name]
    colour, height = fn()
    return np.clip(1 - (1 - colour)[:, :, None] * np.array(dark), 0, 1), normal(
        height, strength
    )
