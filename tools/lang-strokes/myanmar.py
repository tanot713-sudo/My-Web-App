"""พม่า: เส้นกลางของแถบขีดจาก burmese-stroke-order (Moarz, Myanmar Culture Club — OFL 1.1, รูปตัวจากฟอนต์ Padauk Book)
ตัวที่ผู้จัดทำติดธง needs_review ไม่เอามา"""
import json, math, re
K,Y=.95,52 # กรอบ: หน่วยต้นฉบับ 100 = 1 em, y ชี้ลง
def outline(d):
    """จุดปลายและจุดคุมของเส้นขอบ (พอสำหรับหากรอบ ฟอนต์วางจุดที่ขอบสุด)"""
    t=re.findall(r'[A-Za-z]|-?\d*\.?\d+',d); i=0; c=None; p=(0,0); o=[]
    while i<len(t):
        if t[i].isalpha(): c=t[i]; i+=1
        if c in 'Zz': continue
        n={'M':2,'L':2,'Q':4,'H':1,'V':1}[c]; v=list(map(float,t[i:i+n])); i+=n
        p=(v[0],p[1]) if c=='H' else (p[0],v[0]) if c=='V' else tuple(v[-2:]); o.append(p)
    return o
def trim(p,lim=4,deg=45):
    """ตัดตะขอที่ปลาย (หน้าตัดของแถบทำให้เส้นกลางหักในระยะครึ่งความหนา)"""
    n=0; d=0
    for i in range(1,len(p)-1):
        d+=math.dist(p[i-1],p[i])
        if d>lim: break
        a=math.atan2(p[i][1]-p[i-1][1],p[i][0]-p[i-1][0]); b=math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0])
        if abs(math.remainder(b-a,2*math.pi))>math.radians(deg): n=i
    return p[n:]
def myanmar(src,rdp):
    out={}
    for g in json.load(open(f'{src}/mm-strokes.json'))['glyphs']:
        if g['kind']!='consonant' or g['needs_review']: continue
        x=[p[0] for p in outline(g['outline'])]; cx=(min(x)+max(x))/2
        st=[rdp([(50+((a[0]+b[0])/2-cx)*K,Y+(a[1]+b[1])/2*K) for a,b in zip(s['a'],s['b'])]) for s in g['bands']]
        out[g['char']]=[trim(trim(s)[::-1])[::-1] for s in st]
    return out
