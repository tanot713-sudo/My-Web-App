"""แอนิเมชันเมนูไทย 5 บท: ต้มยำกุ้ง (ty*) ผัดไทย (pt*) แกงเขียวหวาน (gc*) ส้มตำ (st*) ผัดกะเพรา (kp*)
ใช้: python anim_thai.py <out> <ฉาก> <spp> <px> <เฟรม>"""
import os
_h=os.path.dirname(os.path.abspath(__file__)); _d=_h; exec(open(os.path.join(_h,'anim_food.py')).read())
Zb=lambda t,i,a=.07,f=2:Vector((a*.6*math.sin(t*tau*f+i*1.7),a*.6*math.cos(t*tau*f+i*2.3),a*math.sin(t*tau*(f+1)+i)))
def potset(level,c,nb=70,el=47): F=stove(); lights(0); view(0,el,18.5,(0,.1,1.05),25.5); pot(2.5,1.75); w=Liquid(2.4,level,c,nb); S=Steam(1.7,1.5,14); vessel([(0,2.42),(2,2.42)]); return F,w,S
def wokset(el=48,tz=.75,az=0): F=stove(); lights(0); view(az,el,18.5,(.1,0,tz),25.5); wok(1.12); S=Steam(1.6,.8,12); vessel([(.09,2.4),(.38,2.74),(.96,3.08),(1.1,3.18)]); return F,S
def mixer(p,i,t,a,b,turns=1.,hop=.35,seed=0):
    """ผัด: หมุนวนตามตะหลิวและกระเด้งขึ้นเป็นจังหวะ (ค่าเริ่มกับค่าจบนิ่ง)"""
    k=ease((t-a)/(b-a)); on=cl((t-a)*12)*cl((b-t)*12); q=turn(p,360*turns*k*(.8+.4*((i*.37)%1))); return q*(1-.12*on*math.sin(t*tau*4+i))+Vector((0,0,hop*on*max(0,math.sin(t*tau*5+i*2.1))**2))
def stirrer(o,t,a,b,r=1.1,turns=1.,z=.12):
    i=ease((t-a+.07)/.08); e=ease((t-b)/.09); k=ease((t-a)/(b-a)); q=math.radians(-60+360*turns*k); o.location=Vector((r*math.cos(q),r*math.sin(q)*.8,z+.12*math.sin(t*tau*5)))+Vector((.8,3.,5.))*(1-i+e) if 0<i and e<1 else AWAY; o.rotation_euler=(0,0,math.radians(-22+18*math.sin(q)))
def shellhead(s=.62): o=ob(ico(2,.05,1,4),'#d98a66',sc=(s,s*.55,s*.5),rough=.25,coat=.7); [tb([(.8,q*.25,.1),(1.5,q*.6,.35),(2.1,q*1.1,.2)],[.04,.03,.012],'#d9603c',6,par=o) for q in(1,-1)]; [ob(ico(1,0,1,2),'#15100e',(.72,q*.5,.45),sc=.13,par=o,rough=.1) for q in(1,-1)]; return o
# ── ต้มยำกุ้ง ──
@scene(64)
def ty1():
    F,w,S=potset(1.3,WATER); P=[(shellhead(),p) for p in spread(12,1.9,2,1.38)]
    def step(t):
        g=seg(t,.12,.85); F(t); w.k=.8*g; w(t,.9,mx('#f3d3a8','#ee8a3c',g)); S(t,.5)
        for i,(o,p) in enumerate(P): fall(o,t,.01+i*.012,turn(p,25*t)+Zb(t,i,.1),6,.09,3,(.3*math.sin(i),.3,i*1.1)); paint(o,mx('#c79a7c','#f0592a',g))
    return step
@scene(66)
def ty2():
    F,w,S=potset(1.3,'#ec8c42'); it=[]; q=spread(26,2.0,5,1.38); mk=[lambda:stalk(1.5,.15)]*4+[lambda:coin(.46,.13)]*5+[lambda:lf(1.25,1)]*7+[lambda:ob(ico(3,.05,1,4),'#a8395e',sc=(.34,.28,.28),coat=.7)]*4+[lambda:chil(.85,.09)]*6
    for i,f in enumerate(mk): it.append((f(),q[(i*7)%26],.02+i*.024))
    def step(t):
        F(t); w(t,.7); S(t,.55)
        for i,(o,p,t0) in enumerate(it): fall(o,t,t0,turn(p,22*t)+Zb(t,i,.07)+Vector((0,0,.03*(i%3))),6,.085)
    return step
@scene(64)
def ty3():
    F,w,S=potset(1.3,'#ec8c42',60); sp=spoon(3.6,1.5); bl=ob(ico(4,.2,1.3,4),'#9c1a0c',sc=.4,coat=1.,rough=.1,bump=.3); O=[(ob(lt('disc',[(0,.012),(.8,.012),(1,0)],24),'#d92c0c',rough=.05,coat=1.,sss=0),p,i) for i,p in enumerate(spread(60,2.2,3,1.35))]; H=[(lf(1.1,1),p) for p in spread(5,1.8,8,1.36)]+[(stalk(1.4,.14),p) for p in spread(3,1.5,4,1.36)]; po=Pour('#8a4a12',(-.6,.3,1.35),-1,.07,s_=.55)
    def step(t):
        F(t); g=seg(t,.24,.75); k=ease((t-.02)/.12); d=ease((t-.15)/.07); a=t*tau*2.2; w(t,.55,mx('#ec8c42','#d8431a',g)); S(t,.5); po(t,.32,.56)
        sp.location=(lerp(1.2,.0+1.2*math.cos(a),d)*1.,1.*math.sin(a)*d,1.45+3.4*(1-k)+.9*(1-d)*k); sp.rotation_euler=(-.9*0,lerp(-.35,-.75,d),.5); bl.location=sp.location+Vector((0,0,.2-.25*d)); bl.scale=(.42*(1-seg(t,.2,.36))+.001,)*3
        for o,p,i in O: s_=(.05+.09*((i*.618)%1))*ease((g-(i%10)*.06)/.3); q=turn(p,120*t+40*g); o.location=(q.x,q.y,1.37+.02*math.sin(t*20+i)); o.scale=(s_+.0001,s_+.0001,1)
        for i,(o,p) in enumerate(H): o.location=turn(p,130*t)+Zb(t,i,.06)
    return step
@scene(70)
def ty4():
    F,w,S=potset(1.3,'#d8431a',60); q=spread(20,1.95,3,1.42); A=[(shrimp(1.12),q[i*2+1]) for i in range(7)]; M=[(mush(.4),q[(i*2)%20]) for i in range(7)]; Tm=[(halfball(.46,'#e02a18','#f58a6a','#ffe6a6'),q[(i*2+14)%20]) for i in range(3)]
    def step(t):
        F(t); w(t,.7); S(t,.45)
        for i,(o,p) in enumerate(M+Tm): fall(o,t,.01+i*.016,turn(p,18*t)+Zb(t,i,.07),6,.085)
        for i,(o,p) in enumerate(A): fall(o,t,.24+i*.022,turn(p,18*t)+Zb(t,i+20,.08)+Vector((0,0,.08)),6,.085,2,(.15,.1,i*1.4)); curl(o,seg(t,.42+i*.02,.74+i*.02))
    return step
@scene(64)
def ty5():       # ชามเสิร์ฟ ปิดไฟแล้ว บีบมะนาว โรยผักชี
    table(); board(12,10); lights(0); view(0,46,17.5,(0,.1,1.),25.5); bowl_('#f4efe4',2.55); w=Liquid(2.4,1.12,'#d8431a',0); vessel([(.5,1.9),(.77,2.17),(1.58,2.55)]); q=spread(17,1.7,3,1.2); A=[(shrimp(1.),q[i*2]) for i in range(6)]; [curl(o,1) for o,_ in A]; M=[(mush(.36),q[i*2+1]) for i in range(5)]+[(chil(.8,.085),q[i+11]) for i in range(4)]; R_=[(ob(lt('disc',[(0,.012),(.8,.012),(1,0)],24),'#e8501c',(p.x,p.y,1.16),sc=(.05+.08*((i*.618)%1),)*2+(1,),rough=.05,coat=1.),p) for i,p in enumerate(spread(40,1.95,6))]; L=halfball(.72,'#4f9a24','#dff0a0',ribs=9); D=[(ob(ico(1,0,1,2),'#eef7c4',rough=.03,coat=1.,trans=.2,var=.02),r_) for r_ in np.linspace(0,1,9)]; Cc=[(lf(.55,0),p) for p in spread(20,1.6,9,1.42)]
    def step(t):
        w(t,.35); k=seg(t,.02,.14)*(1-seg(t,.5,.6)); sq=k*(.5+.5*math.sin(t*tau*5)); L.location=(.2,.2,3.6+4*(1-k)); L.rotation_euler=(math.radians(180),0,.3); L.scale=(.72*(1-.22*sq),.72*(1+.08*sq),.72)
        for o,p in D: u=(t*6+p)%1; v=k>.95; o.location=(.2+.15*math.sin(p*40),.2+.12*math.cos(p*31),3.5-2.3*u*u); o.scale=(.075*v,.075*v,.12*v)
        for i,(o,p) in enumerate(A+M): o.location=p+Zb(t,i,.03,1)
        for i,(o,p) in enumerate(Cc): fall(o,t,.5+i*.011,p,6,.1,2)
    return step
# ── ผัดไทย ──
@scene(66)
def pt1():       # น้ำตาลปีบละลาย เทน้ำมะขาม เคี่ยวข้น
    F=stove(); lights(0); view(0,48,17.5,(.1,0,.9),25.5); e=pot(2.3,1.25,ears=False); o=tube([(2.2,.0,1.),(2.7,.1,1.15),(4.6,.6,1.6),(4.7,.62,1.6)],[.12,.15,.19,.08],DARK()); w=Liquid(2.2,.3,'#d99a45',80); S=Steam(1.4,1.,10); vessel([(0,2.22),(2,2.22)]); su=[(ob(lt('sugar',[(0,.5),(.75,.45),(.95,.2),(1,-.2),(.8,-.4)],40),'#d9a45a',p,rough=.6,coat=.05,bump=.4,scale=9),p) for p in spread(5,1.25,3,.5)]; po=Pour('#6a2c10',(0,0,.6),1,.12); sp=spatula()
    def step(t):
        F(t,.7); k=po(t,.36,.56); g=seg(t,.05,.36); w(t,.35+.5*seg(t,.6,.7),mx(mx('#e2ab58','#b5661c',g),'#7a330e',k),z=.18+.28*g+.3*k,amp=.04); S(t,.35)
        for i,(o,p) in enumerate(su): s_=.62*(1-seg(t,.05+i*.02,.34+i*.02)); o.scale=(s_*1.1+.001,s_*1.1+.001,s_*.9+.001); o.location=p+Vector((.1*math.sin(t*9+i),0,-.25*g))
        stirrer(sp,t,.6,.92,.9,1.5,.5)
    return step
@scene(72)
def pt2():       # กุ้ง+เต้าหู้ ดันข้าง ตอกไข่
    F,S=wokset(); q=spread(17,1.45,3,.3); A=[(shrimp(1.),q[i*2]) for i in range(6)]; Tf=[(ob(bx(.62,.5,.42,.06),'#fff1c9',sss=.4),q[(i*2+1)%17]) for i in range(8)]; wh=ob(ico(2,.12,1.5,5),'#fffaf0',rough=.15,coat=.9,sss=.4); yk=ob(ico(1,.03,1,5),'#ff9f14',rough=.1,coat=1.,sss=.4); eg=[(chunk(.34,'#ffd34a',.5,seed=i%8,sss=.5),p) for i,p in enumerate(spread(20,1.25,5,.28))]; sp=spatula()
    def step(t):
        F(t); S(t,.4); pu=ease((t-.42)/.1); k=seg(t,.1,.38); ba=ease((t-.82)/.12)
        for i,(o,p) in enumerate(A+Tf):
            m=mixer(p,i,t,.12,.4,.7); fall(o,t,.0+i*.007,m,6,.08,2,(0 if i>5 else .1,.1,i*1.3)); 
            if pu>0: a=math.radians(120+(i/13)*115); r=1.65+.35*(i%2); o.location=m.lerp(Vector((r*math.cos(a)-.05,r*math.sin(a),.45+.14*(i%3))),pu*(1-.55*ba))
            curl(o,k) if i<6 else paint(o,mx('#fff1c9','#e5a23c',k))
        e=ease((t-.5)/.08); z=5*(1-e); sc=1-seg(t,.66,.76); c=Vector((.55,-.45,.16+z)); wh.location=c if e>0 else AWAY; yk.location=c+Vector((0,0,.16)) if e>0 else AWAY; s_=sc*(.35+.65*ease((t-.56)/.08)); wh.scale=(1.35*s_+.001,1.15*s_+.001,.14*sc+.001); yk.scale=(.4*sc+.001,.4*sc+.001,.26*sc+.001)
        for i,(o,p) in enumerate(eg): b=ease((t-.66-i*.003)/.1); o.location=mixer(p,i,t,.68,.99,.8,.3)+Vector((.4*(1-ba),-.3*(1-ba),0)); o.scale=(.36*b+.001,.3*b+.001,.18*b+.001)
        stirrer(sp,t,.64,.94,1.,1.3)
    return step
def nest(n=54,c='#fbf3e2',R=1.5,z=1.,seed=2): return [(o,o.location.copy(),i,o.rotation_euler.copy()) for i,o in enumerate(noodles(n,4.6,R,c,.06,seed,z))]
def tossn(NS,t,a,b,dz=.25,hop=.6):
    on=cl((t-a)*10)*cl((b-t)*10)
    for o,p,i,r in NS: k=ease((t-a)/(b-a)); ang=300*k*(.85+.3*((i*.37)%1)); q=turn(p,ang); L=on*max(0,math.sin(t*tau*3.5+i*.35))**2; o.location=q+Vector((0,0,dz+hop*L*(.5+((i*.618)%1)))); o.rotation_euler=(.35*L*math.sin(i),.35*L*math.cos(i),math.radians(ang))
@scene(66)
def pt3():       # เส้นลงกระทะ ราดซอส
    F,S=wokset(tz=1.); NS=nest(); po=Pour('#7a330e',(0,-.1,1.),1,.13,h=2.6); sp=spatula(); A=[(shrimp(.95),p) for p in spread(5,1.9,4,.45)]; [curl(o,1) for o,_ in A]
    def step(t):
        F(t); S(t,.45); k=po(t,.2,.46); g=seg(t,.26,.8); tossn(NS,t,.46,.97); stirrer(sp,t,.48,.92,1.1,1.6,.35)
        for o,p,i,r in NS:
            u=cl((t-.01-i*.0016)/.09)
            if t<.46: o.location=p+Vector((0,0,.25+6*(1-u*u))) if u>0 else AWAY
            paint(o,mx('#fff6e6','#c97a36',g*(.75+.5*((i*.618)%1))))
        for i,(o,p) in enumerate(A): o.location=mixer(p,i,t,.46,.97,.8,.6); o.rotation_euler=(.2,.2,i*1.3+3*seg(t,.46,.97))
    return step
def sprout(): o=tb([(-.5,0,0),(-.2,.06,.03),(.2,-.04,.04),(.5,.05,0)],[.03,.065,.065,.05],'#fffdf0',8,rough=.2,sss=.4,coat=.6); ob(ico(2,.05,1,2),'#f3d96a',(.56,.06,0),sc=(.12,.08,.08),par=o); return o
def sprout_(i): o=sprout(); o.rotation_euler=(0,0,.75+.25*math.sin(i*5)); return o
def chive(): return ob(bx(1.0,.13,.05,.02),'#2f8f2c',rot=(U(-.2,.2),U(-.2,.2),U(0,6)),coat=.5)
@scene(60)
def pt4():
    F,S=wokset(tz=1.); NS=nest(); [paint(n[0],mx('#c97a36','#dd9650',(n[2]*.618)%1)) for n in NS]; sp=spatula(); A=[(shrimp(.95),p) for p in spread(5,1.7,4,1.)]; [curl(o,1) for o,_ in A]; V=[((sprout if i%2 else chive)(),p) for i,p in enumerate(spread(48,1.7,6,1.05))]; [setattr(o,'rotation_euler',(.35*math.sin(i*3),.35*math.cos(i*2),i*2.4)) for i,(o,p) in enumerate(V)]
    def step(t):
        F(t); S(t,.45); tossn(NS,t,.4,.97); stirrer(sp,t,.42,.92,1.1,1.6,.4)
        for i,(o,p) in enumerate(A): o.location=mixer(p,i,t,.4,.97,.7,.6); o.rotation_euler=(.2,.2,i*1.3)
        for i,(o,p) in enumerate(V): fall(o,t,.01+i*.006,mixer(p,i,t,.4,.97,.8,.8)+Vector((0,0,.25*(1-(p.x**2+p.y**2)/3)-.35*seg(t,.4,.8)*(i%2))),6,.08,3)
    return step
@scene(64)
def pt5():       # จาน โรยถั่ว
    table(); board(12,10); lights(0); view(0,44,17.5,(0,0,.7),25.5); plate_(1.08); [paint(o,mx('#c97a36','#e2a05a',(i*.618)%1)) or setattr(o,'location',p*.85+Vector((-.2,.1,.2))) for o,p,i,r in nest(76,z=1.3,R=1.75)]; [(setattr(o,'location',p*.92+Vector((-.2,.1,.3+1.15*(1-(p.x**2+p.y**2)/3.2)))),setattr(o,'rotation_euler',(.3*math.sin(i*3),.3*math.cos(i*2),i*2.4))) for i,(o,p) in enumerate(((chive,sprout,lambda:chunk(.24,'#ffd34a',.5,seed=len(C)%8),chive,lambda:ob(bx(.42,.36,.3,.05),'#e5a23c',sss=.4))[i%5](),p) for i,p in enumerate(spread(44,1.5,8)))]; A=[(shrimp(1.1),Vector((-.2+1.05*math.cos(a),.1+.95*math.sin(a),1.35-.25*(i%2)))) for i,a in enumerate((.4,1.7,2.9,4.1,5.3))]; [(curl(o,1),setattr(o,'rotation_euler',(.3,.2,i*1.4))) for i,(o,_) in enumerate(A)]; Pn=[(ob(ico(i%8,.3,1.3,2),('#d9a458','#c98a3c','#efcb8a')[i%3],sc=U(.05,.11),bump=.3),p+Vector((-.2,.1,1.2+.3*(1-(p.x**2+p.y**2)/2.2)))) for i,p in enumerate(spread(110,1.35,4))]; L=halfball(.55,'#4f9a24','#dff0a0',ribs=9); Sp=[(sprout_(i),Vector((1.78+.16*math.sin(i*2),-1.2+.16*math.cos(i*3),.3+.03*i)),i) for i in range(14)]
    def step(t):
        for i,(o,p) in enumerate(A): fall(o,t,.0+i*.025,p,6,.09,2)
        fall(L,t,.2,(-2.05,-1.35,.62),6,.1,2,(-.5,.2,.4))
        for o,p,i in Sp: fall(o,t,.26+i*.008,p,6,.09,2)
        for i,(o,p) in enumerate(Pn): fall(o,t,.4+i*.0035,p,6,.09)
    return step
# ── แกงเขียวหวาน ──
def curryoil(n,R,z,c='#8fbf2a'): return [(ob(lt('disc',[(0,.012),(.8,.012),(1,0)],24),c,rough=.04,coat=1.,sss=0),p,i) for i,p in enumerate(spread(n,R,6,z))]
def oilon(O,t,g,z,rot=60):
    for o,p,i in O: s_=(.07+.13*((i*.618)%1))*ease((g-(i%10)*.07)/.3); q=turn(p,rot*t); o.location=(q.x,q.y,z+.03+.015*math.sin(t*15+i)); o.scale=(s_+.0001,s_+.0001,1)
@scene(66)
def gc1():       # หัวกะทิแตกมัน
    F,S=wokset(); w=Liquid(2.8,.42,'#fffdf5',80); O=curryoil(90,2.6,.42,'#ecd27a'); sp=spatula()
    def step(t): F(t); g=seg(t,.3,.92); w(t,.45+.4*g,mx('#fffdf5','#f3e8c8',g),amp=.05); oilon(O,t,g,.44,140); S(t,.4); stirrer(sp,t,.08,.94,1.2,2.4,.52)
    return step
@scene(66)
def gc2():       # พริกแกงลง ผัดจนเขียว
    F,S=wokset(); w=Liquid(2.8,.42,'#f3e8c8',80); O=curryoil(80,2.6,.42,'#9dbb2e'); B=[(ob(ico(i,.25,1.4,4,.15),'#5f8f22',sc=.55,bump=.8,rough=.5,scale=8),p) for i,p in enumerate(spread(5,.75,2,.62))]; sp=spatula()
    def step(t):
        F(t); g=seg(t,.26,.8); w(t,.6,mx('#f3e8c8','#9fb84a',g)); oilon(O,t,.35+.65*g,.44,160); [paint(o,mx('#ecd27a','#9dbb2e',g)) for o,_,_ in O]; S(t,.5)
        for i,(o,p) in enumerate(B): fall(o,t,.01+i*.025,turn(p,200*seg(t,.24,.8))*(1+.7*g)-Vector((0,0,.5*g)),6,.09); k=.6*(1-seg(t,.28,.72)); o.scale=(k+.001,k+.001,k*.75+.001)
        stirrer(sp,t,.24,.94,1.2,2.2,.52)
    return step
@scene(66)
def gc3():       # ไก่ลง เปลี่ยนเป็นขาว
    F,S=wokset(); w=Liquid(2.8,.42,'#9fb84a',50); O=curryoil(60,2.6,.42,'#7da324'); A=[(chunk(.5,'#f5a79a',.7,seed=i%8,coat=.6),p) for i,p in enumerate(spread(18,1.75,3,.6))]; sp=spatula()
    def step(t):
        F(t); w(t,.6); oilon(O,t,1,.44,90); S(t,.45); g=seg(t,.24,.84)
        for i,(o,p) in enumerate(A): fall(o,t,.01+i*.011,mixer(p,i,t,.28,.95,.8,.3),6,.085); paint(o,mx('#f5a79a','#f3ecc4',g))
        stirrer(sp,t,.3,.9,1.2,1.6,.52)
    return step
def eggp(s=.5): o=ob(ico(1,.03,1,4),'#93c65c',sc=(s,s,s*.9),rough=.18,coat=.8,sss=.3); ob(ico(3,.25,2,3),'#3f7a24',(0,0,.85),sc=(.5,.5,.2),par=o); tb([(0,0,.95),(0,.03,1.25)],[.12,.1],'#5a9434',8,par=o); return o
@scene(68)
def gc4():       # หางกะทิ + มะเขือ พริกแดง
    F,w,S=potset(.7,'#9fb84a'); A=[(chunk(.42,'#f1e8c0',.7,seed=i%8),p) for i,p in enumerate(spread(9,1.8,3))]; E=[(eggp(.5),p) for p in spread(9,1.85,6)]; Cx=[(ob(bx(.62,.2,.07,.03),'#e0261a',rot=(.2,.1,U(0,6)),coat=.9),p) for p in spread(14,2.,8)]; po=Pour('#fffdf5',(0,-.2,1.1),1,.16,h=2.9,s_=.95); O=curryoil(50,2.2,1.3,'#7da324')
    def step(t):
        F(t); k=po(t,.03,.36); z=.65+.65*k; w(t,.25+.5*seg(t,.4,.55),mx('#9fb84a','#c4d184',k),z=z); S(t,.45); oilon(O,t,seg(t,.4,.8),z,20)
        for i,(o,p) in enumerate(A): o.location=turn(p,20*t)+Vector((0,0,z+.02))+Zb(t,i,.05)
        for i,(o,p) in enumerate(E): fall(o,t,.38+i*.018,turn(p,20*t)+Vector((0,0,z+.12))+Zb(t,i,.07),6,.085,2,(.7*math.sin(i*2),.7*math.cos(i*2),i))
        for i,(o,p) in enumerate(Cx): fall(o,t,.54+i*.01,turn(p,20*t)+Vector((0,0,z+.1))+Zb(t,i,.05),6,.085)
    return step
@scene(62)
def gc5():       # ปิดไฟ ใส่โหระพา ใบมะกรูด
    F,w,S=potset(1.3,'#c4d184',50); q=spread(26,2.,3,1.36); A=[((lambda:chunk(.42,'#f1e8c0',.7)),(lambda:eggp(.48)),(lambda:ob(bx(.62,.2,.07,.03),'#e0261a',coat=.9)))[i%3]() for i in range(18)]; O=curryoil(50,2.2,1.3,'#7da324'); L=[(lf(1.35,0 if i%4 else 1),p) for i,p in enumerate(spread(26,1.75,7,1.55))]
    def step(t):
        f=1-seg(t,.12,.2); F(t,f); w(t,.08+.5*f); S(t,.55); oilon(O,t,1,1.3,10)
        for i,o in enumerate(A): o.location=q[i]+Zb(t,i,.04,1); 
        for i,(o,p) in enumerate(L): fall(o,t,.24+i*.02,p+Vector((0,0,.012*i))+Zb(t,i,.03,1),6,.11,2)
    return step
# ── ส้มตำ / โขลก ──
def mortar_(): m=mat([(.3,'#6b6663'),(.5,'#938e88'),(.7,'#b3ada6')],.62,0,.05,9,bump=.6); return add(lathe([(0,.0),(.9,.03),(1.5,.28),(1.9,.8),(2.12,1.3),(2.3,1.42),(2.5,1.4),(2.58,1.28),(2.5,.7),(2.2,-.2),(1.9,-.5),(0,-.5)]),m,(0,0,.3))
def pestle_(): return tube([(0,0,0),(0,0,.06),(0,0,.4),(0,0,1.2),(0,0,3.4),(0,0,3.9),(0,0,4.)],[.3,.5,.58,.44,.34,.42,.2],mat([(.3,'#8a5128'),(.7,'#c98a4c')],.45,0,.25,3,wood=True),32)
def pound(o,t,a,b,n,r=.55,z=.5):
    """สากตำ n ครั้งระหว่าง a-b คืนจำนวนครั้งที่กระแทกแล้ว (ทศนิยม)"""
    i=ease((t-a+.07)/.08); e=ease((t-b)/.08); u=cl((t-a)/(b-a))*n; f=u%1; h=1.5*math.sin(min(1,f/.72)*math.pi)**.8 if f<.72 else 0; k=int(u); q=lambda k:Vector((r*math.cos(k*2.4),r*math.sin(k*2.4),0)); p=q(k).lerp(q(k+1),ease(f/.6)); o.location=p+Vector((0,0,z+h))+Vector((1.,1.5,5))*(1-i+e) if i>0 and e<1 else AWAY; o.rotation_euler=(-.16-.05*p.y,.14+.08*p.x,0); return u
def morset(): table(); board(12,10); lights(0); view(0,53,17.5,(0,.1,1.05),25); mortar_(); p=pestle_(); vessel([(.4,1.35),(.58,1.5),(1.1,1.9),(1.6,2.12),(1.72,2.3)]); return p
def crumbs(n,cs,s=(.06,.13),R=1.2,z=.55,seed=3): r=random.Random(seed); return [(ob(ico(i%8,.3,1.4,2),cs[i%len(cs)],rot=(i,i,i),bump=.2,coat=.5),p+Vector((0,0,.12*r.random())),r.uniform(*s),r.random()) for i,p in enumerate(spread(n,R,seed,z))]
def crumbon(K,t,g,shake=0):
    for i,(o,p,s_,f) in enumerate(K): k=ease((g-f*.75)/.2); o.scale=(s_*k+.0001,s_*k+.0001,s_*.65*k+.0001); o.location=turn(p,25*g)+Vector((0,0,shake*(.5+f)))
thud=lambda u:max(0,1-((u%1)-.72)/.2)*(u%1>.72)*.14
@scene(64)
def st1():       # กระเทียม + พริก ตำพอแตก
    pe=morset(); A=[(garlic(.36) if i%2 else chil(.95,.11),p) for i,p in enumerate(spread(15,1.0,4,.62))]; K=crumbs(150,('#fff3d6','#e02413','#f8e4b4','#c91c10','#fff3d6'))
    def step(t):
        u=pound(pe,t,.28,.94,7); g=cl((u-.7)/6) if t>.28 else 0; s_=thud(u) if t<.94 else 0
        for i,(o,p) in enumerate(A): fall(o,t,.005+i*.011,p+Vector((0,0,s_*.8)),6,.08); k=1-ease((g*1.25-((i*.618)%1)*.85)/.15); q=(o.get('s0') or tuple(o.scale)); o['s0']=q; o.scale=[x*max(k,.001) for x in q]
        crumbon(K,t,g,s_)
    return step
@scene(62)
def st2():       # ถั่วฝักยาว + ถั่วลิสง ตำเบาๆ
    pe=morset(); K=crumbs(90,('#fff3d6','#e02413','#c91c10')); A=[(tb([(-.6,0,0),(-.2,.05,.02),(.2,.0,.02),(.6,.06,0)],[.09,.12,.12,.09],'#4fa035',coat=.6),p) for p in spread(14,1.2,5,.75)]+[(ob(ico(i,.08,1,3),'#d9a458',sc=(.17,.12,.12)),p) for i,p in enumerate(spread(22,1.2,2,.8))]
    def step(t):
        u=pound(pe,t,.44,.94,5,.5,.75); s_=thud(u) if .44<t<.94 else 0; crumbon(K,t,1.1,s_)
        for i,(o,p) in enumerate(A): fall(o,t,.005+i*.0095,p+Vector((0,0,s_*(.6+(i%3)*.4)))+Vector((.12*math.sin(i*3+int(u)*2)*(t>.5),.1*math.cos(i*5+int(u)*2)*(t>.5),0)),6,.08)
    return step
@scene(66)
def st3():       # มะเขือเทศ กุ้งแห้ง น้ำปลา มะนาว น้ำตาล
    pe=morset(); w=Liquid(1.68,.4,'#c9702a',0); K=crumbs(70,('#fff3d6','#e02413','#c91c10'),z=.75); A=[(halfball(.42,'#e02a18','#f58a6a','#ffe6a6'),p) for p in spread(6,1.05,5,.95)]; D=[(shrimp(.36),p) for p in spread(12,1.15,3,1.05)]; [curl(o,1) for o,_ in D]; B=[(tb([(-.6,0,0),(-.2,.05,.02),(.2,.0,.02),(.6,.06,0)],[.09,.12,.12,.09],'#4fa035',coat=.6),p) for p in spread(9,1.2,8,.72)]; [setattr(o,'location',p) for o,p in B]; po=Pour('#a85a16',(0,0,1.),1,.09,h=2.9)
    def step(t):
        k=po(t,.3,.5); u=pound(pe,t,.64,.95,3.,.5,.95); s_=thud(u) if .64<t<.95 else 0; w(t,.4,z=.35+.38*k); crumbon(K,t,1.1,s_)
        for i,(o,p) in enumerate(A+D): fall(o,t,.005+i*.012,p+Vector((0,0,s_*.8)),6,.085,2,(.4*math.sin(i*2),.4*math.cos(i*2),i))
    return step
@scene(70)
def st4():       # มะละกอเส้น ตำสลับพลิก
    pe=morset(); NS=[(o,o.location.copy(),i,o.rotation_euler.copy()) for i,o in enumerate(strands(90,1.75,1.2,'#eff3cc',.05,4,.95,.3,coat=.7))]; [paint(o,'#f08a2c') for o,p,i,r in NS if i%6==0]; A=[(halfball(.4,'#e02a18','#f58a6a','#ffe6a6'),p) for p in spread(5,1.2,5,1.3)]+[(tb([(-.55,0,0),(0,.05,.02),(.55,.03,0)],[.09,.12,.09],'#4fa035',coat=.6),p) for p in spread(8,1.4,3,1.35)]+[(chil(.75,.085),p) for p in spread(5,1.2,7,1.45)]; sp=spoon(3.8,1.7)
    def step(t):
        u=pound(pe,t,.26,.95,7,.45,1.05); on=.26<t<.95; s_=thud(u) if on else 0; k=ease((t-.2)/.08)*(1-ease((t-.95)/.05)); fl=math.sin(cl((u%1)/.6)*math.pi) if on else 0; g=seg(t,.28,.9)
        sp.location=(-1.15,-.25,1.0+.75*fl+4*(1-k)) if k>0 else AWAY; sp.rotation_euler=(.2,-.6-.35*fl,math.radians(205))
        for o,p,i,r in NS:
            a=cl((t-.01-i*.0016)/.09); near=max(0,1-(p.x+.9)**2-(p.y)**2*.5) if on else 0; q=turn(p,70*g); o.location=q+Vector((.5*fl*near,0,.45+6*(1-a*a)+s_*(.6+.5*(i%3))+.9*fl*near)) if a>0 else AWAY; o.rotation_euler=(.5*fl*near,.6*fl*near,math.radians(70*g)); paint(o,mx('#eff3cc' if i%6 else '#f08a2c','#e0b46a' if i%6 else '#d96a1c',.6*g))
        for i,(o,p) in enumerate(A): o.location=turn(p,70*g)+Vector((0,0,-.75+.62*g+s_)); 
    return step
# ── ผัดกะเพรา ──
@scene(60)
def kp2():       # กระเทียมพริกลงน้ำมันร้อน
    F,S=wokset(); w=Liquid(2.46,.14,'#e8b43a',70,bs=.5); K=[(ob(ico(i%8,.3,1.4,2),('#fff3d6','#e02413','#f8e4b4','#fff3d6')[i%4],rot=(i,i,i),coat=.6),p,U(.09,.18),i) for i,p in enumerate(spread(120,1.55,3,.24))]; sp=spatula()
    def step(t):
        F(t); w(t,.3+.6*seg(t,.1,.2),amp=.03); S(t,.35); g=seg(t,.2,.9)
        for o,p,s_,i in K: fall(o,t,.01+i*.0012,mixer(p,i,t,.3,.95,.9,.35)+Vector((0,0,.04*math.sin(t*50+i))),6,.09); o.scale=(s_,s_,s_*.65); (i%4!=1) and paint(o,mx('#fff3d6','#e2a03c',g))
        stirrer(sp,t,.3,.9,1.1,1.8)
    return step
@scene(72)
def kp3():       # หมูแผ่ทิ้งไว้ให้เกรียม แล้วค่อยคน
    F,S=wokset(); P=[(ob(ico(i%8,.34,1.25,4,.28),'#f0968a',rot=(i,i*.5,i*.7),bump=.4,sss=.4),p,U(.24,.36),i) for i,p in enumerate(spread(90,1.6,3,.34))]; K=[(ob(ico(i%8,.3,1.4,2),('#e2a03c','#e02413')[i%2],coat=.6),p,.1) for i,p in enumerate(spread(40,1.75,5,.3))]; sp=spatula()
    def step(t):
        F(t); S(t,.3+.4*seg(t,.2,.5)); b=seg(t,.14,.46); g=seg(t,.44,.9)
        for o,p,s_,i in P: a=ease((t-.02)/.1); h=.32*(1-(p.x**2+p.y**2)/3); o.location=mixer(p*(.86+.2*g),i,t,.48,.96,.9,.45)+Vector((0,0,h*(1-.5*g)+6*(1-a))) if a>0 else AWAY; o.scale=(s_,s_*.85,s_*.72); paint(o,mx(mx('#f0968a','#d9a78c',b*.6),'#a5622e' if i%3 else '#7a3f1a',g))
        for i,(o,p,s_) in enumerate(K): o.location=mixer(p,i,t,.48,.96,.9,.4); o.scale=(s_,s_,s_*.7)
        stirrer(sp,t,.46,.93,1.1,1.8)
    return step
def porkpan(c1='#a5622e',c2='#7a3f1a',n=95): return [(ob(ico(i%8,.34,1.25,4,.28),c1 if i%3 else c2,rot=(i,i*.5,i*.7),bump=.4,sss=.3,coat=.7),p,U(.22,.34),i) for i,p in enumerate(spread(n,1.75,3,.34))],[(ob(bx(.62,.17,.17,.05),'#4fa035',rot=(0,0,i),coat=.6) if i%3 else chil(.6,.07,stem=False),p) for i,p in enumerate(spread(26,1.7,5,.55))]
@scene(62)
def kp4():       # ราดซอส
    F,S=wokset(); P,V=porkpan(); po=Pour('#3a1608',(0,0,.7),1,.11); sp=spatula()
    def step(t):
        F(t); S(t,.5); po(t,.03,.34); g=seg(t,.12,.8)
        for o,p,s_,i in P: o.location=mixer(p,i,t,.36,.96,.9,.4)+Vector((0,0,.22*(1-(p.x**2+p.y**2)/3.2))); o.scale=(s_,s_*.85,s_*.72); paint(o,mx('#b87a48' if i%3 else '#95552a','#6e2f10' if i%3 else '#4e1e0a',g))
        for i,(o,p) in enumerate(V): o.location=mixer(p,i,t,.36,.96,.9,.5)
        stirrer(sp,t,.36,.92,1.1,1.8)
    return step
@scene(66)
def kp5():       # ปิดไฟ ใบกะเพราลงคลุก
    F,S=wokset(); P,V=porkpan('#7a3614','#54230c'); L=[(lf(1.0,0,i%8),lf(.85,1,i%8),p) for i,p in enumerate(spread(34,1.55,7,.75))]; sp=spatula()
    def step(t):
        F(t,1-seg(t,.03,.12)); S(t,.4); g=seg(t,.52,.9)
        for o,p,s_,i in P: o.location=mixer(p,i,t,.5,.96,.7,.3)+Vector((0,0,.22*(1-(p.x**2+p.y**2)/3.2))); o.scale=(s_,s_*.85,s_*.72)
        for i,(o,p) in enumerate(V): o.location=mixer(p,i,t,.5,.96,.7,.4)
        for i,(a,b,p) in enumerate(L): q=mixer(p,i,t,.5,.96,.7,.5)+Vector((0,0,.35*(1-g)*(i%4)/3)); fall(a,t,.14+i*.008,q,6,.1,2); k=ease((g-((i*.618)%1)*.6)/.25); a.scale=(1.0*(1-k)+.0001,)*3; b.location=q if k>0 else AWAY; b.scale=(.85*k+.0001,)*3
        stirrer(sp,t,.5,.92,1.1,1.5)
    return step
@scene(66)
def kp6():       # ไข่ดาวขอบกรอบ ตักน้ำมันราด
    F,S=wokset(50); w=Liquid(2.66,.3,'#eab63c',90,bs=.6); N=120; Q=26; r=random.Random(5); xy=[(0,0)]+[(i/Q,a/N*tau) for i in range(1,Q+1) for a in range(N)]; RR=lambda a:1+.07*math.sin(3*a+1)+.05*math.sin(5*a+2)+.02*math.sin(17*a); f=[(0,1+a,1+(a+1)%N) for a in range(N)]+[(1+i*N+a,1+(i+1)*N+a,1+(i+1)*N+(a+1)%N,1+i*N+(a+1)%N) for i in range(Q-1) for a in range(N)]
    v=[(0,0,.12)]+[(RR(a)*q*math.cos(a),RR(a)*q*math.sin(a),.1*(1-q**4)+(.13*max(0,(q-.72)/.28)*(.6+noise.noise(Vector((math.cos(a)*6,math.sin(a)*6,q*7))))*math.sin(min(1,(q-.72)/.28)*math.pi*.8) if q>.72 else 0)) for q,a in xy[1:]]
    m0=mat([(.3,'#fffdf4'),(.76,'#fff6e0'),(.88,'#eeb75c'),(.97,'#b9651a')],.28,.45,.5,5,radial=.22); eg=add(mesh(v,f),m0); raw=ob(ico(2,.1,1.5,5),'#fbf6e4',rough=.1,coat=1.,sss=.4); yk=ob(ico(1,.02,1,5),'#ff9a10',rough=.1,coat=1.,sss=.5); sp=spoon(4.,1.5); st=tb([(0,0,0),(0,0,-.5),(0,0,-1)],[.11,.08,.1],'#f0c552',rough=.05,coat=1.); B=[(ob(ico(1,0,1,2),'#ffe39a',rough=.05,coat=1.,var=.02),r.uniform(0,tau),r.random(),r.uniform(.07,.15)) for _ in range(90)]
    def step(t):
        F(t); S(t,.35); a=ease((t-.02)/.09); g=seg(t,.12,.36); w(t,.2+.3*a,amp=.03); z=.33+5.5*(1-a); s_=1.62*(.5+.5*ease((t-.09)/.1)); raw.location=(0,0,z); raw.scale=(s_*.95*(1-g)+.001,s_*.9*(1-g)+.001,.14*(1-g)+.001); eg.location=(0,0,.31) if g>0 else AWAY; eg.scale=(s_*(.93+.07*g),)*2+(1.35*g+.01,); yk.location=(.05,.05,z+.16+.05*g); yk.scale=(.55,.55,.38); paint(yk,mx('#ff9a10','#ffb648',seg(t,.5,.95)))
        for o,q,p,s2 in B: u=(t*8+p)%1; o.location=(1.66*RR(q)*math.cos(q),1.66*RR(q)*math.sin(q),.34); o.scale=(s2*math.sin(u*math.pi)*(t>.11),)*3
        k=ease((t-.38)/.08)*(1-ease((t-.93)/.06)); c=((t-.44)*4)%1 if .44<t<.94 else 0; d=ease(cl((c-.25)/.25))*(1-ease(cl((c-.85)/.15))); sp.location=Vector((1.75,-.75,.42)).lerp(Vector((.75,-.05,1.9)),d)+Vector((2.5,-1,4))*(1-k) if k>0 else AWAY; sp.rotation_euler=(0,-.25-.75*ease(cl((c-.5)/.12))*d,-.35); f1=cl((c-.55)/.08); f2=cl((c-.82)/.06); st.location=(.2,.05,1.75-1.1*f2) if f1>0 and f2<1 and k>.9 else AWAY; st.scale=(1,1,max(.01,1.1*(f1-f2)))
    return step
# ── ต้มจืดเต้าหู้หมูสับ ──
BROTH='#efdfae'
def soupset(nb,sc=None):
    """น้ำซุปใส: เห็นของที่จมอยู่และก้นหม้อราง ๆ (ต่างจากแกงกะทิที่ทึบ)"""
    F=stove(); lights(0); view(0,47,18.5,(0,.1,1.05),25.5); pot(2.5,1.75); w=Liquid(2.4,1.3,BROTH,nb,trans=.58,bs=.8); S=Steam(1.7,1.5,14); vessel([(0,2.42),(2,2.42)]); return F,w,S
def napa(s=1.):
    """ผักกาดขาวหั่นท่อน: ก้านขาวหนาเรียวเข้าใบ + ใบเขียวอ่อนหยัก (รากเป็น mesh เพื่อให้ contain() ดันได้)"""
    n=16
    def sheet(hw,dz,c,th,x0=-.55,L=1.15):
        v=[]
        for i in range(n+1):
            for j in range(n+1): x=i/n; y=(j/n*2-1); w=hw(x); v.append((x0+x*L,y*w,.16*y*y*(w/.5)+.05*math.sin(x*6+1)+.07*x*x*math.sin(y*8+x*5)*(w>.3)+dz))
        o=ob(mesh(v,[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)]),c,sss=.4,rough=.5,var=.12); o.modifiers.new('t','SOLIDIFY').thickness=th; return o
    o=sheet(lambda x:.30+.30*math.sin(min(1,x*1.15)*math.pi*.62)+.03*math.sin(x*23),0,'#b7cf7e',.03); q=sheet(lambda x:.36*(1-x)**.8+.03,.05,'#f4f3e0',.09); q.parent=o; o.scale=(s,s,s); return o
def eggtofu(R=.43,h=.3): return ob(lt(('etf',R,h),[(0,h),(R-.05,h),(R,h-.05),(R,.05),(R-.05,0),(0,0)],48),'#f6e8bd',sss=.5,rough=.5,scale=6,var=.05)
def porkball(i,s=.46): return ob(ico(i%8,.16,1.5,4,.14),'#f0968a',rot=(i,i*.7,i*1.3),sc=(s,s*.95,s*.88),bump=.45,sss=.35)
def onionring(): return ob(lt('oring',[(.62,0),(1,0),(1,.9),(.62,.9),(.62,0)],24),RN.choice(('#4f9f35','#79bb4c','#3f8a2c')),rot=(U(-.5,.5),U(-.5,.5),U(0,6)),sc=.12)
@scene(62)
def tj1():       # โขลกกระเทียมกับพริกไทย
    pe=morset(); A=[(garlic(.4),p) for p in spread(7,.8,4,.62)]+[(ob(ico(i%8,.12,2,2),('#4a3b30','#6b5644','#d9c9a6')[i%3],sc=.085),p) for i,p in enumerate(spread(46,1.05,7,.6))]; K=crumbs(150,('#fff3d6','#f3e6c0','#5a4738','#fff3d6','#cdbb95'))
    def step(t):
        u=pound(pe,t,.26,.94,7); g=cl((u-.7)/6) if t>.26 else 0; s_=thud(u) if t<.94 else 0
        for i,(o,p) in enumerate(A): fall(o,t,.005+i*.003,p+Vector((0,0,s_*.8)),6,.08); k=1-ease((g*1.25-((i*.618)%1)*.85)/.15); q=(o.get('s0') or tuple(o.scale)); o['s0']=q; o.scale=[x*max(k,.001) for x in q]
        crumbon(K,t,g,s_)
    return step
@scene(70)
def tj2():       # คลุกกับหมูสับ แล้วปั้นเป็นก้อน
    table(); board(12,10); lights(0); view(0,50,17.5,(0,.1,.9),24.5); bowl_('#f4efe4',2.55); vessel([(.32,1.3),(.5,1.9),(.77,2.17),(1.58,2.55)]); sp=spoon(3.6,1.3)
    P=[(ob(ico(i%8,.3,1.25,3,.24),'#f0968a',rot=(i,i*.5,i*.7),bump=.4,sss=.35),p,U(.24,.34),i) for i,p in enumerate(spread(112,1.45,3,.6))]; K=[(ob(ico(i%8,.3,1.4,2),('#fff3d6','#5a4738','#f3e6c0')[i%3]),p,U(.05,.09)) for i,p in enumerate(spread(80,1.35,5,1.1))]
    B=[(porkball(i,.56),p) for i,p in enumerate(spread(8,1.4,2,.86))]
    def step(t):
        g=seg(t,.24,.56); b=seg(t,.62,.84)
        for o,p,s_,i in P:
            h=.55*(1-(p.x**2+p.y**2)/2.4); q=mixer(p,i,t,.24,.6,1.1,.15)+Vector((0,0,h)); c=B[i%8][1]; o.location=q.lerp(c+(q-c)*.12,b); k=s_*(1-.9*seg(t,.74,.88)); o.scale=(k,k*.9,k*.8); paint(o,mx('#f0968a','#e79d8c',g))
        for i,(o,p,s_) in enumerate(K): fall(o,t,.03+i*.0014,p+Vector((0,0,.12)),5,.09); k=s_*(1-seg(t,.4,.6)*.55)*(1-b); o.scale=(k+.0001,)*3; o.location=o.location if t<.24 else mixer(p,i,t,.24,.6,1.1,.15)+Vector((0,0,.12-.1*g))
        for i,(o,p) in enumerate(B): k=.56*ease((t-.68)/.16); o.scale=(k+.0001,k*.95+.0001,k*.88+.0001); o.location=p; paint(o,'#e79d8c')
        stirrer(sp,t,.22,.6,.9,2.,1.1)
    return step
@scene(68)
def tj3():       # น้ำซุปเดือด ใส่หมูก้อน สุกแล้วลอย
    F,w,S=soupset(80); A=[(porkball(i),p) for i,p in enumerate(spread(9,1.75,3,1.4))]
    def step(t):
        F(t); w(t,1.); S(t,.55)
        for i,(o,p) in enumerate(A): g=seg(t,.3+i*.022,.62+i*.022); fall(o,t,.06+i*.028,turn(p,24*t)+Zb(t,i,.08)+Vector((0,0,-.22+.26*g)),6,.085,2,(i,i*.7+.3*math.sin(t*tau+i),i*1.3)); paint(o,mx('#f0968a','#c9ad92',g))
    return step
@scene(70)
def tj4():       # ผักกาดขาว แล้วเต้าหู้ไข่
    F,w,S=soupset(60); q=spread(27,1.9,3,1.4); A=[(porkball(i),q[(i*3)%27]) for i in range(9)]; [paint(o,'#c9ad92') for o,_ in A]; N=[(napa(.95),q[(i*3+1)%27],i) for i in range(9)]; Tf=[(eggtofu(),q[(i*3+2)%27]) for i in range(9)]
    def step(t):
        F(t); w(t,.7); S(t,.5)
        for i,(o,p) in enumerate(A): o.location=turn(p,20*t)+Zb(t,i,.06)
        for i,(o,p,_) in enumerate(N): fall(o,t,.05+i*.026,turn(p,20*t)+Zb(t,i+9,.06)+Vector((0,0,.1)),6,.09,2,(.15*math.sin(i*2),.15*math.cos(i*3),i*2.4)); 
        for i,(o,p) in enumerate(Tf): fall(o,t,.42+i*.026,turn(p,20*t)+Zb(t,i+18,.05)+Vector((0,0,.12)),5,.1,1,(.16*math.sin(i*2.1),.16*math.cos(i*1.7),i))
    return step
@scene(66)
def tj5():       # ซีอิ๊วขาว ปิดไฟ โรยต้นหอม
    F,w,S=soupset(50); q=spread(27,1.9,3,1.4); A=[(porkball(i),q[(i*3)%27]) for i in range(9)]; [paint(o,'#c9ad92') for o,_ in A]
    for i in range(9): o=napa(.95); o.rotation_euler=(.15*math.sin(i*2),.15*math.cos(i*3),i*2.4); A.append((o,q[(i*3+1)%27]+Vector((0,0,.1)))); o=eggtofu(); o.rotation_euler=(.16*math.sin(i*2.1),.16*math.cos(i*1.7),i); A.append((o,q[(i*3+2)%27]+Vector((0,0,.12))))
    TF=[q[(i*3+2)%27] for i in range(9)]
    po=Pour('#5a3214',(-.1,-.5,1.35),1,.06,s_=.5); G=[(onionring(),Vector((p.x,p.y,1.9 if any((p-T_).xy.length<.5 for T_ in TF) else 1.5))) for p in spread(60,1.8,9)]
    def step(t):
        k=po(t,.03,.27); f=1-seg(t,.4,.48); F(t,f); w(t,.1+.5*f,mx(BROTH,'#e2c07a',k)); S(t,.5)
        for i,(o,p) in enumerate(A): o.location=turn(p,14*t)+Zb(t,i,.05*(.4+.6*f))
        for i,(o,p) in enumerate(G): fall(o,t,.5+i*.0052,turn(p,14*t)+Zb(t,i,.03,1),6,.1,2)
    return step
go()
