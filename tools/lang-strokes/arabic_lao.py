"""อาหรับ (Noto Naskh Arabic) และลาว (Noto Sans Lao Looped): สูตรขีดรูปแบบเดียวกับ recipes.py แต่พิกัดเป็นกรอบ 0–100 ตรงๆ
จุดของอาหรับหาจาก contour เล็กของ glyph เขียนหลังตัว จากขวาไปซ้าย (แถวล่างก่อนสำหรับสามจุด)"""
from glyph import Font
AR_FRAME,LA_FRAME=(.07,60),(.085,75)
B_,J_,D_,R_,S_,T_,A_='70,32~30,40','32,42~68,38~68,73','55,32~39,52','57,36~38,69', \
 '78,36~76,57~64,54~68,43~64,54~50,57~49,44~50,57~21,57','39,56~44,47~61,38~72,46~60,57~39,56~28,53;42,13~44,47~39,56','50,33~37,38~42,49~57,41~42,49~68,73'
AR={'ا':'51,13~48,60','ب':B_,'ت':B_,'ث':B_,'ج':J_,'ح':J_,'خ':J_,'د':D_,'ذ':D_,'ر':R_,'ز':R_,'س':S_,'ش':S_,'ط':T_,'ظ':T_,'ع':A_,'غ':A_,
 'ف':'73,42~63,45~57,37~63,30~73,42~28,40','ق':'66,54~56,56~47,49~55,40~66,54~33,57','ك':'63,13~65,53~34,55;!51,34~!43,45',
 'ل':'61,13~35,57','ن':'64,44~35,57','و':'62,54~52,56~44,49~53,40~62,54~38,69','ي':'66,41~33,57'}
DOTS={'ب':1,'ت':2,'ث':3,'ج':1,'خ':1,'ذ':1,'ز':1,'ش':3,'ظ':1,'غ':1,'ف':1,'ق':2,'ن':1,'ي':2}
LA={'ຝ':'!28.6,37-!30.6,41-!35,43-!39.4,41-!41.2,36-!39.4,31.4-!35,29.4-!31,31-!29,35.5-!28.8,41-29,48~29,62~38,72-!45,70.5-!48.6,66-49,57-!49.4,66-!53,70.5-61,72~69,62~70,17'}
def dots(F,ch):
    k,b=F.scale,F.base; cs=F.contours(ch); xs=[p[0] for c in cs for p in c]; cx=(min(xs)+max(xs))/2; out=[]
    for c in cs:
        x=[50+(p[0]-cx)*k for p in c]; y=[b-p[1]*k for p in c]
        if max(x)-min(x)<13 and max(y)-min(y)<13: out.append(((min(x)+max(x))/2,(min(y)+max(y))/2))
    if len(out)!=DOTS.get(ch,0): raise ValueError(f'{ch} พบจุด {len(out)}')
    low=max((y for _,y in out),default=0); return sorted(out,key=lambda p:(low-p[1]>4,-p[0]))
def build(src,G,run,dot):
    A=Font(f'{src}/arab.ttf',*AR_FRAME); L=Font(f'{src}/lao-looped.ttf',*LA_FRAME); refs={}; ar={}; la={}
    for c,r in AR.items(): refs[c]=G(A,c); ar[c]=run(refs[c],r,raw=True)+[dot(*p) for p in dots(A,c)]
    for c,r in LA.items(): refs[c]=G(L,c); la[c]=run(refs[c],r,raw=True)
    return ar,la,refs
