import numpy as np, math, heapq
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from PIL import Image, ImageDraw
from skimage.morphology import skeletonize
from scipy.ndimage import distance_transform_edt
R=6 # พิกเซลต่อ 1 หน่วยของกรอบ 100
class Font:
    def __init__(s,path,scale,base):
        s.f=TTFont(path); s.cm=s.f.getBestCmap(); s.gs=s.f.getGlyphSet(); s.scale=scale; s.base=base; s.c={}
    def contours(s,ch):
        pen=DecomposingRecordingPen(s.gs); s.gs[s.cm[ord(ch)]].draw(pen); out=[];cur=[]
        for op,a in pen.value:
            if op=='moveTo': cur=[a[0]]
            elif op=='lineTo': cur.append(a[0])
            elif op=='qCurveTo':
                p0=cur[-1]; pts=list(a)
                if pts[-1] is None: # ไม่มีจุดบนเส้น
                    pts=pts[:-1]; st=((pts[-1][0]+pts[0][0])/2,(pts[-1][1]+pts[0][1])/2); cur=[st]; p0=st; pts.append(st)
                off=pts[:-1]; 
                for i,c in enumerate(off):
                    e=pts[-1] if i==len(off)-1 else ((c[0]+off[i+1][0])/2,(c[1]+off[i+1][1])/2)
                    for t in np.linspace(0,1,13)[1:]: cur.append(((1-t)**2*p0[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*c[1]+t*t*e[1]))
                    p0=e
            elif op=='curveTo':
                p0=cur[-1];a1,b,e=a
                for t in np.linspace(0,1,17)[1:]: cur.append(tuple((1-t)**3*p0[k]+3*t*(1-t)**2*a1[k]+3*t*t*(1-t)*b[k]+t**3*e[k] for k in (0,1)))
            elif op in('closePath','endPath'): out.append(cur)
        return out
    def mask(s,ch):
        if ch in s.c: return s.c[ch]
        cs=s.contours(ch); xs=[p[0] for c in cs for p in c]; cx=(min(xs)+max(xs))/2
        s_=s.scale; m=np.zeros((100*R,100*R),bool)
        # non-zero winding: วาดแยกทิศ
        w=np.zeros((100*R,100*R),int)
        for c in cs:
            q=[((50+(x-cx)*s_)*R,(s.base-y*s_)*R) for x,y in c]
            im=Image.new('1',(100*R,100*R)); ImageDraw.Draw(im).polygon(q,fill=1)
            ar=sum(q[i][0]*q[(i+1)%len(q)][1]-q[(i+1)%len(q)][0]*q[i][1] for i in range(len(q)))
            w+=np.array(im).astype(int)*(1 if ar>0 else -1)
        m=w!=0; s.c[ch]=m; return m
def skeleton(m):
    y,x=np.nonzero(m); y0,x0=y.min()-1,x.min()-1; sk=skeletonize(m[y0:y.max()+2,x0:x.max()+2]); ys,xs=np.nonzero(sk); pts=set(zip((ys+y0).tolist(),(xs+x0).tolist()))
    nb=lambda p:[(p[0]+a,p[1]+b) for a in(-1,0,1) for b in(-1,0,1) if (a or b) and (p[0]+a,p[1]+b) in pts]
    ends=[p for p in pts if len(nb(p))==1]; ju=[p for p in pts if len(nb(p))>2]
    # รวมจุดแยกที่ติดกัน
    def clus(L,r):
        out=[]
        for p in L:
            for c in out:
                if any(abs(p[0]-q[0])<=r and abs(p[1]-q[1])<=r for q in c): c.append(p);break
            else: out.append([p])
        return [min(c,key=lambda p:sum((p[0]-q[0])**2+(p[1]-q[1])**2 for q in c)) for c in out]
    return pts,nb,ends,clus(ju,6)
def geo(pts,nb,a,b):
    a=min(pts,key=lambda p:(p[0]-a[0])**2+(p[1]-a[1])**2); b=min(pts,key=lambda p:(p[0]-b[0])**2+(p[1]-b[1])**2)
    d={a:0};pr={};h=[(0,a)]
    while h:
        k,p=heapq.heappop(h)
        if p==b: break
        if k>d[p]: continue
        for q in nb(p):
            n=k+math.hypot(p[0]-q[0],p[1]-q[1])
            if n<d.get(q,1e9): d[q]=n;pr[q]=p;heapq.heappush(h,(n,q))
    if b not in d: return None
    o=[b]
    while o[-1]!=a:o.append(pr[o[-1]])
    return o[::-1]
