# ลงสีเฉพาะโต๊ะ/เตา + ทำแผ่นไม้ซ้ำได้ของ CSS ให้สีตรงกับโต๊ะที่เรนเดอร์
import re,numpy as np
from PIL import Image
src=open('post.py').read(); exec(src[:src.index("for n in('stove','board')")])
for n in('stove','board'): save(n,kuwa(O(n),2).convert('RGB').convert('RGBA'),86)
b=np.asarray(Image.open('ck/img2/board.webp').convert('RGB')).astype(float)[620:1040,480:1060].reshape(-1,3)
t=Image.open('woodtex.png').resize((1400,1050),Image.LANCZOS); a=np.asarray(t).astype(float); f=a.reshape(-1,3); a=(a-f.mean(0))/f.std(0)*b.std(0)*1.45+b.mean(0)
Image.fromarray(a.clip(0,255).astype('uint8')).save('ck/img2/wood.webp',quality=80,method=5); print(b.mean(0))
