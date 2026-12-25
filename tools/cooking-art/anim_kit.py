"""ชุดทำแอนิเมชันบทเรียน: มือขยับนิ้วได้ มีด เขียง กล้อง และตัวเรนเดอร์ทีละเฟรม (ใช้สีของ paint_food.py)
1 หน่วย = 4 ซม. · มือ = generic-hand ของ @webxr-input-profiles/assets (MIT) แตกไว้ที่ $HAND"""
import os,sys,time
OUT_,SC,SPP_,SIZE,FRS=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
_d=os.path.dirname(os.path.abspath(__file__)); sys.argv=[sys.argv[0],OUT_,'-',str(SPP_)]
exec(open(os.path.join(_d,'paint_food.py')).read())
from mathutils import Matrix
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.wm.read_factory_settings(use_empty=True); C.clear()
HAND=os.environ.get('HAND','hand/package/dist/profiles/generic-hand')
def cl(x,a=0.,b=1.): return max(a,min(b,x))
def ease(x): x=cl(x); return x*x*(3-2*x)
def seg(t,a,b): return ease((t-a)/(b-a))
def lerp(a,b,t): return a+(b-a)*t
Rx=lambda d:Matrix.Rotation(math.radians(d),4,'X'); Ry=lambda d:Matrix.Rotation(math.radians(d),4,'Y'); Rz=lambda d:Matrix.Rotation(math.radians(d),4,'Z'); T=lambda x,y,z:Matrix.Translation((x,y,z)); Sc=lambda s:Matrix.Diagonal((s,s,s,1))
def empty(par=None):
    o=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(o); o.parent=par; return o
SKIN=lambda:mat([(.25,'#f0a884'),(.5,'#f8c09c'),(.78,'#ffd6b6')],.42,.35,.12,1.1)
FN=('index-finger','middle-finger','ring-finger','pinky-finger')
class Hand:
    """แกนของโมเดล: นิ้วชี้ไป -z ฝ่ามือ -x นิ้วโป้ง +y (มือขวา) มือซ้าย = กลับด้าน y"""
    def __init__(s,side='right'):
        old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(HAND,'right.glb')); new=[o for o in bpy.data.objects if o not in old]
        s.a=[o for o in new if o.type=='ARMATURE'][0]; s.m=[o for o in new if o.type=='MESH' and len(o.data.vertices)>100][0]
        for o in new:
            if o not in(s.a,s.m): bpy.data.objects.remove(o)
        s.root=empty(); s.flip=Matrix.Diagonal((1,-1 if side=='left' else 1,1,1)); s.a.parent=s.root; s.a.matrix_parent_inverse=Matrix(); s.a.matrix_basis=Matrix()
        k=s.m.modifiers.new('ss','SUBSURF'); k.levels=k.render_levels=2; s.m.data.materials.clear(); s.m.data.materials.append(SKIN()); s.m.data.polygons.foreach_set('use_smooth',[True]*len(s.m.data.polygons))
        s.P={b.name:b.head_local.copy() for b in s.a.data.bones}; s.W=s.P['wrist'].copy()
        # แขนเสื้อเชฟ
        w=mat([(.3,'#f4efe6'),(.7,'#fffdf8')],.6,.1,0,2); o=add(lathe([(.030,-.02),(.040,-.022),(.045,-.012),(.045,.018),(.043,.026),(.046,.034),(.052,.26),(0,.26)],64),w); o.parent=s.root; s.sb=o.matrix_basis=T(s.W.x-.002,s.W.y+.002,s.W.z+.03)@Matrix.Diagonal((.9,1.08,1,1)); s.sl=o; s.arm=None   # arm = ทิศแขนในกรอบ K (ข้อมือพับได้ ไม่ต้องตรงกับมือ)
    def pose(s,M,curl,thumb,spread=(4,0,-4,-9),ab=0):
        """M = เมทริกซ์ข้อมือ (พิกัดโลก) curl = {นิ้ว:(โคน,กลาง,ปลาย)} องศา thumb = [(ข้อ,แกน,องศา)...]"""
        s.root.matrix_world=M@s.flip@Sc(25)@Matrix.Translation(-s.W); D={'wrist':Matrix()}
        for i,f in enumerate(FN):
            d=Matrix(); D[f+'-metacarpal']=d; c=curl[i]
            for j,n in enumerate(('phalanx-proximal','phalanx-intermediate','phalanx-distal')):
                p=s.P[f+'-'+n]; r=Ry(c[j])
                if j==0: r=Rx(spread[i])@r
                d=d@Matrix.Translation(p)@r@Matrix.Translation(-p); D[f+'-'+n]=d
            D[f+'-tip']=d
        d=Matrix()
        for n in('metacarpal','phalanx-proximal','phalanx-distal'):
            p=s.P['thumb-'+n]; r=Matrix()
            for q,ax,g in thumb:
                if q==n: r=r@Matrix.Rotation(math.radians(g),4,Vector(ax).normalized())
            d=d@Matrix.Translation(p)@r@Matrix.Translation(-p); D['thumb-'+n]=d
        D['thumb-tip']=d
        for b in s.a.pose.bones: b.matrix=D[b.name]@b.bone.matrix_local
        s.D=D
    def fit(s,K,v):
        """ท่าจาก hand_fit.py ในกรอบ K (เฉลี่ยสองท่าได้: ส่งค่าที่ lerp แล้ว)"""
        M=K@T(*v[:3])@Rz(v[5])@Ry(v[4])@Rx(v[3]); c=[v[6+i*4:10+i*4] for i in range(4)]; q=v[22:28]
        s.pose(M,[a[:3] for a in c],[('metacarpal',(0,0,1),q[0]),('metacarpal',(0,1,0),q[1]),('metacarpal',(1,0,0),q[2]),('phalanx-proximal',(1,0,0),q[3]),('phalanx-proximal',(0,1,0),q[5]),('phalanx-distal',(1,0,0),q[4])],[a[3] for a in c])
        if s.arm: q=(Vector((0,0,1)).rotation_difference((s.root.matrix_world.to_3x3().normalized().inverted()@(K.to_3x3()@Vector(s.arm))).normalized())).to_matrix().to_4x4(); s.sl.matrix_basis=T(*s.W)@q@T(*-s.W)@s.sb
    def at(s,n): return s.root.matrix_world@(s.D[n]@s.P[n])
def knife():
    """คมอยู่ z=0 โคนใบ x=0 ปลาย x=5.3 ด้ามไปทาง -x"""
    e=empty(); st=mat([(.3,'#b4bfce'),(.7,'#d3dbe6')],.3,0,.35,1,metal=.45); N=60; v=[];f=[]
    for i in range(N+1):
        x=i/N*5.3; u=i/N; lo=.42*max(0,(u-.35)/.65)**2.2; hi=lerp(1.2,1.12,u) if u<.45 else 1.14-.72*((u-.45)/.55)**2.1; hi=max(hi,lo+.004)
        for z,y in((lo,0),(lerp(lo,hi,.3),.035),(hi,.05),(hi,-.05),(lerp(lo,hi,.3),-.035)): v.append((x,y*(1-.6*u),z))
    for i in range(N): f+=[(i*5+j,(i+1)*5+j,(i+1)*5+(j+1)%5,i*5+(j+1)%5) for j in range(5)]
    f+=[(0,1,2,3,4)]; o=add(mesh(v,f),st); o.parent=e; k=o.modifiers.new('b','EDGE_SPLIT'); k.split_angle=.5
    o=tube([(-.32,0,.80),(-.2,0,.8),(.0,0,.78),(.08,0,.76)],[.27,.27,.25,.2],st,24); o.scale=(1,.6,1); o.parent=e
    w=mat([(.3,'#4a2412'),(.7,'#8a4c25')],.35,0,.5,3,wood=True); o=tube([(-3.25,0,.60),(-3.2,0,.6),(-2.9,0,.64),(-2.2,0,.74),(-1.2,0,.82),(-.3,0,.8)],[.1,.24,.34,.31,.33,.29],w,28); o.scale=(1,.68,1); o.parent=e
    for x in(-.8,-1.6,-2.4):
        for y in(1,-1): o=add(lathe([(0,.02),(.06,.02),(.075,0)],20),st,(x,y*.215,.79),(-y*math.pi/2,0,0)); o.parent=e
    return e
def board(w=12,d=8):
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1); me=bpy.data.meshes.new('b'); b.to_mesh(me); b.free()
    for v in me.vertices: v.co=Vector((v.co.x*w,v.co.y*d,v.co.z*.5))
    o=add(me,mat([(.3,'#b9793d'),(.5,'#cd9355'),(.72,'#e0b077')],.5,0,.08,1.3,wood=True,bump=.1),(0,0,-.25)); k=o.modifiers.new('b','BEVEL'); k.width=.2; k.segments=5; return o
def table():
    b=bpy.data.meshes.new('table'); b.from_pydata([(-40,-40,-.5),(40,-40,-.5),(40,40,-.5),(-40,40,-.5)],[],[(0,1,2,3)]); add(b,mat([(.3,'#5a2f1a'),(.5,'#74412a'),(.72,'#8c5436')],.5,0,.1,.5,wood=True,bump=.1))
def cam(loc,tgt,fov=28):
    cd=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(c); bpy.context.scene.camera=c; c.location=loc; c.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); cd.angle=math.radians(fov); cd.clip_end=300; return c
def lights(az=0):
    for en,rx,ry,ang,col in ((2.5,38,22,12,(1,.92,.8)),(1.3,-50,-30,14,(.86,.9,1)),(.5,20,-60,60,(1,.86,.72))):
        d=bpy.data.lights.new('s','SUN'); d.energy=en; d.angle=math.radians(ang); d.color=col; o=bpy.data.objects.new('s',d); o.matrix_world=Rz(az)@Rx(rx)@Ry(ry); bpy.context.collection.objects.link(o)
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(1,.86,.72,1); b.inputs[1].default_value=.45
def run(step,N):
    s=bpy.context.scene; s.render.engine='CYCLES'; y=s.cycles; y.samples=SPP; y.use_denoising=True; y.max_bounces=4; y.diffuse_bounces=2; y.glossy_bounces=2; y.use_adaptive_sampling=True; y.adaptive_threshold=.04; y.seed=1; s.render.use_persistent_data=True
    s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.render.resolution_x=s.render.resolution_y=SIZE; s.render.image_settings.file_format='PNG'; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4'))
    os.makedirs(os.path.join(OUT,SC),exist_ok=True); a=[int(q) if q else None for q in FRS.split(':')]; fr=range(N)[slice(*a)] if len(a)>1 else a
    for i in fr:
        p=os.path.join(OUT,SC,'%03d.png'%i)
        if os.path.exists(p) and not os.environ.get('RE'): continue
        t0=time.time(); step(i/N); bpy.context.view_layer.update(); s.render.filepath=p; bpy.ops.render.render(write_still=True); print('OK',SC,i,round(time.time()-t0,1),flush=True)
