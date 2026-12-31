"""พื้นโต๊ะไม้แผ่นใหญ่ ต่อขอบได้ไร้รอย (noise จาก FFT จึงวนพอดี) -> woodtex.png, woodh.png"""
import numpy as np
from PIL import Image
W,H,N=2048,1536,4; rg=np.random.default_rng(7)
fy=np.fft.fftfreq(H)[:,None]*H; fx=np.fft.fftfreq(W)[None]*W
def nz(cx,cy):
    a=np.fft.ifft2(np.fft.fft2(rg.standard_normal((H,W)))*np.exp(-((fx/cx)**2+(fy/cy)**2))).real; return a/a.std()
y,x=np.mgrid[0:H,0:W].astype(float); P=H/N; pl=(y//P).astype(int); v=(y%P)/P
g=nz(1.5,5)*.4+nz(3,12)*.07+nz(8,40)*.012
off=np.array([.3,1.9,3.1,4.6]); h=np.zeros((H,W)); tone=np.zeros((H,W)); knot=np.zeros((H,W))
for i in range(N):
    m=pl==i; gi=np.roll(g,int(rg.integers(W)),1); c=rg.uniform(.35,.65)
    h[m]=(gi+off[i]+2.3*np.abs(v-c)**1.3)[m]; tone[m]=[.02,-.075,.06,-.03][i]
for kx,ky,s in((420,.55*P,30),(1500,1.42*P,24),(980,2.6*P,34),(1830,3.35*P,22)):
    d2=((x-kx)/(s*2.1))**2+((y-ky)/s)**2; m=pl==int(ky//P); h+=np.where(m,.95*np.exp(-d2/3.6),0); knot=np.maximum(knot,np.where(m,np.exp(-d2*1.7),0))
r=(h*7)%1; ring=np.where(r<.8,(r/.8)**2.2,((1-r)/.2)); ring*=.75+.25*np.clip(nz(6,30),-1,1)
fine=nz(14,420); pore=np.clip(nz(26,560)-1.25,0,1.6); wide=nz(4,5)
t=.5+tone+.04*wide-.13*ring-.03*fine-.12*pore-.34*knot
d=np.minimum(v,1-v)*P; seam=np.exp(-(d/2.6)**2); lip=np.exp(-((v*P-7)/3.2)**2); t+=.09*lip-.05*np.exp(-(d/13)**2)
t=np.clip(t,0,1); st=np.array([0,.2,.38,.55,.75,1]); col=np.array([[40,18,8],[84,42,20],[134,74,38],[176,108,60],[212,146,90],[238,184,128]],float)
o=np.stack([np.interp(t,st,col[:,k]) for k in range(3)],2)*(1-.8*seam[...,None])
Image.fromarray(o.clip(0,255).astype('uint8')).save('woodtex.png'); Image.fromarray(((1-seam*.9)*(.7+.3*(1-ring))*255*(1-.5*np.clip(pore,0,1))).clip(0,255).astype('uint8')).save('woodh.png')
