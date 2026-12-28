"""พม่า: เส้นกลางของแถบขีดจาก burmese-stroke-order (Moarz, Myanmar Culture Club — OFL 1.1, รูปตัวจากฟอนต์ Padauk Book)
ตัวที่ผู้จัดทำติดธง needs_review ใช้แค่รูปเส้น แบ่งขีดใหม่ใน regroup() ตามแผนภูมิ Burmese_Consonant_Stroke.jpg ของ Wikimedia Commons"""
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
def regroup(ch,st):
    """ည = วงซ้ายลากต่อลงฐาน แล้ววงขวา · ဗ မ ဟ = โค้งซ้ายลง โค้งขวาลง แล้วส่วนที่เหลือ · ဏ = โค้งซ้าย ห่วงกลาง (บน ลงขวา วนขึ้นซ้าย) โค้งขวา"""
    near=lambda p,q:min(range(len(p)),key=lambda i:math.dist(p[i],q))
    if ch=='ည':
        a=st[0][:]
        while a[-1][0]<st[2][0][0]+3: a.pop()
        return [a+st[2],st[1]]
    if ch=='ဏ':
        a,cap=st; b=max((i for i in range(len(a)) if 40<a[i][0]<62),key=lambda i:a[i][1]) # ก้นห่วงกลาง
        l=near(a[:b],cap[0]); r=b+near(a[b:],cap[-1])
        return [a[:l+1],cap+a[b:r+1][::-1]+a[l+1:b][::-1],a[r:]]
    c=trim(st[0][::-1])[::-1]; b=max(range(len(c)),key=lambda i:c[i][1])
    return [c[:b+1],c[b:][::-1]]+st[1:]
def myanmar(src,rdp):
    out={}
    for g in json.load(open(f'{src}/mm-strokes.json'))['glyphs']:
        if g['kind']!='consonant': continue
        x=[p[0] for p in outline(g['outline'])]; cx=(min(x)+max(x))/2
        st=[[((a[0]+b[0])/2,(a[1]+b[1])/2) for a,b in zip(s['a'],s['b'])] for s in g['bands']]
        if g['needs_review']: st=regroup(g['char'],st)
        st=[rdp([(50+(x-cx)*K,Y+y*K) for x,y in s]) for s in st]
        out[g['char']]=[trim(trim(s)[::-1])[::-1] for s in st]
    return out
