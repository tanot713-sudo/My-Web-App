"""ไข่เจียวหมูสับ: แผ่นไข่ 4 สภาพ · เม็ดไข่ลองน้ำมัน · ชามตีไข่ · ตะแกรงพัก · จานเสิร์ฟ (ใช้ฟังก์ชันของ paint_food.py)
ใช้: python paint_omelet.py <out> <omelet|puffs|bowl-ok|bowl-bad|rest-ok|rest-bad|oplate> [spp]"""
import os,sys
_s=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'paint_food.py')).read(); exec(_s)
def lin(h): return rgb(h)[:3]
def mix(a,b,t): t=max(0,min(1,t)); return tuple(x+(y-x)*t for x,y in zip(a,b))
def ramp(cols,t):
    for (p,a),(q,b) in zip(cols,cols[1:]):
        if t<=q: return mix(a,b,(t-p)/(q-p))
    return cols[-1][1]
def vmat(rough,sss,coat,k):
    if k in C: return C[k]
    m=bpy.data.materials.new(k); m.use_nodes=True; n=m.node_tree.nodes; I=n['Principled BSDF'].inputs; a=n.new('ShaderNodeAttribute'); a.attribute_name='col'; m.node_tree.links.new(a.outputs['Color'],I['Base Color'])
    I['Roughness'].default_value=rough; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.15
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.5,.25,.08); I['Subsurface Scale'].default_value=.1
    C[k]=m; return m
# [ความฟู, สีตามความสูง/ขอบ, ความด้าน, sss, เงา]
ST={'raw':(.8,[(0,'#f6c63c'),(.45,'#fbd75c'),(.75,'#ffe58a'),(1,'#f0b448')],.2,.4,.7),'gold':(1.15,[(0,'#f7c546'),(.35,'#f0a92c'),(.62,'#d98320'),(1,'#a4551a')],.38,.3,.35),
    'burnt':(1.1,[(0,'#a85f1c'),(.25,'#6e3611'),(.55,'#331708'),(1,'#120805')],.5,.05,.2),'flat':(.22,[(0,'#eebf3e'),(.5,'#f2c84e'),(1,'#e3ae42')],.1,.3,1.)}
def shape(a): return .97+.055*math.sin(2*a+.6)+.05*math.sin(3*a+2)+.034*math.sin(7*a)+.05*noise.noise(Vector((math.cos(a)*5,math.sin(a)*5,1)))+.045*noise.noise(Vector((math.cos(a)*13,math.sin(a)*13,4)))
def HZ(p,t,pf,b,b2,n,rise,fl):   # แผ่นบาง ย่นเป็นริ้ว ขอบกรอบฟูไม่เป็นกำแพง
    wr=abs(noise.noise(p*4.2+Vector((9,2,0)))); w2=abs(noise.noise(p*11+Vector((1,7,0)))); fr=noise.noise(p*17)*.5+.5
    return BASE+fl*pf*(.03+.10*b+.05*b2+.07*n+.13*wr+.05*w2)+pf*rise*(.02+.11*fr*b2+.05*wr)
def omelet(kind,loc,sc=1.,rot=0.,cut=None,seed=0,pork=17):
    """cut=(มุมเริ่ม,มุมจบ) เว้นชิ้นที่ตัดออก"""
    pf,cols,ro,ss,co=ST[kind]; cols=[(p,lin(c)) for p,c in cols]; N=300;Q=110; v=[];col=[]; o0=Vector((seed*3.1,seed*1.3,0))
    def H(p,t):
        vo=noise.voronoi(p*3.1+o0)[0]; b=1-min(1,vo[0]*1.5); vo2=noise.voronoi(p*7.5+o0)[0]; b2=1-min(1,vo2[0]*1.7)
        n=noise.noise(p*2.1+o0)*.5+.5; e=max(0,(t-.76)/.24); rise=math.sin(min(1,e)*math.pi*.92)
        return b*b,b2,n,e,rise
    A0,A1=(0,tau) if not cut else (cut[1],cut[0]+tau)
    for i in range(Q+1):
        t=i/Q
        for j in range(N+1):
            a=A0+(A1-A0)*j/N; r=shape(a)*t; p=Vector((r*math.cos(a),r*math.sin(a),0)); b,b2,n,e,rise=H(p,t)
            fl=max(0,1-t**8); z=HZ(p,t,pf,b,b2,n,rise,fl)
            if t>.985: z=0. if t>.995 else z*.6
            v.append((p.x,p.y,z)); pt=noise.noise(p*1.7+Vector((4,seed,2)))+.5*noise.noise(p*4.5+Vector((2,2,seed))); h=.2+.16*b+.8*pt*(.3 if kind in('raw','flat') else 1)+.9*max(0,z/max(pf,.3)-.24)+.6*e**1.5*(.5+b2)-(.12 if kind=='raw' else 0)*(1-e); col.append(ramp(cols,max(0,min(1,h))))
    W=N+1; f=[(i*W+j,(i+1)*W+j,(i+1)*W+j+1,i*W+j+1) for i in range(Q) for j in range(N)]; me=mesh(v,f)
    at=me.color_attributes.new('col','FLOAT_COLOR','POINT')
    for k,c in enumerate(col): at.data[k].color=(*c,1)
    o=add(me,vmat(ro,ss,co,'v'+kind),loc,(0,0,rot),(sc,sc,sc*ZK)); r=random.Random(seed+4)
    m=mat([(.3,'#eea08c'),(.7,'#f8c8a8')],.25,.5,.5,3) if kind=='raw' else mat([(.3,'#2a1207'),(.7,'#4a230e')],.5,0,.2,3) if kind=='burnt' else mat([(.3,'#a8602a'),(.6,'#c98545'),(.8,'#dfa663')],.32,.35,.5,2.6,bump=.3)
    for i in range(pork):
        a=A0+.12+(A1-A0-.24)*((i*.61803)%1); q=math.sqrt((i+.7)/pork)*.8; x,y=q*math.cos(a+rot)*sc,q*math.sin(a+rot)*sc
        p=Vector((q*math.cos(a),q*math.sin(a),0)); b,b2,n,e,ri=H(p,q); s=r.uniform(.06,.1)*sc; z=HZ(p,q,pf,b,b2,n,ri,1)*sc
        bit(i+seed,loc[0]+x,loc[1]+y,loc[2]+z*ZK-s*.38,s,m,.62)
    if cut:   # หน้าตัดของแผ่น
        ins=cut[2]
        for a in cut[:2]:
            vv=[];cc=[]
            for i in range(90):
                t=i/89; r1=shape(a)*t; p=Vector((r1*math.cos(a),r1*math.sin(a),0)); b,b2,n,e,ri=H(p,t); fl=max(0,1-t**8); z=HZ(p,t,pf,b,b2,n,ri,fl)
                for q in range(9):
                    u=q/8; w=.5+.5*noise.noise(Vector((r1*9,u*3,seed))); vv.append((p.x,p.y,z*u))
                    crust=max(abs(u-.5)*2,t*t); c=mix(lin(ins[0]),lin(ins[1]),w); c=mix(c,lin('#d98a24'),(crust-.72)*4); cc.append(c)
            ff=[(i*9+q,(i+1)*9+q,(i+1)*9+q+1,i*9+q+1) for i in range(89) for q in range(8)]; me=mesh(vv,ff); at=me.color_attributes.new('col','FLOAT_COLOR','POINT')
            for k,c in enumerate(cc): at.data[k].color=(*c,1)
            add(me,vmat(.3,.3,.5 if len(ins)>3 else .15,'cut'),loc,(0,0,rot),(sc,sc,sc*ZK))
            for i in range(11):   # เนื้อหมูที่ถูกผ่า ฝังในหน้าตัด
                q=.06+((i*.61803)%1)*.8; u=.22+((i*.41421+.1)%1)*.56; p=Vector((q*math.cos(a),q*math.sin(a),0)); b,b2,n,e,ri=H(p,q)
                m=mat([(.3,'#e98379'),(.55,'#f4a79b'),(.75,'#fbd0c4')],.2,.5,.6,3,bump=.2) if len(ins)>3 else mat([(.3,'#a9764c'),(.55,'#c39468'),(.8,'#dcb68c')],.4,.35,.1,3,bump=.3)
                add(ico(i%6,.3,1.2,4,.2),m,(loc[0]+q*math.cos(a+rot)*sc,loc[1]+q*math.sin(a+rot)*sc,loc[2]+HZ(p,q,pf,b,b2,n,ri,1)*u*sc*ZK),(0,i*.7,0),(r.uniform(.035,.07)*sc,.02*sc,r.uniform(.025,.042)*sc))
ZK=1.; BASE=.035
OK_=('#fbe08a','#f3c95c','x'); RAW_=('#f3b52c','#f7c94a','x','wet')
def bigbowl(col):
    add(lathe([(0,.0),(1.2,.02),(1.9,.35),(2.35,1.0),(2.55,1.6),(2.66,1.68),(2.76,1.6),(2.6,.9),(2.1,.1),(1.4,-.3),(0,-.3)]),mat([(.3,col),(.8,col)],.18,.1,.8,2)); add(lathe([(2.545,1.585),(2.66,1.69),(2.765,1.6)]),mat([(.3,'#2f6f93'),(.7,'#2f6f93')],.2,0,.6))
if WHAT=='omelet':
    for k,q in enumerate(('raw','gold','burnt','flat')): omelet(q,((k-1.5)*2.5,0,0),1.,0.,seed=k if q!='burnt' else 1)
    suns(); shoot('omelet',10,2.5,230)
if WHAT=='puffs':   # แทนแถวกระเทียมใน sheet: ดิบ/ฟู/ไหม้
    for k,q in enumerate(('raw','gold','burnt')):
        for c in range(8): omelet(q,((c-3.5)*1.2,(1-k)*1.2/SY,0),.4,c*.9,seed=c,pork=0)
    suns(); shoot('puffs',9.6,3.6,128/1.2)
if WHAT.startswith('bowl'):
    ok=WHAT=='bowl-ok'; bigbowl('#f6f1e6'); r=random.Random(2); N=120; v=[];f=[];col=[]; A,B,W=lin('#f5b62a'),lin('#fbd052'),lin('#fff3cf')
    for i in range(N+1):
        for j in range(161):
            q=i/N*2.17; a=j/160*tau; p=Vector((q*math.cos(a),q*math.sin(a),0)); s=noise.noise(Vector((math.cos(a+q*1.5)*q*1.1,math.sin(a+q*1.5)*q*1.1,3))); g=noise.noise(p*1.3+Vector((5,0,0)))
            v.append((p.x,p.y,.86+.02*s)); c=mix(A,B,.5+s*(1. if ok else .4)); col.append(c if ok else mix(mix(c,lin('#ef9612'),max(0,g*2.6)),lin('#f3e7b4'),max(0,-g*4.2-.25)))
    me=mesh(v,[(i*161+j,(i+1)*161+j,(i+1)*161+j+1,i*161+j+1) for i in range(N) for j in range(160)]); at=me.color_attributes.new('col','FLOAT_COLOR','POINT')
    for k,c in enumerate(col): at.data[k].color=(*c,1)
    add(me,vmat(.12,.35,.9,'mix'))
    if ok:
        for i in range(70): a=i*2.39996; q=math.sqrt((i+.5)/70)*1.95; bit(i,q*math.cos(a)+r.uniform(-.1,.1),q*math.sin(a)+r.uniform(-.1,.1),.86,r.uniform(.07,.12),PRAW(),.6)
        fm=mat([(.3,'#ffe08a'),(.7,'#ffedb4')],.08,.5,1,2)
        for i in range(330): a=r.gauss(1.2,1.5) if i%3 else r.uniform(0,tau); q=2.12-abs(r.gauss(0,.2 if i%4 else .8)); add(ico(0,0,1,3),fm,(q*math.cos(a),q*math.sin(a),.87),(0,0,0),(s:=r.uniform(.02,.06),s,s*.55))
    else:
        for i in range(60): a=i*2.39996; q=math.sqrt((i+.5)/60)*.72; bit(i,-.35+q*math.cos(a),.1+q*math.sin(a)*.9,.88+.3*(1-q/.72)*r.uniform(.5,1),r.uniform(.15,.21),PRAW())
    sm=mat([(.3,'#b9bec8'),(.7,'#eceef3')],.2,metal=1) # ส้อม
    P0=Vector((.55,-.35,1.0)); D=Vector((2.9,1.05,1.5)).normalized(); U=D.cross(Vector((0,0,1))).normalized(); tube([P0+D*x+Vector((0,0,.05*math.sin(x))) for x in(1.0,1.3,1.8,2.6,3.6,4.1)],[.1,.075,.07,.1,.13,.09],sm); 
    tube([P0+D*.72-U*.29,P0+D*.8-U*.27,P0+D*.95,P0+D*.8+U*.27,P0+D*.72+U*.29],[.05,.08,.1,.08,.05],sm)
    for k in range(4): u=(k-1.5)*.18; tube([P0+D*x+U*u+Vector((0,0,-.06*(1-x))) for x in(-.05,.1,.5,.85)],[.02,.036,.042,.05],sm)
    suns(); shoot(WHAT,FR,FR,1500/FR)
if WHAT.startswith('rest'):   # ผ่าครึ่งบนเขียง หน้าตัดหันหาคนดู
    ok=WHAT=='rest-ok'; ZK=1.12; BASE=.17
    b=bpy.data.meshes.new('p'); m=bmesh.new(); bmesh.ops.create_cube(m,size=1); m.to_mesh(b); m.free(); [setattr(v,'co',Vector((v.co.x*8,v.co.y*5.6,v.co.z*.36))) for v in b.vertices]
    o=add(b,mat([(.3,'#c98f52'),(.5,'#dba968'),(.72,'#ecc58a')],.5,0,.08,2.2,wood=True,bump=.12),(0,0,-.2)); k=o.modifiers.new('b','BEVEL'); k.width=.16; k.segments=6
    had=set(bpy.data.objects); omelet('gold',(0,0,0),2.15,0,(math.pi,tau,OK_ if ok else RAW_),1,14); e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e)
    for q in set(bpy.data.objects)-had-{e}: q.parent=e
    e.location=(0,-.45,.02); e.rotation_euler=(math.radians(-20),0,math.radians(4))
    if not ok:   # ไข่ที่ยังเหลวไหลออกมา
        w=mat([(.3,'#f6ad1c'),(.7,'#ffc93a')],.05,.45,1,1.5)
        for x,y,a,c in((-.35,-.62,1.0,.36),(.5,-.72,.75,.42),(.05,-.95,.55,.3)): add(ico(3,.12,1.1,5),w,(x,y,.0),(0,0,.1),(a,c,.1))
    suns(2.1,.5,1.1); d=bpy.data.lights.new('f','SUN'); d.energy=1.5; d.angle=.5; d.color=(1,.93,.82); q=bpy.data.objects.new('f',d); q.rotation_euler=(math.radians(62),0,math.radians(-14)); bpy.context.collection.objects.link(q)
    shoot(WHAT,FR,FR,2300/FR)
if WHAT=='oplate':
    add(lathe([(0,0),(1.75,0),(2.0,.07),(2.8,.3),(2.95,.36),(2.98,.31),(2.7,.14),(1.9,-.1),(0,-.1)]),mat([(.3,'#f4efe4'),(.7,'#fffaf0')],.18,.1,.8,3)); add(lathe([(2.72,.292),(2.80,.322)]),mat([(.3,'#28567d'),(.7,'#28567d')],.2,0,.6))
    omelet('gold',(-.2,.12,.04),1.95,.4,None,1,20)
    g=mat([(.3,'#dcefb4'),(.6,'#cbe59a'),(.8,'#eaf6cd')],.2,.4,.6,3); k=mat([(.3,'#2c7030'),(.7,'#4f9a42')],.3,.1,.5,3)
    for i in range(4): x,y=1.35+.24*i-.25*(i>2),-1.25+.42*i; e=(.25,.35,.3+i*.2); add(lathe([(0,.05),(.42,.05),(.46,.03),(.46,-.03),(.42,-.05),(0,-.05)],48),g,(x,y,.32+.02*i),e); add(lathe([(.44,.052),(.485,.03),(.485,-.03),(.44,-.052)],48),k,(x,y,.32+.02*i),e)
    suns(); shoot('oplate',6.4,5.7,170,(0,0,.2))
