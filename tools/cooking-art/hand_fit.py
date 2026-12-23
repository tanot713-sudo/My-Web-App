"""หาท่ามือจากจุดที่อยากให้ข้อนิ้วไปแตะ (least squares) แล้วพิมพ์ค่าไปใส่ใน anim_*.py
ใช้: python hand_fit.py <pinch|claw|...>  (ต้องมี bpy + scipy)"""
import os,sys,math
W=sys.argv[1]; sys.argv=['x','/tmp','fit','1','64','0']; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'anim_kit.py')).read())
import numpy as np; from scipy.optimize import least_squares
h=Hand()
P={k:np.array(v) for k,v in h.P.items()}; W0=P['wrist']
def R(ax,a):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); a=math.radians(a); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def fk(v,left):
    """v: ตำแหน่งข้อมือ3 หมุน3 | นิ้วละ (โคน,กลาง,ปลาย,กาง) x4 | โป้ง 3+1+1"""
    M=R((0,0,1),v[5])@R((0,1,0),v[4])@R((1,0,0),v[3]); F=np.diag([1,-1 if left else 1,1.]); out={}
    def put(n,R_,t_): out[n]=M@F@((R_@P[n]+t_-W0)*25)+v[:3]
    for i,f in enumerate(FN):
        c=v[6+i*4:10+i*4]; A=np.eye(3); t=np.zeros(3)
        for j,n in enumerate(('phalanx-proximal','phalanx-intermediate','phalanx-distal')):
            p=P[f+'-'+n]; r=R((0,1,0),c[j]); r=R((1,0,0),c[3])@r if j==0 else r; t=A@(p-r@p)+t; A=A@r; put(f+'-'+n,A,t)
        put(f+'-tip',A,t)
    c=v[22:28]; A=np.eye(3); t=np.zeros(3)
    for n,r in(('metacarpal',R((0,0,1),c[0])@R((0,1,0),c[1])@R((1,0,0),c[2])),('phalanx-proximal',R((1,0,0),c[3])@R((0,1,0),c[5])),('phalanx-distal',R((1,0,0),c[4]))):
        p=P['thumb-'+n]; t=A@(p-r@p)+t; A=A@r; put('thumb-'+n,A,t)
    put('thumb-tip',A,t); out['wrist']=v[:3]; return out
LO=np.array([-20]*3+[-200]*3+[-10,2,0,-12]*4+[-50,-50,-40,-30,-5,-25.]); HI=np.array([20]*3+[200]*3+[88,100,60,12]*4+[50,50,40,40,60,25.])
I='index-finger-';Mi='middle-finger-';Ri='ring-finger-';Pi='pinky-finger-'; PIP='phalanx-intermediate';DIP='phalanx-distal';MCP='phalanx-proximal'
if W=='pinch':   # K อยู่ที่จุดเริ่ม
    left=False; x0=[-1.6,-1.0,2.4,0,0,-90]
    T_={'thumb-tip':(.62,.24,.86,3),'thumb-phalanx-distal':(-.05,.36,1.05,2),I+'tip':(.55,-.24,.62,3),I+DIP:(.42,-.34,.75,1.5),I+PIP:(.35,-.62,1.0,1.5),
        Mi+'tip':(-.62,.42,.72,2),Mi+PIP:(-.45,-.62,.45,1.5),Mi+DIP:(-.5,.0,.28,2),Ri+'tip':(-1.3,.42,.74,2),Ri+PIP:(-1.15,-.6,.45,1.5),Ri+DIP:(-1.2,.0,.26,2),Pi+'tip':(-1.95,.40,.72,2),Pi+PIP:(-1.85,-.5,.42,1.5),Pi+DIP:(-1.9,.0,.27,2),
        Mi+MCP:(-.55,-.72,1.35,1),Pi+MCP:(-1.95,-.65,1.15,1),'wrist':(-3.6,-.75,2.5,.5)}
if W=='claw':   # มีดอยู่ระนาบ y=0 ปลายมีด +x ผักยาวไปทาง +y ผิวบน z~.95 · คนยืนทาง -x นิ้วชี้อยู่ฝั่งตัวคน
    left=True; x0=[-1.2,3.8,2.9,0,0,90]
    T_={}
    for i,(f,x) in enumerate(((I,-.75),(Mi,-.25),(Ri,.25),(Pi,.7))): d=(.1,0,.08,.3)[i]; T_[f+PIP]=(x,.34+d,1.62-d*.6,3); T_[f+DIP]=(x,.62+d,1.2-d*.5,2.5); T_[f+'tip']=(x,.86+d,1.0-d*.6,2.5); T_[f+MCP]=(x*.95-.1,1.35+d*.6,2.15-d*.4,2)
    T_['thumb-tip']=(-1.0,1.5,.75,1.5); T_['wrist']=(-.9,3.6,2.75,1.5)
x0=np.array(x0+[45,60,35,0]*4+[0,0,0,10,15,0.],float)
def res(v):
    o=fk(v,left); r=[]
    for k,t in T_.items(): r+=list((o[k]-np.array(t[:3]))*t[3])
    for i in range(4): c=v[6+i*4:10+i*4]; r+=[(c[2]-.6*c[1])*.012,c[3]*.02,(c[0]-45)*.003]
    return r+list(v[22:28]*.008)
best=None
rng=np.random.default_rng(1)
for n in range(18):
    s=x0.copy(); s[3:6]+=rng.uniform(-180,180,3)*(n>0); s=np.clip(s,LO+.1,HI-.1); q=least_squares(res,s,bounds=(LO,HI),max_nfev=150)
    if best is None or q.cost<best.cost: best=q
print('cost',round(best.cost,3)); v=best.x; o=fk(v,left)
for k,t in T_.items(): print(k,np.round(o[k],2),t[:3])
print('POSE',W,[round(float(a),1 if i>2 else 3) for i,a in enumerate(v)])
