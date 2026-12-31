"""แอนิเมชันทีละขั้นของจานในโหมดทำจริง: ผักบุ้งไฟแดง (mg*) ข้าวผัดไข่ (fr*) หมูทอดกระเทียม (gp*) ยำวุ้นเส้น (yw*) ไข่พะโล้ (pl*) น้ำพริกกะปิ (np*)
ใช้: python anim_dishes.py <out> <ฉาก> <spp> <px> <เฟรม> · ของกลางมาจาก anim_thai.py (รวมต้มจืด tj*)"""
import os
_d2=os.path.dirname(os.path.abspath(__file__)); exec(open(os.path.join(_d2,'anim_thai.py')).read().rsplit('\ngo()',1)[0])
_l=leafm(1,.3,.25,.12,.03,1); LX=max(v.co.x for v in _l.vertices)-min(v.co.x for v in _l.vertices)>max(v.co.y for v in _l.vertices)-min(v.co.y for v in _l.vertices)   # แนวยาวของใบ
dome=lambda p,h,R:h*max(0,1-(p.x**2+p.y**2)/(R*R))
def merged(key,parts):
    """รวมหลายชิ้น (mesh, matrix) เป็น mesh เดียว — ข้าวสวยหลายร้อยเม็ดเป็นไม่กี่วัตถุ"""
    if key in C: return C[key]
    b=bmesh.new()
    for me,M in parts: n=len(b.verts); b.from_mesh(me); b.verts.ensure_lookup_table(); bmesh.ops.transform(b,matrix=M,verts=b.verts[n:])
    me=bpy.data.meshes.new('mg'); b.to_mesh(me); b.free(); C[key]=me; return me
def rice(i):
    r=random.Random(i%7); g=ico(1,.04,1,2); return ob(merged(('rice',i%7),[(g,Matrix.LocRotScale(Vector((r.gauss(0,.15),r.gauss(0,.15),r.gauss(0,.09))),Matrix.Rotation(r.uniform(0,tau),3,'Z').to_euler(),Vector((.125,.05,.05)))@Matrix.Rotation(r.uniform(-.7,.7),4,'Y')) for _ in range(20)]),'#fffaf0',rot=(0,0,i*1.3),rough=.55,sss=.35,var=.04)
def belly(s=1.,cube=False):
    """หมูสามชั้น: ชั้นหนัง มัน เนื้อ สลับ (ชิ้นแรกเป็นราก)"""
    L,T=(.62,.5) if cube else (.95,.2); W=.17; o=ob(bx(L,W,T,.04),'#e8877c',bump=.3,sss=.35); k=[ob(bx(L*.99,W*w,T*.98,.035),c,(0,y,0),par=o,sss=.4) for y,w,c in((W*.92,.85,'#fbe6d6'),(-W*.92,.85,'#fbe6d6'),(W*1.8,.95,'#e8877c'),(-W*1.7,.7,'#f0c9a6'))]; BL[o.name]=[o]+k; o.scale=(s,)*3; return o
BL={}
def bcol(o,g,c1='#b56a34',c2='#e6b271'):
    for x,c,d in zip(BL[o.name],('#e8877c','#fbe6d6','#fbe6d6','#e8877c','#f0c9a6'),(c1,c2,c2,c1,c2)): paint(x,mx(c,d,g))
def shallot(): return ob(lt('shal',[(.72,0),(1,0),(1,.35),(.72,.35),(.72,0)],28),RN.choice(('#b2577f','#c97a9d','#9c3f68')),rot=(U(-.5,.5),U(-.5,.5),U(0,6)),sc=(.26,.22,.26))
def bean(L=1.2,c='#5fae3e'): return tb([(-L/2,0,0),(-L*.2,.05,.03),(L*.2,.0,.03),(L/2,.05,0)],[.07,.1,.1,.07],c)
def egghalf(s=.55): o=ob(lt('eggh',[(0,0),(.96,0),(1,-.06),(.93,-.35),(.7,-.68),(.35,-.88),(0,-.95)],64),'#fdf9ee',sc=(s*1.2,s,s*.9),sss=.4,rough=.5,var=.02); ob(lt('eggy',[(0,.03),(.5,.03),(.56,0)],48),'#f3ab35',(.05,0,.005),par=o,rough=.6,var=.06); return o
def cuke(R=.42): o=coin(R,.12,'#e4f1bd','#3d8a2f'); [ob(ico(1,0,1,2),'#cfe08f',(R*.45*math.cos(a),R*.45*math.sin(a),.12),(0,0,a),(.07,.03,.015),o) for a in np.linspace(0,tau,9)[:-1]]; return o
def bubbles(n,seed=2): r=random.Random(seed); return [(ob(ico(1,0,1,2),'#ffdf8c',rough=.2,sss=0,var=.02),i,r.uniform(0,tau),r.random(),r.uniform(.7,1.05),r.uniform(.04,.09)) for i in range(n)]
def bubon(B,A,t,on,z):
    for o,i,a,p,q,s in B: u=(t*7+p)%1; c=A[i%len(A)][0].location; o.location=(c.x+q*.55*math.cos(a),c.y+q*.4*math.sin(a),z) if on and c.z<3 else AWAY; o.scale=(s*math.sin(u*math.pi)+.0001,)*3
def bowlset(): table(); board(12,10); lights(0); view(0,50,17.5,(0,.1,.95),24.8); bowl_('#f4efe4',2.55); vessel([(.32,1.3),(.5,1.9),(.77,2.17),(1.58,2.55)])
# ── ผัดผักบุ้งไฟแดง ──
@scene(68)
def mg1():       # ผักบุ้งลงกระทะ ราดซอส ผัดเร็ว
    F,S=wokset(tz=1.); K=[(ob(ico(i%8,.3,1.4,2),('#e2a03c','#e02413')[i%2],sc=U(.07,.12)),p) for i,p in enumerate(spread(50,1.5,5,.3))]; A=[(tb([(-.75,0,0),(-.25,.05,.03),(.3,-.03,.03),(.75,.05,0)],[.07,.085,.085,.06],('#8cc152','#9fce63','#78b347')[i%3]) if i%2 else lf(1.35,0),p,i) for i,p in enumerate(spread(64,1.6,6,.45))]; [setattr(o,'rotation_euler',(.3*math.sin(i*3),.3*math.cos(i*2),i*2.4)) for o,p,i in A]; po=Pour('#5a2e12',(0,-.2,1.2),1,.1,h=2.6); sp=spatula()
    def step(t):
        F(t); S(t,.55); po(t,.26,.46); g=seg(t,.4,.92); stirrer(sp,t,.44,.93,1.1,2.,.35)
        for i,(o,p) in enumerate(K): o.location=mixer(p,i,t,.42,.97,.9,.4)
        for o,p,i in A:
            fall(o,t,.005+i*.003,mixer(p,i,t,.42,.97,.9,.9)+Vector((0,0,(dome(p,1.15,2.)+.12*(i%4))*(1-.5*g))),6,.09); k=1.35*(1-.22*g)
            if i%2: paint(o,mx(('#8cc152','#9fce63','#78b347')[i%3],'#4f8f2c',g))
            else: o.scale=(k,k*.5,k) if LX else (k*.5,k,k)
    return step
# ── ข้าวผัดไข่ ──
def ricebed(n=78,R=1.75,z=.36,h=.75): return [(rice(i),p+Vector((0,0,dome(p,h,R*1.1)+.05*(i%3))),i) for i,p in enumerate(spread(n,R,4,z))]
def eggbits(n=26,R=1.5,z=.5): return [(chunk(U(.17,.27),('#ffd34a','#ffdf73','#f7c23a')[i%3],.6,seed=i%8),p,i) for i,p in enumerate(spread(n,R,7,z))]
@scene(68)
def fr1():       # กระเทียมหอม ตอกไข่ ยีให้กระจาย
    F,S=wokset(); w=Liquid(1.75,.1,'#eabf55',40,bs=.4); K=[(ob(ico(i%8,.3,1.4,2),'#fff3d6',rot=(i,i,i)),p,U(.07,.12),i) for i,p in enumerate(spread(70,1.6,3,.2))]; W=[(ob(ico(i,.08,1.3,4),'#fbf4df',rough=.4,sss=.4),ob(ico(1,.02,1,4),'#ffa51f',rough=.4,sss=.4),Vector((x,y,.25))) for i,(x,y) in enumerate(((-.55,.2),(.6,-.15)))]; E=eggbits(46,1.5,.34); sp=spatula()
    def step(t):
        F(t); w(t,.3,amp=.02); S(t,.35); g=seg(t,.08,.6); b=seg(t,.52,.7)
        for o,p,s_,i in K: fall(o,t,.005+i*.001,mixer(p,i,t,.5,.96,1.,.3),6,.08); o.scale=(s_,s_,s_*.65); paint(o,mx('#fff3d6','#dba03e',g))
        for j,(o,y,c) in enumerate(W): u=ease((t-.24-j*.06)/.09); k=(.2+.75*ease((t-.31-j*.06)/.1))*(1-b)+.001; q=c+Vector((0,0,5.5*(1-u))); o.location=q if u>0 else AWAY; y.location=q+Vector((0,0,.13)) if u>0 else AWAY; o.scale=(k,k*.9,.09*(1-b)+.001); y.scale=(.3*(1-b)+.001,.3*(1-b)+.001,.18*(1-b)+.001)
        for o,p,i in E: k=ease((t-.5-(i%7)*.02)/.12); f=.23*k+.0001; o.scale=(f,f*.9,f*.65); o.location=mixer(p*(.55+.45*b),i,t,.5,.96,1.,.35) if k>0 else AWAY
        stirrer(sp,t,.48,.93,1.,2.)
    return step
@scene(66)
def fr2():       # ใส่ข้าว ผัดให้ร่วน
    F,S=wokset(tz=1.); E=eggbits(34,1.6,.32); A=ricebed(); sp=spatula()
    def step(t):
        F(t); S(t,.4); g=seg(t,.4,.9); stirrer(sp,t,.36,.93,1.1,2.2,.35)
        for o,p,i in E: o.location=mixer(p,i,t,.34,.97,.9,.7)+Vector((0,0,.75*g*dome(p,1.,1.9)))
        for o,p,i in A: fall(o,t,.01+i*.0028,mixer(p*(.8+.2*g),i,t,.34,.97,.9,.8),6,.08,1); o.rotation_euler=(.6*math.sin(i+4*g),.6*math.cos(i*2+4*g),i*1.3+3*g)
    return step
@scene(66)
def fr3():       # ซีอิ๊วขาว ต้นหอม
    F,S=wokset(tz=1.); E=eggbits(30,1.6,.75); A=ricebed(); G=[(onionring(),p,i) for i,p in enumerate(spread(56,1.55,9,.75))]; po=Pour('#6a3c18',(0,-.1,1.4),-1,.07,h=2.5,s_=.55); sp=spatula()
    def step(t):
        F(t); S(t,.4); po(t,.02,.26); g=seg(t,.2,.7); stirrer(sp,t,.28,.93,1.1,2.4,.35)
        for o,p,i in A: o.location=mixer(p,i,t,.26,.97,.9,.8); o.rotation_euler=(.6*math.sin(i+4*g),.6*math.cos(i*2+4*g),i*1.3+3*g); paint(o,mx('#fffaf0','#efcf98',g*(.7+.3*((i*.618)%1))))
        for o,p,i in E: o.location=mixer(p,i,t,.26,.97,.9,.8)+Vector((0,0,dome(p,.6,1.9)))
        for o,p,i in G: fall(o,t,.36+i*.003,mixer(p,i,t,.55,.97,.6,.6)+Vector((0,0,dome(p,.65,1.8))),6,.09,2)
    return step
@scene(60)
def fr4():       # จัดจานกับแตงกวา
    table(); board(12,10); lights(0); view(0,44,17.5,(0,0,.7),25.5); plate_(1.08); top=lambda p:.42+dome(p,1.15,1.95)
    for i,p in enumerate(spread(120,1.7,4)): o=rice(i); o.location=(p.x-.25,p.y+.1,top(p)-.08); paint(o,mx('#f6dfb4','#efcf98',(i*.618)%1))
    for i,p in enumerate(spread(22,1.45,7)): o=chunk(.22,'#ffd34a',.6,seed=i%8); o.location=(p.x-.25,p.y+.1,top(p)+.08)
    for i,p in enumerate(spread(26,1.5,9)): o=onionring(); o.location=(p.x-.25,p.y+.1,top(p)+.13)
    A=[(cuke(.46),Vector((1.75-.09*i*i*.35,-1.15+.42*i,.42+.05*i))) for i in range(5)]; G=[(onionring(),Vector((p.x-.25,p.y+.1,top(p)+.16))) for p in spread(30,1.1,3)]
    def step(t):
        for i,(o,p) in enumerate(A): fall(o,t,.04+i*.08,p,6,.1,1,(.35,.25,i))
        for i,(o,p) in enumerate(G): fall(o,t,.5+i*.008,p,6,.1,2)
    return step
# ── หมูทอดกระเทียมพริกไทย ──
@scene(68)
def gp1():       # คลุกหมูกับเครื่องโขลก ซีอิ๊ว
    bowlset(); A=[(belly(.95),p,i) for i,p in enumerate(spread(17,1.35,3,.75))]; K=[(ob(ico(i%8,.3,1.4,2),('#fff3d6','#5a4738','#f3e6c0')[i%3]),p,U(.05,.1),i) for i,p in enumerate(spread(110,1.45,5,1.25))]; po=Pour('#6a3c18',(0,0,1.5),1,.08,h=2.5,s_=.6); sp=spoon(3.6,1.3)
    def step(t):
        po(t,.24,.46); g=seg(t,.34,.9); stirrer(sp,t,.5,.95,.9,2.,1.3)
        for o,p,i in A: o.location=mixer(p,i,t,.5,.97,1.,.2)+Vector((0,0,dome(p,.5,1.7)+.1*(i%3))); o.rotation_euler=(.25*math.sin(i*2),.25*math.cos(i*3),i*2.4+2*seg(t,.5,.97)); bcol(o,g*.55,'#b0643c','#dba878')
        for o,p,s_,i in K: fall(o,t,.01+i*.0016,mixer(p,i,t,.5,.97,1.,.2)+Vector((0,0,dome(p,.55,1.7))),6,.08); o.scale=(s_,s_,s_*.7)
    return step
@scene(70)
def gp2():       # ทอดไฟกลางจนเหลือง
    F,S=wokset(50); w=Liquid(2.6,.26,'#ecb844',70,bs=.5); A=[(belly(1.12),p) for p in spread(9,1.75,3,.4)]; B=bubbles(200); K=[(ob(ico(i%8,.3,1.4,2),'#f6e2b2'),p,U(.05,.09)) for i,p in enumerate(spread(90,2.,8,.34))]; sp=spatula()
    def step(t):
        F(t); w(t,.5,amp=.03); S(t,.3); g=seg(t,.15,.92); f=seg(t,.5,.62)
        for i,(o,p) in enumerate(A): fall(o,t,.01+i*.018,p+Vector((.03*math.sin(t*tau*5+i),.03*math.cos(t*tau*4+i),.04*math.sin(t*tau*6+i)+1.2*math.sin(math.pi*cl((t-.48-i*.03)/.12)))),6,.08,0,(math.pi*ease((t-.48-i*.03)/.12),0,i*1.9)); bcol(o,g,'#8f4a1e','#dc9a48')
        bubon(B,A,t,t>.1,.32)
        for i,(o,p,s_) in enumerate(K): fall(o,t,.03+i*.001,p+Zb(t,i,.03),6,.09); o.scale=(s_,s_,s_*.7); paint(o,mx('#f6e2b2','#c98a34',g))
        k=ease((t-.44)/.06)*(1-ease((t-.92)/.06)); q=t*tau*1.6; sp.location=(1.3*math.cos(q),1.1*math.sin(q),.45+5*(1-k)) if k>0 else AWAY; sp.rotation_euler=(0,0,.3*math.sin(q))
    return step
@scene(60)
def gp3():       # ตักขึ้น โรยกระเทียมเจียว
    table(); board(12,10); lights(0); view(0,44,17.5,(0,0,.65),25.5); plate_(1.08); A=[(belly(1.12),Vector((p.x,p.y,.42+.34*(i<6)+.3*(i<2)))) for i,p in enumerate(sorted(spread(14,1.6,3),key=lambda p:p.length))]; [bcol(o,1,'#8f4a1e','#dc9a48') for o,_ in A]; K=[(ob(ico(i%8,.3,1.4,2),('#d99a3c','#c98a34','#e8b45c')[i%3],sc=U(.06,.11)),p+Vector((0,0,.62+dome(p,.75,1.7)))) for i,p in enumerate(spread(120,1.55,8))]
    def step(t):
        for i,(o,p) in enumerate(reversed(A)): fall(o,t,.02+i*.026,p,6,.1,1,(.18*math.sin(i*2),.18*math.cos(i*3),i*2.1))
        for i,(o,p) in enumerate(K): fall(o,t,.5+i*.0028,p,6,.09,2)
    return step
# ── ยำวุ้นเส้น ──
def watpot(nb=80,c=WATER): return potset(1.3,c,nb)
GN='#eef0e2'
@scene(64)
def yw1():       # ลวกวุ้นเส้น
    F,w,S=watpot(); NS=noodles(78,4.6,1.65,GN,.031,5,.32,trans=.42); Q=[o.location.copy() for o in NS]
    def step(t):
        F(t); w(t,.9); S(t,.6); g=seg(t,.35,.9)
        for i,(o,p) in enumerate(zip(NS,Q)): fall(o,t,.03+i*.005,turn(p,60*g)+Vector((0,0,1.22+.03*math.sin(t*tau*3+i)))+Zb(t,i,.05),6,.1,0,(.05*math.sin(t*tau*2+i),.05*math.cos(t*tau*2+i),math.radians(60*g))); paint(o,mx('#fbfaf0','#dfe4d2',g))
    return step
@scene(70)
def yw2():       # ลวกหมูสับกับกุ้ง
    F,w,S=watpot(); P=[(ob(ico(i%8,.34,1.25,3,.25),'#f0968a',rot=(i,i*.5,i*.7),bump=.4,sss=.35),p,U(.18,.28)) for i,p in enumerate(spread(46,1.9,3,1.36))]; A=[(shrimp(1.05),p) for p in spread(7,1.7,5,1.45)]
    def step(t):
        F(t); w(t,.85); S(t,.55)
        for i,(o,p,s_) in enumerate(P): fall(o,t,.01+i*.004,turn(p,26*t)+Zb(t,i,.07),6,.085); o.scale=(s_,s_*.9,s_*.75); paint(o,mx('#f0968a','#cbb19a',seg(t,.18+i*.003,.46+i*.003)))
        for i,(o,p) in enumerate(A): fall(o,t,.36+i*.022,turn(p,26*t)+Zb(t,i+9,.08),6,.085,2,(.15,.1,i*1.4)); curl(o,seg(t,.5+i*.02,.82+i*.02))
    return step
@scene(72)
def yw3():       # คลุกน้ำยำกับหอมแดง ขึ้นฉ่าย
    bowlset(); NS=[(o,o.location.copy(),i) for i,o in enumerate(noodles(84,4.4,1.55,GN,.031,3,.65,trans=.35))]; P=[(ob(ico(i%8,.34,1.25,3,.25),'#cbb19a',rot=(i,i,i),sc=U(.16,.24),bump=.4),p,i) for i,p in enumerate(spread(26,1.5,3,1.1))]; A=[(shrimp(.95),p,i) for i,p in enumerate(spread(5,1.25,5,1.35))]; [curl(o,1) for o,_,_ in A]; V=[((shallot,lambda:chil(.6,.07,stem=False),lambda:lf(.62,0),shallot,lambda:bean(.6,'#a7d06a'))[i%5](),p,i) for i,p in enumerate(spread(50,1.5,8,1.35))]; po=Pour('#c98a4a',(0,-.1,1.6),1,.09,h=2.4,s_=.65); sp=spoon(3.6,1.3)
    def step(t):
        po(t,.02,.26); g=seg(t,.15,.6); stirrer(sp,t,.56,.95,.9,1.8,1.4)
        for o,p,i in NS: k=ease((t-.54)/.42); o.location=turn(p,200*k)+Vector((0,0,.62+.18*math.sin(k*math.pi)*abs(math.sin(i+t*20)))); o.rotation_euler=(0,0,math.radians(200*k)); paint(o,mx(GN,'#e8d3a8',g*.8))
        for o,p,i in P+A: o.location=mixer(p,i,t,.54,.97,.7,.3)+Vector((0,0,dome(p,.4,1.7))); 
        for o,p,i in A: o.rotation_euler=(.2,.2,i*1.3)
        for o,p,i in V: fall(o,t,.24+i*.0052,mixer(p,i,t,.56,.97,.7,.3)+Vector((0,0,dome(p,.45,1.7))),6,.09,2)
    return step
# ── ไข่พะโล้ ──
@scene(60)
def pl1():       # ต้มไข่
    F,w,S=watpot(); A=[(egg_(),p) for p in spread(6,1.55,3,1.22)]
    def step(t):
        F(t); w(t,.25+.75*seg(t,.25,.5)); S(t,.2+.4*seg(t,.3,.6))
        for i,(o,p) in enumerate(A): fall(o,t,.03+i*.035,p+Zb(t,i,.05),5,.12,0,(1.45+.1*math.sin(t*tau*2+i),.1*math.cos(t*tau*2+i),i*1.4))
    return step
@scene(68)
def pl2():       # ผัดกระเทียม ผงพะโล้ หมูสามชั้น
    F,S=wokset(); K=[(ob(ico(i%8,.3,1.4,2),'#f3d9a0'),p,U(.07,.12),i) for i,p in enumerate(spread(60,1.6,3,.28))]; D=[(ob(ico(i%8,.3,1.4,1),'#7a4420',sc=U(.02,.045)),p,i) for i,p in enumerate(spread(150,1.6,9,.36))]; A=[(belly(.9,True),p,i) for i,p in enumerate(spread(17,1.6,4,.5))]; sp=spatula()
    def step(t):
        F(t); S(t,.4); g=seg(t,.36,.92); stirrer(sp,t,.42,.93,1.1,2.)
        for o,p,s_,i in K: o.location=mixer(p,i,t,.42,.97,1.,.35); o.scale=(s_,s_,s_*.65); paint(o,mx('#f3d9a0','#c98a3a',g))
        for o,p,i in D: fall(o,t,.01+i*.0008,mixer(p,i,t,.42,.97,1.,.3),6,.09)
        for o,p,i in A: fall(o,t,.17+i*.011,mixer(p,i,t,.42,.97,1.,.6)+Vector((0,0,dome(p,.35,1.8))),6,.085); o.rotation_euler=(.25*math.sin(i*2)+3*g*(i%2),.25*math.cos(i*3),i*2.4+3*g); bcol(o,g,'#a5673a','#d9a76c')
    return step
DARKB='#6e3a1a'
@scene(66)
def pl3():       # เติมน้ำ ซีอิ๊วดำ เคี่ยวไฟอ่อน
    F,w,S=potset(1.25,'#d9b88a',60); A=[(belly(.9,True),p,i) for i,p in enumerate(spread(13,1.75,4,1.3))]; po=Pour('#2a1208',(-.1,-.2,1.3),1,.1,h=2.7,s_=.75)
    def step(t):
        k=po(t,.05,.34); g=seg(t,.18,.6); F(t,1-.55*seg(t,.4,.55)); w(t,.75-.45*seg(t,.4,.6),mx('#d9b88a',DARKB,g)); S(t,.45)
        for o,p,i in A: o.location=turn(p,24*t)+Zb(t,i,.06); o.rotation_euler=(.2*math.sin(i*2),.2*math.cos(i*3),i*2.4); bcol(o,1,mx('#a5673a','#6b3416',g),mx('#d9a76c','#a8683a',g))
    return step
@scene(68)
def pl4():       # ใส่ไข่กับเต้าหู้ทอด เคี่ยวต่อ
    F,w,S=potset(1.25,DARKB,50); q=spread(20,1.85,4,1.3); A=[(belly(.9,True),q[(i*3)%20],i) for i in range(7)]; E=[(egg_('#fbf3e2',.6),q[(i*3+1)%20],i) for i in range(6)]; Tf=[(ob(bx(.72,.72,.5,.07),'#dfa04a',bump=.4,sss=.3),q[(i*3+2)%20],i) for i in range(6)]
    def step(t):
        F(t,.45); w(t,.35); S(t,.45); g=seg(t,.4,.98)
        for o,p,i in A: o.location=turn(p,20*t)+Zb(t,i,.05); o.rotation_euler=(.2*math.sin(i*2),.2*math.cos(i*3),i*2.4); bcol(o,1,'#6b3416','#a8683a')
        for o,p,i in E: fall(o,t,.03+i*.035,turn(p,20*t)+Zb(t,i+7,.05)+Vector((0,0,.06)),5,.1,0,(1.45,.1*math.sin(i),i*1.4)); paint(o,mx('#fbf3e2','#b9804a',g))
        for o,p,i in Tf: fall(o,t,.27+i*.03,turn(p,20*t)+Zb(t,i+14,.05)+Vector((0,0,.08)),6,.09,2,(.15*math.sin(i),.15*math.cos(i),i)); paint(o,mx('#dfa04a','#a8662c',g))
    return step
# ── น้ำพริกกะปิ ──
@scene(70)
def np1():       # โขลกกระเทียม พริก กะปิ
    pe=morset(); A=[(garlic(.36) if i%2 else chil(.9,.1),p) for i,p in enumerate(spread(13,.95,4,.62))]; Kp=ob(ico(4,.22,1.4,4,.2),'#7a4a4c',bump=.4); K=crumbs(150,('#a5605a','#e02413','#8a5254','#c98a78','#7a4a4c'),z=.58)
    def step(t):
        u=pound(pe,t,.32,.95,8); g=cl((u-.6)/7) if t>.32 else 0; s_=thud(u) if t<.95 else 0
        for i,(o,p) in enumerate(A): fall(o,t,.005+i*.01,p+Vector((0,0,s_*.8)),6,.08); k=1-ease((g*1.35-((i*.618)%1)*.8)/.15); q=(o.get('s0') or tuple(o.scale)); o['s0']=q; o.scale=[x*max(k,.001) for x in q]
        fall(Kp,t,.19,(.1,.1,.95+s_),6,.09); k=1-seg(g,.15,.75); Kp.scale=(.55*k+.001,.5*k+.001,.38*k+.001); crumbon(K,t,g,s_)
    return step
@scene(68)
def np2():       # บีบมะนาว น้ำตาลปี๊บ มะเขือพวง
    pe=morset(); K=crumbs(150,('#a5605a','#e02413','#8a5254','#c98a78','#7a4a4c'),z=.58); lq=Liquid(1.55,.5,'#9c5a48',0); lq.o['tool']=1; L=halfball(.62,'#4f9a24','#dff0a0',ribs=9); L['tool']=1; D=[(ob(ico(1,0,1,2),'#eef7c4',rough=.2,trans=.2,var=.02),r_) for r_ in np.linspace(0,1,9)]; Su=[(chunk(.24,'#d9a45c',.7,seed=i),p) for i,p in enumerate(spread(5,.8,6,.85))]; P=[(ob(ico(i%8,.04,1,3),('#5fa03c','#79b852')[i%2],sc=.15),p) for i,p in enumerate(spread(26,1.15,5,.82))]
    def step(t):
        u=pound(pe,t,.64,.95,4,.4,.8); s_=thud(u) if .64<t<.95 else 0; crumbon(K,t,1.1,s_); g=seg(t,.1,.4); lq(t,.2,z=.38+.3*g)
        k=seg(t,.01,.1)*(1-seg(t,.34,.42)); sq=k*(.5+.5*math.sin(t*tau*7)); L.location=(.1,.1,3.5+4*(1-k)); L.rotation_euler=(math.pi,0,.3); L.scale=(.62*(1-.22*sq),.62*(1+.08*sq),.62)
        for o,p in D: v=(t*7+p)%1; y=k>.95; o.location=(.1+.13*math.sin(p*40),.1+.1*math.cos(p*31),3.4-2.6*v*v); o.scale=(.07*y+.0001,.07*y+.0001,.11*y+.0001)
        for i,(o,p) in enumerate(Su): fall(o,t,.36+i*.012,p+Vector((0,0,s_)),6,.08); f=.24*(1-seg(t,.62,.85))+.0001; o.scale=(f,f*.9,f*.7)
        for i,(o,p) in enumerate(P): fall(o,t,.44+i*.005,p+Vector((0,0,s_*(.5+(i%3)*.4))),6,.08)
    return step
@scene(62)
def np3():       # ลวกถั่วฝักยาว
    F,w,S=watpot(); A=[(bean(1.35,'#8fb873'),p) for p in spread(20,1.6,4,1.36)]
    def step(t):
        F(t); w(t,.95); S(t,.6); g=seg(t,.3,.8)
        for i,(o,p) in enumerate(A): fall(o,t,.02+i*.014,turn(p,26*t)+Zb(t,i,.07),6,.09,0,(.12*math.sin(t*tau*2+i),.12*math.cos(t*tau*2+i),i*2.4)); paint(o,mx('#8fb873','#2f9a34',g))
    return step
@scene(70)
def np4():       # จัดจานกับผัก ไข่ต้ม
    table(); board(12,10); lights(0); view(0,46,17.5,(0,0,.6),25.5); plate_(1.12); b=bowl_('#f4efe4',1.0,(0,.25,.3)); ob(lt('npd',[(0,.5),(.8,.5),(.86,.44)],64),'#8a4a3e',(0,.25,.36),bump=.5,scale=8); [ob(ico(i%8,.3,1.4,2),('#e02413','#c98a78','#6d3a34')[i%3],(p.x,p.y+.25,.89),sc=U(.04,.08)) for i,p in enumerate(spread(40,.72,5))]; [ob(ico(i,.04,1,3),'#5fa03c',(p.x,p.y+.25,.92),sc=.13) for i,p in enumerate(spread(7,.6,2))]
    A=[(egghalf(.56),Vector((x,y,.82)),(-.12,.08,r_)) for x,y,r_ in((-1.95,.75,.6),(-2.05,-.45,-.3),(-1.25,-1.45,.3),(-.95,1.75,1.9))]+[(cuke(.44),Vector((1.55+.42*math.cos(a),1.0+.6*math.sin(a),.42+.06*i)),(.25,.2,i)) for i,a in enumerate(np.linspace(-1.2,2.2,6))]+[(bean(1.35,'#2f9a34'),Vector((.95+.13*(i%5),-1.35+.12*(i%4),.42+.11*(i//4))),(0,0,.45+.06*math.sin(i*3))) for i in range(12)]
    def step(t):
        for i,(o,p,r_) in enumerate(A): fall(o,t,.02+i*.034,p,6,.1,1,r_)
    return step
go()
