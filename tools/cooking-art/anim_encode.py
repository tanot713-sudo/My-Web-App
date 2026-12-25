"""เฟรม PNG → assets/cooking/v-<ฉาก>.mp4 + ภาพนิ่ง .webp (ต้องมี imageio-ffmpeg + Pillow)
ใช้: python anim_encode.py <โฟลเดอร์เฟรม> <โฟลเดอร์ปลายทาง> [ฉาก …]"""
import sys,os,glob,subprocess,tempfile,imageio_ffmpeg
from PIL import Image
SRC,DST=sys.argv[1:3]; ONLY=sys.argv[3:]; FF=imageio_ffmpeg.get_ffmpeg_exe()
FPS={'pinch':24,'claw':24,'rock':24,'julienne':24,'brunoise':24,'dice':24,'chiffonade':24}   # ฉากอื่น 20
FADE={'claw':0,'rock':0,'julienne':0,'brunoise':0,'dice':8,'chiffonade':8,'pinch':8}   # ละลายท้ายเข้าต้น 8 เฟรม ยกเว้นฉากที่วนต่อกันเองอยู่แล้ว
POSTER={'pinch':70,'claw':22,'rock':24,'julienne':22,'brunoise':22,'dice':60,'chiffonade':88}
for d in sorted(glob.glob(SRC+'/*/')):
    n=os.path.basename(d[:-1])
    if ONLY and n not in ONLY: continue
    f=[Image.open(p).convert('RGB') for p in sorted(glob.glob(d+'*.png'))]; k=FADE.get(n,8)
    if k: f=[Image.blend(f[len(f)-k+i],f[i],(i+1)/(k+1)) for i in range(k)]+f[k:-k]
    with tempfile.TemporaryDirectory() as t:
        for i,im in enumerate(f): im.save(f'{t}/{i:03d}.png')
        subprocess.run([FF,'-y','-loglevel','error','-framerate',str(FPS.get(n,20)),'-i',t+'/%03d.png','-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-preset','veryslow','-crf','23','-movflags','+faststart','-an',f'{DST}/v-{n}.mp4'],check=True)
    f[min(POSTER.get(n,int(len(f)*.8)),len(f)-1)].save(f'{DST}/v-{n}.webp',quality=84,method=6); print(n,len(f),os.path.getsize(f'{DST}/v-{n}.mp4'))
