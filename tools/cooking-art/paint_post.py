from PIL import Image, ImageEnhance
import numpy as np, os
os.makedirs('ck/img2',exist_ok=True)
def box(a,r):
    p=np.pad(a,((r+1,r),(r+1,r))+((0,0),)*(a.ndim-2),'edge').cumsum(0).cumsum(1); n=2*r+1; return (p[n:,n:]-p[:-n,n:]-p[n:,:-n]+p[:-n,:-n])/(n*n)
def kuwa(im,r):
    """ระบายสีเป็นปื้นแบบพู่กัน คงขอบคม"""
    a=np.asarray(im.convert('RGBA')).astype(np.float64)/255; al=a[...,3:]; c=a[...,:3]*al; lum=c.mean(2); m=box(c,r); ma=box(al,r); v=box(lum**2,r)-box(lum,r)**2; best=None
    for dy,dx in((-r,-r),(-r,r),(r,-r),(r,r),(0,-r),(0,r),(-r,0),(r,0)):
        s=lambda q:np.roll(q,(dy,dx),(0,1)); w=1/(1e-5+np.maximum(s(v),0))**2.0; t=(s(m)*w[...,None],s(ma)*w[...,None],w); best=t if best is None else tuple(x+y for x,y in zip(best,t))
    return Image.fromarray((np.dstack([np.clip(best[0]/np.maximum(best[1],1e-6),0,1),al])*255).astype('uint8'),'RGBA')
def save(n,im,q=88,sat=1.12):
    if n in('egg','plate'):
        a=im.getchannel('A'); im=ImageEnhance.Brightness(im).enhance(.95); im.putalpha(a)
    a=im.getchannel('A'); im=ImageEnhance.Color(im).enhance(sat); im.putalpha(a); im.save(f'ck/img2/{n}.webp',quality=q,method=5)
O=lambda n:Image.open(f'r2/{n}.png').convert('RGBA')
for n in('stove','board'): save(n,kuwa(O(n),3).convert('RGB').convert('RGBA'),84)
save('sheet',kuwa(O('sheet').resize((1024,1664)),1),90); save('egg',kuwa(O('egg'),2)); save('pan',kuwa(O('pan'),2)); save('mortar',kuwa(O('mortar'),2)); save('plate',kuwa(O('plate'),2),90)
t=O('tools'); save('pestle',t.crop((0,0,385,550))); save('spatula',t.crop((385,0,770,550)))
print(O('sheet').size,O('egg').size,t.size)
