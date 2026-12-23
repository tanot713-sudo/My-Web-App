"""ภาพอาหาร/กระทะแนวอนิเมะ (เซลเชด + เส้นหมึก) — ทุกรูปทรงสร้างด้วยโค้ด"""
import bpy, math, random, sys, os
from mathutils import Vector, noise, Matrix
OUT=sys.argv[1]; ONLY=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else None
RES=int(sys.argv[3]) if len(sys.argv)>3 else 720; SPP=int(sys.argv[4]) if len(sys.argv)>4 else 48
INK='#3a1712'; tau=math.tau
def rgb(h,k=1): 
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return (*[min(1,k*(v/12.92 if v<=.04045 else((v+.055)/1.055)**2.4)) for v in c],1)
MATS={}
def mat(c,gl=.5,shade=None,alpha=1):
    k=(c,gl,shade,alpha)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    o=n.new('ShaderNodeOutputMaterial'); d=n.new('ShaderNodeBsdfToon'); d.component='DIFFUSE'; d.inputs['Color'].default_value=rgb(c,.95); d.inputs['Size'].default_value=.62; d.inputs['Smooth'].default_value=.12
    e=n.new('ShaderNodeEmission'); e.inputs['Color'].default_value=rgb(shade or c); e.inputs['Strength'].default_value=.36
    a=n.new('ShaderNodeAddShader'); l.new(d.outputs[0],a.inputs[0]); l.new(e.outputs[0],a.inputs[1]); last=a
    if gl:
        g=n.new('ShaderNodeBsdfToon'); g.component='GLOSSY'; g.inputs['Color'].default_value=(gl,gl,gl*.92,1); g.inputs['Size'].default_value=.09; g.inputs['Smooth'].default_value=.05
        b=n.new('ShaderNodeAddShader'); l.new(last.outputs[0],b.inputs[0]); l.new(g.outputs[0],b.inputs[1]); last=b
    if alpha<1:
        t=n.new('ShaderNodeBsdfTransparent'); x=n.new('ShaderNodeMixShader'); x.inputs[0].default_value=alpha; l.new(t.outputs[0],x.inputs[1]); l.new(last.outputs[0],x.inputs[2]); last=x
    l.new(last.outputs[0],o.inputs[0]); MATS[k]=m; return m
def inkmat():
    if 'ink' in MATS: return MATS['ink']
    m=bpy.data.materials.new('ink'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear()
    o=n.new('ShaderNodeOutputMaterial'); e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=rgb(INK); t=n.new('ShaderNodeBsdfTransparent'); x=n.new('ShaderNodeMixShader')
    g=n.new('ShaderNodeNewGeometry'); p=n.new('ShaderNodeLightPath'); s=n.new('ShaderNodeMath'); s.operation='SUBTRACT'; s.inputs[0].default_value=1; l.new(g.outputs['Backfacing'],s.inputs[1]); u=n.new('ShaderNodeMath'); u.operation='MULTIPLY'; l.new(s.outputs[0],u.inputs[0]); l.new(p.outputs['Is Camera Ray'],u.inputs[1])
    l.new(u.outputs[0],x.inputs[0]); l.new(t.outputs[0],x.inputs[1]); l.new(e.outputs[0],x.inputs[2]); l.new(x.outputs[0],o.inputs[0]); MATS['ink']=m; return m
def obj(me,m,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1),ink=.02,sm=True):
    if not me.materials: me.materials.append(m); me.materials.append(inkmat()); 
    if sm: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.scale=sc
    if o.material_slots: o.material_slots[0].link='OBJECT'; o.material_slots[0].material=m
    if ink:
        k=o.modifiers.new('ink','SOLIDIFY'); k.thickness=ink/max(sc); k.offset=1; k.use_flip_normals=True; k.material_offset=1; k.use_rim=False
    return o
def mesh(v,f):
    me=bpy.data.meshes.new('x'); me.from_pydata(v,[],f); me.update(); return me
def lathe(prof,seg=96):
    v=[];f=[];n=len(prof)
    for i in range(seg):
        a=i/seg*tau; v+=[(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    for i in range(seg):
        for j in range(n-1): a=i*n+j;b=((i+1)%seg)*n+j; f.append((a,b,b+1,a+1))
    return mesh(v,f)
def blob(seed,amp=.25,fr=1.3,sub=3):
    k=('blob',seed,amp,fr,sub)
    if k in MATS: return MATS[k]
    import bmesh; b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1)
    for v in b.verts: v.co*=1+amp*noise.noise(v.co*fr+Vector((seed*7.1,0,0)))
    me=bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); MATS[k]=me; return me
def leafmesh(curl,seed):
    k=('leaf',curl,seed)
    if k in MATS: return MATS[k]
    v=[];f=[];N=14;M=8
    for i in range(N+1):
        t=i/N; w=.42*math.sin(math.pi*min(1,t**.8))**.8+.002
        for j in range(M+1):
            s=j/M*2-1; z=.16*abs(s)*w*2-curl*(t-.45)**2*1.6+.05*math.sin(t*16+seed)*abs(s)-(.035 if j==M//2 else 0)
            v.append((t*2-1,s*w,z))
    for i in range(N):
        for j in range(M): a=i*(M+1)+j; f.append((a,a+M+1,a+M+2,a+1))
    me=mesh(v,f); MATS[k]=me; return me
def leaf(x,y,z,s,c,curl=.6,rng=random):
    o=obj(leafmesh(curl,rng.randrange(5)),mat(c,.25),(x,y,z),(rng.uniform(-.35,.35),rng.uniform(-.35,.35),rng.uniform(0,tau)),(s,s,s),ink=0)
    k=o.modifiers.new('t','SOLIDIFY'); k.thickness=.02/s; k=o.modifiers.new('ink','SOLIDIFY'); k.thickness=.03/s; k.offset=1; k.use_flip_normals=True; k.material_offset=1; k.use_rim=False
def tube(pts,r0,m,ink=.026,taper=True):
    v=[];f=[];S=10;n=len(pts)
    for i,p in enumerate(pts):
        p=Vector(p); d=(Vector(pts[min(n-1,i+1)])-Vector(pts[max(0,i-1)])).normalized(); u=d.cross(Vector((0,0,1))).normalized(); w=u.cross(d); r=r0*(1-.75*(i/(n-1))**2 if taper else 1)*(.55 if i==0 else 1)
        v+=[tuple(p+(u*math.cos(a/S*tau)+w*math.sin(a/S*tau))*r) for a in range(S)]
    for i in range(n-1):
        for j in range(S): f.append((i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j))
    f+=[tuple(range(S))[::-1],tuple((n-1)*S+j for j in range(S))]; return obj(mesh(v,f),m,ink=ink)
def chili(x,y,z,c,rng,L=.3):
    a=rng.uniform(0,tau); b=rng.uniform(-.5,.5); P=[]
    for i in range(9): t=i/8; P.append((x+math.cos(a+b*t)*L*(t*2-1),y+math.sin(a+b*t)*L*(t*2-1),z+.05*math.sin(t*3)))
    tube(P,.07,mat(c,.6))
    if c=='#e8261c': tube([P[0],(2*P[0][0]-P[1][0],2*P[0][1]-P[1][1],P[0][2]+.05)],.022,mat('#5bbf3a',.2),.01)
def heap(R,H,n,size,cols,seed,cx=0,cy=0,z0=0,gl=.45,amp=.35,flat=.72):
    rng=random.Random(seed)
    for i in range(n):
        a=rng.uniform(0,tau); q=math.sqrt(rng.random()); h=H*(1-q**2.2); s=size*rng.uniform(.75,1.3); z=z0+h*(1-.5*rng.random()**3)+s*.3
        obj(blob(rng.randrange(7),amp),mat(rng.choice(cols),gl),(cx+math.cos(a)*q*R,cy+math.sin(a)*q*R,z),(rng.uniform(0,6),rng.uniform(0,6),rng.uniform(0,6)),(s,s*rng.uniform(.7,1),s*flat),ink=.022)
def egg(x,y,z,s,edge='#d98a28',raw=False):
    N=120;rings=26;v=[(0,0,.12)];f=[]
    def R(a): return 1+.09*math.sin(3*a+1)+.06*math.sin(7*a)+.035*math.sin(13*a+2)
    for i in range(1,rings+1):
        t=i/rings
        for j in range(N):
            a=j/N*tau; r=R(a)*t; zz=.12*(1-t**3)+.035*noise.noise(Vector((r*math.cos(a)*3,r*math.sin(a)*3,1)))+(.07*math.sin((t-.86)/.14*math.pi) if t>.86 else 0)+(.03*math.sin(a*19)*(t-.8)*5 if t>.8 else 0)
            v.append((r*math.cos(a),r*math.sin(a),zz))
    for j in range(N): f.append((0,1+j,1+(j+1)%N))
    for i in range(rings-1):
        for j in range(N): a=1+i*N+j;b=1+i*N+(j+1)%N; f.append((a,a+N,b+N,b))
    me=mesh(v,f); w=mat('#fffaf0',.8,'#e6dcf2') if not raw else mat('#f4efdc',1,'#cfd0c0',.72); o=obj(me,w,(x,y,z),(0,0,.4),(s,s,s),ink=0)
    me.materials.clear(); [me.materials.append(q) for q in (w,mat(edge,.6),inkmat())]; o.material_slots[0].link='DATA'
    for p in me.polygons:
        i=(p.index-N)//N+1 if p.index>=N else 0
        if i>=rings-3 - (3 if edge!='#d98a28' else 0): p.material_index=1
    k=o.modifiers.new('t','SOLIDIFY'); k.thickness=.05; k=o.modifiers.new('ink','SOLIDIFY'); k.thickness=.045/s;k.offset=1;k.use_flip_normals=True;k.material_offset=2;k.use_rim=False
    obj(blob(1,.03,1,4),mat('#ffa70f',1,'#ff7a00'),(x+.03*s,y,z+.1*s),(0,0,0),(.42*s,.42*s,.3*s),ink=.03)
def plate():
    obj(lathe([(0,0),(1.7,0),(1.95,.06),(2.75,.3),(2.86,.33),(2.88,.27),(2.6,.12),(1.9,-.1),(0,-.1)],128),mat('#fffdf7',.15,'#d3d0ea'),ink=.06)
    for r,w in ((2.62,.05),(2.48,.02)): obj(lathe([(r-w,.262-(2.62-r)*.29),(r,.275-(2.62-r)*.29),(r+w,.29-(2.62-r)*.29)],128),mat('#2f7fd0',0),ink=0)
def pan(heat,oil=None):
    obj(lathe([(0,0),(2.1,0),(2.35,.08),(2.75,.72),(2.84,.74),(2.86,.66),(2.45,-.05),(2.2,-.14),(0,-.14)],128),mat('#4a5070',.16,'#262a48'),ink=.07)
    d=math.radians(-32); c,s=math.cos(d),math.sin(d); tube([(c*2.8,s*2.8,.62),(c*3.2,s*3.2,.72),(c*3.5,s*3.5,.78)],.13,mat('#aeb6cc',.9),.03,False)
    P=[(c*r,s*r,.78+.07*(r-3.5)) for r in (3.45,3.6,4.1,4.6,4.75)]; tube(P,.21,mat('#e4452f',.6,'#a81e2a'),.055,False)
    if oil: obj(lathe([(0,.05),(oil*.97,.05),(oil,.02)],96),mat('#ffbe3a',1,'#e58a10',.62),ink=0)
    if heat:
        n=[0,30,36,42][heat]; L=[0,.3,.5,.78][heat]; rng=random.Random(3)
        co=('#ff6a14','#ffd23a') if heat==3 else ('#2f7dff','#a8e2ff')
        for i in range(n):
            a=(i+.5)/n*tau; l=L*rng.uniform(.75,1.15)
            for k,cc in ((1,co[0]),(.55,co[1])):
                h=l*k; w=.2*k**.6; pr=[]; v=[];f=[]
                for j in range(9): t=j/8; pr.append((w*(1-t)**.75*(1+.9*t*(1-t)),h*1.7*t))
                me=lathe(pr,14); m=MATS.get(cc)
                if not m:
                    m=bpy.data.materials.new('fl'); m.use_nodes=True; nn=m.node_tree.nodes; nn.clear(); e=nn.new('ShaderNodeEmission'); e.inputs[0].default_value=rgb(cc); e.inputs[1].default_value=1.0; o=nn.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0],o.inputs[0]); MATS[cc]=m
                r0=2.72+(.02 if k<1 else 0); obj(me,m,(math.cos(a)*r0,math.sin(a)*r0,-.25+(.12 if k<1 else 0)),(0,math.radians(58+rng.uniform(-6,6)),a+rng.uniform(-.06,.06)),ink=0 if k<1 else .03)
def mortar():
    obj(lathe([(0,.1),(1.2,.12),(1.75,.5),(2.05,1.1),(2.12,1.25),(2.5,1.27),(2.62,1.15),(2.55,.5),(2.1,-.35),(0,-.4)],128),mat('#8f8bab',.12,'#4f4a72'),ink=.07)
    m=mat('#d8914c',.3,'#96502c'); a=Vector((-.25,-.1,.55)); b=Vector((2.5,-1.5,2.1)); tube([a,a.lerp(b,.12),a.lerp(b,.3),a.lerp(b,.6),a.lerp(b,.9),b],.36,m,.06,False)
GR=['#37b04a','#52c653','#238a3c']; PK=['#b9602f','#cf7a3e','#96481f']; SA=['#8c3f18','#a65322','#6b2c10']; CH='#e8261c'
def garlics(cols,R,seed,n=34,z=.12): heap(R,.1,n,.12,cols,seed,z0=z,gl=.8,amp=.2,flat=.6)
def chilis(R,seed,n,z,c=CH,H=0):
    rng=random.Random(seed)
    for i in range(n): a=rng.uniform(0,tau);q=math.sqrt(rng.random()); chili(math.cos(a)*q*R,math.sin(a)*q*R,z+H*(1-q**2),c,rng)
def leaves(R,seed,n,z,cols,s,H,curl=.6):
    rng=random.Random(seed)
    for i in range(n): a=i*2.4+rng.uniform(-.3,.3);q=math.sqrt((i+.5)/n); leaf(math.cos(a)*q*R,math.sin(a)*q*R,z+H*(1-q**2),s*rng.uniform(.8,1.15),rng.choice(cols),curl,rng)
def kaprao_plate():
    plate(); heap(1.35,.75,900,.075,['#fffdf6','#f7f2e8'],3,-.75,.62,.05,.1,.1,.6)
    obj(blob(2,.1,1,4),mat('#f5f0e6',0),(-.75,.62,.05),(0,0,0),(1.25,1.25,.62),ink=0)
    heap(1.3,.55,260,.17,PK+SA[:2],5,.72,-.62,.08,.9); rng=random.Random(4)
    for i in range(12): a=rng.uniform(0,tau);q=math.sqrt(rng.random())*1.1; leaf(.72+math.cos(a)*q,-.62+math.sin(a)*q,.55+.35*(1-q),.42,rng.choice(GR),.7,rng)
    for i in range(9): a=rng.uniform(0,tau);q=math.sqrt(rng.random())*1.15; chili(.72+math.cos(a)*q,-.62+math.sin(a)*q,.5+.4*(1-q),CH,rng,.24)
    egg(-.72,.72,.74,1.02)
def cloves():
    mortar(); rng=random.Random(2)
    for i in range(5): a=i*1.26+.3; obj(blob(i,.12,1),mat('#fff4d8',.4,'#e3cfa8'),(math.cos(a)*.75-.2,math.sin(a)*.7,.45),(0,rng.uniform(-.4,.4),rng.uniform(0,6)),(.42,.25,.24),ink=.03)
    for i in range(10): chili(rng.uniform(-1,.8),rng.uniform(-.9,.9),.62+.03*i,CH,rng,.36)
S={
 's6-raw':lambda:(pan(0),heap(2.0,.5,430,.2,SA,3,gl=.7),chilis(1.7,5,12,.45,H=.3)),
 's1-raw':cloves,
 's2-raw':lambda:(pan(2,2.3),egg(0,0,.1,1.5,'#f4efdc',True)),
 's3-raw':lambda:(pan(2,2.05),garlics(['#fff6dc','#f6ecca','#fffaf0'],1.6,7),chilis(1.6,5,13,.17)),
 's4-raw':lambda:(pan(3),heap(1.5,.85,170,.27,['#f59a98','#ee8583','#f9b3ae'],3,gl=.3),chilis(2.0,5,9,.15)),
 'kaprao':kaprao_plate,
 's1-ok':lambda:(mortar(),heap(1.35,.25,46,.17,['#fff3cf','#f7e2ab','#fdf8e4'],3,z0=.25,gl=.6),chilis(1.2,5,17,.55)),
 's1-bad':lambda:(mortar(),heap(1.4,.3,420,.13,['#e8a283','#dd8b6c','#f0bea2'],3,z0=.2,gl=.5)),
 's2-ok':lambda:(pan(2,2.3),egg(0,0,.12,1.55)),
 's2-bad':lambda:(pan(2,2.3),egg(0,0,.12,1.55,'#2b1510',True)),
 's3-ok':lambda:(pan(2,2.05),garlics(['#ffd66b','#f5bd45','#ffe59a'],1.6,7),chilis(1.6,5,13,.17)),
 's3-bad':lambda:(pan(2,2.05),garlics(['#4a2412','#33180d','#6b3516'],1.6,7),chilis(1.6,5,13,.17,'#6d1712')),
 's4-ok':lambda:(pan(3),heap(2.0,.5,430,.2,PK,3,gl=.7),garlics(['#ffd66b','#f5bd45'],1.6,8,20,.55),chilis(1.6,5,11,.45,H=.3)),
 's4-bad':lambda:(pan(3),obj(lathe([(0,.3),(2.38,.3),(2.42,.25)],96),mat('#d9b9a0',1,'#b58f7c',.8),ink=0),heap(1.9,.22,190,.22,['#f0aaa0','#e6988e','#d8ab98'],3,z0=.1,gl=.6),chilis(1.6,5,10,.4)),
 's5-ok':lambda:(pan(3),heap(2.0,.5,430,.2,SA,3,gl=.7),chilis(1.6,5,13,.45,H=.3)),
 's5-bad':lambda:(pan(3),heap(2.0,.5,430,.2,['#4c2210','#5e2c14','#36180c'],3,gl=.7),chilis(1.6,5,13,.45,'#9c1c16',H=.3)),
 's6-ok':lambda:(pan(0),heap(2.0,.5,430,.2,SA,3,gl=.7),chilis(1.7,5,12,.45,H=.3),leaves(1.65,9,24,.52,GR,.5,.42)),
 's6-bad':lambda:(pan(0),heap(2.0,.5,430,.2,SA,3,gl=.7),chilis(1.7,5,12,.45,H=.3),leaves(1.65,9,24,.5,['#26301c','#1b2415','#3a4424'],.36,.4,1.8)),
}
sc=bpy.context.scene
for name,fn in S.items():
    if ONLY and name not in ONLY: continue
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    fn()
    def light(t,e,rot,ang=.02):
        d=bpy.data.lights.new('l',t); d.energy=e; d.angle=ang; d.color=(1,.96,.88); o=bpy.data.objects.new('l',d); o.rotation_euler=rot; bpy.context.collection.objects.link(o)
    light('SUN',2.35,(math.radians(38),math.radians(-24),0))
    cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(cam); sc.camera=cam
    dish=name=='kaprao'; tgt=Vector((.0 if dish else .42,-.05 if dish else -.12,.1)); el=math.radians(50 if dish else 60); D=20
    cam.location=tgt+Vector((0,-math.cos(el)*D,math.sin(el)*D)); cam.rotation_euler=(math.pi/2-el,0,0); cd.type='ORTHO'; cd.ortho_scale=6.1 if dish else 9.0
    sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_denoising=True; c.max_bounces=3; c.transparent_max_bounces=40; c.use_adaptive_sampling=True
    sc.render.film_transparent=True; sc.render.resolution_x=RES; sc.render.resolution_y=int(RES*(.86 if dish else .82)); sc.view_settings.view_transform='Standard'
    w=sc.world or bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
    bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND') if any(n.type=='BACKGROUND' for n in w.node_tree.nodes) else None
    if bg: bg.inputs[1].default_value=0
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=os.path.join(OUT,name+'.png'); bpy.ops.render.render(write_still=True); print('OK',name,flush=True)
