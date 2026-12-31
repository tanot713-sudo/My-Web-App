"""แอนิเมชันบท "การจับมีดและท่าหั่น"
ใช้: python anim_knife.py <out> <pinch|claw|rock|julienne|brunoise|dice|chiffonade> <spp> <ขนาด px> <เฟรม เช่น 0 หรือ 0:72:1>"""
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'anim_kit.py')).read())
PINCH=[-2.123,-0.028,2.477,51.3,-30.4,-94.9,5.0,46,36,10.0,59.2,84.7,57.3,-4.1,82.8,73.0,41.7,-1.6,88.0,66.6,38.4,-1.9,13.4,-2.3,-26.5,-12.1,-5.0,4.5]   # PY=.6 TX=.95 WA=1.3 python grip_fit.py 0 แล้วคลายนิ้วชี้ให้ไม่ทะลุใบ
ARM=(-.81,.2,.55)
CLAW=[-0.269, 3.458, 2.649, 142.0, -101.3, 127.5, 19.4, 88.5, 46.7, -12.0, 15.8, 95.9, 51.6, -4.2, 10.1, 89.3, 49.2, 5.3, 8.4, 68.9, 41.9, 3.3, 13.7, 21.8, -18.2, -30.0, -5.0, -6.8]
FIST=PINCH[:6]+[48,84,52,1]+PINCH[10:]; FIST[0]-=1.15
OPEN=PINCH[:]
for _i in range(4): OPEN[6+_i*4]*=.55; OPEN[7+_i*4]*=.5; OPEN[8+_i*4]*=.5
OPEN[24]=-8; OPEN[25]=2
mixv=lambda a,b,u:[lerp(p,q,u) for p,q in zip(a,b)]
def box(x,y,z,r=.03,seg=2):
    k=('box',x,y,z,r)
    if k in C: return C[k]
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1)
    for v in b.verts: v.co=Vector((v.co.x*x,v.co.y*y,v.co.z*z))
    bmesh.ops.bevel(b,geom=b.edges[:],offset=r,segments=seg,affect='EDGES',profile=.6); me=bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); C[k]=me; return me
CAR=lambda:mat([(.3,'#ee6f14'),(.55,'#ff8a24'),(.8,'#ffa94a')],.32,.3,.4,2.2)
def rock(t,up=13,piv=4.7):
    """มีดโยกรอบปลาย: t=.5 คมลงสุด"""
    u=.5+.5*math.cos(t*tau); return T(piv,0,0)@Ry(up*u)@T(-piv,0,0)   # Ry บวก = ด้ามยกขึ้น
def fall(age,dn,far): return ease((age-dn)/(far))
def cutting(food,step_food,N,camera,X=2.25,lh=True,lift=0):
    """ฉากหั่นวนลูป 1 จังหวะ: ผักเลื่อนเข้าหามีดตอนมีดยก ชิ้นที่หั่นแล้วล้มไปทาง -y"""
    table(); board(13,11).location.y=-1; K=knife(); h=Hand(); h.arm=ARM; l=Hand('left') if lh else None; lights(75); cam(*camera)
    def step(t):
        M=rock(t); K.matrix_world=M; h.fit(M,PINCH)
        if l: b=math.sin(max(0,math.sin((t-.62)*tau))*math.pi/2); v=CLAW[:]; v[1]+=.05+.09*b; [v.__setitem__(6+i*4,v[6+i*4]+3*b) for i in range(4)]; l.fit(T(X,.05,lift),v)
        step_food(t)
    run(step,N)
push=lambda t:ease((t-.68)/.3)
if SC=='pinch':
    table(); board(13,9); K=knife(); h=Hand(); h.arm=ARM; lights(180); cam((.6,15,9),(-.5,0,1.45),21)
    def step(t):
        if t<.22: w=math.sin(t/.22*tau*1.5)*math.sin(t/.22*math.pi); M=T(0,0,.9)@T(-2.6,0,.8)@Ry(8*w)@Rx(7*w)@T(2.6,0,-.8); v=FIST
        elif t<.46: a=seg(t,.22,.3); b=seg(t,.27,.4); c=seg(t,.38,.46); M=T(0,0,.9); o=OPEN[:]; o[0]=lerp(FIST[0],PINCH[0],b); v=mixv(mixv(FIST,o,a),PINCH,c)
        else:
            u=seg(t,.52,.9); M=T(0,0,.9)@T(-.2,0,.8)@Ry(0)@T(.2,0,-.8)@T(0,0,.28*math.sin(u*math.pi*2)*math.sin(u*math.pi)); v=PINCH
        K.matrix_world=M; h.fit(M,v)
    run(step,96)
if SC=='claw':
    X=2.25; D=.3; Rr=.52; sk=mat([(.3,'#2f7a22'),(.5,'#4c9a34'),(.75,'#86c25a')],.28,.15,.45,3); fl=mat([(.3,'#e9f3bf'),(.6,'#dcebaa'),(.86,'#bfdc84')],.25,.4,.4,2.4)
    o=add(lathe([(0,0),(Rr-.03,0),(Rr,.02),(Rr,8)],56),sk); o.rotation_euler=(-math.pi/2,0,0); cap=add(lathe([(0,.0),(.2,.003),(Rr-.035,0)],56),fl); cap.rotation_euler=(math.pi/2,0,0)
    sl=[]
    for i in range(13):
        a=add(lathe([(Rr-.03,-D+.02),(Rr,-D+.045),(Rr,-.02),(Rr-.03,-.0)],56),sk); b=add(lathe([(0,0),(Rr-.03,0)],56),fl); c=add(lathe([(0,-D+.02),(Rr-.03,-D+.02)],56),fl)
        for s in range(8): q=s*tau/8+i; e=add(ico(2,.05,1),mat([(.3,'#fdf6cf'),(.7,'#f3e6a8')],.3,.3,.3,3),(math.cos(q)*.24,math.sin(q)*.24,.005),(0,0,q),(.075,.03,.012)); e.parent=b
        g=empty(); [setattr(z,'parent',g) for z in(a,b,c)]; sl.append(g)
    def food(t):
        p=push(t); o.location=(X,D*(1-p) if t>=.5 else 0,Rr); cap.location=(X,o.location.y-.004,Rr)
        for i,g in enumerate(sl):   # อายุชิ้น (จังหวะ): i=0 คือชิ้นที่กำลังจะหั่น
            age=i-1+t
            if i==0: g.matrix_world=T(0,99,0) if t>.0 and False else T(X,(-p*D+D) if t>=.68 else 99,Rr)@Rx(90); continue
            f=fall(age,.5,.34); y0=-.0 ; adv=-(max(0,i-1+(ease((t-.5)/.34) if True else 0)))*.62
            th=90-lerp(0,66,f) if i==1 else 24; y=lerp(0,-.75,f) if i==1 else -.75+adv+.62*0
            if i>1: y=-.75-(i-2)*.62-.62*ease((t-.5)/.34)
            r=random.Random(3); g.matrix_world=T(X,y,0)@T(0,0,lerp(Rr,.33,f if i==1 else 1))@Rx(th)
    cutting(None,food,40,((14.5,7.5,10.5),(1.35,.0,1.0),24))
if SC=='rock':
    table(); board(13,11); K=knife(); h=Hand(); h.arm=ARM; lights(150); cam((3.5,14,10.5),(1.5,0,.8),28); r=random.Random(2)
    g1=[mat([(.3,'#2f7d25'),(.6,'#57a839'),(.8,'#9bd267')],.35,.25,.3,3),mat([(.3,'#dff0b6'),(.7,'#f6fbe2')],.3,.4,.3,3),mat([(.3,'#4f9c33'),(.7,'#86c654')],.35,.25,.3,3)]; B=[]
    for i in range(520):
        a=r.uniform(0,tau); q=math.sqrt(r.random()); x=2.35+math.cos(a)*q*1.95; y=math.sin(a)*q*1.35; z=.05+.34*max(0,1-q)*r.random(); o=add(lathe([(.085,0),(.1,.0),(.1,.09),(.085,.09),(.085,0)],14),g1[(i*7)%3],(x,y,z)); o.scale=[r.uniform(.7,1.25)]*3; B.append((o,Vector((x,y,z)),Vector((r.uniform(-2,2),r.uniform(-2,2),r.uniform(0,6))),r.random()))
    def step(t):
        yaw=9*math.sin(t*tau); M=T(5,0,0)@Rz(yaw)@T(-5,0,0)@rock(t*2,15,4.9); K.matrix_world=M; h.fit(M,PINCH); s=(t*2)%1
        ins=(T(5,0,0)@Rz(yaw)@T(-5,0,0)).inverted()
        for o,p,e,k in B:
            q=ins@p; near=max(0,1-abs(q.y)/.34); j=math.sin(cl((s-.42)/.5)*math.pi)*near*(.1+.22*k) if s>.42 else 0; o.location=p+Vector((0,.0,j)); o.rotation_euler=e+Vector((j*4*(k-.5),0,j*3))
    run(step,56)
def conveyor(items,X,z0,D,drop,spread):
    """items(i,k) = ชิ้นที่ k ของจังหวะที่ i; ร่วงแล้วเลื่อนไปทาง -y"""
    def food(t):
        for (i,k,o,home,rest,rot) in items:
            if i==0: y=(D*(1-push(t))) if t>=.68 else 99; o.location=Vector((X,y,0))+home; o.rotation_euler=(0,0,0); continue
            f=ease((t-.5)/.36) if i==1 else 1; sh=0 if i==1 else (i-2)*drop+drop*ease((t-.5)/.4); p=lerp(Vector((X,0,0))+home,Vector((X,0,0))+rest,f)+Vector((0,-sh,.18*math.sin(f*math.pi) if i==1 else 0)); o.location=p; o.rotation_euler=[a*f for a in rot]
    return food
if SC=='julienne':   # แผ่นแครอตซ้อน 2 ชั้น ซอยเป็นก้านไม้ขีด
    X=2.4; D=.15; r=random.Random(5); it=[]; L=1.9; m=CAR()
    bk=[add(box(L,7,.15,.02),m,(X+dx,3.5,.08+j*.155)) for j,dx in((0,0),(1,.05))]
    for i in range(20):
        for k in range(2): o=add(box(L,.14,.145,.018),m); it.append((i,k,o,Vector((0 if k==0 else .05,-.075,.08+k*.155)),Vector((r.uniform(-.22,.22),-.42-r.uniform(0,.2),.08+(.13 if r.random()<.35 else 0))),(r.uniform(-.8,.8),0,r.uniform(-.3,.3))))
    cv=conveyor(it,X,0,D,.27,0)
    def food(t):
        cv(t)
        for j,b in enumerate(bk): b.location.y=3.5+(D*(1-push(t)) if t>=.5 else 0)
    cutting(None,food,40,((12.5,6.2,9.2),(1.9,-.35,.6),25),lift=-.62)
if SC=='brunoise':   # มัดก้านวางตามแนว y ตัดขวางเป็นลูกเต๋าจิ๋ว
    X=2.4; D=.17; r=random.Random(6); it=[]; m=CAR(); W=7; bk=[]
    for k in range(W*2): x=(k%W-(W-1)/2)*.175+(.05 if k>=W else 0); z=.085+(k//W)*.165; bk.append(add(box(.16,7,.16,.02),m,(X+x,3.5,z)))
    for i in range(14):
        for k in range(W*2): x=(k%W-(W-1)/2)*.175+(.05 if k>=W else 0); z=.085+(k//W)*.165; o=add(box(.16,.16,.16,.02),m); it.append((i,k,o,Vector((x,-.085,z)),Vector((x*1.5+r.uniform(-.16,.16),-.3-r.uniform(0,.55),.085+(.14 if r.random()<.3 else 0))),(r.choice((0,.4,-.5)),r.choice((0,.3)),r.uniform(-1.4,1.4))))
    cv=conveyor(it,X,0,D,.42,0)
    def food(t):
        cv(t)
        for b in bk: b.location.y=3.5+(D*(1-push(t)) if t>=.5 else 0)
    cutting(None,food,40,((12.5,6.2,9.2),(1.9,-.35,.6),25),lift=-.6)
if SC=='dice':   # เต๋า 5 / 13 / 20 มม. ตามสัดส่วนจริง ขยาย 2 เท่า
    table(); board(15,11); lights(0); cam((.3,-13,11),(.3,.15,.6),32); r=random.Random(8); m=CAR(); B=[]
    for g,(x0,s,n) in enumerate(((-2.75,.25,22),(-.35,.65,9),(2.55,1.0,5))):
        pos=[]
        for i in range(n):
            for tr in range(400):
                a=r.uniform(0,tau); q=math.sqrt(r.random())*(.35+s*1.25); p=(x0+q*math.cos(a),q*math.sin(a)*1.05); lay=0 if tr<300 else 1
                if all((p[0]-u)**2+(p[1]-w)**2>(s*1.32)**2 or lz!=lay for u,w,lz in pos): break
            pos.append((*p,lay)); o=add(box(s,s,s,s*.07),m); B.append((o,Vector((p[0],p[1],s/2+lay*s*1.02)),r.uniform(0,1.5),g*.13+i/n*.2+.02,r.uniform(-3,3)))
    def step(t):
        for o,p,rz,t0,sp in B:
            u=(t-t0)/.13; h_=0 if u>=1.7 else (7*(1-cl(u)**2) if u<1 else .45*math.sin((u-1)/.7*math.pi)*o.dimensions.z**.5); o.location=p+Vector((0,0,max(0,h_))) if u>0 else Vector((0,0,60)); k=1-cl(u); o.rotation_euler=(sp*k,sp*k*.6,rz+k*2)
    run(step,72)
if SC=='chiffonade':
    table(); board(13,11).location.y=-.5; K=knife(); h=Hand(); h.arm=ARM; l=Hand('left'); lights(75); cam((12.5,6.4,9.6),(1.7,.2,.6),27); X=2.3; TH=.075; Wd=3.0; Ln=4.4; Y0=-1.3; NS=9; CUTS=[Y0+.35+i*.34 for i in range(NS)]
    mt=[mat([(.25,'#1d7a22'),(.5,'#3faa2c'),(.8,'#7fd048')],.32,.25,.3,3,bump=.2),mat([(.25,'#2a8a28'),(.5,'#56b53a'),(.8,'#97da62')],.32,.25,.3,3,bump=.2)]; tmp=[]
    def width(y): u=cl((y-Y0)/Ln); return Wd*(math.sin(math.pi*(.06+.9*u)**.85)**.62)
    def sheet(ya,yb,p,loose,off,dy,layer,sd):
        """แถบใบช่วง y จาก ya ถึง yb ม้วนไปแล้ว p (0..1) loose = คลายตัว"""
        v=[];f=[];NU=110; NV=max(2,int((yb-ya)/.06)); r0=.05+loose*.32; th=TH*(1+loose*2.6)
        for j in range(NV+1):
            y=ya+(yb-ya)*j/NV; w=width(y); s0=lerp(-.02,1.0,p)*Wd; a0=(Wd-w)/2
            for i in range(NU+1):
                s=a0+w*i/NU; z=.03+layer*.04+.05*abs(math.sin((y-Y0)*5+abs(s-Wd/2)*2))*(1-p)+.10*((s-Wd/2)/Wd*2)**2*(1-p)
                if s<s0:
                    Rr=math.sqrt(th*s0/math.pi+r0*r0); L_=s0-s; q=math.sqrt(max(r0*r0,Rr*Rr-th*L_/math.pi)); a=tau/th*(Rr-q); q-=layer*TH*.45; x=s0-q*math.sin(a); z=Rr-q*math.cos(a)+.02
                else: x=s
                v.append((x-Wd*lerp(.5,.97,p)+off[0],y+dy,z+off[1]))
        U=NU+1; f=[(j*U+i,j*U+i+1,(j+1)*U+i+1,(j+1)*U+i) for j in range(NV) for i in range(NU)]; o=add(mesh(v,f),mt[layer],(X,0,0)); o.modifiers.new('t','SOLIDIFY').thickness=.018; tmp.append(o); return o
    def step(t):
        while tmp: o=tmp.pop(); m=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
        p=seg(t,.12,.38); drop=1-seg(t,0,.1); c=(t-.46)/.46*NS; n=int(cl(math.floor(c),0,NS)) if c>0 else 0; fr=c-math.floor(c) if 0<c<NS else 0.
        edge=[Y0]+CUTS
        for i in range(NS):
            done=c-(i+.5); lo=ease(done/1.6) if done>0 else 0; r=random.Random(i); dy=-lo*(.28+(NS-i)*.13)
            if done<=0: continue
            for q in(0,1): sheet(edge[i]+.01,edge[i+1]-.01,1,lo*(.55+.45*r.random()),(r.uniform(-.35,.35)*lo,0),dy,q,i)
        k=int(sum(1 for i in range(NS) if c>i+.5)); ya=edge[k]
        for q in(0,1): sheet(ya+.005,Y0+Ln,p,0,(0,drop*4*(q+1)),0,q,0)
        if c>-1:
            e=1-seg(t,.4,.46)+seg(t,.93,1.); cc=cl(c,0,NS-.001); i=int(cc); u=cc-i; y=lerp(CUTS[i-1] if i else CUTS[0],CUTS[i],ease(u/.35)); M=T(0,y,0)@T(-8*e,0,5*e)@rock(u,13)
        else: M=T(-30,0,0)
        K.matrix_world=M; h.fit(M,PINCH); e=0 if c>-1 and t<.93 else 1; e=(1-seg(t,.4,.46)+seg(t,.93,1.)) if c>-1 else 1; yy=y if c>-1 else 0; l.fit(T(X,yy+.1+9*e,-.42+3*e) if e<1 else T(0,60,0),CLAW)
    run(step,120)
