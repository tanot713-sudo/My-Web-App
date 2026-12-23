"""ภาพอาหารแนวอนิเมะระบายสี (ไม่มีเส้นขอบ) เป็นชิ้นแยก สำหรับฉากเล่นแบบเรียลไทม์
ใช้: python paint.py <out> <sheet|egg|pan|mortar|stove|board|plate> [spp]"""
import os
import bpy, math, random, sys, os, bmesh
from mathutils import Vector, noise
OUT,WHAT=sys.argv[1],sys.argv[2]; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 48
tau=math.tau; EL=math.radians(60); SY=math.sin(EL)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def rgb(h): return (*[(v/12.92 if v<=.04045 else((v+.055)/1.055)**2.4) for v in [int(h[i:i+2],16)/255 for i in(1,3,5)]],1)
C={}
def mat(cols,rough=.35,sss=.0,coat=0.,scale=3.,metal=0.,trans=0.,bump=.0,sssc=None,radial=None,wood=False,spec=.5):
    """cols = [(ตำแหน่ง, สี)...] ไล่ตาม noise หรือระยะจากกลาง (radial)"""
    k=repr((cols,rough,sss,coat,scale,metal,trans,bump,radial,wood,spec))
    if k in C: return C[k]
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; I=b.inputs
    I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.12; I['Specular IOR Level'].default_value=spec
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.5,.2,.1); I['Subsurface Scale'].default_value=.12
    if trans: I['Transmission Weight'].default_value=trans; I['IOR'].default_value=1.2
    tc=n.new('ShaderNodeTexCoord'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=5; src=tc.outputs['Object']
    if wood:
        mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,5,5); l.new(src,mp.inputs[0]); src=mp.outputs[0]
    oi=n.new('ShaderNodeObjectInfo'); ad=n.new('ShaderNodeVectorMath'); ad.operation='ADD'; l.new(src,ad.inputs[0]); l.new(oi.outputs['Random'],ad.inputs[1]); l.new(ad.outputs[0],nz.inputs['Vector'])
    f=nz.outputs[0]
    if radial:
        ln=n.new('ShaderNodeVectorMath'); ln.operation='LENGTH'; mu=n.new('ShaderNodeVectorMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=(1,1,0); l.new(tc.outputs['Object'],mu.inputs[0]); l.new(mu.outputs[0],ln.inputs[0]); x=n.new('ShaderNodeMath'); x.operation='MULTIPLY_ADD'; x.inputs[1].default_value=radial; l.new(nz.outputs[0],x.inputs[0]); l.new(ln.outputs['Value'],x.inputs[2]); y=n.new('ShaderNodeMath'); y.operation='SUBTRACT'; y.inputs[1].default_value=radial*.5; l.new(x.outputs[0],y.inputs[0]); f=y.outputs[0]
    rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements
    while len(e)<len(cols): e.new(.5)
    for q,(p,c) in zip(e,sorted(cols)): q.position=p; q.color=rgb(c)
    l.new(f,rp.inputs[0]); l.new(rp.outputs[0],I['Base Color'])
    if bump: bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],I['Normal'])
    C[k]=m; return m
def add(me,m,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1)):
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=sc
    if not me.materials: me.materials.append(m)
    o.material_slots[0].link='OBJECT'; o.material_slots[0].material=m; return o
def mesh(v,f): me=bpy.data.meshes.new('x'); me.from_pydata(v,[],f); me.update(); return me
def ico(seed,amp,fr,sub=4,lump=0):
    k=('i',seed,amp,fr,sub,lump)
    if k in C: return C[k]
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1); s=Vector((seed*7.31,seed*1.7,0))
    for v in b.verts:
        p=v.co.copy(); d=amp*noise.noise(p*fr+s)+amp*.45*noise.noise(p*fr*2.7+s)
        if lump: d+=lump*(.5-noise.cell(p*1.0+s)*.0-noise.voronoi(p*1.7+s)[0][0])
        v.co*=1+d
    me=bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); C[k]=me; return me
def lathe(pr,seg=160):
    n=len(pr); v=[(r*math.cos(i/seg*tau),r*math.sin(i/seg*tau),z) for i in range(seg) for r,z in pr]
    return mesh(v,[(i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1) for i in range(seg) for j in range(n-1)])
def tube(P,R,m,S=16):
    v=[];f=[];n=len(P)
    for i,p in enumerate(P):
        d=(Vector(P[min(n-1,i+1)])-Vector(P[max(0,i-1)])).normalized(); u=d.cross(Vector((0,0,1))).normalized(); w=u.cross(d); v+=[tuple(Vector(p)+(u*math.cos(a/S*tau)+w*math.sin(a/S*tau))*R[i]) for a in range(S)]
    for i in range(n-1): f+=[(i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j) for j in range(S)]
    f+=[tuple(range(S))[::-1],tuple((n-1)*S+j for j in range(S))]; return add(mesh(v,f),m)
def leafm(seed,w,curl,fold,wave,crush=1.):
    v=[];f=[];N=30;M=14; r=random.Random(seed); ph=r.uniform(0,6)
    for i in range(N+1):
        t=i/N; hw=w*(math.sin(math.pi*t**.72)**.85)*(1+.05*math.sin(t*60)*(t<.95))+.003
        for j in range(M+1):
            s=j/M*2-1; vein=.022*abs(math.sin((t*9-abs(s)*2.2)*math.pi))*(1-abs(s))
            z=fold*abs(s)*hw+wave*math.sin(t*9+ph+s*2)*abs(s)-curl*(t-.4)**2+vein-(.03*math.exp(-(s*7)**2)); x=(t-.5)*crush
            v.append((x,s*hw*crush,z))
    f=[(i*(M+1)+j,(i+1)*(M+1)+j,(i+1)*(M+1)+j+1,i*(M+1)+j+1) for i in range(N) for j in range(M)]
    me=mesh(v,f); return me
def leaf(seed,x,y,z,s,state,a,tilt=.25):
    r=random.Random(seed); p=[(.30,.25,.12,.03,1),(.27,.7,.5,.07,.92),(.2,1.3,.9,.10,.8)][state]
    m=[mat([(.25,'#1d7a22'),(.5,'#3faa2c'),(.8,'#7fd048')],.32,.25,.25,4,bump=.25),mat([(.25,'#17591c'),(.5,'#2c7f24'),(.8,'#4f9f35')],.22,.2,.7,4,bump=.3),mat([(.25,'#0d150b'),(.55,'#1f2a14'),(.8,'#3d3a1c')],.4,.05,.2,5,bump=.5)][state]
    o=add(leafm(seed,*p[:4],p[4]),m,(x,y,z),(r.uniform(-tilt,tilt),r.uniform(-tilt,tilt),a),(s,s,s)); k=o.modifiers.new('t','SOLIDIFY'); k.thickness=.012; return o
CHF=lambda:mat([(.3,'#c40d0a'),(.7,'#f2301a')],.16,.3,.8,2)
def chili(x,y,z,a,L,R=.055,m=None,stem=True):
    P=[];Q=[]
    for i in range(18): t=i/17; b=a+.35*(t-.5); P.append((x+math.cos(b)*L*(t-.5),y+math.sin(b)*L*(t-.5),z+.04*math.sin(t*3.1))); Q.append(R*(1.05-t**2.2)*min(1,.55+t*4))
    tube(P,Q,m or CHF())
    if stem: d=Vector(P[0])-Vector(P[1]); d.normalize(); tube([Vector(P[0])-d*.01,Vector(P[0])+d*.05,Vector(P[0])+d*.17+Vector((0,0,.03))],[R*.75,R*.42,R*.3],mat([(.3,'#4f8a24'),(.7,'#7fb53a')],.45,.1,0,4))
def clove(seed,x,y,z,s,a): add(ico(seed,.1,.9),mat([(.3,'#fff6e2'),(.7,'#efdcb4')],.3,.5,.35,2.5),(x,y,z),(.2,.1,a),(s*1.05,s*.62,s*.58))
def suns(e=3.1,fill=.55,rim=1.6):
    for en,rx,ry,ang,col in ((e,-34,26,14,(1,.9,.76)),(rim,-62,-38,10,(.86,.9,1)),(.5,40,-20,60,(1,.86,.72))):
        d=bpy.data.lights.new('s','SUN'); d.energy=en; d.angle=math.radians(ang); d.color=col; o=bpy.data.objects.new('s',d); o.rotation_euler=(math.radians(rx),math.radians(ry),0); bpy.context.collection.objects.link(o)
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(1,.84,.68,1); b.inputs[1].default_value=fill
def shoot(name,W,H,px,tgt=(0,0,0),alpha=True):
    s=bpy.context.scene; cd=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(c); s.camera=c; t=Vector(tgt)
    c.location=t+Vector((0,-math.cos(EL)*40,math.sin(EL)*40)); c.rotation_euler=(math.pi/2-EL,0,0); cd.type='ORTHO'; cd.ortho_scale=max(W,H); cd.clip_end=200
    s.render.engine='CYCLES'; y=s.cycles; y.samples=SPP; y.use_denoising=True; y.max_bounces=5; y.use_adaptive_sampling=True; s.render.film_transparent=alpha; s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    s.render.resolution_x=int(W*px); s.render.resolution_y=int(H*px); s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.filepath=os.path.join(OUT,name+'.png'); bpy.ops.render.render(write_still=True); print('OK',name,flush=True)
PRAW=lambda:mat([(.3,'#e8746c'),(.52,'#f6a196'),(.72,'#ffd9cc')],.34,.5,.3,3.2,bump=.35)
PCK=lambda:mat([(.28,'#7d3d1a'),(.48,'#b9713a'),(.7,'#e2ab70')],.36,.35,.35,2.6,bump=.5)
PSA=lambda:mat([(.28,'#4a1a08'),(.5,'#8a3c12'),(.74,'#c8722c')],.16,.3,1.,2.6,bump=.45)
PBN=lambda:mat([(.3,'#120805'),(.55,'#2c140a'),(.75,'#54290f')],.4,0,.3,3,bump=.6)
GRW=lambda:mat([(.3,'#fffaf0'),(.7,'#f3e6c6')],.3,.5,.4,3); GGO=lambda:mat([(.3,'#c9791c'),(.5,'#f0b040'),(.72,'#ffdf8c')],.26,.45,.6,2.6,bump=.2); GBN=lambda:mat([(.3,'#1c0c05'),(.6,'#45200c'),(.8,'#6e3812')],.4,0,.3,3,bump=.3)
def bit(seed,x,y,z,s,m,flat=.72,amp=.34,rot=None): r=random.Random(seed); return add(ico(seed%8,amp,1.25,4,.28),m,(x,y,z),rot or (r.uniform(-.5,.5),r.uniform(-.5,.5),r.uniform(0,6)),(s,s*r.uniform(.72,.95),s*flat))
if WHAT=='sheet':
    CW=1.2; rows=13
    def pos(c,r): return ((c-3.5)*CW,((rows-1)/2-r)*CW/SY,0)
    for c in range(8):
        for r,m in enumerate((PRAW(),PCK(),PSA(),PBN())): bit(c,*pos(c,r),.45,m)
        for r,m in enumerate((GRW(),GGO(),GBN())): x,y,z=pos(c,4+r); add(ico(c,.22,1.1),m,(x,y,z),(c*.7,c*.4,c),(.42,.33,.26))
        x,y,z=pos(c,7); chili(x,y,z,c*.8,.8,.12,stem=False)
        x,y,z=pos(c,8); chili(x,y,z,c*.8,.76,.11,mat([(.3,'#2a0805'),(.7,'#6a1a10')],.4,0,.2,3),False)
        for s in range(3): x,y,z=pos(c,9+s); leaf(c+3,x,y,z,1.02,s,c*tau/8)
        x,y,z=pos(c,12); clove(c,x,y,z,.46,c*.9) if c<4 else chili(x-.03,y,z,c*.7,.86,.1)
    suns(); shoot('sheet',8*CW,rows*CW,128/CW)
if WHAT=='egg':
    for k in range(4):
        N=200;Q=60; r0=random.Random(5)
        def R(a): return 1+.07*math.sin(3*a+1)+.05*math.sin(5*a+2)+(.022*math.sin(17*a)+.016*math.sin(29*a+1))*(k>0)
        v=[(0,0,.1)];f=[]
        for i in range(1,Q+1):
            t=i/Q
            for j in range(N):
                a=j/N*tau; r=R(a)*t; p=Vector((r*math.cos(a),r*math.sin(a),0)); edge=max(0,(t-.72)/.28)
                z=.1*(1-t**4)+.035*noise.noise(p*3.2)*(k>0)+edge*(k>0)*(.05+.075*noise.noise(p*7+Vector((3,1,0)))+.05*noise.noise(p*15))*math.sin(min(1,edge*1.05)*math.pi*.8)
                v.append((p.x,p.y,max(.002,z)))
        f=[(0,1+j,1+(j+1)%N) for j in range(N)]+[(1+i*N+j,1+(i+1)*N+j,1+(i+1)*N+(j+1)%N,1+i*N+(j+1)%N) for i in range(Q-1) for j in range(N)]
        W=[mat([(.2,'#f6efd6'),(.9,'#efe3bd')],.12,.3,.8,2,trans=.55),mat([(.3,'#fffdf6'),(.86,'#fffaf0'),(.97,'#f3dfae')],.28,.5,.5,3,radial=.1),mat([(.3,'#fffdf4'),(.76,'#fff6e0'),(.86,'#eeb75c'),(.96,'#b9651a')],.28,.45,.5,5,radial=.22),mat([(.3,'#fff6e2'),(.58,'#f0c987'),(.7,'#8a4514'),(.84,'#241007')],.35,.2,.4,5,radial=.3)][k]
        ox=(k-1.5)*2.5; add(mesh(v,f),W,(ox,0,0)); add(ico(1,.02,1,5),mat([(.3,'#ff9408'),(.7,'#ffb21c')] if k<3 else [(.3,'#ef8e12'),(.7,'#f6ae35')],.1 if k<3 else .3,.55,1. if k<3 else .3,1),(ox+.03,.02,.1),(0,0,0),(.37,.37,.25))
    suns(); shoot('egg',10,2.5,230)
def pan():
    st=mat([(.3,'#17181c'),(.7,'#2b2c33')],.3,0,.35,2,metal=.75,bump=.05)
    add(lathe([(0,0),(1.5,.0),(2.1,.06),(2.45,.26),(2.72,.66),(2.80,.80),(2.86,.82),(2.88,.76),(2.6,.24),(2.25,-.06),(0,-.12)]),st)
    d=math.radians(-38); c,s=math.cos(d),math.sin(d); tube([(c*r,s*r,z) for r,z in ((2.7,.6),(3.0,.8),(3.35,.92))],[.13,.12,.12],mat([(.3,'#8f8f96'),(.7,'#c9c9cf')],.25,metal=1)); tube([(c*r,s*r,z) for r,z in ((3.3,.9),(3.4,.93),(3.9,1.05),(4.6,1.16),(4.95,1.2),(5.02,1.2))],[.13,.17,.16,.19,.17,.08],mat([(.3,'#5a2d14'),(.7,'#a8622f')],.35,0,.5,3,wood=True))
FR=13.6
if WHAT=='pan': pan(); suns(); shoot('pan',FR,FR,1500/FR)
if WHAT=='mortar':
    m=mat([(.3,'#5f5c5a'),(.5,'#8a8681'),(.7,'#aaa59e')],.62,0,.05,9,bump=.6); add(lathe([(0,.0),(.9,.03),(1.5,.28),(1.9,.8),(2.12,1.3),(2.3,1.42),(2.5,1.4),(2.58,1.28),(2.5,.7),(2.2,-.2),(1.9,-.5),(0,-.5)]),m); suns(); shoot('mortar',FR,FR,1500/FR)
if WHAT=='tools':
    w=mat([(.3,'#7a431f'),(.7,'#c98a4c')],.4,0,.4,3,wood=True); tube([(-2.6+x*.72,-.9+x*.42,.15+x*.42) for x in (0,.04,.2,.6,1.4,2.2,2.7,2.76)],[.12,.3,.4,.4,.33,.3,.32,.15],w,32)
    sm=mat([(.3,'#a9adb6'),(.7,'#e2e4ea')],.22,metal=1); v=[];N=16
    for i in range(N+1):
        for j in range(N+1): x=(i/N-.5);y=j/N; v.append((2.0+x*(1.0+.12*y)*1.05,-1.2+y*1.15,.1+.35*y*y*.6+.12*(x*2)**2))
    o=add(mesh(v,[(i*(N+1)+j,(i+1)*(N+1)+j,(i+1)*(N+1)+j+1,i*(N+1)+j+1) for i in range(N) for j in range(N)]),sm); o.modifiers.new('t','SOLIDIFY').thickness=.04
    tube([(2,-.1,.3),(2.1,.3,.55),(2.3,.9,.95)],[.09,.07,.07],sm); tube([(2.3,.9,.95),(2.32,.96,.98),(2.75,2.0,1.6),(2.8,2.1,1.66)],[.07,.13,.15,.08],w,24)
    suns(); shoot('tools',7,5,110,(0,.3,.3))
def bowl(x,y,s,c): add(lathe([(0,.05),(.5,.06),(.85,.3),(1.0,.62),(1.05,.64),(1.07,.6),(.9,.22),(.55,-.05),(0,-.05)]),mat([(.3,c),(.8,c)],.2,0,.7,2),(x,y,0),(0,0,0),(s,s,s))
def bg(stove):
    r=random.Random(4)
    for i in range(-8,9): add(ico(0,0,1,2),mat([(0,'#000000')])) if 0 else None
    # โต๊ะไม้แผ่นใหญ่จากภาพ woodtex.png (wood.py)
    b=bpy.data.meshes.new('table'); b.from_pydata([(-16,-12,-.55),(16,-12,-.55),(16,12,-.55),(-16,12,-.55)],[],[(0,1,2,3)]); u=b.uv_layers.new()
    for l,(p,q) in zip(u.data,((0,0),(2,0),(2,2),(0,2))): l.uv=(p,q)
    m=bpy.data.materials.new('table'); m.use_nodes=True; n=m.node_tree.nodes; k=m.node_tree.links; B=n['Principled BSDF']; B.inputs['Roughness'].default_value=.42; B.inputs['Coat Weight'].default_value=.12
    T=n.new('ShaderNodeTexImage'); T.image=bpy.data.images.load(os.path.abspath('woodtex.png')); G=n.new('ShaderNodeGamma'); G.inputs[1].default_value=1.45; Q=n.new('ShaderNodeHueSaturation'); Q.inputs['Saturation'].default_value=1.12; Q.inputs['Hue'].default_value=.508; k.new(T.outputs[0],G.inputs[0]); k.new(G.outputs[0],Q.inputs['Color']); k.new(Q.outputs[0],B.inputs['Base Color'])
    Z=n.new('ShaderNodeTexImage'); Z.image=bpy.data.images.load(os.path.abspath('woodh.png')); Z.image.colorspace_settings.name='Non-Color'; U=n.new('ShaderNodeBump'); U.inputs['Strength'].default_value=.35; U.inputs['Distance'].default_value=.05; k.new(Z.outputs[0],U.inputs['Height']); k.new(U.outputs[0],B.inputs['Normal'])
    o=bpy.data.objects.new('table',b); bpy.context.collection.objects.link(o); b.materials.append(m)
    if stove:
        dk=mat([(.3,'#121317'),(.7,'#1d1f25')],.22,0,.6,2,metal=.4); add(lathe([(0,-.42),(3.5,-.42),(3.62,-.46),(3.66,-.56)]),dk); add(lathe([(1.0,-.4),(1.05,-.3),(1.5,-.3),(1.55,-.4)]),mat([(.3,'#3a3c44'),(.7,'#5c5f69')],.35,metal=.9))
        for i in range(6): a=i*tau/6+.26; tube([(math.cos(a)*q,math.sin(a)*q,-.2) for q in (1.7,2.4,3.3,3.4)],[.09,.09,.09,.05],mat([(.3,'#0c0d10'),(.7,'#1b1c21')],.5,metal=.3))
    bowl(-1.75,5.1,1.05,'#f2ead9'); [chili(-1.75+r.uniform(-.55,.55),5.1+r.uniform(-.5,.5),.45+i*.022,r.uniform(0,6),.85,.075) for i in range(20)]
    bowl(1.55,5.5,.95,'#2c5a7c'); [clove(i,1.55+r.uniform(-.42,.42),5.5+r.uniform(-.4,.4),.42+i*.03,.25,r.uniform(0,6)) for i in range(9)]
    for i in range(34): a=r.uniform(0,6);q=math.sqrt(r.random()); leaf(i%8,-4.9+math.cos(a)*q*1.5,2.2+math.sin(a)*q*1.3,-.3+.7*(1-q),1.15,0,r.uniform(0,6),.6)
    bowl(5.0,2.9,1.2,'#e9dcc4'); [bit(i,5.0+math.cos(i*2.4)*math.sqrt(i/46)*.95,2.9+math.sin(i*2.4)*math.sqrt(i/46)*.9,.55+.35*(1-i/46),.2,PRAW()) for i in range(46)]
    for i,(x,y) in enumerate(((-5.2,-2.6),(-4.4,-3.4))): add(ico(20+i,.02,1,5),mat([(.3,'#d99a66'),(.7,'#eab98a')],.5,.3,0,8,bump=.1),(x,y,-.05),(.1,.2,i*1.3),(.72,.56,.55))
    chili(4.6,-2.4,-.42,.5,1.2,.1);chili(5.2,-3.0,-.42,2.1,1.1,.1);chili(-1.9,-5.6,-.42,.3,1.2,.1)
    for i,(x,y) in enumerate(((1.6,-5.4),(2.2,-5.9),(-2.6,-5.2),(3.9,-1.2),(-3.6,-4.9),(5.7,.3))): leaf(i+2,x,y,-.45,1.15,0,i*1.7)
    clove(3,4.0,-3.6,-.35,.34,1); clove(2,-1.2,-6.1,-.35,.34,2)
if WHAT in('stove','board'): bg(WHAT=='stove'); suns(2.3,.3,.9); shoot(WHAT,FR,FR,1500/FR,alpha=False)
if WHAT=='plate':
    add(lathe([(0,0),(1.75,0),(2.0,.07),(2.8,.3),(2.95,.36),(2.98,.31),(2.7,.14),(1.9,-.1),(0,-.1)]),mat([(.3,'#f4efe4'),(.7,'#fffaf0')],.18,.1,.8,3)); add(lathe([(2.72,.292),(2.80,.322)]),mat([(.3,'#28567d'),(.7,'#28567d')],.2,0,.6))
    r=random.Random(3)
    for i in range(1500):
        a=r.uniform(0,tau);q=math.sqrt(r.random()); z=.95*math.sqrt(max(0,1-q*q*.98)); add(ico(i%4,.04,1,2),mat([(.3,'#fffdf8'),(.7,'#fbf4e6')],.4,0,.15,2),(-.8+math.cos(a)*q*1.35,.6+math.sin(a)*q*1.35,.04+z),(r.uniform(-.6,.6),r.uniform(-.6,.6),r.uniform(0,6)),(.105,.04,.04))
    add(ico(1,0,1,4),mat([(.3,'#f6f0e2'),(.7,'#fff')] if 0 else [(.3,'#f3ecdc'),(.7,'#fbf6ea')],.5,0),(-.8,.6,0),(0,0,0),(1.33,1.33,.93))
    for i in range(330): a=r.uniform(0,tau);q=math.sqrt(r.random()); h=.62*(1-q**2.4); bit(i,.78+math.cos(a)*q*1.38,-.6+math.sin(a)*q*1.25,.08+h*r.uniform(.55,1),r.uniform(.12,.22),PSA())
    for i in range(16): a=i*2.4;q=math.sqrt((i+.5)/16)*1.15; leaf(i,.78+math.cos(a)*q,-.6+math.sin(a)*q*.92,.32+.5*(1-(q/1.25)**2),.72,1 if i%3 else 0,r.uniform(0,6),.45)
    for i in range(13): a=r.uniform(0,tau);q=math.sqrt(r.random())*1.2; chili(.78+math.cos(a)*q,-.6+math.sin(a)*q*.9,.36+.42*(1-(q/1.3)**2),r.uniform(0,6),.42,.06,stem=False)
    for i in range(14): a=r.uniform(0,tau);q=math.sqrt(r.random())*1.2; add(ico(i,.2,1),GGO(),(.78+math.cos(a)*q,-.6+math.sin(a)*q*.9,.34+.4*(1-(q/1.3)**2)),(i,i,i),(.1,.08,.07))
    suns(); shoot('plate',6.4,5.7,170,(0,0,.2))
def knife(loc,rot):
    st=mat([(.3,'#d3d8e0'),(.7,'#e9edf2')],.24,metal=.7); ed=mat([(.3,'#f7f9fc'),(.7,'#ffffff')],.2,metal=.5); w=mat([(.3,'#2e1a10'),(.7,'#5b3420')],.35,0,.5,3,wood=True); rv=mat([(.3,'#d8b46a'),(.7,'#f1d48f')],.25,metal=1)
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); L=4.3; N=40
    def prof(t): hi=.48-.62*max(0,(t-.62)/.38)**2.0; lo=-.48+.34*max(0,(t-.45)/.55)**2.1; return hi,min(lo,hi-.004)
    def sheet(a,b,z,m):
        v=[]
        for i in range(N+1):
            t=i/N; hi,lo=prof(t)
            for s in(a,b): v.append((-t*L,hi+(lo-hi)*s,z*(1-s)+.006))
            for s in(a,b): v.append((-t*L,hi+(lo-hi)*s,-z*(1-s)-.006))
        f=[]
        for i in range(N): k=i*4; f+=[(k,k+1,k+5,k+4),(k+2,k+6,k+7,k+3),(k,k+4,k+6,k+2),(k+1,k+3,k+7,k+5)]
        f+=[(0,2,3,1),(4*N,4*N+1,4*N+3,4*N+2)]; me=mesh(v,f); o=add(me,m); me.polygons.foreach_set('use_smooth',[False]*len(me.polygons)); return o
    P=[sheet(0,.86,.045,st),sheet(.86,1,.045,ed),tube([(0,.1,0),(.12,.1,0),(.34,.08,0)],[.3,.24,.2],st,24),tube([(.3,.08,0),(.36,.08,0),(.9,.02,0),(1.5,.03,0),(2.1,.0,0),(2.42,-.07,0),(2.5,-.08,0)],[.12,.22,.24,.21,.24,.27,.12],w,28)]
    P+=[add(ico(1,0,1,3),rv,(x,.03,.2),(0,0,0),(.07,.07,.05)) for x in(.75,1.35,1.95)]
    for o in P: o.parent=e
    e.location=loc; e.rotation_euler=rot
if WHAT=='knife': knife((.9,0,.1),(0,0,math.radians(12))); suns(); shoot('knife',7.6,3.4,150)
if WHAT=='knifeup': knife((0,-1.2,.6),(math.radians(90),0,math.radians(-84))); suns(); shoot('knifeup',2.2,7.2,130,(0,.0,.4))
if WHAT=='cutboard':
    b=bpy.data.meshes.new('p'); m=bmesh.new(); bmesh.ops.create_cube(m,size=1); m.to_mesh(b); m.free(); o=add(b,mat([(.3,'#c98f52'),(.5,'#dba968'),(.72,'#ecc58a')],.5,0,.08,2.2,wood=True,bump=.12),(0,0,-.2),(0,0,0),(8,4.9,.36))
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.transform_apply(scale=True); k=o.modifiers.new('b','BEVEL'); k.width=.16; k.segments=6
    c=add(lathe([(0,-1),(.3,-1),(.3,1),(0,1)],48),mat([(.3,'#5a3216'),(.7,'#5a3216')]),(3.4,1.85,-.2)); c.hide_render=True; q=o.modifiers.new('h','BOOLEAN'); q.object=c; q.operation='DIFFERENCE'; suns(); shoot('cutboard',8.6,5.0,140,(0,0,-.2))
if WHAT=='cuke':
    g=mat([(.3,'#1f5a26'),(.48,'#2f7a33'),(.62,'#4f9a42'),(.8,'#a9cf74')],.28,.12,.5,2.2,wood=True,bump=.12); N=40; P=[(-2.9+5.8*i/N,.07*math.sin(i/N*3),.0) for i in range(N+1)]; tube(P,[.56*min(1,(1-(abs(i/N-.5)*2)**7)**.5+.02) for i in range(N+1)],g,40); tube([(2.85,0,0),(3.1,.03,.05),(3.2,.05,.1)],[.12,.07,.06],mat([(.3,'#4a7a34'),(.7,'#6d9c4c')],.5)); suns(); shoot('cuke',6.8,1.6,170)
if WHAT=='pot':
    st=mat([(.3,'#cfd3db'),(.7,'#e2e5eb')],.22,metal=.8); add(lathe([(0,0),(2.2,0),(2.36,.12),(2.4,.5),(2.4,2.2),(2.52,2.26),(2.56,2.2),(2.5,2.1),(2.5,.1),(2.3,-.12),(0,-.12)]),st); add(lathe([(0,1.35),(2.39,1.35)]),mat([(.3,'#a9d3dc'),(.7,'#cfe9ec')],.05,0,1,1.2,trans=.35,bump=.3))
    for s in(-1,1): tube([(s*2.45,-.55,1.75),(s*2.85,-.5,1.85),(s*3.1,-.25,1.9),(s*3.1,.25,1.9),(s*2.85,.5,1.85),(s*2.45,.55,1.75)],[.12,.12,.13,.13,.12,.12],mat([(.3,'#22242a'),(.7,'#3b3e47')],.4),20)
    suns(); shoot('pot',7,6.4,140,(0,0,.9))
