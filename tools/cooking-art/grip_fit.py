"""หาท่ากำมีดจากผิวมือจริง: ฝ่ามือกับนิ้วแนบด้าม นิ้วโป้ง/ชี้หนีบใบ ผิวไม่จมเข้ามีด แล้วพิมพ์ค่า PINCH ไปใส่ใน anim_knife.py
ใช้: python grip_fit.py [seed]  (ต้องมี bpy + scipy)"""
import os,sys,math
SEED=int((sys.argv+['0'])[1]); sys.argv=['x','/tmp','fit','1','64','0']; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'anim_kit.py')).read())
import numpy as np; from scipy.optimize import least_squares
h=Hand(); P={k:np.array(v) for k,v in h.P.items()}; W0=P['wrist']; names=list(P); me=h.m.data; A2=h.a.matrix_world.inverted()@h.m.matrix_world
V=np.array([A2@v.co for v in me.vertices]); Nn=np.array([(A2.to_3x3()@v.normal).normalized() for v in me.vertices]); G=[g.name for g in h.m.vertex_groups]; WT=np.zeros((len(V),len(names)))
for v in me.vertices:
    for g in v.groups:
        if G[g.group] in names: WT[v.index,names.index(G[g.group])]=g.weight
WT/=WT.sum(1,keepdims=True)
def R(ax,a):
    ax=np.array(ax,float); ax/=np.linalg.norm(ax); a=math.radians(a); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def skin(v):
    M=R((0,0,1),v[5])@R((0,1,0),v[4])@R((1,0,0),v[3]); X={n:(np.eye(3),np.zeros(3)) for n in names}
    def chain(seq,tip):
        A=np.eye(3); t=np.zeros(3)
        for n,r in seq: p=P[n]; t=A@(p-r@p)+t; A=A@r; X[n]=(A,t)
        X[tip]=(A,t)
    for i,f in enumerate(FN):
        c=v[6+i*4:10+i*4]; chain([(f+'-phalanx-proximal',R((1,0,0),c[3])@R((0,1,0),c[0])),(f+'-phalanx-intermediate',R((0,1,0),c[1])),(f+'-phalanx-distal',R((0,1,0),c[2]))],f+'-tip')
    c=v[22:28]; chain([('thumb-metacarpal',R((0,0,1),c[0])@R((0,1,0),c[1])@R((1,0,0),c[2])),('thumb-phalanx-proximal',R((1,0,0),c[3])@R((0,1,0),c[5])),('thumb-phalanx-distal',R((1,0,0),c[4]))],'thumb-tip')
    A=np.array([X[n][0] for n in names]); t=np.array([X[n][1] for n in names]); Q=np.einsum('vb,bij,vj->vi',WT,A,V)+WT@t
    J=np.array([X[n][0]@P[n]+X[n][1] for n in names]); return ((Q-W0)*25)@M.T+v[:3],dict(zip(names,((J-W0)*25)@M.T+v[:3]))
HX=[-3.25,-3.2,-2.9,-2.2,-1.2,-.3,.1]; HZ=[.6,.6,.64,.74,.82,.8,.76]; HR=[.1,.24,.34,.31,.33,.29,.22]
def sd(p):   # ระยะจากผิวมีด (ลบ = จม)
    x,y,z=p.T; r=np.interp(x,HX,HR); q=(np.sqrt((y/.68)**2+(z-np.interp(x,HX,HZ))**2+1e-9)-r)*.85
    return np.minimum(np.maximum(np.maximum(q,-3.3-x),x-.1),np.maximum(np.maximum(abs(y)-.05,-x),z-1.2))
PY=float(os.environ.get('PY','.4')); TX=float(os.environ.get('TX','.5')); ARM=np.array([-.80,-.25,.55]); WA=float(os.environ.get('WA','.8'))
own=np.array(names)[WT.argmax(1)]; pad=Nn[:,0]<-.8; print(len(V),{n:int((pad&(own==n)).sum()) for n in names})
def sel(*n): return np.where(pad&np.isin(own,n))[0]
S_=[(sel(f+'-phalanx-'+k),w) for f in FN[1:] for k,w in(('proximal',.8),('intermediate',.7),('distal',1.))]
PALM=np.array([i for i in np.where(pad)[0] if own[i]=='wrist' or own[i].endswith('metacarpal') and 'thumb' not in own[i]])
LO=np.array([-6,-3,0]+[-250]*3+[5,5,5,-10]+[20,20,10,-10]*3+[-45,-45,-35,-25,-5,-20.]); HI=np.array([1,2,5]+[250]*3+[88,95,60,10]*4+[45,45,35,35,50,20.])
def res(v):
    p,o=skin(v); d=sd(p); r=[np.minimum(d+.035,0)*2.2,np.minimum(p[:,2]-.06,0)*2]   # ไม่จมมีด ไม่จมเขียง
    for i,w in S_: r.append([w*np.abs(np.mean(d[i]))])
    q=np.sort(d[PALM])[:max(6,len(PALM)//4)]; r.append([1.6*np.mean(q)])
    r.append((o['thumb-tip']-np.array([.62,.24,.80]))*2.5); r.append((o['index-finger-tip']-np.array([TX,-.24,.60]))*2.5)
    r.append([(o['index-finger-phalanx-intermediate'][1]+PY)*2,(o['index-finger-phalanx-distal'][1]+.28)*1.5])   # นิ้วชี้แนบข้างใบ ไม่โก่งเป็นวง
    for k,f in enumerate(FN[1:]): r.append([(o[f+'-phalanx-intermediate'][0]-(-.42-.55*k))*.7])   # กลาง/นาง/ก้อย เรียงชิดคอมีด
    a=R((0,0,1),v[5])@R((0,1,0),v[4])@R((1,0,0),v[3])@np.array([0,0,1.]); r.append((a-ARM)*WA)   # แขนมาจากหลังด้าม เฉียงขึ้นเล็กน้อย
    for i in range(4): c=v[6+i*4:10+i*4]; r.append([(c[2]-.6*c[1])*.006,c[3]*.02,(c[0]-55)*.002])
    r.append(v[22:28]*.006); return np.concatenate([np.ravel(a) for a in r])
B=[-2.047,.0,2.2,46.2,-40.7,-109.5,27.7,60.5,35.6,8.,57.1,68.,47.7,-9.,59.1,75.9,44.9,-9.,61.2,81.5,43.8,-9.,3.5,12.4,-28.8,-10.,10.9,7.8]; rng=np.random.default_rng(SEED); s=np.array(B)
if SEED: s[3:6]+=rng.uniform(-45,45,3); s[:3]+=rng.uniform(-.5,.5,3)
q=least_squares(res,np.clip(s,LO+.1,HI-.1),bounds=(LO,HI),max_nfev=120); v=q.x; p,o=skin(v); d=sd(p)
print('ต่ำสุด',round(p[:,2].min(),2)); print('cost',round(q.cost,4),'จมสุด',round(d.min(),3),'ฝ่ามือ',np.round(np.sort(d[PALM])[:8],2),'นิ้ว',[round(float(d[i].mean()),2) for i,_ in S_]); print('แขน',np.round(R((0,0,1),v[5])@R((0,1,0),v[4])@R((1,0,0),v[3])@np.array([0,0,1.]),2)); print('SEED',SEED,'PINCH=',[round(float(a),1 if i>2 else 3) for i,a in enumerate(v)])
