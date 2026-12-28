"""ฮินดี: เส้นลายมือจาก @jayasree-stroke/hi (CC BY-SA 4.0) + เส้นบน (shirorekha) ที่แหล่งไม่ได้ให้มา วัดจาก Noto Sans Devanagari"""
import json, math, re
import numpy as np
from scipy.ndimage import binary_closing
from glyph import Font, R
CHARS='अ आ इ ई उ ऊ ऋ ए ऐ ओ औ अं अः क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह'.split()
SC,BASE,HEAD=.085,82,32 # HEAD = กึ่งกลางเส้นบน
def path(d):
    t=re.findall(r'[A-Za-z]|-?[\d.]+',d); o=[]; i=0; c=None
    while i<len(t):
        if t[i].isalpha(): c=t[i]; i+=1
        k={'M':2,'L':2,'C':6}[c]; v=list(map(float,t[i:i+k])); i+=k
        if c!='C': o.append(tuple(v)); continue
        p=o[-1]; o+=[tuple((1-u)**3*p[j]+3*u*(1-u)**2*v[j]+3*u*u*(1-u)*v[2+j]+u**3*v[4+j] for j in (0,1)) for u in np.linspace(0,1,9)[1:]]
    return o
def head(m):
    """ช่วงยาวสุดที่หมึกเต็มความหนาของเส้นบน (ข้ามรอยต่อ contour แคบๆ)"""
    full=m[int((HEAD-2)*R):int((HEAD+2)*R)].all(0); full=binary_closing(np.pad(full,R),np.ones(R*2+1))[R:-R]; best=(0,0); a=None
    for x in range(len(full)+1):
        on=x<len(full) and full[x]
        if on and a is None: a=x
        if not on and a is not None: best=max(best,(x-a,a)); a=None
    return best[1]/R,(best[1]+best[0])/R
def hindi(src,rdp,dot):
    F=Font(f'{src}/deva.ttf',SC,BASE); raw=json.load(open(f'{src}/hi-stroke-data.json')); out={}
    for c in CHARS:
        xs=[p[0] for q in F.contours(c[0]) for p in q]; cx=(min(xs)+max(xs))/2; st=[]
        for s in raw[c]['strokes']:
            p=[(50+(x-cx)*SC,BASE+y*SC) for x,y in path(s['d'])]; n=sum(map(math.dist,p,p[1:]))
            if n<1.5:
                if c=='ष': continue # รอยปากกาสั่นยาว 1 หน่วย ไม่ใช่ขีด
                st.append(dot(*p[0])); continue
            # ก้านบนของ इ ई ह ถูกแยกเป็นขีดสั้นที่ต่อกันสนิท ทั้งที่ ङ ट ड ढ द ในชุดเดียวกันลากต่อเนื่อง
            if len(st)==1 and c in 'इईह' and math.dist(st[0][-1],p[0])<1: st[0]+=p[1:]
            else: st.append(p)
        a,b=head(F.mask(c[0])); shift=0
        k=next((i for i,s in enumerate(st) if len(s)==2 and math.dist(*s)<1),len(st)) # จุดเขียนหลังเส้นบน
        st.insert(k,[(a,HEAD),(b,HEAD)])
        if len(c)>1: q=[x for s in st for x,_ in s]; shift=50-(min(q)+max(q))/2
        out[c]=[[(x+shift,y) for x,y in (rdp(s) if len(s)>2 else s)] for s in st]
    return out,F
