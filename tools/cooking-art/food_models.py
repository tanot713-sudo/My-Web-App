"""คลังโมเดลอาหาร (ไว้ใช้ในเกม): ประกอบจากฉากสอนทำอาหาร ตัดโต๊ะ เตา ไอน้ำออก เหลือแค่ตัวอาหาร วางกลางจุด 0
ใช้: python food_models.py <โฟลเดอร์ปลายทาง> [ชื่อ ...]   ไม่ใส่ชื่อ = ทุกตัว
ได้ต่อโมเดล: <ชื่อ>.blend (วัสดุครบเหมือนในวิดีโอ) · <ชื่อ>.glb (mesh เดียว สีอยู่ที่จุด ≤ ~37k สามเหลี่ยม) · <ชื่อ>.webp (ภาพพื้นใส 256px)"""
import os,sys
DST=os.path.abspath(sys.argv[1]); PICK=sys.argv[2:]; _m=os.path.dirname(os.path.abspath(__file__)); sys.argv=[os.path.join(_m,'anim_dishes.py'),'/tmp','x','8','256','0']
exec(open(os.path.join(_m,'anim_dishes.py')).read().rsplit('\ngo()',1)[0])
from PIL import Image
# ฉากเวอร์ชันมีแต่อาหาร: ของประกอบฉากไม่ถูกสร้าง · กระทะถูกแทนด้วยจาน
_real={k:globals()[k] for k in('wok','spoon','spatula','pestle_')}
class Steam:
    def __init__(s,*a,**k): pass
    def __call__(s,*a,**k): pass
class Pour(Steam):
    def __call__(s,t,a,b): return seg(t,a+.13,b+.04)
def stage(on):
    global table,board,stove,lights,wok,spoon,spatula,pestle_
    table=board=lights=lambda *a,**k:None; stove=lambda *a,**k:(lambda *a,**k:None)
    if on: spoon=spatula=pestle_=lambda *a,**k:empty(); wok=lambda *a,**k:plate_(1.08)
    else: globals().update(_real)
def shr(cooked):
    o=shrimp(1.); curl(o,cooked)
def leaves(kind,n=5):
    for i in range(n): o=lf(1.3,kind,i); o.location=(.75*math.cos(i*tau/n),.75*math.sin(i*tau/n),.05*i); o.rotation_euler=(.1,.1,i*tau/n)
def many(f,n,R=1.,z=0,rot=True):
    for i,p in enumerate(spread(n,R,3,z)):
        o=f(); o.location=p+Vector((0,0,.12*(i%3)))
        if rot: o.rotation_euler=(.15*math.sin(i*2),.15*math.cos(i*3),i*2.4)
DISH={'dish-kaprao':'kp5','dish-tomjued':'tj5','dish-tomyum':'ty5','dish-greencurry':'gc5','dish-somtam':'st4','dish-padthai':'pt5','dish-morningglory':'mg1','dish-friedrice':'fr4','dish-garlicpork':'gp3','dish-yumwoonsen':'yw3','dish-palo':'pl4','dish-namprik':'np4'}
ITEM={'shrimp-raw':lambda:shr(0),'shrimp-cooked':lambda:shr(1),'chili':lambda:chil(1.2,.13),'garlic':lambda:garlic(.6),'lime-half':lambda:halfball(.7,'#4f9a24','#dff0a0',ribs=9),'mushroom':lambda:mush(.6),'egg':egg_,'egg-half':egghalf,'pork-ball':lambda:porkball(1),'pork-belly':belly,'cucumber':lambda:many(cuke,3,.6),'tofu-egg':eggtofu,'napa':lambda:napa(1.),'bean-sprout':lambda:many(sprout,7,.6),'long-bean':lambda:many(bean,6,.35),'shallot':lambda:many(shallot,6,.5),'spring-onion':lambda:many(onionring,9,.6),'basil':lambda:leaves(0),'broccoli':lambda:broc(.8),'rice':lambda:[setattr(rice(i),'location',p+Vector((0,0,dome(p,.7,1.1)))) for i,p in enumerate(spread(40,.95,4))],
 'wok':lambda:wok(1.12),'pot':lambda:pot(2.5,1.75),'mortar':lambda:mortar_(),'pestle':lambda:pestle_(),'spatula':lambda:spatula(),'spoon':lambda:spoon(3.6,1.3),'bowl':lambda:bowl_('#f4efe4',2.55),'plate':lambda:plate_(1.08)}
def omelet_():
    s=open(os.path.join(_m,'paint_omelet.py')).read(); s=s[s.index('def lin('):s.index("if WHAT=='omelet'")]; g=dict(globals()); exec(s,g); plate_(1.08); g['omelet']('gold',(-.1,.1,.32),1.9,.4,None,1,20)
ITEM['dish-omelet']=omelet_
def wipe():
    global CN
    CN=None
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def keep():
    """ลบของที่อยู่นอกฉาก/ย่อหาย แล้วคืน mesh ที่เหลือ"""
    bpy.context.view_layer.update(); a=[]
    for o in list(bpy.data.objects):
        if o.type=='MESH' and o.visible_shadow and o.matrix_world.translation.z<5 and max(o.matrix_world.to_scale())>.012 and len(o.data.polygons): a.append(o)
    ok=set(a)
    for o in a:
        while o.parent: o=o.parent; ok.add(o)
    for o in list(bpy.data.objects):
        if o not in ok: bpy.data.objects.remove(o)
    return a
def base(m):
    """สีหลักของวัสดุ: ค่ากลางของ ramp · วัสดุแบบ om ใช้สีวัตถุ (คืน None)"""
    r=[n for n in m.node_tree.nodes if n.type=='VALTORGB']
    if not r: return None
    e=r[0].color_ramp.elements; return tuple(sum(x.color[i] for x in e)/len(e) for i in range(3))
def glb(a,p):
    dg=bpy.context.evaluated_depsgraph_get(); tot=sum(sum(len(q.vertices)-2 for q in o.data.polygons) for o in a); ratio=min(1,19000/tot)
    b=bmesh.new(); col=b.loops.layers.float_color.new('Color'); mats=[]
    for name,me_,tr in(('food',0,0),('metal',.8,0),('liquid',0,1)):
        m=bpy.data.materials.new(name); m.use_nodes=True; I=m.node_tree.nodes['Principled BSDF'].inputs; at=m.node_tree.nodes.new('ShaderNodeVertexColor'); at.layer_name='Color'; m.node_tree.links.new(at.outputs[0],I['Base Color']); I['Roughness'].default_value=.6 if not me_ else .35; I['Metallic'].default_value=me_; mats.append(m)
    for o in a:
        k=o.modifiers.new('dec','DECIMATE') if ratio<1 and len(o.data.polygons)>60 else None
        if k: k.ratio=ratio
        bpy.context.view_layer.update(); dg.update(); e=o.evaluated_get(dg); me=e.to_mesh(); m=o.material_slots[0].material; P=m.node_tree.nodes.get('Principled BSDF'); mt=1 if P and P.inputs['Metallic'].default_value>.5 else 0; c=base(m) or tuple(o.color)[:3]
        cv=None
        if 'col' in me.color_attributes: q=me.color_attributes['col']; cv=[tuple(x.color)[:3] for x in q.data]; dom=q.domain
        nv,nf=len(b.verts),len(b.faces); b.from_mesh(me); b.verts.ensure_lookup_table(); b.faces.ensure_lookup_table(); bmesh.ops.transform(b,matrix=o.matrix_world,verts=b.verts[nv:])
        for f in b.faces[nf:]:
            f.material_index=mt; f.smooth=True
            for l in f.loops: l[col]=(*(cv[l.vert.index-nv if dom=='POINT' else l.index] if cv else c),1)
        e.to_mesh_clear(); k and o.modifiers.remove(k)
    me=bpy.data.meshes.new('g'); b.to_mesh(me); b.free(); [me.materials.append(m) for m in mats[:2]]; g=bpy.data.objects.new(os.path.basename(p),me); bpy.context.collection.objects.link(g)
    [o.select_set(False) for o in bpy.data.objects]; g.select_set(True); bpy.context.view_layer.objects.active=g
    bpy.ops.export_scene.gltf(filepath=p+'.glb',use_selection=True,export_format='GLB',export_vertex_color='MATERIAL',export_animations=False); n=sum(len(q.vertices)-2 for q in me.polygons); bpy.data.objects.remove(g); return n
def shot(a,p,flat):
    V=np.concatenate([np.array([o.matrix_world@Vector(c) for c in o.bound_box]) for o in a]); mid=(V.min(0)+V.max(0))/2; el=math.radians(48); d=Vector((0,-math.cos(el),math.sin(el))); cd=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(c); cd.type='ORTHO'; c.location=Vector(mid)+d*30; c.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); bpy.context.view_layer.update()
    W=np.array([c.matrix_world.inverted()@Vector(v) for v in V]); q=(W.min(0)+W.max(0))/2; c.location+=c.matrix_world.to_3x3()@Vector((q[0],q[1],0)); cd.ortho_scale=max(np.ptp(W[:,0]),np.ptp(W[:,1]))*1.04; s=bpy.context.scene; s.camera=c; L_(0); s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=True; s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=512; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='Standard'; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('TH','4')); s.render.filepath=p+'.png'; bpy.ops.render.render(write_still=True)
    im=Image.open(p+'.png'); im=im.crop(im.getchannel('A').point(lambda v:255*(v>8)).getbbox()); w=int(max(im.size)*1.06); bg=Image.new('RGBA',(w,w)); bg.paste(im,((w-im.width)//2,(w-im.height)//2)); im=bg; im.resize((256,256),Image.LANCZOS).save(p+'.webp',quality=88); os.remove(p+'.png')
L_=lights
os.makedirs(DST,exist_ok=True)
for nm in PICK or [*DISH,*ITEM]:
    wipe(); stage(nm in DISH)
    if nm in DISH: SCN[DISH[nm]][0]()(.985 if nm!='dish-somtam' else .93); contain()
    else: ITEM[nm]()
    a=keep(); r=[o for o in bpy.data.objects if not o.parent]; z=min((o.matrix_world@Vector(c)).z for o in a for c in o.bound_box)
    for o in r: o.location.z-=z
    bpy.context.view_layer.update(); p=os.path.join(DST,nm); k=bpy.data.collections.new(nm); [k.objects.link(o) for o in bpy.data.objects]; k.asset_mark(); bpy.data.libraries.write(p+'.blend',{k},compress=True); bpy.data.collections.remove(k)
    n=glb(a,p); shot(a,p,0); print('MODEL',nm,len(a),'ชิ้น',n,'tri','blend %dk glb %dk'%(os.path.getsize(p+'.blend')/1024,os.path.getsize(p+'.glb')/1024),flush=True)
