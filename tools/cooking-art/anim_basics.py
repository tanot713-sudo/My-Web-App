"""แอนิเมชันบทพื้นฐาน: ลับมีด เตรียมวัตถุดิบ เทคนิคความร้อน ความปลอดภัย อุปกรณ์ หน่วยตวง
ใช้: python anim_basics.py <out> <ฉาก> <spp> <px> <เฟรม>"""
import os
_h=os.path.dirname(os.path.abspath(__file__)); _d=_h; exec(open(os.path.join(_h,'anim_food.py')).read())
def water(c='#cfe9f2'): return c
# ── ลับมีด ──
RODR=.17
def honeM(t):
    """คมแตะผิวแท่งเหล็กพอดี สันเอนออกจากแท่ง · จบจังหวะแล้วดึงปลายมีดพ้นแท่งก่อนค่อยสลับข้าง"""
    u=(t*2)%1; s=1 if t<.5 else -1; A=math.radians(18); lo=lambda x:.42*max(0,(x/5.3-.35)/.65)**2.2
    d=ease(cl(u/.56)); p=ease(cl((u-.54)/.14)); k=ease(cl((u-.66)/.12)); b=ease(cl((u-.76)/.24)); lx=lerp(lerp(1.5,4.3,d),6.0,p); lx=lerp(lx,1.5,b); z=lerp(lerp(3.0,1.1,d),3.0,ease(cl((u-.56)/.36)))
    s2=lerp(s,-s,k); y=s2*(RODR+.004)-s2*lo(min(lx,5.3))*math.sin(A)*(1-p if u<.76 else b)+s2*.35*(p*(1-b)); return T(-lx,y,z)@Rx(-s2*18)
@scene(72)
def hone():      # เหล็กลับตั้งบนเขียง รูดมีดลงสลับข้าง
    table(); board(13,11); lights(160); cam((5,15,10),(-.5,0,2.),28); add(lathe([(0,0),(RODR,0),(RODR,.05),(RODR,.1),(RODR,4.4),(0,4.45)]),mat([(.3,'#8d96a3'),(.7,'#c9d0da')],.35,metal=.8,scale=9)); o=tube([(0,0,4.35),(0,0,4.45),(0,0,4.6),(0,0,5.6),(0,0,5.7)],[.2,.3,.24,.28,.15],WOOD()); K=knife(); h=Hand(); h.arm=ARM
    def step(t): M=honeM(t); K.matrix_world=M; h.fit(M,PINCH)
    return step
@scene(60)
def stone():     # หินลับเปียก มีดเอียง 15-20 องศา ถูไปกลับ
    table(); board(13,11); lights(150); cam((12.5,7.5,6.5),(1.1,-.1,.7),24); add(bx(7.2,2.7,.42,.06),mat([(.3,'#7f8f98'),(.7,'#a7b6bd')],.55,0,.25,14,bump=.15),(1.2,0,.42)); add(bx(7.2,2.7,.36,.06),mat([(.3,'#b8794a'),(.7,'#cf9562')],.5,0,.2,12),(1.2,0,.18)); K=knife(); h=Hand(); h.arm=ARM; r=random.Random(3); W=[ob(ico(i%5,.2,1,3),'#dfeef2',(1.2+r.uniform(-3.3,3.3),r.uniform(-1.2,1.2),.635),(0,0,i),(r.uniform(.06,.2),r.uniform(.05,.14),.025),rough=.03,sss=0,coat=1,trans=.6,var=.02) for i in range(46)]
    def step(t): s=math.sin(t*tau*2); M=T(.2+.5*math.sin(t*tau),.75*s,.66)@Rz(4)@Rx(-72)@T(0,0,0); K.matrix_world=M; h.fit(M,PINCH); [setattr(o,'location',(o.location.x,o.location.y,.635)) for o in W]
    return step
@scene(64)
def tomato():    # ทดสอบคม: มะเขือเทศนอนตะแคง ขั้วไปทางขวา ลากมีดเบาๆ ขาดเป็นสองซีก
    table(); board(13,11); lights(75); cam((12,7,9),(1.7,0,.95),24); K=knife(); h=Hand(); h.arm=ARM; X=2.4; R=1.28; HF=[(tomhalf(R,s>0),s) for s in(1,-1)]; P=[Vector(v.co) for v in HF[0][0].data.vertices]
    def step(t):
        d=ease((t-.10)/.40); up=ease((t-.54)/.14); M=T(lerp(1.4,-1.1,d),0,lerp(2.75,.02,d)+3.8*up)@Ry(4*(1-d)); K.matrix_world=M; h.fit(M,PINCH); op=ease((t-.58)/.24); c=ease((t-.14)/.3)
        for g,s in HF:
            q=Rx(s*lerp(90,40 if s>0 else 24,op))@Rz(20)@Sc(R); g.matrix_world=T(X+.25*s*op,s*(.05*c+1.2*op),-min((q@v).z for v in P)+.005)@q
    return step
@scene(60)
def knifecare(): # ล้างน้ำ เช็ด เสียบบล็อกไม้
    table(); lights(20); board(13,11); cam((-5,-14,11),(0,0,2.6),27); B=add(bx(3.4,2.6,3.4,.18),mat([(.3,'#8a5128'),(.5,'#a96a38'),(.7,'#c48a52')],.42,0,.3,2,wood=True),(0,0,1.2),(math.radians(-16),0,0)); K=[knife() for _ in range(3)]; dk=mat([(.3,'#1a0d06'),(.7,'#1a0d06')],.8); r=random.Random(2)
    ax=Rx(-16)
    for i in range(3): o=add(bx(.22,1.7,.02,.005),dk); o.matrix_world=T(0,0,1.2)@ax@T((i-1)*.95,0,1.71)
    def step(t):
        for i,k in enumerate(K):
            u=ease((t-.05-i*.22)/.24); lift=5.8*(1-u); k.matrix_world=T(0,0,1.2)@ax@T((i-1)*.95,0,1.7+lift)@Rz(0)@Ry(90)@T(0,0,-.6)@Sc(.86 if i else .98)@Rz(0)
            k.matrix_world=T(0,0,1.2)@ax@T((i-1)*.95,-.55,2.1+lift)@Rz(90)@Ry(90)@T(0,0,-.0)@Sc(.8)
    return step
# ── เตรียมวัตถุดิบ ──
@scene(66)
def mise():      # ถ้วยเล็กเรียง ของร่วงลงทีละถ้วย
    table(); board(13.5,9.5); lights(0); view(0,52,19,(0,-.1,.3),31); it=[]; P=[(-3,1.7),(0,1.9),(3,1.7),(-3,-1.5),(0,-1.6),(3,-1.5)]; B=[(x,y,bowl_(c,1.25,(x,y,0))) for (x,y),c in zip(P,('#f2ead9','#e9dcc4','#d9e4e6','#e9dcc4','#d9e4e6','#f2ead9'))]
    mk=[lambda i:garlic(.3),lambda i:chil(.95,.1),lambda i:lf(1.05),lambda i:ob(bx(.3,.3,.3,.03),'#f58220',rot=(U(0,3),U(0,3),U(0,3))),lambda i:chunk(.3,'#f0968a'),lambda i:ob(lt('ring',[(.12,0),(.16,.0),(.16,.12),(.12,.12),(.12,0)],20),RN.choice(('#5fae3f','#b6db7e','#eef6d2')),rot=(U(-1,1),U(-1,1),0))]
    for b,((x,y),f) in enumerate(zip(P,mk)):
        n=(11,12,12,26,18,60)[b]
        for i,p in enumerate(spread(n,.78,b+1)): it.append((f(i),.04+b*.125+i/n*.1,Vector((x,y,.42+.5*(1-(p.length/.9)**2)*(i%3)/2.2))+p))
    def step(t): [fall(o,t,t0,p,6,.075) for o,t0,p in it]
    return step
@scene(60)
def wash():      # น้ำไหลผ่านใบผักในชาม ใบอยู่ในชามครบ (ตรวจทุกจุดของใบกับผนังชามก่อนเรนเดอร์)
    table(); lights(0); view(12,42,17,(0,0,1.25),26); s=STEEL(); add(lathe([(0,.0),(1.6,.06),(2.5,.7),(2.95,1.6),(3.1,1.68),(3.05,1.75),(2.85,1.62),(2.4,.78),(1.5,.16),(0,.1)]),s); r=random.Random(4); L=[]; WL=.86; w=Liquid(2.42,WL,WATER,16,bs=.7,floor=0); inn=lambda z:np.interp(z,[.1,.16,.78,1.62,1.75],[0,1.5,2.4,2.85,3.05])
    for i in range(26):
        a=i*2.39996; q=1.62*math.sqrt((i+.5)/26); o=lf(1.45,0,i%8); e=(r.uniform(-.2,.2),r.uniform(-.2,.2),r.uniform(0,6)); V=np.array([v.co for v in o.data.vertices])*1.45; z=WL+.05+.62*(1-(q/1.7)**2)+r.uniform(0,.12); p=Vector((q*math.cos(a),q*math.sin(a),z))
        for _ in range(60):   # ดันเข้าหากลาง/ขึ้น จนทุกจุดของใบอยู่ในชาม
            W=V@np.array(Euler(e).to_matrix()).T+np.array(p); m=(inn(W[:,2])-np.hypot(W[:,0],W[:,1])).min()
            if m>.16: break
            p.x*=.96; p.y*=.96; p.z+=.012
        assert m>.1,(i,m); L.append((o,p,r.uniform(0,6),e))
    tube([(0,2.2,7.2),(0,1.6,7.3),(0,.5,7.1),(0,.05,6.4),(0,0,5.6),(0,0,5.5)],[.34,.34,.34,.34,.36,.3],s,24); st=Stream(5.6,1.72); D=[(ob(ico(1,0,1,2),'#d3eef8',rough=.06,sss=.2,coat=1,trans=.2,var=.02),r.uniform(0,tau),r.random(),r.uniform(.45,.9),r.uniform(.035,.075)) for i in range(50)]
    def step(t):
        st(t); w(t,.7)
        for i,(o,p,f,e) in enumerate(L): h=math.sin(t*tau*3+f); o.location=p+Vector((.02*h,.02*h,.04*h)); o.rotation_euler=(e[0]+.05*h,e[1]+.05*math.cos(t*tau*3+f),e[2])
        for o,a,p,v,s_ in D: u=(t*4+p)%1; z=1.75+2.2*v*u-3.6*u*u; ok=z>WL; o.location=(v*2.*u*math.cos(a),v*2.*u*math.sin(a),z); o.scale=(s_*(1-.4*u)*ok,)*3
    return step
@scene(64)
def marinate():  # เทน้ำหมักลงเนื้อ เนื้อเปลี่ยนสี
    table(); lights(0); view(0,46,17,(0,0,.9),26); bowl_('#e8eef0',2.7,(0,0,0)); M=[(chunk(.62,'#e8837a',seed=i%8),p) for i,p in enumerate(spread(17,1.75,2,1.05))]; lq=Liquid(2.05,.3,'#8a4a1c',0); po=Pour('#7a3b14',(0,0,1.4),1,.12,h=2.7); hb=[(ob(ico(i%5,.2,1,2),('#fff0d2','#4f9a35','#e02413')[i%3],sc=(.09,.07,.05)),p) for i,p in enumerate(spread(40,1.8,5,1.5))]
    def step(t):
        k=po(t,.03,.42); mxr=seg(t,.45,.98)*200; lq(t,.3,z=.35+.62*k)
        for i,(o,p) in enumerate(M): q=turn(p,mxr); o.location=q+Vector((0,0,.28*(i%3)+.14*abs(math.sin(t*tau*3+i))*(t>.45))); paint(o,mx('#e8837a','#a4532c',k*.9))
        for i,(o,p) in enumerate(hb): fall(o,t,.3+i*.004,turn(p,mxr)+Vector((0,0,.28)),5,.08)
    return step
@scene(72)
def blanch():    # ผักลงน้ำเดือด แล้วย้ายลงน้ำแข็ง
    table(); lights(0); view(0,44,25.5,(0,.1,1.),25); a=empty(); a.location=(-2.75,0,0); pot(2.1,1.7,a); w=Liquid(2.0,1.25,WATER,70,par=a); b=empty(); b.location=(2.75,0,0); bowl_('#dfe9ee',2.15,(0,0,0),b); w2=Liquid(1.95,1.0,WATER,0,par=b,floor=0); I=[(ob(bx(.62,.62,.62,.1),'#e9f8ff',par=b,rough=.08,sss=.2,coat=1,trans=.15,var=.05),p) for p in spread(11,1.6,3,1.0)]; S=Steam(1.4,1.6,12); V=[(broc(.62),p) for p in spread(8,1.35,4)]
    def step(t):
        w(t,1.); w2(t,.25); S(t,.8); [ (setattr(o,'location',p+Vector((0,0,.12*math.sin(t*tau*2+i)))),setattr(o,'rotation_euler',(.3*math.sin(t*tau+i),.3,i))) for i,(o,p) in enumerate(I)]
        for i,(o,p) in enumerate(V):
            t0=.02+i*.012; fall(o,t,t0,p+Vector((-2.75,0,1.45+.08*math.sin(t*tau*4+i))),7,.08,2,(.5*math.sin(i),.5*math.cos(i*2),i)); g=seg(t,.14,.42); u=ease((t-.5-i*.012)/.2)
            if u>0: q=Vector((-2.75,0,1.45)).lerp(Vector((2.75,0,1.2)),u)+p+Vector((0,0,3.4*math.sin(u*math.pi)+.05*math.sin(t*tau*2+i))); o.location=q
            [paint(x,mx('#5d8a45','#1f9c2a',g)) for x in BR[o.name]]
    return step
@scene(60)
def roomtemp():  # เนยแข็งนิ่มลง ไข่กับนมพักข้างๆ
    table(); board(12.5,9); lights(0); view(0,38,18,(0,0,.9),25); tb_=ob(bx(2.6,1.35,1.15,.1),'#ffe07a',rough=.3,sss=.5,coat=.3,var=.05); b=ob(ico(2,.06,1,5),'#ffdf72',rough=.12,sss=.5,coat=.8,var=.05); E=[egg_('#e7b489',.8),egg_('#f1cda8',.8)]; add(lathe([(0,0),(.95,0),(1.,.1),(1.05,2.5),(1.0,2.52),(.93,2.4),(.9,.12),(0,.1)]),glass(),(2.95,.4,0)); add(lathe([(0,2.05),(.93,2.05),(.9,.12),(0,.1)]),mat([(.3,'#fffdf6'),(.7,'#fff8ea')],.25,.4,.4),(2.95,.4,0)); r=random.Random(3); D=[(ob(ico(1,0,1,2),'#e9f6fb',rough=.03,sss=0,coat=1,trans=.5,var=.02),r.uniform(-1.3,1.3),r.uniform(.1,1.05),r.uniform(.03,.07)) for i in range(34)]
    E[0].location=(-2.75,-.6,.66); E[1].location=(-2.55,1.1,.66); E[0].rotation_euler=(1.3,.2,.5); E[1].rotation_euler=(1.45,-.2,2.2)
    def step(t):
        k=seg(t,.15,.85); tb_.scale=(1+.12*k,1+.2*k,1-.36*k); tb_.location=(0,-.2,.58*(1-.36*k)); b.location=(0,-.2,.05); b.scale=(1.55*k+.01,1.05*k+.01,.12*k+.001); paint(tb_,mx('#fff0b0','#ffd75e',k))
        for o,x,z,s in D: o.location=(x,-.9-.12*k,z*(1-.36*k)-.5*seg(t,.2,.6)) ; o.scale=(s*(1-seg(t,.1,.5)),)*3
    return step
# ── เทคนิคความร้อน ──
VEG=[lambda:ob(bx(.95,.26,.2,.04),'#f58220'),lambda:ob(bx(.9,.3,.13,.04),'#e0301e',coat=.8),lambda:ob(bx(.85,.28,.13,.04),'#7cbf3c',coat=.6),lambda:broc(.42),lambda:mush(.36)]
@scene(56)
def saute():     # ผัดไฟแรง เขย่ากระทะ ผักลอย
    F=stove(); lights(0); view(-6,40,19,(0,0,1.3),27); W=wok(); S=Steam(1.6,.8,12); P=[(VEG[i%5](),p,i) for i,p in enumerate(spread(34,1.75,2,.35))]
    def step(t):
        F(t); u=(t*2)%1; a=math.sin(u*tau); W.location=(.0,.45*a,.16*max(0,math.sin(u*tau+1))); S(t,.55); L=cl((u-.28)/.5)
        for o,p,i in P: h=2.7*math.sin(L*math.pi)*(.45+.55*((i*.618)%1)) if (i*.37)%1>.25 else .5*math.sin(L*math.pi); o.location=p+W.location+Vector((0,-.5*math.sin(L*math.pi)*p.y*.4,h+.12*(i%3))); o.rotation_euler=(L*tau*(1 if i%2 else -1),L*3*(i%3-1),i*1.3)
    return step
@scene(60)
def deepfry():   # ทอดจมน้ำมัน ฟองรอบชิ้น สีเข้มขึ้น
    F=stove(); lights(0); view(0,46,18,(0,0,1.),26); pot(2.5,1.7,m=DARK()); w=Liquid(2.4,1.2,'#e9a628',0); r=random.Random(2); P=[(chunk(.52,'#f6e2b2',seed=i,bump=.8,scale=6),p,i) for i,p in enumerate(spread(8,1.7,3,1.25))]; B=[(ob(ico(1,0,1,2),'#ffd777',rough=.05,sss=0,coat=1,trans=.1,var=.02),i%8,r.uniform(0,tau),r.random(),r.uniform(.5,.95),r.uniform(.05,.12)) for i in range(190)]
    def step(t):
        F(t); w(t,.5,amp=.05); g=seg(t,.12,.9)
        for o,p,i in P: fall(o,t,.01+i*.012,p+Vector((.04*math.sin(t*tau*5+i),0,.06*math.sin(t*tau*6+i))),6,.08); paint(o,mx('#f8e8c0','#c8741e',g))
        for o,i,a,p,q,s in B: u=(t*7+p)%1; v=cl((t-.12-i*.012)*20); c=P[i][1]; o.location=(c.x+q*.75*math.cos(a),c.y+q*.75*math.sin(a),1.24); o.scale=(s*v*math.sin(u*math.pi),)*3
    return step
@scene(60)
def heat3():     # ต้มเดือด / เคี่ยว / ลวกอ่อน สามหม้อ
    table(); lights(0); view(0,52,22,(0,.1,.7),24.5); st=[]; PX=((-2.05,1.55),(2.05,1.55),(0,-1.95))
    for (x,y),v in zip(PX,(1.,.4,.05)): e=empty(); e.location=(x,y,0); pot(1.95,1.3,e,ears=False); st.append((Liquid(1.86,.95,WATER,90,seed=int(x*3+20),bs=1.2,par=e),v))
    S=[Steam(1.,1.2,9,3),Steam(.9,1.2,7,4)]; [None for s in S]; e=ob(ico(2,.12,1.4,5),'#fffaf0',(0,-1.95,.93),sc=(.92,.78,.24),rough=.2,sss=.4,coat=.6); y=ob(ico(1,.03,1,5),'#ffb020',(0,-1.95,1.08),sc=(.38,.38,.2),rough=.12,coat=1.)
    def step(t):
        for w,v in st: w(t,v,amp=.07)
        for s,(x,yy),k in((S[0],PX[0],.9),(S[1],PX[1],.4)): s(t,k,3.); [setattr(o[0],'location',o[0].location+Vector((x,yy,0))) for o in s.o]
        e.location.x=y.location.x=.06*math.sin(t*tau); e.rotation_euler=(0,0,.1*math.sin(t*tau))
    return step
def basket(z,R=2.2,H=1.05):
    g=empty(); m=mat([(.3,'#c98f4a'),(.5,'#dfae6b'),(.7,'#f0cb8e')],.5,0,.15,2,wood=True); o=add(lathe([(R,0),(R+.02,.0),(R+.05,H),(R-.02,H+.02),(R-.1,H),(R-.1,0),(R,0)]),m); o.parent=g
    for i in range(9): x=(i-4)*.46; L=2*math.sqrt(max(.1,(R-.1)**2-x*x)); o=add(bx(.34,L,.07,.02),m,(x,0,.16)); o.parent=g
    for q in(.2,H-.12): o=add(lathe([(R+.04,q-.09),(R+.12,q-.07),(R+.12,q+.07),(R+.04,q+.09)]),mat([(.3,'#a86f35'),(.7,'#c48a4c')],.5,0,.1,2,wood=True)); o.parent=g
    g.location=(0,0,z); return g
@scene(60)
def steaming():  # ซึ้งไม้ไผ่ เปิดฝา ไอน้ำพุ่ง
    F=stove(); lights(0); view(0,40,20,(0,0,1.7),27); pot(2.45,1.1); basket(1.1,2.3); m=mat([(.3,'#c98f4a'),(.5,'#dfae6b'),(.7,'#f0cb8e')],.5,0,.15,2,wood=True); L=empty(); o=add(lathe([(2.42,0),(2.45,.32),(2.0,.55),(1.,.72),(0,.78)]),m); o.parent=L; o=tube([(-.45,0,.72),(-.3,0,1.05),(.3,0,1.05),(.45,0,.72)],[.08]*4,WOOD()); o.parent=L
    B=[]
    for i,p in enumerate(spread(7,1.55,2,1.35)):
        b=ob(ico(1,.03,1,5),'#fff6e6',p,(0,0,i),(.62,.62,.46),rough=.45,sss=.5,coat=.15,var=.04)
        for k in range(9): a=k*tau/9; tb([(.25*math.cos(a),.25*math.sin(a),.98),(.55*math.cos(a+.3),.55*math.sin(a+.3),.84),(.8*math.cos(a+.5),.8*math.sin(a+.5),.6)],[.05,.05,.02],'#f7ead2',8,par=b)
    S=Steam(1.8,1.8,22)
    def step(t): F(t); u=seg(t,.15,.4)*(1-seg(t,.86,.99)); L.location=(3.1*u,1.2*u,2.2+2.4*u); L.rotation_euler=(-.5*u,.6*u,0); S(t,.25+.75*u,5.)
    return step
@scene(76)
def braise():    # จี่ให้เหลืองก่อน แล้วเติมน้ำเคี่ยว
    F=stove(); lights(0); view(0,46,18,(0,0,.9),26); pot(2.55,1.55,m=mat([(.3,'#a52a1c'),(.7,'#c63c2a')],.22,0,.8,2)); add(lathe([(0,.12),(2.46,.12),(2.46,1.5)]),mat([(.3,'#efe6d6'),(.7,'#fbf5ea')],.3,0,.6)); P=[(ob(ico(i,.16,1.1,4,.1),'#c9564a',p,(0,0,i),(.72,.6,.42),bump=.4,sss=.3),p) for i,p in enumerate(spread(7,1.65,4,.42))]; w=Liquid(2.44,.1,'#7c3b18',46); po=Pour('#7c3b18',(0,-.2,1.),1,.13,h=3.); S=Steam(1.6,1.,14); H=[(VEG[0]() if i%2 else lf(.9),p) for i,p in enumerate(spread(12,1.9,7,.95))]
    def step(t):
        F(t,1-.45*seg(t,.4,.5)); g=seg(t,.03,.4); k=po(t,.38,.62)
        for i,(o,p) in enumerate(P): j=ease((t-.16-i*.008)/.09); o.rotation_euler=(math.pi*j,0,i); o.location=p+Vector((0,0,.9*math.sin(j*math.pi)+.03*math.sin(t*tau*(9 if t<.4 else 3)+i))); paint(o,mx('#c9564a','#6b2f14',g))
        w(t,.7*seg(t,.6,.7),z=.05+.72*k); S(t,.3+.4*k)
        for i,(o,p) in enumerate(H): fall(o,t,.64+i*.008,p+Vector((0,0,.03*math.sin(t*tau*4+i))),6,.07)
    return step
# ── ความปลอดภัย ──
@scene(66)
def danger():    # เทอร์โมมิเตอร์ใหญ่ ปรอทไต่ผ่านโซน 4-60 เชื้อโตเฉพาะในโซน
    table(); board(13,11); lights(0); view(0,30,19,(0,0,2.9),26); X=-2.6; Z=lambda c:.95+c/100*4.6; gl=mat([(.3,'#f7fbff'),(.7,'#ffffff')],.1,0,1.)
    add(bx(1.7,.5,6.4,.2),gl,(X,.3,3.2)); [ob(bx(.42,.08,Z(b)-Z(a)-.03,.03),c,(X+.5,.03,(Z(a)+Z(b))/2),rough=.4,sss=0,var=.02) for a,b,c in((-8,4,'#3b8fe0'),(4,60,'#e23b2e'),(60,104,'#2f9e4a'))]
    ob(ico(1,0,1,4),'#e02a1c',(X-.12,-.05,.55),sc=.36,rough=.1,coat=1.); add(lathe([(.15,.6),(.15,5.95),(.1,6.05),(0,6.08)],32),mat([(.3,'#dfe7ec'),(.7,'#eef3f6')],.1,0,1.),(X-.12,.0,0)); q=ob(lt('hg',[(.11,0),(.11,1),(0,1)],32),'#e02a1c',(X-.12,-.09,.6),rough=.1,coat=1.)
    P=plate_(.78); P.location=(1.75,0,.08); r=random.Random(3); [ob(ico(i%4,.04,1,2),'#fffaf0',(1.75+a*math.cos(b),a*math.sin(b),.25+1.05*math.sqrt(max(0,1-(a/1.35)**2))),(r.uniform(-.6,.6),r.uniform(-.6,.6),r.uniform(0,6)),(.12,.05,.05),rough=.4,var=.04) for i in range(700) for a,b in [(1.35*math.sqrt(r.random()),r.uniform(0,tau))]]; ob(ico(1,0,1,4),'#f6efe0',(1.75,0,.24),sc=(1.36,1.36,1.02),var=.03)
    G=[]
    for i in range(46):
        a=1.45*math.sqrt(r.random()); b=r.uniform(0,tau); o=ob(ico(i%6,.12,2,3),'#6cbf2e',(1.75+a*math.cos(b),a*math.sin(b),.33+1.12*math.sqrt(max(0,1-(a/1.5)**2))),rough=.25,coat=.8); G.append((o,i/46,r.uniform(.12,.24))); [ob(ico(1,0,1,2),'#4c9a1e',(1.05*math.cos(k),1.05*math.sin(k),.2),sc=.2,par=o) for k in(0,1.6,3.2,4.7)]
    S=Steam(1.,1.4,10)
    def step(t):
        c=lerp(0,30,seg(t,.05,.25))+lerp(0,14,seg(t,.25,.62))+lerp(0,38,seg(t,.64,.86)); q.scale=(1,1,Z(c)-.6); g=seg(t,.14,.6)*(1-seg(t,.72,.84))
        for o,p,s_ in G: k=ease((g-p*.8)/.2); o.scale=(s_*k*(1+.1*math.sin(t*tau*6+p*20)),)*3
        S(t,seg(t,.74,.9)*.8,3.4); [setattr(o[0],'location',o[0].location+Vector((1.75,0,0))) for o in S.o]
    return step
@scene(60)
def cores():     # แทงเทอร์โมมิเตอร์ ไก่ / เนื้อบด / สเต็ก
    table(); board(13.5,9); lights(0); view(0,38,20,(0,0,1.1),26); X=(-2.75,0,2.75)
    b=tb([(X[0]-.2,.6,.75),(X[0],.2,.75),(X[0],-.5,.72),(X[0],-1.1,.6),(X[0],-1.35,.55)],[.3,.85,.98,.6,.2],'#c9792c',28,bump=.3,coat=.7,scale=5); tb([(X[0],-1.2,.58),(X[0]-.05,-1.8,.6),(X[0]-.05,-2.0,.62)],[.17,.14,.14],'#fff3dc',par=None); [ob(ico(i,.1,1,4),'#fff3dc',(X[0]-.05+d,-2.1,.62),sc=.2) for i,d in enumerate((-.12,.12))]
    ob(ico(3,.1,1.5,5,.12),'#7a4220',(X[1],-.2,.42),sc=(1.2,1.15,.46),bump=.8,scale=7,coat=.5); ob(ico(5,.16,.9,5),'#8a3a22',(X[2],-.2,.42),sc=(1.25,.95,.42),bump=.4,coat=.6); [ob(bx(.12,1.35,.03,.01),'#2e120a',(X[2]+(i-1.5)*.48,-.2,.83-.05*abs(i-1.5)),(0,0,.5),rough=.5) for i in range(4)]
    for i in range(5): o=lf(.9,0,i); o.location=(X[2]+.7+.2*math.cos(i*2),1.2+.2*math.sin(i*2),.12)
    P=[probe(2.1) for _ in X]; S=[Steam(.6,1.1,7,i+2) for i in range(3)]
    def step(t):
        for i,(x,p) in enumerate(zip(X,P)): u=ease((t-.06-i*.17)/.15); p.location=(x+.1,-.35,.55+4.8*(1-u)); p.rotation_euler=(.28,.16,0); S[i](t,.45*seg(t,.2+i*.17,.35+i*.17),2.6); [setattr(o[0],'location',o[0].location+Vector((x,0,0))) for o in S[i].o]
    return step
@scene(60)
def cross():     # เขียงแดงเนื้อดิบ / เขียงเขียวผัก แยกกัน
    table(); lights(0); view(0,46,19,(0,.1,.4),27); m=[mat([(.3,c),(.7,d)],.4,0,.3) for c,d in(('#c8372c','#dd4a3c'),('#3f9a45','#52b257'))]; [add(bx(3.9,5.2,.3,.15),mm,(x,0,-.3)) for x,mm in zip((-2.15,2.15),m)]; r=random.Random(2)
    A=[(ob(ico(i,.2,1,4,.1),'#d9584f',rot=(0,0,i),sc=(.85,.6,.3),coat=.8,sss=.4),Vector((-2.15+.65*(1 if i%2 else -1),1.5-i*.62,.12))) for i in range(5)]; V=[(halfball(.62,'#e02a18','#f58a6a','#ffe6a6'),Vector((1.4,1.5,.4))),(halfball(.62,'#e02a18','#f58a6a','#ffe6a6'),Vector((2.9,1.1,.4)))]+[(ob(coin(.55,.16,'#e4f2b4','#3c8a2c').data,'#e4f2b4'),Vector((1.2+i*.5,-1.5+.1*i,.0+.05*i))) for i in range(0)]+[(coin(.55,.16,'#e4f2b4','#3c8a2c'),Vector((1.1+i*.52,-1.7+.05*i,-.05+.06*i))) for i in range(5)]+[(lf(1.6,0,i),Vector((2.1+.6*math.cos(i*1.3),-.3+.45*math.sin(i*1.3),.1+.05*i))) for i in range(7)]
    G=[(ob(ico(i%6,.12,2,3),'#6cbf2e',rough=.25,coat=.8),Vector((-2.15+r.uniform(-1.7,1.7),r.uniform(-2.3,2.3),.0)),r.uniform(.1,.17),r.random()) for i in range(26)]
    def step(t):
        for i,(o,p) in enumerate(A): fall(o,t,.03+i*.03,p,6,.09)
        for i,(o,p) in enumerate(V): fall(o,t,.3+i*.022,p,6,.09,2)
        for o,p,s_,f in G: k=ease((t-.2-f*.2)/.12); o.location=p+Vector((.12*math.sin(t*tau*2+f*9),.12*math.cos(t*tau*2+f*7),0)); o.scale=(s_*k,)*3
    return step
@scene(70)
def oilfire():   # น้ำมันลุก ปิดฝา ไฟดับ
    F=stove(); lights(0); view(0,38,20,(0,0,1.6),27); wok(1.08); Liquid(2.1,.32,'#d99a20',0)(0,.2); r=random.Random(3); FL=[]
    for i in range(44):
        q=1.75*math.sqrt(r.random()); a=r.uniform(0,tau); FL.append((ghost(add(lt('fire',[(0,-.1),(.5,.12),(.62,.5),(.5,1.),(.28,1.6),(.08,2.2),(0,2.4)],20),soft('firem',1.7,1.1,.75))),q*math.cos(a),q*math.sin(a),r.random(),1.25-.4*q,('#ff5a0a','#ff8a12','#ffc02e')[i%3]))
    L=empty(); o=add(lathe([(2.78,0),(2.84,.06),(2.6,.4),(1.8,.8),(.8,1.),(0,1.04)]),STEEL()); o.parent=L; o=add(lathe([(0,1.),(.18,1.02),(.16,1.2),(.36,1.32),(.34,1.45),(0,1.5)]),DARK()); o.parent=L; S=Steam(1.2,1.6,14,c='#cfc8c0')
    def step(t):
        c=ease((t-.34)/.2); k=(1-ease((t-.46)/.12)); F(t,1-seg(t,.62,.68)); L.location=(5.8*(1-c),0,1.05+2.6*(1-c)+1.6*math.sin(c*math.pi)); L.rotation_euler=(0,.5*(1-c),0)
        for o,x,y,p,s_,c_ in FL: f=.65+.35*math.sin(t*tau*7+p*20)+.2*math.sin(t*tau*12+p*50); o.location=(x+.12*math.sin(t*tau*5+p*9),y,.4); o.scale=(s_*.8*k,s_*.8*k,s_*f*1.15*k); paint(o,c_,.95)
        S(t,.55*seg(t,.58,.7)*(1-seg(t,.88,.99)),3.6)
    return step
# ── อุปกรณ์ ──
def blade(kind):
    """มีดปอก / มีดหยัก แบบเดียวกับ knife() แต่คนละใบ"""
    L,H=(2.3,.62) if kind=='paring' else (5.6,.85); e=empty(); st=mat([(.3,'#b4bfce'),(.7,'#d3dbe6')],.3,0,.35,1,metal=.45); N=140; v=[]
    for i in range(N+1):
        u=i/N; x=u*L; lo=(.10*abs(math.sin(u*L*4.2)) if kind=='bread' and u<.96 else 0)+(.3*H*max(0,(u-.6)/.4)**2 if kind=='paring' else .25*H*max(0,(u-.9)/.1)**2); hi=H*(1-(.72*max(0,(u-.35)/.65)**1.8 if kind=='paring' else .35*max(0,(u-.88)/.12)**2)); hi=max(hi,lo+.005); v+=[(x,0,lo),(x,.04,(lo+hi)/2),(x,.04,hi),(x,-.04,hi),(x,-.04,(lo+hi)/2)]
    o=add(mesh(v,[(i*5+j,(i+1)*5+j,(i+1)*5+(j+1)%5,i*5+(j+1)%5) for i in range(N) for j in range(5)]+[(0,1,2,3,4)]),st); o.parent=e; k=o.modifiers.new('b','EDGE_SPLIT'); k.split_angle=.5; z=H*.62; q=.72 if kind=='paring' else .95
    o=tube([(-2.9*q,0,z-.12),(-2.85*q,0,z-.12),(-2.5*q,0,z-.08),(-1.5*q,0,z),(-.3*q,0,z),(.05,0,z)],[.1,.23*q,.3*q,.27*q,.28*q,.24*q],mat([(.3,'#4a2412'),(.7,'#8a4c25')],.35,0,.5,3,wood=True)); o.scale=(1,.68,1); o.parent=e; return e
@scene(60)
def knives3():   # มีดเชฟ มีดปอก มีดหยัก วางลงทีละเล่ม
    table(); board(13,10); lights(0); view(0,58,20,(.1,.45,.1),24); K=[(knife(),1.9,.9),(blade('paring'),.1,1.),(blade('bread'),-1.9,.8)]
    def step(t):
        for i,(k,y,s_) in enumerate(K): u=ease((t-.04-i*.2)/.2); b=(1-u); k.matrix_world=T(-.95 if i!=1 else -.1,y+.5,.12+5*b)@Rz(10*b)@Rx(90-60*b)@Sc(s_)
    return step
@scene(64)
def pots4():     # หม้อด้าม หม้อใหญ่ กระทะ กระทะเคลือบ
    table(); board(13.5,10.5); lights(0); view(0,46,23,(0,.1,.6),27.5); s=STEEL(); E=[]
    def handle(e,R,z,a=0,L=2.2): o=tube([(R*math.cos(a),R*math.sin(a),z),((R+.3)*math.cos(a),(R+.3)*math.sin(a),z+.1),((R+L)*math.cos(a),(R+L)*math.sin(a),z+.3),((R+L+.05)*math.cos(a),(R+L+.05)*math.sin(a),z+.3)],[.1,.12,.15,.07],DARK()); o.parent=e
    a=pot(1.15,1.15,ears=False); handle(a,1.15,.9,math.radians(200),1.6); w=Liquid(1.05,.8,'#c8481e',0,par=a); b=pot(1.75,2.5); c=pot(1.75,.6,ears=False); handle(c,1.75,.45,math.radians(-155),1.4); d=wok(.62,az=-25); g=ob(ico(2,.1,1.4,5),'#fffaf0',(0,0,.12),sc=(1.35,1.2,.16),par=d,rough=.2,sss=.4,coat=.6); ob(ico(1,.03,1,5),'#ffb020',(0,.0,.26),sc=(.5,.5,.26),par=d,rough=.12,coat=1.); V=[(chunk(.3,'#b5642c'),p) for p in spread(8,1.2,2,.3)]; [setattr(o,'parent',c) or setattr(o,'location',p) for o,p in V]
    P=[(a,-1.9,1.9),(b,2.1,1.7),(c,-1.8,-1.9),(d,1.9,-1.9)]
    def step(t):
        w(t,.4)
        for i,(e,x,y) in enumerate(P): u=(t-.03-i*.17)/.13; z=11*(1-cl(u)**2) if u<1 else .15*math.sin(cl(u-1)*math.pi); e.location=(x,y,z)
    return step
@scene(64)
def tools4():    # เขียงแยกสี เทอร์โมมิเตอร์ ถ้วยตวง คีม
    table(); lights(0); view(0,54,22,(.1,-.1,.2),25.5); s=STEEL(); B=[ob(bx(3.1,2.3,.22,.1),c,rough=.4,sss=0,var=.05) for c in('#d2453a','#4aa850')]; p=probe(2.6); G=[]
    for R in(.95,.72,.52): e=empty(); o=add(lathe([(0,0),(R*.85,0),(R,.1),(R*1.02,R*1.1),(R*.95,R*1.1),(R*.9,.12),(0,.06)]),s); o.parent=e; o=tube([(R,0,R*1.03),(R+.8,0,R*1.06),(R+1.1,0,R*1.06),(R+1.14,0,R*1.06)],[.07,.1,.12,.06],s); o.parent=e; G.append(e)
    tg=empty(); A=[]
    for q in(1,-1): e=empty(tg); o=tube([(-2.2,0,0),(-1.9,0,.0),(.6,0,0),(1.5,0,0)],[.07,.1,.11,.09],s); o.parent=e; o=add(ico(1,0,1,4),mat([(.3,'#e2502e'),(.7,'#f2683e')],.4,0,.4),(1.75,0,0),(0,0,0),(.48,.12,.26)); o.parent=e; A.append((e,q))
    o=add(ico(1,0,1,4),s,(-2.2,0,0),(0,0,0),(.2,.2,.15)); o.parent=tg
    def step(t):
        f=lambda i:(lambda u:12*(1-cl(u)**2) if u<1 else .15*math.sin(cl(u-1)*math.pi))((t-.03-i*.13)/.12)
        B[0].location=(-2.2,2.0,-.3+f(0)); B[1].location=(-1.8,1.6,-.05+f(.5)); B[0].rotation_euler=(0,0,.12); B[1].rotation_euler=(0,0,-.08); p.rotation_euler=(math.radians(82),0,math.radians(-38)); p.location=(1.2,1.7,.1+f(1.5))
        for i,e in enumerate(G): e.location=((-3.2,-1.2,.42)[i],-1.35-.05*i,-.3+f(2.5+i*.4)); e.rotation_euler=(0,0,-1.45)   # ด้ามชี้ลงคนละแนว ไม่ชนถ้วยข้างๆ
        tg.location=(2.95,-1.3,-.1+f(4)); tg.rotation_euler=(0,0,1.25); w=.06+.10*abs(math.cos((t-.7)*tau*1.667)) if t>.7 else .16
        for e,q in A: e.matrix_basis=T(-2.2,0,0)@Rz(math.degrees(q*w))@T(2.2,0,0)   # บานพับอยู่ปลายด้านเดียว หุบ-อ้าเป็นรูปตัว V
    return step
# ── หน่วยตวง ──
@scene(64)
def spoons3():   # 3 ช้อนชา = 1 ช้อนโต๊ะ
    table(); board(13,10); lights(0); view(0,42,18,(.2,-.3,1.),23); big=spoon(4.4,2.6); big.location=(-.9,-.6,.62); big.rotation_euler=(0,0,.12); lq=ob(lt('disc2',[(0,.02),(.8,.02),(1,0)]),'#c9761a',rough=.06,coat=1.,sss=.2,var=.05); sm=[]
    for i in range(3): e=spoon(2.8,1.35); l_=ob(C['disc2'],'#c9761a',(0,0,.03),sc=(.5,.37,1.),par=e,rough=.06,coat=1.,sss=.2,var=.05); st=tb([(0,0,0),(0,0,-.5),(0,0,-1)],[.1,.07,.08],'#c9761a',rough=.06,coat=1.); sm.append((e,l_,st))
    def step(t):
        lv=0
        for i,(e,l_,st) in enumerate(sm):
            a=.04+i*.26; u=ease((t-a)/.09); g=ease((t-a-.09)/.07); o=ease((t-a-.215)/.075); e.location=(-.4+4.8*(1-u)+4.8*o,-.6,2.5+.35*(i==9)); e.location=e.location if 0<u and o<1 else AWAY; e.rotation_euler=(0,-math.radians(48)*g*(1-o),.12); dr=ease((t-a-.14)/.09); lv+=dr; k=1-dr; l_.scale=(.5*k+.001,.37*k+.001,1)
            f=cl((t-a-.125)/.03); h=cl((t-a-.19)/.02); p=T(*e.location)@e.rotation_euler.to_matrix().to_4x4()@Vector((-.76,0,.03)); zb=.38+.3*lv/3; top=lerp(p.z,zb,h); bot=lerp(p.z,zb,f); st.location=(p.x,p.y,top) if f>0 and h<1 else AWAY; st.scale=(1,1,max(.01,top-bot))   # ไหลจากปลายช้อนจริงถึงผิวน้ำ
        q=(lv/3)**.5; lq.location=(-.9,-.6,.36+.3*lv/3); lq.scale=(1.38*q+.001,1.02*q+.001,1); lq.rotation_euler=(0,0,.12)
    return step
@scene(64)
def cup240():    # ถ้วยแก้วมีขีด น้ำขึ้นถึง 240
    table(); board(13,10); lights(0); view(0,7,18,(0,0,2.3),25); g=glass(); R=1.75; add(lathe([(0,.0),(R,.0),(R+.05,.1),(R+.12,4.1),(R+.02,4.12),(R-.05,.2),(0,.16)]),g); o=tube([(R,0,3.4),(R+.9,0,3.3),(R+1.15,0,2.4),(R+.9,0,1.3),(R,0,1.1)],[.15,.17,.17,.17,.15],g)
    w=ob(lt('col',[(0,0),(R-.08,0),(R-.06,.02),(R-.03,1),(0,1)]),WATER,(0,0,.18),rough=.05,sss=.3,coat=.6,var=.04); w.material_slots[0].material=aqua(); w.visible_shadow=False; paint(w,'#cfeaf3',.2); red='#d5261b'; [ob(bx(.9 if i%2 else .55,.03,.07,.01),red,(-.55+(.17 if i%2 else 0),-math.sqrt((R+.1)**2-.3)-.01,.2+i*.8),rough=.4,sss=0) for i in range(1,5)]; po=Pour('#dceff6',(-.2,0,.2),-1,.15,h=5.4,s_=.95)
    def step(t): k=po(t,.06,.66); w.location=(0,0,.18) if k>.002 else AWAY; w.scale=(1,1,.02+3.2*k+.01*math.sin(t*tau*9)*(0<k<1)); po.s.scale=(1,1,max(.01,min(po.s.scale[2],po.s.location.z-(.2+3.2*k)))) if po.s.location.z<50 else (1,1,.01)
    return step
@scene(64)
def weigh():     # ถ้วยเท่ากัน หนักไม่เท่ากัน: แป้งกับน้ำตาล บนคานชั่ง
    table(); board(13.5,10); lights(0); view(0,30,20,(0,0,2.3),26); s=mat([(.3,'#c9a24a'),(.7,'#ecd08a')],.25,metal=.9); add(lathe([(0,.0),(1.3,0),(1.35,.15),(.5,.4),(.16,.7),(.13,3.6),(.25,3.75),(0,3.9)]),s); B=empty(); o=tube([(-2.7,0,0),(-2.65,0,0),(0,0,.18),(2.65,0,0),(2.7,0,0)],[.05,.1,.15,.1,.05],s); o.parent=B; PN=[]
    for i,(x,c) in enumerate(((-2.65,'#fffaf0'),(2.65,'#ffffff'))):
        e=empty(); o=add(lathe([(0,0),(1.2,.05),(1.35,.25),(1.38,.22),(1.2,-.03),(0,-.08)]),s); o.parent=e; [setattr(tube([(1.3*math.cos(a),1.3*math.sin(a),.22),(.6*math.cos(a),.6*math.sin(a),1.2),(0,0,2.2)],[.025]*3,s),'parent',e) for a in(.5,2.6,4.7)]
        o=add(lathe([(0,0),(.72,0),(.8,.1),(.85,.95),(.79,.95),(.74,.12),(0,.08)]),STEEL(),(0,0,.05)); o.parent=e; h=ob(lt('heap%d'%i,[(0,1.32),(.35,1.2),(.62,1.04),(.8,.93)]) if i==0 else lt('heap1',[(0,1.2),(.4,1.1),(.8,.95)]),c,(0,0,.05),par=e,rough=.8 if i==0 else .3,sss=.3,coat=0 if i==0 else .5,bump=.5 if i==0 else 1.,scale=3 if i==0 else 26,var=.03 if i==0 else .1); PN.append((e,x))
    def step(t):
        u=cl((t-.15)/.6); a=13*(1-math.exp(-u*5)*math.cos(u*13)) if t>.15 else 0; B.location=(0,0,3.75); B.rotation_euler=(0,math.radians(a),0)
        for e,x in PN: q=Ry(a)@Vector((x,0,0)); e.location=(q.x,0,3.75+q.z-2.2); e.rotation_euler=(0,math.radians(1.5*math.sin(t*tau*2)*(1-t)),0)
    return step
go()
