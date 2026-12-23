#!/usr/bin/env python3
"""เสียง Bolt พูด "Tanot" (หุ่นยนต์น่ารัก โทนร่าเริง — เจ้าของเลือก 2026-12-23) → assets/games/bolt-tanot.mp3
รันจากรากของ repo · ต้องมี flite (เสียง slt), ffmpeg และ pip: numpy scipy soundfile pyworld "setuptools<80"
ปรับเสียง: NOTES = ทำนอง · HOLD/COMB/RING/BUZZ = ความเป็นหุ่น · TA/NOT = ความเบาของแต่ละพยางค์"""
import os, subprocess, tempfile
import numpy as np, soundfile as sf, pyworld as pw
from scipy.signal import fftconvolve, resample_poly, butter, sosfilt, lfilter

SR = 44100
SRC = [340, 430, 748, 818, 985, 1048]          # ขอบหน่วยเสียงในต้นเสียง (ms): t | aa | n | o | ปิด
SEG = (55, 230, 60, 300, 70)                   # ความยาวใหม่ของแต่ละช่วง (ms)
NOTES = [(0, 66), (170, 68), (300, 75), (430, 73), (530, 75)]  # (เริ่ม ms, โน้ต MIDI) เปลี่ยนเป็นขั้นแบบหุ่นยนต์
GLIDE, HOLD = 20, 22                           # ms: ความไวเลื่อนโน้ต, ค้างเสียงเป็นเฟรมดิจิทัล
COMB, RING, BUZZ = .5, .2, .35
TA, NOT = (.6, .5, .74, .78), .73              # ดังไปแสบหู (เจ้าของสั่งลดทั้งสองพยางค์)

hz = lambda m: 440 * 2 ** ((m - 69) / 12)
filt = lambda y, f, k='low', n=2: sosfilt(butter(n, f, k, fs=SR, output='sos'), y)


def chirp(a, b, ms):
    n = int(ms * SR / 1000); p = 2 * np.pi * np.cumsum(np.geomspace(hz(a), hz(b), n)) / SR
    return (np.sin(p) + .25 * np.sin(3 * p)) * np.hanning(n)


with tempfile.TemporaryDirectory() as d:
    src, out = os.path.join(d, 'a.wav'), os.path.join(d, 'b.wav')
    subprocess.run(['flite', '-voice', 'slt', '--setf', 'duration_stretch=1.5', '-p', 'pau t aa n ao1 t pau', src], check=True)
    x, fs = sf.read(src); x = x.astype(float)
    f0, t = pw.harvest(x, fs, f0_floor=90, f0_ceil=400, frame_period=5); f0 = pw.stonemask(x, f0, t, fs); sp = pw.cheaptrick(x, f0, t, fs)

    # ยืดจังหวะ ย่อช่องเสียง เปลี่ยนทำนอง
    dst = np.concatenate([[0], np.cumsum(SEG)]); T = np.arange(0, dst[-1], 5.)
    held = np.where(T >= SEG[0] + 20, np.floor(T / HOLD) * HOLD, T)
    P = sp[np.clip((np.interp(held, dst, SRC) / 5).astype(int), 0, len(sp) - 2)]
    k = np.arange(P.shape[1]) / 1.2; P = np.array([np.interp(k, np.arange(len(r)), r) for r in P])
    voiced = T >= SEG[0] - 5; A = np.where(voiced[:, None], 1e-3, 1.) * np.ones_like(P)
    m = np.array([[n for q, n in NOTES if q <= u][-1] for u in T], float); g = max(1, int(GLIDE / 5))
    F = hz(np.convolve(np.pad(m, (g, 0), 'edge'), np.ones(g) / g, 'full')[g:g + len(m)])
    y = resample_poly(pw.synthesize(np.where(voiced, F, 0.), P.copy(order='C'), A.copy(order='C'), fs, 5.), SR, fs); y /= abs(y).max()

    # ความเป็นหุ่น: คลื่นเหลี่ยมนุ่ม + ring ที่ครึ่งความถี่ + comb โลหะ
    ms = np.arange(len(y)) / SR * 1000; ph = 2 * np.pi * np.cumsum(np.interp(ms, T, F)) / SR
    on = np.interp(ms, [0, SEG[0], SEG[0] + 30], [0, 0, 1]); env = np.clip(filt(abs(y), 25), 0, None)
    D = int(.0045 * SR); q = np.zeros(D + 1); q[0] = 1; q[D] = -.62
    z = .6 * y + BUZZ * sum(np.sin(h * ph) / h for h in (1, 3, 5, 7)) * env * on + RING * y * np.sin(ph / 2) * on + COMB * lfilter([.38], q, y)
    z = filt(filt(z, 170, 'high'), 7000); z = np.tanh(1.3 * z / abs(z).max())

    # ลดความแสบ: "Ta" แล้ว "not"
    e = dst[2]; w = np.interp(ms, [0, e - 20, e + 60], [1, 1, 0]); z = (1 - w) * z + w * filt(z, 2200, n=1)
    z *= np.interp(ms, [0, SEG[0], SEG[0] + 110, e - 20, e + 60], [*TA, 1]); z -= .2 * filt(z, 3000, 'high', 1)
    o = np.interp(ms, [0, e - 20, e + 40], [0, 0, 1]); z = ((1 - o) * z + o * filt(z, 2200, n=1)) * (1 - (1 - NOT) * o)
    b = int(.05 * SR); z[-b:] *= np.linspace(1, 0, b)

    # ปี๊บหัวท้าย + ก้องสั้น + ตรึงความดังที่ "Ta"
    gap = np.zeros(int(.025 * SR))
    z = np.concatenate([chirp(82, 89, 55) * .22, gap, z, gap, chirp(83, 83, 45) * .2, np.zeros(int(.02 * SR)), chirp(90, 91, 60) * .2, np.zeros(int(.25 * SR))])
    u = np.arange(int(.22 * SR)) / SR; ir = filt(np.random.default_rng(3).normal(size=len(u)), 4500) * np.exp(-u * 24)
    z += .12 * fftconvolve(z, ir / np.sqrt((ir ** 2).sum()))[:len(z)]
    p = int(.08 * SR) + int(SEG[0] * SR / 1000); z *= 10 ** (-18.8 / 20) / z[p:p + int(SEG[1] * SR / 1000)].std()
    sf.write(out, z, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-ac', '1', '-b:a', '96k', 'assets/games/bolt-tanot.mp3'], check=True)
