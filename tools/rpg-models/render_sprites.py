"""เรนเดอร์โมเดลใน .blend เป็นสไปรต์ชีท 8 ทิศของ Himavanta (Blender 5.x)

ใช้:  blender -b E:/rpg-build/models/vanguard_m.blend -P tools/rpg-models/render_sprites.py -- --kind knight --out <โฟลเดอร์>
      … --pack grid            ตารางเฟรมเท่ากัน โครง .json เดียวกับ render-sprites.mjs (himavanta-sprite-1)
      … --pack trim            ตัดขอบว่างแล้วจัดชิด โหลดด้วย scene.load.atlas ของ Phaser ได้ตรงๆ (ชื่อเฟรมชุดเดียวกัน) — ค่าเริ่มต้น
      … --layer axe --frame 320 --span 3.75   ชั้นอาวุธใช้กรอบกว้างขึ้นที่สเกลเดิม (85.33 px/ม.) ปลายอาวุธยาวจึงไม่ล้นขอบ วางทับตัวที่จุด origin ของแต่ละชีท
      … --stills               ภาพนิ่งใกล้ หน้า/ข้าง/หลัง/เฉียง แทนชีท

ไฟล์ .blend ต้องมีกระดูกที่มี custom property "himavanta_anims" = [[ท่า, จำนวนเฟรม, ก้าว], …] และแอ็กชันชื่อเดียวกับท่า
ตัวละครหันหา -Y ในท่าพัก · มุมกล้องเท่ากับ models3d.js: orthographic ก้ม 30°
"""

import argparse
import json
import math
import os
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hands

WORN = []  # ชุดที่ dress() สวมล่าสุด ใช้เลือกรูปมือ
ROWS = [4, 3, 2, 1, 0, 7, 6, 5]  # แถวของชีทต่อทิศของเกม (0=ขวา 1=ขวาล่าง 2=ลง 3=ซ้ายล่าง 4=ซ้าย 5=ซ้ายบน 6=ขึ้น 7=ขวาบน)
MAX_SIDE = 4096  # เพดานเทกซ์เจอร์ที่ iPhone ทุกรุ่นรับได้
TILT = math.radians(30)


def light(name, loc, target, power, color, size):
    li = bpy.data.lights.new(name, "AREA")
    li.energy, li.color, li.size = power, color, size
    o = bpy.data.objects.new(name, li)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)


def studio(k=1.0):
    """แสงชุดเดียวกันทุกตัว: แดดอุ่นจากซ้ายบน ฟ้าเติมจากขวา ขอบแสงหลังสองดวงให้ตัวแยกจากพื้นหญ้า
    k = ของสูงกว่าคนกี่เท่า (ต้นไม้ บ้าน): เลื่อนไฟออกและเพิ่มกำลังตาม จึงสว่างเท่ากับที่ตกบนตัวละคร"""
    mid = (0, 0, k)
    for name, loc, power, color, size in (
        ("key", (-3.2, -3.4, 5.0), 660, (1.0, 0.9, 0.74), 1.6),
        ("fill", (4.2, -3.0, 2.0), 240, (0.66, 0.8, 1.0), 3.5),
        ("rim_warm", (3.0, 3.6, 3.6), 480, (1.0, 0.84, 0.56), 1.4),
        ("rim_cool", (-3.6, 3.2, 2.8), 340, (0.6, 0.88, 1.0), 1.4),
    ):
        light(name, tuple(v * k for v in loc), mid, power * k * k, color, size * k)
    w = bpy.data.worlds.new("studio")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    tc, sep, ramp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs[1].default_value = -1
    nt.links.new(sep.outputs[2], r.inputs[0])
    nt.links.new(r.outputs[0], ramp.inputs[0])
    el = ramp.color_ramp.elements
    el[0].color, el[1].color = (0.05, 0.055, 0.035, 1), (0.42, 0.52, 0.66, 1)
    for pos, c in ((0.46, (0.12, 0.12, 0.08, 1)), (0.53, (0.85, 0.8, 0.68, 1)), (0.68, (0.36, 0.44, 0.55, 1))):
        el.new(pos).color = c
    nt.links.new(ramp.outputs[0], nt.nodes["Background"].inputs["Color"])
    nt.nodes["Background"].inputs["Strength"].default_value = 1.0


def setup(engine, samples, size):
    sc = bpy.context.scene
    if engine == "CYCLES":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = kind
                prefs.get_devices()
            except TypeError:
                continue
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                break
    sc.render.engine = "CYCLES" if engine == "CYCLES" else "BLENDER_EEVEE"
    if engine == "CYCLES":
        sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = samples, True, 5
        sc.render.use_persistent_data = True
    else:
        sc.eevee.taa_render_samples = samples
        sc.eevee.use_raytracing = True
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    im = sc.render.image_settings
    im.file_format, im.color_mode, im.color_depth = "PNG", "RGBA", "8"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc, cam


def aim(cam, loc, target):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def dress(wear, layer):
    """wear = ชุดที่สวม (ชื่อคอลเลกชัน) · layer = วาดเฉพาะชุดเหล่านี้ ที่เหลือเจาะเป็นช่องใสตรงที่บัง จึงวางทับชีทตัวได้พอดี"""

    def walk(lc):
        for c in lc.children:
            yield c
            yield from walk(c)

    groups = {c.name: c for c in walk(bpy.context.view_layer.layer_collection) if any(o.type == "MESH" for o in c.collection.objects)}
    missing = [n for n in wear + layer if n not in groups]
    if missing:
        raise SystemExit(f"ไม่มีชุด {', '.join(missing)} ในไฟล์นี้ (มี: {', '.join(groups)})")
    WORN[:] = wear
    for n, c in groups.items():
        on = n in wear if wear else not c.collection.hide_render
        c.collection.hide_render, c.collection.hide_viewport = not on, not on
        c.holdout = bool(layer) and n not in layer
    for o in bpy.data.objects:  # ผิว/ผ้าชั้นในที่ชุดคลุมมิดไม่ต้องวาด จึงไม่โผล่ทะลุตอนงอข้อ
        for m in [m for m in o.modifiers if m.type == "MASK"]:
            o.modifiers.remove(m)
        for g in [g.name for g in o.vertex_groups if g.name.startswith("under:") and g.name[6:] in wear]:
            m = o.modifiers.new(g, "MASK")
            m.vertex_group, m.invert_vertex_group, m.threshold = g, True, 0.5


def set_pose(rig, action, frame):
    rig.animation_data.action = bpy.data.actions[action]
    bpy.context.scene.frame_set(frame)
    step = next((s for name, _, s in json.loads(rig["himavanta_anims"]) + json.loads(rig.get("himavanta_more", "[]")) if name == action), 1)
    hands.pose(rig, WORN, action, (frame - 1) / step)
    bpy.context.view_layer.update()


def face(rig, direction):
    rig.rotation_mode = "XYZ"
    rig.rotation_euler = (0, 0, math.radians(90 - direction * 45))


def shot(sc, path, pose):
    if not path.exists():
        pose()
        part = path.with_name(f"{path.stem}.{os.getpid()}.tmp.png")  # เปลี่ยนชื่อเมื่อเขียนครบ โปรแกรมล่มกลางทางจะไม่เหลือเฟรมเสีย
        sc.render.filepath = str(part)
        bpy.ops.render.render(write_still=True)
        part.replace(path)
    im = bpy.data.images.load(str(path))
    im.alpha_mode = "CHANNEL_PACKED"
    px = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    a = px.reshape(im.size[1], im.size[0], 4)[::-1].copy()
    bpy.data.images.remove(im)
    return a


def save_webp(a, path, quality):
    h, w = a.shape[:2]
    im = bpy.data.images.new("sheet", w, h, alpha=True)
    im.alpha_mode = "CHANNEL_PACKED"
    im.pixels.foreach_set(a[::-1].astype(np.float32).ravel())
    im.file_format, im.filepath_raw = "WEBP", str(path)
    im.save(quality=quality)
    bpy.data.images.remove(im)


def shadow_only(sc, pivot):
    """เหลือเฉพาะเงาบนพื้นแบบเดียวกับของในฉาก (render_props.shadow_pass) + ฟ้าจางทั้งโดม จุดที่เท้าแตะพื้นจึงเข้มกว่าปลายเงา"""
    for o in list(sc.objects):
        if o.type == "LIGHT":
            bpy.data.objects.remove(o)
        elif o.type not in ("CAMERA", "EMPTY", "ARMATURE"):
            o.visible_camera = False
    w = bpy.data.worlds.new("sky")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.42
    sc.world = w
    me, s = bpy.data.meshes.new("catch"), 14
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [[0, 1, 2, 3]])
    p = bpy.data.objects.new("catch", me)
    sc.collection.objects.link(p)
    p.is_shadow_catcher = True
    li = bpy.data.lights.new("sun", "SUN")
    li.energy, li.angle = 3, math.radians(7)
    o = bpy.data.objects.new("sun", li)
    o.rotation_euler = Vector((3.2, 3.4, -7.2)).to_track_quat("-Z", "Y").to_euler()
    o.parent = pivot
    sc.collection.objects.link(o)


def pack(boxes):
    """จัดกล่อง (w, h) เป็นชั้นๆ เรียงจากสูงไปเตี้ย → (ตำแหน่ง, กว้าง, สูง) เลือกความกว้างที่กินที่น้อยสุด"""
    order = sorted(range(len(boxes)), key=lambda i: -boxes[i][1])
    best = None
    for width in range(1024, MAX_SIDE + 1, 64):
        pos, x, y, row = [None] * len(boxes), 0, 0, 0
        for i in order:
            w, h = boxes[i]
            if x + w > width:
                x, y, row = 0, y + row, 0
            pos[i] = (x, y)
            x, row = x + w, max(row, h)
        height = y + row
        if height <= MAX_SIDE and (best is None or width * height < best[1] * best[2]):
            best = (pos, width, height)
    if best is None:
        raise SystemExit(f"เฟรมรวมกันเกิน {MAX_SIDE}px ต่อด้าน — ลด --frame หรือจำนวนเฟรม")
    return best


def sheet(a, rig, anims):
    if a.pack == "grid":
        # แถวละทิศเหมือนชีทเดิม · กว้างเกินเพดานให้ท่าที่เหลือลงแถบถัดไป (แถว + 8×แถบ)
        at, band, x = {}, 0, 0
        for anim, n, _ in anims:
            if x + n > MAX_SIDE // a.frame:
                band, x = band + 1, 0
            at[anim], x = (x, band), x + n
        w = max(at[k][0] + n for k, n, _ in anims) * a.frame
        if (band + 1) * 8 * a.frame > MAX_SIDE:
            raise SystemExit(f"ตารางสูง {(band + 1) * 8 * a.frame}px เกิน {MAX_SIDE}px — ใช้ --pack trim หรือลด --frame")
    sc, cam = setup(a.engine, a.samples, (a.frame, a.frame))
    studio()
    cam.data.type, cam.data.ortho_scale = "ORTHO", a.span
    target = Vector((0, 0, a.center))
    aim(cam, target + Vector((0, -math.cos(TILT), math.sin(TILT))) * 10, target)
    # หมุนกล้องกับไฟรอบตัวแทนการหมุนตัว (ภาพเท่ากัน ฉากหลังไล่สีตามความสูงอย่างเดียว) Cycles ไม่ต้องสร้างผิวใหม่ทุกทิศ
    pivot = bpy.data.objects.new("pivot", None)
    sc.collection.objects.link(pivot)
    for o in [cam, *(o for o in sc.objects if o.type == "LIGHT" and o.name in ("key", "fill", "rim_warm", "rim_cool"))]:
        o.parent = pivot
    if a.shadow:
        shadow_only(sc, pivot)
    face(rig, 2)
    origin = round(0.5 + a.center * math.cos(TILT) / a.span, 4)  # แถวพิกเซลของพื้นใต้เท้า (สัดส่วนจากบน)
    names, shots = [], []
    dirs = [int(x) for x in a.only_dirs.split(",")] if a.only_dirs else list(range(0, 8, 8 // a.dirs))
    with tempfile.TemporaryDirectory() as tmp:
        cache = Path(a.cache or tmp)
        now = None
        for anim, n, step in anims:  # หมุนครบทุกทิศก่อนเปลี่ยนท่า: คำนวณผิวตามกระดูกครั้งเดียวต่อท่า
            for i in range(n):
                for d in dirs:

                    def pose(d=d, anim=anim, at=1 + i * step):
                        nonlocal now
                        if now != (anim, at):
                            set_pose(rig, anim, at)
                            now = (anim, at)
                        pivot.rotation_euler = (0, 0, math.radians((d - 2) * 45))

                    names.append((anim, d, i))
                    shots.append(shot(sc, cache / f"{a.kind}_{anim}_{d}_{i}_{a.frame}.png", pose))
    clipped = [f"{k}_{d}_{i}" for (k, d, i), s in zip(names, shots) if max(s[0, :, 3].max(), s[-1, :, 3].max(), s[:, 0, 3].max(), s[:, -1, 3].max()) > 0.02]
    if clipped:
        print(f"เตือน: ล้นขอบเฟรม {len(clipped)} เฟรม: {', '.join(clipped[:8])}")
    if a.grade:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from grade_heroes import grade

        shots = [grade(im, *a.grade) for im in shots]
    if a.shadow:  # สีดำล้วน เก็บแต่ความเข้ม
        for s in shots:
            s[:, :, :3] = 0
            s[:, :, 3] = np.clip((s[:, :, 3] - 0.03) / 0.97, 0, 1)
    out = Path(a.out).resolve()  # Blender เขียนภาพด้วยเส้นทางสัมพัทธ์ไม่ได้
    out.mkdir(parents=True, exist_ok=True)
    cols, frames, layout = sum(n for _, n, _ in anims), {}, [[k, n] for k, n, _ in anims]
    meta = {"frame": a.frame, "dirs": len(dirs), "rowOf": ROWS, "cols": cols, "anims": layout, "origin": [0.5, origin]}
    if a.pack == "grid":
        img = np.zeros(((band + 1) * 8 * a.frame, w, 4), np.float32)
        for (k, d, i), s in zip(names, shots):
            fx, fy = (at[k][0] + i) * a.frame, (ROWS[d] + 8 * at[k][1]) * a.frame
            img[fy : fy + a.frame, fx : fx + a.frame] = s
            frames[f"{a.kind}_{k}_{d}_{i}"] = {"x": fx, "y": fy}
        meta = {"format": "himavanta-sprite-1", **meta, "bands": band + 1, "frames": frames}
    else:
        boxes, cuts = [], []
        for s in shots:
            ys, xs = np.nonzero(s[:, :, 3] > 0.004)
            if not len(ys):  # ชั้นแยก (--layer) ที่ถูกตัวบังทั้งเฟรม
                ys = xs = np.array([a.frame // 2])
            x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            cuts.append((int(x0), int(y0), int(x1 - x0), int(y1 - y0)))
            boxes.append((cuts[-1][2] + 2, cuts[-1][3] + 2))  # เว้น 2px กันสีรั่วตอนย่อขยาย
        pos, w, h = pack(boxes)
        img = np.zeros((h, w, 4), np.float32)
        for (k, d, i), s, (cx, cy, cw, ch), (px, py) in zip(names, shots, cuts, pos):
            img[py : py + ch, px : px + cw] = s[cy : cy + ch, cx : cx + cw]
            frames[f"{a.kind}_{k}_{d}_{i}"] = {
                "frame": {"x": px, "y": py, "w": cw, "h": ch}, "rotated": False, "trimmed": True,
                "spriteSourceSize": {"x": cx, "y": cy, "w": cw, "h": ch}, "sourceSize": {"w": a.frame, "h": a.frame},
            }  # fmt: skip
        meta = {"format": "himavanta-sprite-2", **meta, "meta": {"image": a.kind + ".webp", "size": {"w": w, "h": h}, "scale": "1"}, "frames": frames}
    img[img[:, :, 3] < 0.004] = 0
    save_webp(img, out / f"{a.kind}.webp", a.quality)
    (out / f"{a.kind}.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    h, w = img.shape[:2]
    print(f"{a.kind}: {len(shots)} เฟรม · {w}x{h} · ไฟล์ {(out / (a.kind + '.webp')).stat().st_size / 1024:.0f} KB · หน่วยความจำภาพ {w * h * 4 / 1048576:.1f} MB")


def stills(a, rig):
    """ภาพนิ่งใกล้สำหรับตรวจแบบ: เต็มตัว 4 มุม + ครึ่งตัว"""
    sc, cam = setup(a.engine, a.samples, (720, 960))
    studio()
    pose = a.pose.split(":")
    set_pose(rig, pose[0], int(pose[1]) if len(pose) > 1 else 1)
    out = Path(a.out).resolve()  # Blender เขียนภาพด้วยเส้นทางสัมพัทธ์ไม่ได้
    out.mkdir(parents=True, exist_ok=True)
    cam.data.lens = 85
    for name, turn, z, dist, height in (
        ("front", 0, 1.02, 6.3, 1.5),
        ("side", 90, 1.02, 6.3, 1.5),
        ("back", 180, 1.02, 6.3, 1.5),
        ("quarter", 38, 1.02, 6.3, 2.2),
        ("bust", 24, 1.56, 2.5, 1.75),
        ("face", 0, 1.66, 1.35, 1.7),
        ("face34", 38, 1.66, 1.35, 1.7),
    ):
        if a.only and name not in a.only.split(","):
            continue
        rig.rotation_mode, rig.rotation_euler = "XYZ", (0, 0, math.radians(turn))
        bpy.context.view_layer.update()
        at = Vector((0, 0, z))
        if name.startswith("face"):  # ตามหัวในท่าปัจจุบัน
            at = rig.matrix_world @ rig.pose.bones["head"].center - Vector((0, 0, 0.02))
        aim(cam, (at.x, at.y - dist, height + at.z - z), at)
        sc.render.filepath = str(out / f"{a.kind}-{name}.png")
        bpy.ops.render.render(write_still=True)


def with_quiver(names, wear):
    """หญิง: กระบอกลูกธนูเป็นชุดแยก เลือกแบบแนบเสื้อหรือแบบทับเกราะตามชุดที่สวม"""
    if "bow" not in names or "quiver_light" not in bpy.data.collections:
        return names
    return [*names, "quiver_over" if any(x.startswith(("body_", "royal")) for x in wear) else "quiver_light"]


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--kind", default="knight", help="ชื่อไฟล์และคำนำหน้าชื่อเฟรม")
    ap.add_argument("--out", required=True)
    ap.add_argument("--wear", default="", help="ชุดที่สวม คั่นด้วยจุลภาค เช่น body,hair,cloth,body_ev,sword (ค่าเริ่มต้น = ตามที่บันทึกในไฟล์)")
    ap.add_argument("--layer", default="", help="วาดเฉพาะชุดนี้เป็นชั้นแยก เช่น sword (ชุดอื่นที่สวมบังเป็นช่องใส)")
    ap.add_argument("--dirs", type=int, default=8, choices=(4, 8))
    ap.add_argument("--frame", type=int, default=256, help="ขนาดเฟรม (px)")
    ap.add_argument("--span", type=float, default=3.0, help="ความกว้างโลกที่หนึ่งเฟรมเห็น (เมตร)")
    ap.add_argument("--center", type=float, default=1.05, help="ความสูงที่กล้องเล็ง (เมตร)")
    ap.add_argument("--pack", default="trim", choices=("grid", "trim"))
    ap.add_argument("--cache", default="", help="โฟลเดอร์เก็บเฟรมที่เรนเดอร์แล้ว: เฟรมที่มีอยู่จะไม่เรนเดอร์ซ้ำ จึงแบ่ง --only-dirs ให้หลายโปรเซสแล้วรวมชีทตอนท้ายได้ (แก้โมเดลแล้วใช้โฟลเดอร์ใหม่)")
    ap.add_argument("--only-dirs", default="", help="เรนเดอร์บางทิศ เช่น 1,2 (ไว้ตรวจท่า)")
    ap.add_argument("--anims", default="", help="เลือกบางท่า คั่นด้วยจุลภาค (ค่าเริ่มต้น = ทุกท่า + ท่าโจมตีของอาวุธที่ถือ: atk, atk_bow หรือ atk_staff)")
    ap.add_argument("--engine", default="CYCLES", choices=("CYCLES", "EEVEE"))
    ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--quality", type=int, default=88)
    ap.add_argument("--grade", type=float, nargs=3, metavar=("GAMMA", "SAT", "RIM"), help="ปรับแสงชุดเดียวกับชีทตัวผู้เล่น (มอนและบอสใช้ 0.95 1.12 0.2)")
    ap.add_argument("--shadow", action="store_true", help="เรนเดอร์เฉพาะเงาบนพื้นแทนตัว (ใช้ --frame ครึ่งหนึ่งของชีทตัว span/center เท่าเดิม)")
    ap.add_argument("--stills", action="store_true")
    ap.add_argument("--only", default="", help="ภาพนิ่งบางมุม: front,side,back,quarter,bust,face,face34")
    ap.add_argument("--pose", default="idle", help="ท่าของภาพนิ่ง ท่า:เฟรม เช่น atk_bow:7 (เฟรม = 1 + ลำดับ × ก้าว)")
    a = ap.parse_args(argv)
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    wear = a.wear.split(",")
    if any(x.startswith("helm_") or x == "royal" for x in wear):  # สวมหมวก: เปลี่ยนเป็นผมใต้หมวก จุก/มวย/ผ้าคาดจึงไม่ทะลุ
        wear = ["hair_under" if x == "hair" else x for x in wear]
    wear = [x for x in wear if x]
    dress(with_quiver(wear, wear), with_quiver([x for x in a.layer.split(",") if x], wear))
    if a.stills:
        stills(a, rig)
        return
    anims = json.loads(rig["himavanta_anims"])
    if a.anims:
        have = {x[0]: x for x in anims + json.loads(rig.get("himavanta_more", "[]"))}  # ท่าสกิล (skills.py) อยู่ใน himavanta_more
        anims = [have[x] for x in a.anims.split(",")]
    else:  # ท่าโจมตีท่าเดียวตามอาวุธที่ถือ จึงได้ 256 เฟรมเท่ากันทุกชีท
        swap = json.loads(rig.get("himavanta_atk", "{}"))
        use = next((swap[x] for x in (a.wear + "," + a.layer).split(",") if x in swap), "atk")
        anims = [x for x in anims if x[0] == use or not x[0].startswith("atk")]
    sheet(a, rig, anims)


if __name__ == "__main__":
    main()
