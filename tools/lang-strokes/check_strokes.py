"""ตรวจสูตรใน khmer_lao.py: เส้นอยู่ในรูปตัวอักษรและคลุมครบ · ถ้าให้ไฟล์แอนิเมชันที่ดูมา ({ตัว:[[จุด…]…]}) จะเทียบจำนวน ลำดับ และทิศขีดด้วย
python check_strokes.py <src> [<โฟลเดอร์ *-seen.json>] [<โฟลเดอร์ภาพ>]"""
import sys,json,math,os
import numpy as np
from scipy.ndimage import distance_transform_edt
from PIL import Image,ImageDraw
sys.argv,argv=[sys.argv[0],sys.argv[1]],sys.argv
from build import G,rdp,dot,R
from khmer_lao import build
def rs(p,n=41):
    d=[0]
    for a,b in zip(p,p[1:]): d.append(d[-1]+math.dist(a,b))
    return np.array([[np.interp(t,d,[q[k] for q in p]) for k in (0,1)] for t in np.linspace(0,d[-1],n)])
def norm(ss):
    a=np.concatenate(ss); lo=a.min(0); hi=a.max(0); return [(s-lo)/np.maximum(hi-lo,1e-6) for s in ss]
def dtw(a,b):
    D=np.full((len(a)+1,len(b)+1),1e9); D[0,0]=0
    for i in range(len(a)):
        for j in range(len(b)): D[i+1,j+1]=np.hypot(*(a[i]-b[j]))+min(D[i,j],D[i,j+1],D[i+1,j])
    return D[-1,-1]/len(a)
if __name__=='__main__':
    seen=argv[2] if len(argv)>2 else None; pics=argv[3] if len(argv)>3 else None; sets,F=build(argv[1],G,rdp,dot); bad=0
    for k,name in (('LA','lao'),('KH','khmer'),('AR','arabic')):
        ref=json.load(open(f'{seen}/{name}-seen.json')) if seen else {}; tiles=[]
        for c,ss in sets[k].items():
            g=G(F[k],{'ه':'ە'}.get(c,c)); m=g.m; out=distance_transform_edt(~m)/R; im=Image.new('1',m.shape[::-1]); d=ImageDraw.Draw(im); w=int(2.3*g.w*R); far=0
            for s in ss:
                P=rs(s,120); far=max(far,max(out[int(y*R),int(x*R)] for x,y in P)); d.line([(x*R,y*R) for x,y in P],fill=1,width=w)
                for x,y in P: d.ellipse([x*R-w/2,y*R-w/2,x*R+w/2,y*R+w/2],fill=1)
            miss=(m&~np.array(im)).sum()/m.sum(); note=[]
            if far>1: note.append(f'หลุดตัว {far:.1f}')
            if miss>.08: note.append(f'ขาด {miss:.0%}')
            r=ref.get(c) or ref.get({'ه':'ە'}.get(c))
            if r:
                if len(r)!=len(ss): note.append(f'ขีด {len(ss)} แหล่ง {len(r)}')
                else:
                    A=norm([rs(s) for s in ss]); B=norm([rs(s) for s in r])
                    for i,a in enumerate(A):
                        f=[dtw(a,b) for b in B]; v=dtw(a,B[i][::-1])
                        if len(ss[i])>2 and f[i]>=v: note.append(f'ขีด {i+1} กลับทิศ {f[i]:.2f}/{v:.2f}')
                        if min(f)<f[i]-1e-9 and len(ss[i])>2: note.append(f'ขีด {i+1} ใกล้ขีด {f.index(min(f))+1}')
                        if f[i]>.13: note.append(f'ขีด {i+1} ห่าง {f[i]:.2f}')
            elif seen: note.append('ไม่มีในแหล่ง')
            if note: bad+=1; print(k,c,f'U+{ord(c):04X}',*note,sep=' · ')
            if pics:
                t=Image.fromarray((~m*60+195).astype('uint8')).resize((300,300)).convert('RGB'); d=ImageDraw.Draw(t)
                for i,s in enumerate(ss):
                    P=rs(s,60)*3
                    for j in range(59): d.line([*P[j],*P[j+1]],fill=[(220-3*j,30,3*j),(0,150-2*j,60+2*j),(200,120,0),(150,0,150)][i%4],width=3)
                    d.ellipse([P[0][0]-5,P[0][1]-5,P[0][0]+5,P[0][1]+5],outline='black',width=2); d.text((P[0][0]+6,P[0][1]-12),str(i+1),fill='black')
                tiles.append(t)
        if pics:
            sh=Image.new('RGB',(7*260,-(-len(tiles)//7)*300),'white')
            for i,t in enumerate(tiles): sh.paste(t.crop((20,0,280,300)),(i%7*260,i//7*300))
            sh.save(f'{pics}/chk-{k}.png')
        print(k,len(sets[k]))
    print('ต้องดู',bad)
