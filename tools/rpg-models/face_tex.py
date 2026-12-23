"""เตรียมภาพผิวหน้าจากภาพอ้างอิงของเจ้าของ ให้ body.face_uv ฉายลงบนโมเดล (รันด้วย Python ปกติ ต้องมี opencv-python)

ใช้:  python tools/rpg-models/face_tex.py --refs E:/rpg-build/refs
อ่าน head_<m|f>_<front|side>.jpg → เขียน tex_<m|f>_<front|side>.png ในโฟลเดอร์เดียวกัน (อยู่นอก repo เสมอ)
เกลี่ยแสงเงากว้างๆ ออกครึ่งหนึ่ง (โมเดลมีแสงของตัวเอง) และเติมผิวตรงที่ฉากหลัง ผ้าคาด ปอยผม หรือเปียบังอยู่
"""

import argparse
from pathlib import Path

import cv2
import numpy as np

# แนวผมที่พาดทับผิว (พิกเซลของภาพ 2048): [(จุด, …), ครึ่งความกว้าง] — โมเดลมีผมจริงตรงนั้นอยู่แล้ว
LOCKS = {
    "m_front": [([(748, 750), (738, 830), (712, 905), (694, 945)], 20), ([(1303, 750), (1312, 790), (1330, 860), (1350, 915)], 16)],
    "m_side": [([(768, 755), (800, 825), (838, 882), (890, 932)], 24)],
    "f_front": [],
    "f_side": [([(985, 790), (990, 900), (1000, 1000), (1000, 1440)], 84)],
}
TONE = {"m": (59, 18, 27), "f": (59, 18, 27)}  # สีผิวกลาง (Lab)
BAND_LOW = {"m": 860, "f": 720}  # ผ้าคาดอยู่เหนือเส้นนี้


def blur(a, s):
    return cv2.GaussianBlur(a, (0, 0), s)


def fill(img, ok):
    """เติมช่องที่ไม่ใช่ผิวจากผิวรอบๆ (ย่อ-ขยายหลายชั้น)"""
    levels = [(img * ok[..., None], ok.astype(np.float32))]
    while min(levels[-1][1].shape) > 4:
        c, w = levels[-1]
        size = (w.shape[1] // 2, w.shape[0] // 2)
        levels.append((cv2.resize(c, size, interpolation=cv2.INTER_AREA), cv2.resize(w, size, interpolation=cv2.INTER_AREA)))
    out = levels[-1][0] / np.maximum(levels[-1][1], 1e-4)[..., None]
    for c, w in reversed(levels[:-1]):
        up = cv2.resize(out, (w.shape[1], w.shape[0]), interpolation=cv2.INTER_LINEAR)
        out = c + up * (1 - np.clip(w, 0, 1))[..., None]
    return out


def prepare(path, key):
    img = cv2.imread(str(path)).astype(np.float32) / 255
    b, g, r = cv2.split(img)
    bad = (g > r + 0.02) & (g > b + 0.04)  # ฉากหลังเขียว
    red = (g < r * 0.5) & (r > 0.3)
    red[BAND_LOW[key[0]] :] = False
    if key == "f_side":  # คอเสื้อและชายผ้าใต้คาง
        red |= (g < r * 0.5) & (r > 0.3) & (np.arange(len(img))[:, None] > 1380)
        red[1240:, 940:1080] = True
    bad = cv2.dilate((bad | red).astype(np.uint8), np.ones((9, 9)))
    lum = img.mean(-1)
    lock = np.zeros_like(bad)
    for pts, half in LOCKS[key]:
        cv2.polylines(lock, [np.array(pts, np.int32)], False, 1, half * 2)
    ok = 1 - np.maximum(bad, lock)
    noise = lum - blur(lum, 3)  # ผิวละเอียดไว้ใส่คืนตรงที่เติม
    out = fill(img, ok)
    soft = blur(ok.astype(np.float32), 3)[..., None]
    out = out * soft + fill(out, (soft[..., 0] > 0.95).astype(np.uint8)) * (1 - soft) + np.roll(noise, 160, 1)[..., None] * (1 - soft) * 0.5
    b, g, r = cv2.split(out)
    skin = ((r > 0.4) & (r > b * 1.3) & (g > r * 0.55)).astype(np.float32)
    lum = np.maximum(out.mean(-1), 1e-3)
    low = blur(lum * skin, 110) / np.maximum(blur(skin, 110), 1e-3)
    mean = np.median(lum[(skin > 0) & (ok > 0)])
    out = np.clip(out * np.clip((mean / np.maximum(low, 0.05)) ** 0.55, 0.7, 1.5)[..., None], 0, 1)
    # ลบแสงสะท้อนขาวที่ติดมากับภาพ: ส่วนที่สว่างกว่ารอบๆ ลดลง และใช้สีของผิวรอบๆ
    lab = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_BGR2LAB)
    ref = np.dstack([blur(lab[..., i] * skin, 45) / np.maximum(blur(skin, 45), 1e-3) for i in range(3)])
    over = np.maximum(lab[..., 0] - ref[..., 0], 0)
    k = blur(skin * np.clip(over / 10, 0, 1), 2)
    lab[..., 0] -= over * 0.6 * blur(skin, 2)
    lab[..., 1:] += (np.maximum(ref[..., 1:], (17, 24)) - lab[..., 1:]) * k[..., None] * 0.85
    # โทนผิวกว้างๆ ของทุกภาพเข้าหาสีกลางเดียวกัน รอยต่อหน้าตรง-ด้านข้างจึงไม่เป็นริ้ว
    even = np.dstack([blur(lab[..., i] * skin, 55) / np.maximum(blur(skin, 55), 1e-3) for i in range(3)])
    lab += (np.array(TONE[key[0]], np.float32) - even) * (0.65, 0.75, 0.75) * blur(skin, 6)[..., None]
    out = np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2BGR), 0, 1)
    face = out[1050:1350, 800:1000].reshape(-1, 3).mean(0)[::-1]
    print(key, "สีแก้มเฉลี่ย #" + "".join(f"{round(float(v) * 255):02x}" for v in face))
    return (out * 255).astype(np.uint8)


ap = argparse.ArgumentParser()
ap.add_argument("--refs", type=Path, default=Path("E:/rpg-build/refs"))
refs = ap.parse_args().refs
for k in LOCKS:
    cv2.imwrite(str(refs / f"tex_{k}.png"), prepare(refs / f"head_{k}.jpg", k))
