#!/usr/bin/env python3
"""build-samples.py — สร้างเสียงอัดจริงของเกมดนตรีลง assets/music/ (รันมือ ผล commit ไว้แล้ว) · กฎ: docs/rules/music.md
แหล่ง: เปียโน = Salamander Grand Piano V3 (Alexander Holm, CC BY 3.0) จาก npm @audio-samples/piano-mp3-velocity8
       กีตาร์ (โปรแกรม 25) และกลองชุด = FluidR3 GM (Frank Wen, MIT) จาก apt fluid-soundfont-gm
ต้องมี: ffmpeg fluidsynth numpy
  npm pack @audio-samples/piano-mp3-velocity8 && tar xzf *.tgz
  python3 tools/music/build-samples.py <package/audio> /usr/share/sounds/sf2/FluidR3_GM.sf2"""
import os, struct, subprocess, sys, tempfile
import numpy as np

SR, OUT = 44100, os.path.join(os.path.dirname(__file__), '../../assets/music')
DRUMS = {'kick': (36, .8), 'snare': (38, .6), 'hihat': (42, .4), 'tom1': (50, 1.1), 'tom2': (47, 1.3), 'floor': (41, 1.6), 'crash': (49, 2.8), 'ride': (51, 2.6)}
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
    first = int(np.argmax(np.abs(d) > np.abs(d).max() * .01))
    d = d[max(0, first - 44):][:int(SR * secs)]  # ตัดเงียบหน้าเสียง เหลือ 1 ms
    tail = min(len(d), int(SR * min(.4, secs * .25)))
    d[len(d) - tail:] *= np.linspace(1, 0, tail) ** 2
    d *= peak / np.abs(d).max()
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', rate, path], input=d.astype(np.float32).tobytes(), check=True)


def main(piano, sf2):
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
        for name, (note, secs) in DRUMS.items():
            save('drum-' + name, midi_note(sf2, 9, 0, note, secs + .3, tmp), secs, .95 if name == 'kick' else .7, '96k')


main(*sys.argv[1:3])
