"""ของประกอบฉากทำอาหาร: หม้อ กระทะ เตา ไอน้ำ น้ำเดือด วัตถุดิบ เครื่องมือ (ต่อจาก anim_kit.py)
สีของวัตถุดิบ = สีของวัตถุ (paint) จึงเปลี่ยนสีตามความสุกได้ทุกเฟรม"""
import re
exec(open(os.path.join(_d,'anim_kit.py')).read())
import numpy as np
from mathutils import Euler
PINCH=eval(re.search(r'^PINCH=(\[.*?\])',open(os.path.join(_d,'anim_knife.py')).read(),re.M).group(1)); ARM=(-.81,.2,.55)
RN=random.Random(7); U=lambda a,b:RN.uniform(a,b)
def hx(c): return rgb(c)[:3] if isinstance(c,str) else c
def mx(a,b,t): t=cl(t); return tuple(x+(y-x)*t for x,y in zip(hx(a),hx(b)))
# อาหารผิวด้าน (เจ้าของสั่ง: เงาแล้วดูเป็นพลาสติก) · gl 0 = ด้าน, .5 = เปียก/ของเหลว, 1 = ตามค่าที่ส่งมา (เซรามิก) · โลหะ/ไม้ไม่แตะ
def matte(rough,coat,gl=0.): return max(rough,.46*(1-gl)),min(coat,.08+.5*gl) if gl<1 else coat
_mat=mat
def mat(cols,rough=.35,sss=.0,coat=0.,scale=3.,metal=0.,trans=0.,bump=.0,sssc=None,radial=None,wood=False,spec=.5):
    if not metal and not wood: rough,coat=matte(rough,coat,.5 if trans else 0); spec=min(spec,.5 if trans else .35)
    return _mat(cols,rough,sss,coat,scale,metal,trans,bump,sssc,radial,wood,spec)
def paint(o,c,a=1.): o.color=(*hx(c),a); return o
def om(rough=.35,sss=.25,coat=.3,scale=3.,bump=0.,var=.2,trans=0.,metal=0.,gl=0.):
    gl=max(gl,.5 if trans else 0)
    if not metal: rough,coat=matte(rough,coat,gl)
    k=repr(('om',rough,sss,coat,scale,bump,var,trans,metal,gl))
    if k in C: return C[k]
    m=bpy.data.materials.new('om'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; I=n['Principled BSDF'].inputs
    I['Roughness'].default_value=rough; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.1; I['Metallic'].default_value=metal; I['Specular IOR Level'].default_value=.5 if metal or gl else .35
    if sss: I['Subsurface Weight'].default_value=sss; I['Subsurface Radius'].default_value=(.5,.25,.12); I['Subsurface Scale'].default_value=.12
    if trans: I['Transmission Weight'].default_value=trans; I['IOR'].default_value=1.2
    oi=n.new('ShaderNodeObjectInfo'); tc=n.new('ShaderNodeTexCoord'); ad=n.new('ShaderNodeVectorMath'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=scale; nz.inputs['Detail'].default_value=4; l.new(tc.outputs['Object'],ad.inputs[0]); l.new(oi.outputs['Random'],ad.inputs[1]); l.new(ad.outputs[0],nz.inputs['Vector'])
    mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=1-var; mr.inputs[4].default_value=1+var; l.new(nz.outputs[0],mr.inputs[0]); sc=n.new('ShaderNodeVectorMath'); sc.operation='SCALE'; l.new(oi.outputs['Color'],sc.inputs[0]); l.new(mr.outputs[0],sc.inputs['Scale']); l.new(sc.outputs[0],I['Base Color'])
    if bump: bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.05; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],I['Normal'])
    C[k]=m; return m
def soft(name,strength=1.,p=2.,k=1.):
    """ก้อนนุ่มขอบจาง (ไอน้ำ เปลวไฟ): สีและความทึบมาจากสีวัตถุ"""
    if name in C: return C[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.remove(n['Principled BSDF']); o=n['Material Output']; oi=n.new('ShaderNodeObjectInfo'); e=n.new('ShaderNodeEmission'); e.inputs[1].default_value=strength; l.new(oi.outputs['Color'],e.inputs[0]); t=n.new('ShaderNodeBsdfTransparent'); lw=n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5
    a=n.new('ShaderNodeMath'); a.operation='SUBTRACT'; a.inputs[0].default_value=1; l.new(lw.outputs['Facing'],a.inputs[1]); b=n.new('ShaderNodeMath'); b.operation='POWER'; b.inputs[1].default_value=p; l.new(a.outputs[0],b.inputs[0]); c=n.new('ShaderNodeMath'); c.operation='MULTIPLY'; l.new(b.outputs[0],c.inputs[0]); l.new(oi.outputs['Alpha'],c.inputs[1]); d=n.new('ShaderNodeMath'); d.operation='MULTIPLY'; d.inputs[1].default_value=k; d.use_clamp=True; l.new(c.outputs[0],d.inputs[0]); x=n.new('ShaderNodeMixShader'); l.new(d.outputs[0],x.inputs[0]); l.new(t.outputs[0],x.inputs[1]); l.new(e.outputs[0],x.inputs[2]); l.new(x.outputs[0],o.inputs[0]); C[name]=m; return m
def glass():
    if 'glass' in C: return C['glass']
    m=bpy.data.materials.new('glass'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.remove(n['Principled BSDF']); a=n.new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value=(.93,.97,.98,1); g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.06; e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.97,.92,1); e.inputs[1].default_value=.8; s=n.new('ShaderNodeMixShader'); s.inputs[0].default_value=.55; l.new(g.outputs[0],s.inputs[1]); l.new(e.outputs[0],s.inputs[2]); lw=n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; p=n.new('ShaderNodeMath'); p.operation='POWER'; p.inputs[1].default_value=2.6; l.new(lw.outputs['Facing'],p.inputs[0]); q=n.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; q.inputs[1].default_value=.75; q.inputs[2].default_value=.05; l.new(p.outputs[0],q.inputs[0]); x=n.new('ShaderNodeMixShader'); l.new(q.outputs[0],x.inputs[0]); l.new(a.outputs[0],x.inputs[1]); l.new(s.outputs[0],x.inputs[2]); l.new(x.outputs[0],n['Material Output'].inputs[0]); C['glass']=m; return m
def ghost(o): o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=False; return o
def ob(me,c,loc=(0,0,0),rot=(0,0,0),sc=(1,1,1),par=None,**k): o=paint(add(me,om(**k),loc,rot,sc if hasattr(sc,'__len__') else (sc,)*3),c); o.parent=par; return o
def tb(P,R,c,S=14,par=None,**k): o=tube(P,R,om(**k),S); paint(o,c); o.parent=par; return o
def bx(x,y,z,r=.04):
    k=('bx',x,y,z,r)
    if k in C: return C[k]
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1)
    for v in b.verts: v.co=Vector((v.co.x*x,v.co.y*y,v.co.z*z))
    bmesh.ops.bevel(b,geom=b.edges[:],offset=r,segments=3,affect='EDGES',profile=.6); me=bpy.data.meshes.new('b'); b.to_mesh(me); b.free(); C[k]=me; return me
def lt(key,pr,seg=96):
    if key not in C: C[key]=lathe(pr,seg)
    return C[key]
AWAY=Vector((0,0,70))
def tube(P,R,m,S=16):   # แทนตัวใน paint_food: ใช้กับแนวตั้งได้
    v=[];f=[];n=len(P); u=None
    for i,p in enumerate(P):
        d=(Vector(P[min(n-1,i+1)])-Vector(P[max(0,i-1)])).normalized(); u=(d.cross(Vector((0,0,1)) if abs(d.z)<.9 else Vector((1,0,0))) if u is None else u-d*u.dot(d)).normalized(); w=u.cross(d); v+=[tuple(Vector(p)+(u*math.cos(a/S*tau)+w*math.sin(a/S*tau))*R[i]) for a in range(S)]
    f=[(i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j) for i in range(n-1) for j in range(S)]+[tuple(range(S))[::-1],tuple((n-1)*S+j for j in range(S))]; return add(mesh(v,f),m)
# ── เวลา ──
def fall(o,t,t0,rest,h=7.,d=.09,spin=3.,rot=None):
    """ร่วงลงที่ rest แล้วเด้งนิดหนึ่ง คืนค่าเวลาหลังแตะ (ลบ = ยังไม่ถึง)"""
    if rot is None: rot=o.get('r0') or tuple(o.rotation_euler); o['r0']=rot
    u=(t-t0)/d
    if u<=0: o.location=AWAY; return -1
    z=h*(1-u*u) if u<1 else .22*math.sin(cl((u-1)/.7)*math.pi)*(u<1.7); o.location=Vector(rest)+Vector((0,0,z)); k=1-cl(u); o.rotation_euler=(rot[0]+spin*k,rot[1]+spin*.6*k,rot[2]+spin*.8*k); return t-t0-d
def turn(p,a): return Rz(a).to_3x3()@Vector(p)
def spread(n,R,seed=1,z=0.): r=random.Random(seed); return [Vector((math.sqrt((i+.5)/n)*R*math.cos(i*2.39996+seed)+r.uniform(-.06,.06),math.sqrt((i+.5)/n)*R*math.sin(i*2.39996+seed)+r.uniform(-.06,.06),z)) for i in range(n)]
def view(az=0,el=43,dist=18.,tgt=(0,0,.7),fov=26): a,e=math.radians(az),math.radians(el); T_=Vector(tgt); return cam(T_+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist,T_,fov)
# ── เตา หม้อ กระทะ ──
STEEL=lambda:mat([(.3,'#b9c0ca'),(.7,'#dfe4ea')],.22,metal=.85); DARK=lambda:mat([(.3,'#1b1c21'),(.7,'#303139')],.3,0,.35,2,metal=.6); WOOD=lambda:mat([(.3,'#7a431f'),(.7,'#c98a4c')],.4,0,.4,3,wood=True)
class Fire:
    def __init__(s,R=2.35,n=34,z=-.32):
        s.o=[ghost(add(lt('fl',[(0,0),(.09,.08),(.1,.2),(.06,.42),(.0,.62)],12),soft('flame',2.2,1.2,1.3),(R*math.cos(i/n*tau),R*math.sin(i/n*tau),z),(0,math.radians(26),i/n*tau))) for i in range(n)]
    def __call__(s,t,k=1.):
        for i,o in enumerate(s.o): f=k*(.85+.25*math.sin(t*tau*9+i*2.1)+.12*math.sin(t*tau*14+i*5)); o.scale=(k,k,max(f,.001)) if k>.01 else (0,0,0); paint(o,'#4aa3ff',.9)
def stove(R=2.35):
    table(); add(lathe([(0,-.44),(3.7,-.44),(3.85,-.47),(3.9,-.5)]),DARK()); add(lathe([(1.0,-.44),(1.05,-.3),(R-.25,-.3),(R-.2,-.44)]),mat([(.3,'#3a3c44'),(.7,'#5c5f69')],.35,metal=.9))
    for i in range(6): a=i*tau/6+.26; tube([(math.cos(a)*q,math.sin(a)*q,-.1) for q in(1.4,2.4,3.4,3.5)],[.09,.09,.09,.05],mat([(.3,'#0c0d10'),(.7,'#1b1c21')],.5,metal=.3))
    return Fire(R)
def pot(R=2.5,H=2.1,par=None,m=None,ears=True):
    e=empty(par); o=add(lathe([(0,0),(R-.12,0),(R,.1),(R,H),(R+.08,H+.04),(R,H+.09),(R-.08,H),(R-.08,.12),(0,.1)]),m or STEEL()); o.parent=e
    if ears:
        for s in(1,-1): o=tube([(s*(R-.02),-.55,H*.75),(s*(R+.35),-.5,H*.78),(s*(R+.5),0,H*.8),(s*(R+.35),.5,H*.78),(s*(R-.02),.55,H*.75)],[.1]*5,m or STEEL()); o.parent=e
    return e
def wok(s=1.12,par=None,az=-35,m=None):
    e=empty(par); o=add(lathe([(0,0),(1.5,.0),(2.1,.08),(2.45,.34),(2.75,.86),(2.84,.98),(2.9,.98),(2.9,.9),(2.6,.3),(2.25,-.04),(0,-.09)]),m or mat([(.3,'#202126'),(.7,'#383a42')],.32,0,.35,2,metal=.7,bump=.04)); o.parent=e; d=math.radians(az); c,q=math.cos(d),math.sin(d)
    o=tube([(c*r,q*r,z) for r,z in((2.75,.75),(3.05,.95),(3.4,1.06))],[.13,.12,.12],STEEL()); o.parent=e; o=tube([(c*r,q*r,z) for r,z in((3.35,1.04),(3.45,1.07),(4.,1.2),(4.8,1.32),(5.2,1.36),(5.28,1.36))],[.13,.18,.17,.2,.18,.08],mat([(.3,'#5a2d14'),(.7,'#a8622f')],.35,0,.5,3,wood=True)); o.parent=e; e.scale=(s,)*3; return e
def bowl_(c='#f2ead9',s=1.,loc=(0,0,0),par=None,**k): return ob(lt('bowl',[(0,.05),(.5,.06),(.85,.3),(1.0,.62),(1.05,.65),(1.08,.62),(.92,.22),(.55,-.04),(0,-.04)]),c,loc,(0,0,0),(s,)*3,par,**{'rough':.18,'sss':0,'coat':.7,'var':.02,'gl':1,**k})
def plate_(s=1.): e=empty(); o=add(lathe([(0,0),(1.75,0),(2.0,.07),(2.8,.3),(2.95,.36),(2.98,.31),(2.7,.14),(1.9,-.1),(0,-.1)]),_mat([(.3,'#f4efe4'),(.7,'#fffaf0')],.18,.1,.8,3)); o.parent=e; o=add(lathe([(2.72,.292),(2.80,.322)]),mat([(.3,'#28567d'),(.7,'#28567d')],.2,0,.6)); o.parent=e; e.scale=(s,)*3; e.location=(0,0,.1*s); return e
def aqua():
    """น้ำเปล่า: ใสเห็นก้นภาชนะ ดูเป็นน้ำจากระลอก แสงสะท้อน ลายแสงใต้น้ำ และขอบผิวน้ำ (ไม่ใช่จากสี) · alpha ของสีวัตถุ = ความขุ่น"""
    if 'aqua' in C: return C['aqua']
    m=bpy.data.materials.new('aqua'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; P=n['Principled BSDF']; O=n['Material Output']; oi=n.new('ShaderNodeObjectInfo'); P.inputs['Roughness'].default_value=.25; l.new(oi.outputs['Color'],P.inputs['Base Color'])
    tc=n.new('ShaderNodeTexCoord'); W=n.new('ShaderNodeValue'); W.name='W'
    nz=n.new('ShaderNodeTexNoise'); nz.noise_dimensions='4D'; nz.inputs['Scale'].default_value=1.5; nz.inputs['Detail'].default_value=1.5; l.new(tc.outputs['Object'],nz.inputs['Vector']); l.new(W.outputs[0],nz.inputs['W']); bp=n.new('ShaderNodeBump'); bp.name='B'; bp.inputs['Strength'].default_value=.5; bp.inputs['Distance'].default_value=.3; l.new(nz.outputs[0],bp.inputs['Height'])
    vo=n.new('ShaderNodeTexVoronoi'); vo.voronoi_dimensions='4D'; vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=1.25; l.new(W.outputs[0],vo.inputs['W']); va=n.new('ShaderNodeVectorMath'); va.operation='MULTIPLY_ADD'; va.inputs[1].default_value=(.5,.5,.5); l.new(nz.outputs['Color'],va.inputs[0]); l.new(tc.outputs['Object'],va.inputs[2]); l.new(va.outputs[0],vo.inputs['Vector'])
    mr=n.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs[1].default_value=0; mr.inputs[2].default_value=.2; mr.inputs[3].default_value=.3; mr.inputs[4].default_value=.05; l.new(vo.outputs['Distance'],mr.inputs[0])
    tr=n.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value=(.86,.96,.99,1); em=n.new('ShaderNodeEmission'); em.inputs[0].default_value=(.93,.99,1,1); a=n.new('ShaderNodeMixShader'); l.new(mr.outputs[0],a.inputs[0]); l.new(tr.outputs[0],a.inputs[1]); l.new(em.outputs[0],a.inputs[2])
    g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.07; l.new(bp.outputs[0],g.inputs['Normal']); fr=n.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value=1.45; l.new(bp.outputs[0],fr.inputs['Normal']); f2=n.new('ShaderNodeMath'); f2.operation='MULTIPLY_ADD'; f2.inputs[1].default_value=1.6; f2.inputs[2].default_value=.03; l.new(fr.outputs[0],f2.inputs[0]); b=n.new('ShaderNodeMixShader'); l.new(f2.outputs[0],b.inputs[0]); l.new(a.outputs[0],b.inputs[1]); l.new(g.outputs[0],b.inputs[2])
    x=n.new('ShaderNodeMixShader'); l.new(oi.outputs['Alpha'],x.inputs[0]); l.new(b.outputs[0],x.inputs[1]); l.new(P.outputs[0],x.inputs[2]); l.new(x.outputs[0],O.inputs[0]); C['aqua']=m; return m
class Liquid:
    """ผิวน้ำเป็นจาน กระเพื่อมด้วยคลื่น + ฟอง (vigor 0..1)"""
    def __init__(s,R,z,c,nb=60,seed=3,rough=.08,trans=0.,bs=1.,par=None,floor=.13):
        s.R=R; s.z=z; NR,NA=34,100; s.xy=np.array([(0,0)]+[(R*i/NR*math.cos(a/NA*tau),R*i/NR*math.sin(a/NA*tau)) for i in range(1,NR+1) for a in range(NA)]); f=[(0,1+a,1+(a+1)%NA) for a in range(NA)]+[(1+i*NA+a,1+(i+1)*NA+a,1+(i+1)*NA+(a+1)%NA,1+i*NA+(a+1)%NA) for i in range(NR-1) for a in range(NA)]
        s.o=ob(mesh([(x,y,0) for x,y in s.xy],f),c,(0,0,z),par=par,rough=rough,sss=.1,coat=.8,var=.06,trans=trans,gl=.5); s.o['tool']=1; r=random.Random(seed); s.b=[]; s.c=c; s.bs=bs; s.w=c==WATER; s.k=0.   # น้ำเปล่า: s.k = ความขุ่น 0..1
        if s.w: s.o.material_slots[0].material=aqua(); s.o.visible_shadow=False; s.rim=ob(lathe([(R-.05,0),(R-.02,.028),(R+.015,.05),(R+.015,.0)],96),'#eefaff',(0,0,z),par=par,rough=.2,sss=0,var=0,trans=.35); s.rim['tool']=1; floor and ob(lathe([(0,floor),(R*.93,floor),(R+.01,floor+.12),(R+.01,1.6)],96),'#bfcacf',par=par,rough=.35,sss=0,var=.05,scale=1.2)
        for i in range(nb): q=math.sqrt(r.random())*.93*R; a=r.uniform(0,tau); s.b.append((ob(ico(1,0,1,3),c,par=par,rough=.05,sss=0,coat=1.,var=.02,trans=.12),q*math.cos(a),q*math.sin(a),r.random(),r.choice((2,3,3,4)),r.uniform(.07,.2)*bs,i/max(nb,1)))
    def __call__(s,t,vigor=1.,c=None,amp=.05,z=None,sw=0):
        s.c=c or s.c; paint(s.o,s.c,s.k if s.w else 1.)
        if s.w: aqua().node_tree.nodes['W'].outputs[0].default_value=t*2.6; aqua().node_tree.nodes['B'].inputs['Strength'].default_value=.35+.35*vigor
        s.z=s.z if z is None else z; s.o.location.z=s.z; s.w and setattr(s.rim.location,'z',s.z); x,y=s.xy.T; h=amp*vigor*(np.sin(x*3.1+t*tau*3)*np.cos(y*2.7-t*tau*2)+.6*np.sin(x*5.3-y*4.1+t*tau*4))+.012*np.sin(np.hypot(x,y)*5-t*tau*2); bc=mx('#f3fafc',s.c,s.k*.6) if s.w else mx(s.c,'#ffffff',.3)
        for o,bx_,by_,p,k,sz,th in s.b:
            u=(t*k+p)%1; q=sz*(min(1,u*1.6)) if th<vigor and u<.86 else 0; o.scale=(q,q,q*.75); o.location=(bx_,by_,s.z+q*.1); paint(o,bc)
            if q: h+=.6*q*np.exp(-((x-bx_)**2+(y-by_)**2)/(q*q*3+.01))*vigor
        co=np.column_stack([s.xy,h]).ravel(); s.o.data.vertices.foreach_set('co',co); s.o.data.update()
class Steam:
    def __init__(s,R,z,n=16,seed=5,c='#fff6ea'): r=random.Random(seed); s.R=R; s.z=z; s.c=c; s.o=[(ghost(add(ico(i%5,.18,1.1,3),soft('steam',.95,2.4,.26))),r.uniform(-1,1),r.uniform(-1,1),i/n,r.uniform(.7,1.3)) for i in range(n)]
    def __call__(s,t,k=1.,h=4.2):
        for o,x,y,p,q in s.o: u=(t*2*1+p)%1; g=(.35+.95*u)*q; o.location=(x*s.R*(.6+.5*u)+.25*math.sin(u*5+p*9),y*s.R*.6,s.z+u*h); o.scale=(g,g,g*1.25) if k>.01 else (0,0,0); paint(o,s.c,k*math.sin(u*math.pi)**.8)
class Pour:
    """ชามเล็ก/ช้อนเทของเหลวลงที่ to"""
    def __init__(s,c,to=(0,0,1.),side=1,r=.09,bc='#f2ead9',s_=.75,h=2.5): s.to=Vector(to); s.d=side; s.h=h; s.k=s_; s.b=bowl_(bc,s_); s.b['tool']=1; s.l=ob(lt('disc',[(0,0),(1,0)]),c,(0,0,.45),(0,0,0),(.88,)*3,s.b,rough=.08,coat=.8,sss=.1,var=.04,gl=.5); s.s=tb([(0,0,0),(0,0,-.34),(0,0,-.67),(0,0,-1)],[r*1.5,r,r*.85,r*.9],c,rough=.06,coat=.8,sss=.1,var=.04,gl=.5); s.s['tool']=1
    def __call__(s,t,a,b):
        i=seg(t,a,a+.09); o=seg(t,b,b+.09); lip=s.to+Vector((0,0,s.h)); w=seg(t,a+.07,a+.13)*(1-seg(t,b-.03,b+.03)); th=-s.d*(62*w+8*i); c=lip+Vector((s.d*(1.05*s.k*math.cos(math.radians(62*w))+7*(1-i)+7*o),0,.75*w+2.5*(1-i)+2*o)); s.b.location=c if 0<i and o<1 else AWAY; s.b.rotation_euler=(0,math.radians(th),0)
        g=cl((t-a-.10)/.04); e=cl((t-b)/.05); top=lip.z+.05-s.h*e; bot=lip.z-s.h*g; s.s.location=(s.to.x,s.to.y,top) if g>0 and e<1 else AWAY; s.s.scale=(1,1,max(.01,top-bot)); s.l.scale=(.88*(1-.55*seg(t,a+.1,b)),)*2+(1,); return seg(t,a+.13,b+.04)
def spatula():
    e=empty(); m=STEEL(); v=[];N=12
    for i in range(N+1):
        for j in range(N+1): x=i/N-.5;y=j/N; v.append((x*(1.0+.15*y),-y*1.05,.04+.1*(x*2)**2+.10*y*y))
    o=add(mesh(v,[(i*(N+1)+j,i*(N+1)+j+1,(i+1)*(N+1)+j+1,(i+1)*(N+1)+j) for i in range(N) for j in range(N)]),m); o.modifiers.new('t','SOLIDIFY').thickness=.05; o.parent=e; o.rotation_euler=(0,0,math.pi)
    for P,R,mm in(([(0,1.0,.15),(0,1.35,.5),(0,1.9,1.15)],[.09,.075,.07],m),([(0,1.85,1.09),(0,1.95,1.21),(0,3.4,2.9),(0,3.5,3.02)],[.08,.15,.17,.08],WOOD())): o=tube(P,R,mm); o.parent=e
    return e
def spoon(L=3.2,s=1.,m=None):
    e=empty(); m=m or STEEL(); o=add(lathe([(0,-.2),(.25,-.17),(.45,-.03),(.5,.06),(.47,.06),(.42,-.0),(.24,-.13),(0,-.16)]),m); o.parent=e; o.scale=(1.15*s,.85*s,s); o=tube([(.5*s,0,.04),(.8*s,0,.12),(L*.6,0,.3),(L,0,.36),(L+.05,0,.36)],[.06,.07,.08,.12,.05],m); o.parent=e; return e
# ── วัตถุดิบ ──
def shrimp(s=1.):
    n,S=26,14; o=ob(mesh([(0,0,0)]*(n*S),[(i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j) for i in range(n-1) for j in range(S)]+[tuple(range(S))[::-1],tuple((n-1)*S+j for j in range(S))]),'#b9b3a6',rough=.2,sss=.5,coat=.7,var=.14); o.scale=(s,)*3
    o['tail']=1; tl=[ob(ico(3,.05,1,3),'#c9604a',sc=(.2,.085,.03),par=o,rough=.25,coat=.6) for _ in range(3)]; SH[o.name]=tl; return o
SH={}
def curl(o,k):
    """k 0 = ดิบเทาเกือบตรง 1 = สุกชมพูงอเป็นตัว C"""
    A=math.radians(lerp(70,235,k)); L=1.55; R=L/A; n,S=26,14; v=[]; q=lambda t:Vector((R*math.sin(A*(t-.5)),R*(1-math.cos(A*(t-.5)))-R*.45*k,0))
    for i in range(n):
        t=i/(n-1); p=q(t); d=(q(t+.01)-q(t-.01)).normalized(); u=Vector((-d.y,d.x,0)); r=.235*(1-.62*t**1.6)*min(1,.35+t*9)*(1+.07*abs(math.sin(t*math.pi*6))); v+=[tuple(p+(u*math.cos(a/S*tau)+Vector((0,0,1))*math.sin(a/S*tau))*r) for a in range(S)]
    o.data.vertices.foreach_set('co',np.array(v).ravel()); o.data.update(); paint(o,mx('#b7b4a8','#ff9a6e',k)); p=q(1.); d=(q(1)-q(.98)).normalized(); a=math.atan2(d.y,d.x)
    for j,x in enumerate(SH[o.name]): b=a+(j-1)*.5; x.location=p+Vector((math.cos(b)*.16,math.sin(b)*.16,0)); x.rotation_euler=(0,0,b); paint(x,mx('#7d6a5c','#f2502e',k))
def chil(L=.8,R=.08,c='#e02413',stem=True):
    P=[];Q=[]
    for i in range(16): t=i/15; b=.45*(t-.5); P.append((math.cos(b)*L*(t-.5),math.sin(b)*L*(t-.5),.05*math.sin(t*3.1))); Q.append(R*(1.05-t**2.2)*min(1,.55+t*4))
    o=tb(P,Q,c,rough=.16,coat=.8)
    if stem: p=Vector(P[0]); tb([p+Vector((.02,0,0)),p-Vector((.05,0,0)),p-Vector((.18,.03,-.03))],[R*.75,R*.42,R*.3],'#6ba32f',par=o)
    return o
def garlic(s=.24,c='#fbf0d6'): return ob(ico(RN.randrange(6),.1,.9),c,rot=(.2,.1,U(0,6)),sc=(s*1.05,s*.62,s*.58),rough=.3,sss=.5)
def chunk(s,c,flat=.75,seed=None,**k): return ob(ico((RN.randrange(8) if seed is None else seed),.3,1.2,4,.2),c,rot=(U(-.4,.4),U(-.4,.4),U(0,6)),sc=(s,s*U(.75,.95),s*flat),**{'bump':.3,'sss':.35,**k})
def lf(s=1.,kind=0,seed=None): return leaf(RN.randrange(8) if seed is None else seed,0,0,0,s,kind,U(0,6),.3)
def stalk(L=1.6,R=.13,c='#e3e8ae',c2='#9cc05a'): o=tb([(-L/2,0,0),(-L/2+.03,0,0),(-L*.2,0,.02),(L*.2,0,0),(L/2-.03,0,0),(L/2,0,0)],[R*.6,R*1.15,R*1.05,R*.92,R*.85,R*.5],c,rough=.35,scale=5); tb([(L*.12,0,0),(L/2-.02,0,0),(L/2+.02,0,0)],[R*.9,R*.9,R*.6],c2,par=o); o.rotation_euler=(0,0,U(0,6)); return o
def coin(R=.42,h=.13,c='#f3e0b0',edge='#c98d66'): o=ob(lt(('coin',R,h),[(0,h),(R-.03,h),(R,h-.03)],40),c,rot=(U(-.2,.2),U(-.2,.2),U(0,6)),scale=6); ob(lt(('coine',R,h),[(R,h-.03),(R*1.02,h*.5),(R,.02),(0,0)],40),edge,par=o); return o
def mush(s=.4): o=ob(lt('mush',[(0,1.),(.45,.92),(.8,.6),(.92,.2),(.8,-.1),(.45,-.18),(.4,-.5),(.45,-.85),(0,-.9)],48),'#cdb79a',rot=(U(1.,1.6),0,U(0,6)),sc=s,rough=.3,sss=.3,coat=.4); return o
def tomcut():
    """เนื้อมะเขือเทศผ่าขวาง: วาดเป็นภาพ (ผนังเนื้อ ช่องวุ้น เมล็ด แกนกลาง) + ภาพความสูงให้ช่องวุ้นบุ๋ม เมล็ดนูน"""
    if 'tomcut' in C: return C['tomcut']
    N=640; g=(np.arange(N)+.5)/N*2-1; X,Y=np.meshgrid(g,g); r=np.hypot(X,Y); p=np.arctan2(Y,X); K=5; W=tau/K; hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in(1,3,5)]); ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1)); mixc=lambda A,B,k:A*(1-k[...,None])+B*k[...,None]
    wob=.05*np.sin(p*3+1)+.03*np.sin(p*7); q=(p+wob+W/2)%W-W/2; i=np.floor((p+wob+W/2)/W)%K; a=.80+.015*np.sin(p*4+2); b=r*np.sin(np.clip(W/2-np.abs(q),0,1.5))-.055; e=.035; d=-e*np.log(np.exp(-(r-.27)/e)+np.exp(-(a-r)/e)+np.exp(-b/e))   # >0 = ในช่องวุ้น
    st=.5+.5*np.sin(p*46+4*np.sin(r*9)); I=mixc(hx('#e8452c')[None,None],hx('#f2745a')[None,None],ss(.98,.80,r)); I=mixc(I,hx('#fbb79c')[None,None],ss(.34,.05,r)*.85); I=mixc(I,hx('#f9a184')[None,None],st*.22*ss(.95,.6,r)); I=mixc(I,hx('#b9180c')[None,None],ss(.945,.985,r))
    k=ss(-.012,.02,d); G=mixc(hx('#e0562a')[None,None]+0*I,hx('#c5260f')[None,None],ss(.0,.11,d)); I=mixc(I,G,k); H=.5-.28*k; R_=random.Random(4)
    for c in range(K):
        for j in range(9):
            u=(j-4)/4; rr=(.42 if j%2 else .60)+R_.uniform(-.03,.03); aa=c*W+u*W*(.27 if j%2 else .31)-.05*math.sin(c*W*3+1); x0,y0=rr*math.cos(aa),rr*math.sin(aa); th=aa+R_.uniform(-.35,.35); dx,dy=X-x0,Y-y0; U_=dx*math.cos(th)+dy*math.sin(th); V_=-dx*math.sin(th)+dy*math.cos(th); s=np.hypot(U_/.058,V_/(.030*(1+.35*U_/.058))); I=mixc(I,hx('#ef8a3e')[None,None],.55*ss(1.75,1.1,s)*k); m=ss(1.06,.92,s)*k; I=mixc(I,mixc(hx('#f9e6b4')[None,None]+0*I,hx('#dba650')[None,None],ss(.55,1.,s)),m); H=np.maximum(H,m*(.62-.2*s))
    im=bpy.data.images.new('tomcut',N,N); im.pixels.foreach_set(np.dstack([I,np.ones((N,N))]).astype('f').ravel()); im.pack(); hm=bpy.data.images.new('tomh',N,N,is_data=True); hm.pixels.foreach_set(np.dstack([H,H,H,np.ones((N,N))]).astype('f').ravel()); hm.pack()
    m=bpy.data.materials.new('tomcut'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; B=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Location'].default_value=(.5,.5,0); mp.inputs['Scale'].default_value=(.5,.5,1); l.new(tc.outputs['Object'],mp.inputs[0])
    A,D=[n.new('ShaderNodeTexImage') for _ in range(2)]; A.image=im; D.image=hm; [l.new(mp.outputs[0],o.inputs[0]) for o in(A,D)]; l.new(A.outputs[0],B.inputs['Base Color']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.7; bp.inputs['Distance'].default_value=.12; l.new(D.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],B.inputs['Normal'])
    B.inputs['Roughness'].default_value=.42; B.inputs['Coat Weight'].default_value=.12; B.inputs['Coat Roughness'].default_value=.25; B.inputs['Subsurface Weight'].default_value=.12; B.inputs['Subsurface Radius'].default_value=(.5,.2,.1); B.inputs['Subsurface Scale'].default_value=.08; C['tomcut']=m; return m
def tomhalf(s=1.,stem=False,seg=96,n=40):
    """มะเขือเทศครึ่งลูก รอยตัดหงายที่ z=0 ผลอยู่ทาง -z (stem = มีขั้วดาว)"""
    key='tomh%d'%stem
    if key not in C:
        v=[]
        for j in range(n+1):
            b=j/n*math.pi/2
            for i in range(seg): a=i/seg*tau; r=max(1e-3,math.cos(b))**.86; z=.86*math.sin(b)**.94; L=(1+.028*math.cos(5*a)*(z/.86)**1.2*(1-.3*z)); dip=(.2 if stem else .045)*math.exp(-(r/.27)**2)*(1+.3*math.cos(5*a)*(r/.4 if r<.4 else 1)); v.append((r*L*math.cos(a),r*L*math.sin(a),-z+dip))
        C[key]=mesh(v,[(j*seg+i,(j+1)*seg+i,(j+1)*seg+(i+1)%seg,j*seg+(i+1)%seg) for j in range(n) for i in range(seg)])
    sk=mat([(.3,'#cf1c0e'),(.55,'#dd2a16'),(.75,'#e63c20')],.46,.2,.12,1.1,spec=.35); o=add(C[key],sk,sc=(s,)*3); f=add(lt('tomf',[(0,0),(.5,0),(.965,0),(1.0,-.015)],96),tomcut()); f.parent=o
    if stem:
        gm=mat([(.3,'#2f7a22'),(.7,'#5fae3a')],.42,.1,.2,5,bump=.2); z0=-.86+.2
        for i in range(6):
            a=i/6*tau+.2*math.sin(i*2.3); L=.62+.1*math.sin(i*3.1); V=[]
            for j in range(13): u=j/12; w=.105*(1-u)**.75*(.55+1.3*min(u,.35)); x=.03+L*u; h=-.86*max(.0,1-(x/1.02)**2)**.47+.2*math.exp(-(x/.27)**2); zz=h-.035-.10*max(0,u-.55)**1.3*2.2; V+=[(x,-w,zz),(x,0,zz+.012),(x,w,zz)]
            e=add(mesh([(x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a),z) for x,y,z in V],[(q*3+c,q*3+c+1,q*3+c+4,q*3+c+3) for q in range(12) for c in(0,1)]),gm); e.parent=o; k=e.modifiers.new('t','SOLIDIFY'); k.thickness=.022; k.offset=0
        e=tube([(0,0,z0+.03),(.01,0,z0-.08),(.05,.02,z0-.24),(.06,.02,z0-.26)],[.075,.06,.075,.05],gm,12); e.parent=o
    return o
def halfball(s,c,cut,seeds=None,ribs=0):
    if c=='#e02a18': return tomhalf(s)   # มะเขือเทศ
    o=ob(lt('half',[(0,-1.),(.4,-.92),(.75,-.66),(.95,-.3),(1,0),(.97,.02)],56),c,sc=s,rough=.2,coat=.6); ob(lt('hcap',[(0,.03),(.9,.03),(.97,.02)],56),cut,par=o,rough=.25,coat=.5,sss=.4)
    for i in range(ribs): ob(bx(.72,.035,.03,.01),'#f6fbe2',(.45*math.cos(i/ribs*tau),.45*math.sin(i/ribs*tau),.035),(0,0,i/ribs*tau),par=o)
    if seeds: [ob(ico(1,0,1,2),seeds,(.55*math.cos(i*tau/9),.55*math.sin(i*tau/9),.05),(0,0,i*tau/9),(.13,.06,.03),par=o) for i in range(9)]
    return o
def strands(n,L,R,c,r=.045,seed=1,zmax=.5,wav=.35,**k):
    """กองเส้น (ก๋วยเตี๋ยว มะละกอ): คืนลิสต์ของเส้น"""
    q=random.Random(seed); a=[]
    for i in range(n):
        d=q.uniform(0,tau); m=Vector((q.gauss(0,.42)*R,q.gauss(0,.42)*R,0)); m*=min(1,.62*R/max(m.length,1e-6));   # เส้นหลุดออกนอกภาชนะไม่ได้
        h=zmax*max(.05,1-m.length/R)*q.random()+.06; kx=q.uniform(-1.6,1.6); P=[]
        for j in range(12): u=j/11-.5; b=d+kx*u; P.append((math.cos(b)*L*u+wav*.3*math.sin(u*9+i),math.sin(b)*L*u+wav*.3*math.cos(u*8+i*2),.07*math.sin(u*7+i)))
        o=tb(P,[r*.7]+[r]*10+[r*.7],c,8,**{'rough':.25,'coat':.5,'sss':.3,**k}); o.location=m+Vector((0,0,h)); a.append(o)
    return a
def noodles(n,L,R,c,r=.055,seed=1,zmax=.9,**k):
    """กองเส้นนุ่ม: เดินโค้งไปมา วกกลับเมื่อใกล้ขอบกอง พาดตามเนินของกอง (เส้นสุกไม่ตรงแข็ง)"""
    q=random.Random(seed); a=[]; N=30
    for i in range(n):
        d=q.uniform(0,tau); m=.75*R*math.sqrt(q.random()); x,y=m*math.cos(d),m*math.sin(d); b=q.uniform(0,tau); A,B,f,g,u,w=q.uniform(.8,2.),q.uniform(.5,1.4),q.uniform(1.2,2.4),q.uniform(3.,5.),q.uniform(0,tau),q.uniform(0,tau); ly=(i+.5)/n; P=[]
        for j in range(N):
            e=math.hypot(x,y); P.append(Vector((x,y,max(0,zmax*(1-(e/(R*1.12))**2))*(.25+.75*ly)+.05*math.sin(j*.55+u)))); h=L/N
            c_=A*math.sin(f*j*h+u)+B*math.sin(g*j*h+w); s_=math.atan2(math.sin(math.atan2(-y,-x)-b),math.cos(math.atan2(-y,-x)-b)); b+=(c_+3.2*s_*cl((e/R-.7)/.3))*h; x+=math.cos(b)*h; y+=math.sin(b)*h
        o0=sum(P,Vector())/N; o=tb([p-o0 for p in P],[r*.7]+[r]*(N-2)+[r*.7],c,8,**{'rough':.5,'sss':.3,**k}); o.location=o0+Vector((0,0,.06)); a.append(o)
    return a
def egg_(c='#e7b489',s=.62): o=ob(ico(1,0,1,5),c,sc=(s*.8,s*.8,s),rough=.45,sss=.3,coat=.1,scale=8,var=.05); return o
def broc(s=.5,c='#3f8f34'):
    o=tb([(0,0,-.9),(0,0,-.4),(0,0,.1)],[.28,.3,.42],'#a9cf7c'); K=[]
    for i,p in enumerate([(0,0,.55)]+[(.45*math.cos(a),.45*math.sin(a),.3) for a in(0,1.25,2.5,3.75,5.)]): K.append(ob(ico(i,.22,3.2,4),c,p,sc=.42,par=o,rough=.6,coat=.05,bump=.6,scale=9))
    o.scale=(s,)*3; BR[o.name]=K; return o
BR={}
def probe(L=2.4):
    """เทอร์โมมิเตอร์ปลายแหลม ปลายอยู่ที่ (0,0,0) ชี้ลง"""
    e=empty(); o=tube([(0,0,0),(0,0,.12),(0,0,L)],[.02,.055,.055],STEEL()); o.parent=e; o=add(lathe([(0,L+.0),(.35,L),(.5,L+.08),(.5,L+.28),(.42,L+.34),(0,L+.34)]),mat([(.3,'#e23b2e'),(.7,'#f1564a')],.3,0,.6)); o.parent=e; o=add(lathe([(0,L+.35),(.36,L+.35)]),mat([(.3,'#eaf6ee'),(.7,'#f8fffa')],.2,0,.6)); o.parent=e; return e
WATER='#a4d6e8'   # น้ำเปล่า: Liquid สีนี้ = วัสดุ aqua() ใสไม่มีสี ดูเป็นน้ำจากระลอก/แสง (เจ้าของสั่ง 2026-12-24)
class Stream:
    """สายน้ำจากก๊อก z0 → z1: ผิวเป็นริ้วไหลลง + วงฟองขาวตรงที่ตกกระทบ"""
    def __init__(s,z0,z1,r=.2,n=44,S=24):
        s.z0,s.z1,s.n,s.S,s.r=z0,z1,n,S,r; s.o=ob(mesh([(0,0,0)]*(n*S),[(i*S+j,i*S+(j+1)%S,(i+1)*S+(j+1)%S,(i+1)*S+j) for i in range(n-1) for j in range(S)]),'#dceff6',rough=.1,sss=.3,coat=.8,trans=.28,var=.14,scale=4)
        q=random.Random(8); s.f=[(ob(ico(i%5,.12,1.5,3),'#f3fbfe',rough=.3,sss=.4,coat=.4,var=.03,gl=.5),q.uniform(0,tau),q.random(),q.uniform(.09,.17)) for i in range(30)]
    def __call__(s,t):
        u,a=np.meshgrid(np.linspace(0,1,s.n),np.arange(s.S)/s.S*tau,indexing='ij'); r=s.r*(1-.22*np.sqrt(u)+.35*np.clip(u-.9,0,1)*10*.5)*(1+.10*np.sin(3*a+u*7+t*tau*2)*u+.09*np.sin(u*26-t*tau*9+np.sin(a)*1.2)*(.3+u)+.05*np.sin(5*a-u*11-t*tau*4))
        s.o.data.vertices.foreach_set('co',np.dstack([r*np.cos(a),r*np.sin(a),s.z0+(s.z1-s.z0)*u]).ravel()); s.o.data.update()
        for o,b,p,g in s.f: v=(t*6+p)%1; d=.1+.42*v; k=g*(1-.75*v); o.location=(d*math.cos(b),d*math.sin(b),s.z1+.05+.16*math.sin(v*math.pi)); o.scale=(k,k,k*.7)
SCN={}
def scene(N=60):
    def d(f): SCN[f.__name__]=(f,N); return f
    return d
# ── ของต้องอยู่ในภาชนะ: ดันเข้าหากลางถ้าจุดไหนของชิ้นล้ำผนังด้านใน ──
CN=None
def vessel(pr):
    """pr = [(z,รัศมีด้านใน)] เรียกหลังสร้างภาชนะ น้ำ ไอ — ของที่สร้างทีหลังทุกชิ้นถูกคุมให้อยู่ข้างใน (ช้อน ตะหลิว สาก ไม่นับ)"""
    global CN; z,r=zip(*pr); CN=(np.array(z),np.array(r),{o.name for o in bpy.data.objects})
def _vw(o,M):
    a=[]
    if o.type=='MESH' and len(o.data.vertices): v=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',v); m=np.array(M); a.append(v.reshape(-1,3)@m[:3,:3].T+m[:3,3])
    for c in o.children: a+=_vw(c,M@c.matrix_parent_inverse@_mb(c))
    return a
def _mb(o): return Matrix.LocRotScale(o.location,o.rotation_euler,o.scale)
def contain(pad=.03):
    """คืน (ล้ำก่อนดัน, ล้ำหลังดัน) มากสุดของเฟรม"""
    if not CN: return 0,0
    b=e=0
    for o in bpy.data.objects:
        if o.parent or o.type!='MESH' or o.name in CN[2] or o.get('tool') or o.location.z>40 or max(o.scale)<.01: continue
        V=np.concatenate(_vw(o,_mb(o))); lim=np.interp(V[:,2],CN[0],CN[1])-pad; p=V[:,:2].copy(); w=0
        for k in range(12):
            r=np.hypot(p[:,0],p[:,1]); d=r-lim; j=int(d.argmax()); w=d[j]
            if k==0: b=max(b,w+pad)
            if w<=1e-3: break
            p-=p[j]/r[j]*w
        q=p[0]-V[0,:2]; o.location.x+=q[0]; o.location.y+=q[1]; e=max(e,w+pad if w>1e-3 else 0)
    return b,e
def go():
    f,N=SCN[SC]; bpy.context.scene.cycles.transparent_max_bounces=48; g=f()
    if os.environ.get('CHECK'):
        g(0); r=[(g(i/N),contain())[1] for i in range(0,N,2)]; print('CONTAIN',SC,'before %.2f after %.2f'%tuple(max(x) for x in zip(*r))); return
    run(lambda t:(g(t),contain()),N)
