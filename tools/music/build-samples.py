#!/usr/bin/env python3
"""build-samples.py — สร้างเสียงอัดจริงของเกมดนตรีลง assets/music/ (รันมือ ผล commit ไว้แล้ว) · กฎ: docs/rules/music.md
แหล่ง: เปียโน = Salamander Grand Piano V3 (Alexander Holm, CC BY 3.0) จาก npm @audio-samples/piano-mp3-velocity8
       กีตาร์ (โปรแกรม 25) อูคูเลเล่ (กีตาร์สายไนลอน โปรแกรม 24) กลองชุด ระนาด (ไซโลโฟน โปรแกรม 13) ฆ้องวง (ไวบราโฟน โปรแกรม 11) ขิม (ดัลซิเมอร์ โปรแกรม 15) มาริมบา (โปรแกรม 12 ใช้กับโปงลางด้วย) จะเข้ (ซีตาร์ โปรแกรม 104) เบส (โปรแกรม 33) ไวโอลิน (โปรแกรม 40) ซอด้วง (ไวโอลินตัวเดียวกัน กรองให้บางและขึ้นจมูกแบบซอหน้าหนังงู) ขลุ่ย (รีคอร์เดอร์ โปรแกรม 74) แคน (ฮาร์โมนิกา โปรแกรม 22 ลิ้นอิสระแบบเดียวกัน) และกลองแขก (คองกา) = FluidR3 GM (Frank Wen, MIT) จาก apt fluid-soundfont-gm
ต้องมี: ffmpeg fluidsynth numpy
  npm pack @audio-samples/piano-mp3-velocity8 && tar xzf *.tgz
  python3 tools/music/build-samples.py <package/audio> /usr/share/sounds/sf2/FluidR3_GM.sf2"""
import os, struct, subprocess, sys, tempfile
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '../../assets/music')
DRUMS = {'kick': (36, .8), 'snare': (38, .6), 'hihat': (42, .4), 'tom1': (50, 1.1), 'tom2': (47, 1.3), 'floor': (41, 1.6), 'crash': (49, 2.8), 'ride': (51, 2.6),
         'ting': (63, .7), 'thum': (64, .9), 'jo': (62, .45), 'ja': (60, .45)}
SLOW = {'thum': .62, 'ja': .76}  # ลดระดับเสียงให้ตัวเมียต่ำกว่าตัวผู้
ONLY = ''
STEP = {'C': 0, 'D#': 3, 'F#': 6, 'A': 9}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def midi_note(sf2, chan, prog, note, secs, tmp):
    """เล่นโน้ตเดียวด้วย fluidsynth ไม่ใส่ reverb/chorus"""
    ticks = int(secs * 960)
    var = bytes([0x80 | ticks >> 7, ticks & 0x7f]) if ticks > 127 else bytes([ticks])
    ev = b'\0' + bytes([0xC0 | chan, prog]) + b'\0' + bytes([0x90 | chan, note, 112]) + var + bytes([0x80 | chan, note, 0]) + b'\0\xff\x2f\0'
    mid, wav = os.path.join(tmp, 'n.mid'), os.path.join(tmp, 'n.wav')
    open(mid, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(ev)) + ev)
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '1', '-r', str(SR), '-F', wav, sf2, mid], check=True, capture_output=True)
    return decode(wav)


def save(name, d, secs, peak, rate):
    if not name.startswith(ONLY):
        return
    first = int(np.argmax(np.abs(d) > np.abs(d).max() * .01))
    d = d[max(0, first - 44):][:int(SR * secs)]  # ตัดเงียบหน้าเสียง เหลือ 1 ms
    tail = min(len(d), int(SR * min(.4, secs * .25)))
    d[len(d) - tail:] *= np.linspace(1, 0, tail) ** 2
    d *= peak / np.abs(d).max()
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', rate, path], input=d.astype(np.float32).tobytes(), check=True)


def sustain(name, d, m):
    """เสียงค้าง: หัวเสียง .5 วิ แล้วช่วงที่วนซ้ำพอดี LOOP วิ (ต่อหัวท้ายด้วยการเกลี่ย) เล่นซ้ำสองรอบกันรอยต่อเลื่อนตอนถอด MP3 · LOOP ต้องตรงกับ music-sound.js"""
    if not name.startswith(ONLY):
        return
    if name.startswith('duang'):
        F, f = np.fft.rfft(d), np.fft.rfftfreq(len(d), 1 / SR) + 1
        d = np.fft.irfft(F * (1 / (1 + (650 / f) ** 2)) * (1 + 2.6 * np.exp(-np.log2(f / 1900) ** 2 / .5)) / (1 + (f / 6500) ** 4), len(d))
    first = int(np.argmax(np.abs(d) > np.abs(d).max() * .02))
    d = d[max(0, first - 44):]
    a, n, x = int(SR * .5), int(SR * LOOP), int(SR * .25)
    lap = d[a:a + n].copy()
    # เกลี่ยหัวรอบกับเสียงที่ต่อจากท้ายรอบ โดยเลื่อนให้คลื่นตรงกันก่อน
    span, best = int(SR / (440 * 2 ** ((m - 69) / 12)) * 1.5), 0
    tail = d[a + n - span:a + n + x + span]
    score = [float(np.dot(tail[k:k + x], d[a:a + x])) for k in range(2 * span)]
    best = int(np.argmax(score))
    w = np.linspace(0, 1, x)
    lap[:x] = tail[best:best + x] * np.sqrt(1 - w) + lap[:x] * np.sqrt(w)
    out = np.concatenate([d[:a], lap, lap, lap[:int(SR * .1)]])
    out[a - x:a] = d[a - x:a]
    out *= .45 / np.abs(out).max()
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '64k', path], input=out.astype(np.float32).tobytes(), check=True)


LOOP = 1.2


def main(piano, sf2, only=''):
    """only = ขึ้นต้นชื่อไฟล์ที่ให้สร้าง (ไม่ส่ง = ทั้งหมด)"""
    global ONLY
    ONLY = only
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(piano)):
        if not f.endswith('v8.mp3'):
            continue
        name = f[:-6]
        m = 12 + 12 * int(name[-1]) + STEP[name[:-1]]
        save('piano-%d' % m, decode(os.path.join(piano, f)), 1.6 + 4.4 * (108 - m) / 87, .5, '64k')
    with tempfile.TemporaryDirectory() as tmp:
        for m in range(40, 80, 3):
            save('guitar-%d' % m, midi_note(sf2, 0, 25, m, 3.4, tmp), 3.2, .5, '64k')
        for m in range(60, 79, 3):  # กีตาร์สายไนลอน (โปรแกรม 24) ใกล้เคียงอูคูเลเล่
            save('uke-%d' % m, midi_note(sf2, 0, 24, m, 2.2, tmp), 2, .5, '64k')
        for m in range(54, 91, 3):  # ใกล้เคียงระนาดเอก: ลูกไม้ตีด้วยไม้แข็ง ปรับเป็นเสียงไทยตอนเล่น
            save('ranat-%d' % m, midi_note(sf2, 0, 13, m, 1.4, tmp), 1.2, .6, '64k')
        for m in range(60, 88, 3):  # ใกล้เคียงฆ้องวงใหญ่
            save('khong-%d' % m, midi_note(sf2, 0, 11, m, 2.4, tmp), 2.2, .55, '64k')
        for m in range(51, 79, 3):  # ดัลซิเมอร์ เครื่องตระกูลเดียวกับขิม
            save('khim-%d' % m, midi_note(sf2, 0, 15, m, 2.6, tmp), 2.4, .5, '64k')
        for m in range(48, 94, 3):  # มาริมบา (ใช้กับโปงลางด้วย)
            save('marimba-%d' % m, midi_note(sf2, 0, 12, m, 1.6, tmp), 1.4, .6, '64k')
        for m in range(45, 79, 3):  # ใกล้เคียงจะเข้: สายที่สั่นแตะหย่อง
            save('jakhe-%d' % m, midi_note(sf2, 0, 104, m, 2.4, tmp), 2.2, .5, '64k')
        for m in range(28, 50, 3):
            save('bass-%d' % m, midi_note(sf2, 0, 33, m, 2.4, tmp), 2.2, .7, '64k')
        for name, prog, lo, hi in (('violin', 40, 55, 85), ('duang', 40, 64, 83), ('khlui', 74, 69, 88), ('khaen', 22, 55, 80)):
            for m in range(lo, hi, 3):
                sustain('%s-%d' % (name, m), midi_note(sf2, 0, prog, m, 3, tmp), m)
        for name, (note, secs) in DRUMS.items():
            d = midi_note(sf2, 9, 0, note, secs + .3, tmp)
            k = SLOW.get(name, 1)
            d = np.interp(np.arange(0, len(d) - 1, k), np.arange(len(d)), d)
            save('drum-' + name, d, secs, .95 if name == 'kick' else .7, '96k')


main(*sys.argv[1:4])
