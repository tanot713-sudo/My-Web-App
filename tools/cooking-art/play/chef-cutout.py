# ตัดพื้นหลังเทา แล้วทำรูปวงกลม + รูปครึ่งตัว : python girl.py <โฟลเดอร์ที่มี smile|joy|shock|think|fire.png>
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
D=sys.argv[1]; N=1000
def cut(p):
    a=Image.open(p).convert('RGB'); w=a.width; e=round(w*.015); a=a.crop((e,e,w-e,w-e)).resize((N,N),Image.LANCZOS); f=a.copy()
    for xy in((12,12),(N-13,12),(12,N//2),(N-13,N//2),(N//2,8)): ImageDraw.floodfill(f,xy,(255,0,255),thresh=30)
    m=np.asarray(f); bg=(m==(255,0,255)).all(2); k=Image.fromarray((~bg*255).astype('uint8')).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1.6)); a.putalpha(k); return a
for m in('smile','joy','shock','think','fire'):
    a=cut(f'{D}/{m}.png'); a.crop((180,20,830,670)).resize((360,360),Image.LANCZOS).save(f'ck/img/chef-{m}.webp',quality=92)
    if m in('smile','joy'): a.crop((100,0,910,1000)).save(f'ck/img/chef-full-{m}.webp',quality=92)
