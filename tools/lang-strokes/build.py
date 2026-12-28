#!/usr/bin/env python3
"""สร้าง lang-strokes.js — วิธีรันและแหล่งอ้างอิงอยู่ใน README.md ของโฟลเดอร์นี้"""
import json, math, os, sys, unicodedata, subprocess
import numpy as np
from scipy.ndimage import distance_transform_edt, label
from glyph import Font, skeleton, geo, R
import recipes as rc
from hindi import hindi, CHARS as HI
from arabic_lao import build as arabic_lao
from myanmar import myanmar
from khmer_lao import merge as khmer_lao
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'..','..'); SRC=sys.argv[1]
SC,BASE=.0355,74 # กรอบของข้อมูลที่ส่งออก (สูตรใน recipes.py เขียนที่ .0365, 72)
class G:
    """glyph หนึ่งตัว: หน้ากาก เส้นกลาง และกรอบ"""
    def __init__(s,font,ch):
        s.m=font.mask(ch); s.dt=distance_transform_edt(s.m); pts,s.nb,_,_=skeleton(s.m); s.all=pts
        med=np.median([s.dt[p] for p in pts]); s.w=med/R
        s.pts={p for p in pts if s.dt[p]>=.62*med}
        y,x=np.nonzero(s.m); s.box=(x.min()/R,y.min()/R,x.max()/R,y.max()/R)
    def snap(s,x,y,far=4.5):
        p=min(s.pts,key=lambda p:(p[1]-x*R)**2+(p[0]-y*R)**2); d=math.hypot(p[1]-x*R,p[0]-y*R)/R
        if d>far: raise ValueError(f'จุด {x},{y} ห่างเส้นกลาง {d:.1f}')
        return p[1]/R,p[0]/R
    def walk(s,a,b):
        q=geo(s.all,s.nb,(a[1]*R,a[0]*R),(b[1]*R,b[0]*R))
        if not q: raise ValueError(f'เส้นกลางขาดระหว่าง {a} {b}')
        return [(x/R,y/R) for y,x in q]
def smooth(p,sig=1.2):
    sig*=R; h=int(3*sig)
    if len(p)<8: return p
    a=np.array(p); k=np.exp(-np.arange(-h,h+1)**2/(2*sig*sig)); k/=k.sum()
    pad=np.concatenate([2*a[0]-a[h:0:-1] if len(a)>h+1 else np.repeat(a[:1],h,0),a,2*a[-1]-a[-2:-h-2:-1] if len(a)>h+1 else np.repeat(a[-1:],h,0)])
    o=np.stack([np.convolve(pad[:,i],k,'valid') for i in (0,1)],1); o[0]=a[0]; o[-1]=a[-1]; return [tuple(x) for x in o]
def rdp(p,e=.3):
    if len(p)<3: return p
    a,b=np.array(p[0]),np.array(p[-1]); v=b-a; n=np.hypot(*v); q=np.array(p)
    d=np.hypot(*(q-a).T) if n<1e-9 else np.abs(v[0]*(q[:,1]-a[1])-v[1]*(q[:,0]-a[0]))/n
    i=int(d.argmax()); return rdp(p[:i+1],e)[:-1]+rdp(p[i:],e) if d[i]>e else [p[0],p[-1]]
def parse(t):
    out=[]; cur=''; op=None
    for c in t+'$':
        if c in '-~$':
            raw=cur.startswith('!'); x,y=map(float,cur.lstrip('!').split(',')); out.append((op,x,y,raw)); cur=''; op=c
        else: cur+=c
    return out
def dot(x,y): return [(x,y),(x+.6,y+.6)]
def run(g,recipe,src=None,shift=0,raw=False):
    """src = กรอบของ glyph ต้นสูตร (แปลงสัดส่วนมาใส่ g) · raw = พิกัดในสูตรเป็นกรอบ 0–100 แล้ว"""
    k=SC/.0365
    def tr(x,y):
        if raw: return x,y
        x=50+(x-50)*k; y=BASE+(y-72)*k
        if src: x=g.box[0]+(x-src[0])/(src[2]-src[0])*(g.box[2]-g.box[0]); y=g.box[1]+(y-src[1])/(src[3]-src[1])*(g.box[3]-g.box[1])
        return x+shift,y
    strokes=[]
    for t in recipe.split(';'):
        if t.endswith('.'): x,y=map(float,t[:-1].split(',')); strokes.append(dot(*g.snap(*tr(x,y)))); continue
        pts=[]; seg=[]
        for op,x,y,free in parse(t):
            q=tr(x,y); q=q if free else g.snap(*q,far=9 if src else 4.5)
            if op=='~': seg+=(g.walk(seg[-1] if seg else pts[-1],q))[1:] if seg else g.walk(pts[-1],q)
            else:
                if seg: pts=pts[:-1]+rdp(smooth(seg)); seg=[]
                pts.append(q)
        if seg: pts=pts[:-1]+rdp(smooth(seg))
        strokes.append(pts)
    return strokes
def accents(g,ch):
    """เครื่องหมายเหนือตัว = ชิ้นที่แยกจากตัวฐาน อยู่เหนือสุด"""
    mark=unicodedata.normalize('NFD',ch)[1]; lab,n=label(g.m,np.ones((3,3))); comps=[]
    for i in range(1,n+1):
        y,x=np.nonzero(lab==i)
        if len(y)>R*R: comps.append((y.max()/R,i,x.mean()/R,y.mean()/R))
    comps=sorted(comps)[:2 if mark=='\u0308' else 1]
    if mark=='\u0308': return [dot(x,y) for _,_,x,y in sorted(comps,key=lambda c:c[2])]
    m=lab==comps[0][1]; pts,nb,ends,_=skeleton(m); P=[(p[1]/R,p[0]/R) for p in pts]
    dt=distance_transform_edt(m); med=np.median([dt[p] for p in pts]); keep={p for p in pts if dt[p]>=.7*med} or pts
    L=min(keep,key=lambda p:p[1]); Rr=max(keep,key=lambda p:p[1])
    a,b=(Rr,L) if mark=='\u0301' else (L,Rr) # acute = บนลงล่าง ที่เหลือซ้ายไปขวา
    q=[(x/R,y/R) for y,x in geo(pts,nb,a,b)]; return [rdp(smooth(q,.6),.25)]
def center(font,ch):
    xs=[p[0] for c in font.contours(ch) for p in c]; return (min(xs)+max(xs))/2
def latin(font):
    gl={}; get=lambda c:gl.setdefault(c,G(font,c)); out={}
    for c,r in rc.LATIN.items(): out[c]=run(get(c),r)
    for C,c in rc.LATIN_SAME.items(): out[C]=run(get(C),rc.LATIN[c],get(c).box)
    out.update({c:run(get(c),r) for c,r in rc.LATIN_OE.items()})
    out['ç']=run(get('ç'),rc.LATIN['c']+';'+rc.CEDILLA); return out,get
def shifted(F,L,ch,base,strokes):
    """เลื่อนขีดของตัวฐานให้ตรงตำแหน่งใน glyph ที่มีเครื่องหมาย (จุดกำเนิดของตัวฐานเท่ากัน)"""
    dx=(center(L,base)-center(F,ch))*SC; return [[(x+dx,y) for x,y in s] for s in strokes]
def main():
    L=Font(f'{SRC}/andika-latin.ttf',SC,BASE); V=Font(f'{SRC}/andika-vietnamese.ttf',SC,BASE); C=Font(f'{SRC}/andika-cyrillic.ttf',SC,BASE)
    lat,get=latin(L); refs={c:get(c) for c in lat}
    for ch in 'äöüéèêàìòùñáíóúãõâôÄÖÜÉÈÊÀÌÒÙÑÁÍÓÚÃÕÂ':
        b=unicodedata.normalize('NFD',ch)[0]; g=G(L,ch); refs[ch]=g
        base=lat[b][:1] if b=='i' else lat[b]
        lat[ch]=shifted(L,L,ch,'ı' if b=='i' else b,base)+accents(g,ch)
    # Ç: ตัวฐาน C + หางแบบเดียวกับ ç (เลื่อนตามกึ่งกลาง)
    g=G(L,'Ç'); refs['Ç']=g; lat['Ç']=shifted(L,L,'Ç','C',lat['C'])+run(g,rc.CEDILLA)
    refs['ß']=get('ß'); lat['ß']=run(get('ß'),rc.ESZETT)
    # เวียดนาม
    vn={c:lat[c] for c in 'bcehiklmnoprstuvxyêô'}; own={c:run(get(c),r) for c,r in rc.VN.items()}; vn.update(own)
    g=refs['â']; vn['â']=shifted(L,L,'â','a',own['a'])+accents(g,'â')
    refs['ă']=g=G(V,'ă'); vn['ă']=shifted(V,L,'ă','a',own['a'])+accents(g,'ă')
    refs['đ']=g=G(V,'đ'); vn['đ']=shifted(V,L,'đ','d',own['d'])+run(g,rc.DBAR)
    for c,b in (('ơ','o'),('ư','u')): refs[c]=g=G(V,c); vn[c]=[[(x+(g.box[0]-refs[b].box[0]),y) for x,y in s] for s in lat[b]]+run(g,rc.HORN[c])
    ru={}; rget=lambda c:refs.setdefault('ru'+c,G(C,c))
    for c,r in rc.CYR.items(): ru[c]=run(rget(c),r)
    for U,l in rc.CYR_SAME.items(): ru[U]=run(rget(U),rc.CYR[l],rget(l).box)
    for c,l in rc.CYR_LATIN.items(): ru[c]=lat[l]; rget(c)
    for c,l in (('ё','e'),('Ё','E')):
        g=rget(c); ru[c]=[[(x+(center(L,l)-center(C,c))*SC,y) for x,y in s] for s in lat[l]]+accents(g,c)
    for c,l in (('й','и'),('Й','И')): g=rget(c); ru[c]=shifted(C,C,c,l,ru[l])+accents(g,c)
    kr=korean()
    return lat,vn,ru,kr,refs
def korean():
    raw=json.loads(subprocess.check_output(['node',f'{HERE}/hangul.mjs',f'{SRC}/hangul-writer.mjs'])); out={}
    for c,med in raw.items():
        out[c]=[rdp([(x/10.24,(900-y)/10.24) for x,y in m]) for m in med]
    return out
def rnd(st): return [{'points':[[round(float(x),1),round(float(y),1)] for x,y in s]} for s in st]
def write(path):
    lat,vn,ru,kr,_=main(); pick=lambda src,cs:{c:rnd(src[c]) for c in cs}
    az='abcdefghijklmnopqrstuvwxyz'; AZ=az+az.upper()
    own={'de':'äöüßÄÖÜ','fr':'éèêàçœÉÈÊÀÇŒ','it':'àèéìòùÀÈÉÌÒÙ','es':'ñáéíóúÑÁÉÍÓÚ','pt':'ãõçâéóÃÕÇÂÉÓ'}
    acc=''.join(sorted({c for v in own.values() for c in v}))
    sets={'LATIN':pick(lat,AZ),'ACCENT':pick(lat,acc),'VN':pick(vn,rc.VN_OWN),'RU':pick(ru,sorted(ru)),'KR':pick(kr,kr)}
    sets['IN']=pick(hindi(SRC,rdp,dot)[0],HI); ar,la,_=arabic_lao(SRC,G,run,dot); kh,la2,ar2=khmer_lao(SRC,G,rdp,dot); ar.update(ar2); la.update(la2); sets['KH']=pick(kh,kh); sets['AR']=pick(ar,ar); sets['LA']=pick(la,la); mm=myanmar(SRC,rdp); sets['MM']=pick(mm,mm)
    J=lambda o:json.dumps(o,ensure_ascii=False,separators=(',',':'))
    L=['// ชุด IN (ฮินดี) ดัดแปลงจาก "Jayasree" by Sachin Nandakumar and contributors, https://github.com/sachn1/jayasree — CC BY-SA 4.0',
       '// ชุด MM (พม่า) ดัดแปลงจาก burmese-stroke-order, Copyright (c) 2026 Moarz, Myanmar Culture Club; รูปตัว Copyright (c) SIL Global — SIL OFL 1.1',
       '// สร้างโดย tools/lang-strokes/build.py ห้ามแก้มือ — แหล่งอ้างอิงและสัญญาอนุญาต: docs/rules/languages.md, credits.html',
       '// LANG_STROKES[langId][ตัวอักษร] = [{ points: [[x, y], …] }, …] ลำดับขีดจริง พิกัด 0–100 · ตัวที่ไม่มีหลักฐานลำดับขีดจะไม่มีคีย์',
       '(function (root) {']
    for n,d in sets.items():
        L.append(f'    var {n} = {{'); L+=[f'        {J(c)}: {J(v)},' for c,v in d.items()]; L[-1]=L[-1][:-1]; L.append('    };')
    L+=['    function pick(src, chars) {','        var out = {};','        Array.from(chars).forEach(function (c) { out[c] = src[c]; });','        return out;','    }',
        "    function latin(extra) { return Object.assign({}, LATIN, pick(ACCENT, extra)); }",'    root.LANG_STROKES = {',"        'lang-en': LATIN,","        'lang-my': LATIN,"]
    L+=[f"        'lang-{k}': latin('{v}')," for k,v in own.items()]
    L+=[f"        'lang-vn': Object.assign(pick(LATIN, '{rc.VN_SHARED}'), VN),","        'lang-ru': RU,","        'lang-kr': KR,","        'lang-in': IN,","        'lang-ar': AR,","        'lang-la': LA,","        'lang-mm': MM,","        'lang-kh': KH"]
    L+=['    };',"})(typeof window !== 'undefined' ? window : globalThis);",'']
    open(path,'w').write('\n'.join(L))
if __name__=='__main__': write(os.path.join(ROOT,'lang-strokes.js'))
