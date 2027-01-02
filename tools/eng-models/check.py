"""ตรวจ .glb ที่ส่งออกแล้ว: ชื่อชิ้น ขนาด จำนวนสามเหลี่ยม วัสดุ และการทะลุกันตอนหมุน

blender -b --python-exit-code 1 -P tools/eng-models/check.py -- engine
"""

import itertools
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from kit import MATERIALS

GLB = Path(__file__).resolve().parents[2] / "assets" / "eng" / "glb"
PARTS = json.loads((GLB / "parts.json").read_text("utf-8"))
NAMES = {
    "engine": "housing crank rod piston valve_in valve_out cam spark",
    "motor": "housing stator coil_a coil_b coil_c rotor shaft fan",
    "pump": "housing impeller shaft seal",
    "transformer": "tank core lv_a lv_b lv_c hv_a hv_b hv_c bushing radiator",
    "gearbox": "housing clutch input counter output gear_1 gear_2 gear_3 sleeve",
    "differential": "pinion ring carrier spider_1 spider_2 side_l side_r axle_l axle_r",
    "bogie": "frame wheelset_1 wheelset_2 spring_1 spring_2 rail_l rail_r",
    "turbofan": "housing fan compressor combustor turbine_hp turbine_lp shaft nozzle",
    "lab-tensile": "frame crosshead grip_top grip_bottom specimen neck",
    "lab-press": "frame platen_top platen_bottom cube cracks",
    "lab-hydraulic": "tank pump valve pipe_small pipe_large gauge_1 gauge_2 flowmeter",
    "lab-electronics": "scope generator board resistor inductor capacitor"
    " probe_1 probe_2 knob_f",
    "lab-survey": "tripod base alidade telescope bubble prism pole",
    "lab-heat": "furnace furnace_door tongs tank_water tank_oil specimen"
    " hardness_tester indenter",
    "lab-shear": "box_top box_bottom soil_top soil_bottom weight ram",
    "lab-jar": "frame beaker paddle",
    "lab-lathe": "bed chuck workpiece tool carriage cross_slide tailstock",
    "lab-titration": "stand burette tap flask ph_meter",
    "lab-motor": "base motor coupling brake torque_arm power_meter tachometer",
    "lab-tunnel": "tunnel window fan airfoil balance",
    "lab-panel": "cabinet door breaker lock tag tester earth_lead",
}
FLUID = {"water", "oil", "floc"}  # ของไหลทะลุชิ้นอื่นได้


def turn(z_deg):
    """หมุนรอบแกน Z ของ .glb (= แกน -Y ใน Blender)"""
    return Matrix.Rotation(math.radians(z_deg), 4, Vector((0, -1, 0)))


def move(x, y):
    """เลื่อนตามแกน X, Y ของ .glb"""
    return Matrix.Translation((x, 0, y))


def pose_engine(a, home):
    p, rad = PARTS["engine"], math.radians(a)
    r, length = p["crank_radius"], p["rod_length"]
    side, up = r * math.sin(rad), r * math.cos(rad)
    lift = math.sqrt(length**2 - side**2)
    out = {
        "crank": home["crank"] @ turn(-a),
        "cam": home["cam"] @ turn(-a / 2),
        "rod": home["crank"]
        @ move(side, up)
        @ turn(math.degrees(math.asin(side / length))),
        "piston": home["crank"] @ move(0, up + lift),
    }
    for name, v in p["valves"].items():
        x = ((a - v["open"]) % 720) / (v["close"] - v["open"])
        s = p["rocker_max_deg"] * math.sin(math.pi * x) ** 2 if x < 1 else 0
        d = p["rocker_arm"] * math.sin(math.radians(s))
        out[v["rocker"]] = home[v["rocker"]] @ turn(v["rocker_sign"] * s)
        out[name] = home[name] @ move(v["down"][0] * d, v["down"][1] * d)
    return out


def pose_gearbox(step, home):
    a, gear = step
    p = PARTS["gearbox"]
    t, ratio, shift = p["teeth"], p["ratio"], p["shift"].get(gear)
    out = {
        n: home[n] @ turn(-a) for n in ("flywheel", "pressure_plate", "clutch", "input")
    }
    out["counter"] = home["counter"] @ turn(a * t["input"] / t["counter_drive"])
    for g, r in ratio.items():
        out[g] = home[g] @ turn(-a / r)
    spun = turn(-a / ratio[gear]) if shift else turn(0)
    for n in ("output", "sleeve", "sleeve_3"):
        out[n] = home[n] @ spun
    if shift:
        n = shift["sleeve"]
        out[n] = Matrix.Translation((0, -shift["z"], 0)) @ out[n]
    return out


def pose_differential(step, home):
    c, d = step
    t = PARTS["differential"]["teeth"]
    own = d * t["side"] / t["spider"]

    def up(deg):  # รอบแกน Y ของ .glb
        return Matrix.Rotation(math.radians(deg), 4, "Z")

    drive = Matrix.Rotation(math.radians(-c * t["ring"] / t["pinion"]), 4, "X")
    return {
        **{n: home[n] @ turn(c) for n in ("ring", "carrier")},
        **{n: home[n] @ turn(c + d) for n in ("side_l", "axle_l")},
        **{n: home[n] @ turn(c - d) for n in ("side_r", "axle_r")},
        "pinion": home["pinion"] @ drive,
        "spider_1": home["spider_1"] @ turn(c) @ up(-own),
        "spider_2": home["spider_2"] @ turn(c) @ up(own),
    }


def pose_bogie(x, home):
    """ระยะทางเป็นจำนวนเท่าของช่วงส่าย; ส่ายไปข้าง เอียง และหมุนตามระยะทาง"""
    p = PARTS["bogie"]
    wave, amp = p["hunting_wavelength"], p["flange_clearance"] * 0.6
    out = {}
    for n, shift in (("1", 0), ("2", p["wheelbase"])):
        phase = math.tau * (x - shift / wave)
        side = amp * math.sin(phase)
        yaw = amp * math.tau / wave * math.cos(phase)
        roll = p["conicity"] * side / p["half_contact"]
        sway = (
            Matrix.Translation((0, -side, 0))
            @ Matrix.Rotation(yaw, 4, "Z")
            @ Matrix.Rotation(-roll, 4, "X")
        )
        out[f"spring_{n}"] = home[f"spring_{n}"] @ sway
        spun = turn(math.degrees(x * wave / p["wheel_radius"]))
        out[f"wheelset_{n}"] = home[f"wheelset_{n}"] @ sway @ spun
    return out


def pose_turbofan(a, home):
    k = PARTS["turbofan"]["spool_ratio"]
    return {
        **{n: home[n] @ turn(a) for n in ("fan", "shaft", "turbine_lp")},
        **{n: home[n] @ turn(a * k) for n in ("compressor", "turbine_hp")},
    }


def spin(*names):
    """ชิ้นที่หมุนรอบเพลาเดียวกันทั้งชุด"""
    return lambda a, home: {n: home[n] @ turn(a) for n in names}


POSES = {
    "engine": (pose_engine, range(0, 720, 10)),
    "motor": (spin("rotor", "shaft", "fan"), range(0, 360, 5)),
    "pump": (spin("impeller", "shaft"), range(0, 360, 5)),
    "transformer": (spin(), [0]),
    "gearbox": (
        pose_gearbox,
        [(a, None) for a in range(0, 360, 7)]
        + [(a, g) for g in ("gear_1", "gear_2", "gear_3") for a in range(0, 360, 20)],
    ),
    "bogie": (pose_bogie, [i / 36 for i in range(36)]),
    "turbofan": (pose_turbofan, range(0, 360, 10)),
    "differential": (
        pose_differential,
        [(c, 0) for c in range(0, 360, 7)] + [(c, c * 0.37) for c in range(0, 360, 7)],
    ),
}


def pose_lab(name):
    """ท่าจาก moves/follow ใน parts.json: v = {ตัวปรับ: 0-1}"""
    data = PARTS[name]

    def up(v):
        return Vector((v[0], -v[2], v[1]))

    def pose(values, home):
        own = {k: m.copy() for k, m in home.items()}
        for control, v in values.items():
            for ob, m in data["moves"][control].items():
                if "slide" in m:
                    own[ob] = Matrix.Translation(up(m["slide"]) * v) @ own[ob]
                else:
                    spun = Matrix.Rotation(math.radians(m["deg"] * v), 4, up(m["axis"]))
                    own[ob] = own[ob] @ spun

        def world(ob):
            lead = data["follow"].get(ob)
            return world(lead) @ home[lead].inverted() @ own[ob] if lead else own[ob]

        return {k: world(k) for k in home}

    return pose


def lab_steps(name):
    """ทีละตัวปรับ 13 ระดับ แล้วทุกตัวพร้อมกันที่ต่ำ-กลาง-สูง"""
    controls = list(PARTS[name]["moves"])
    steps = [{c: k / 12} for c in controls for k in range(13)]
    levels = (0, 0.5, 1) if len(controls) < 5 else (0, 1)
    return steps + [
        dict(zip(controls, v, strict=True))
        for v in itertools.product(levels, repeat=len(controls))
    ]


POSES.update({n: (pose_lab(n), lab_steps(n)) for n in PARTS if "moves" in PARTS[n]})


def explode(name, home, f=1.0):
    off = PARTS[name]["explode"]
    return {
        k: Matrix.Translation((off[k][0] * f, -off[k][2] * f, off[k][1] * f)) @ m
        for k, m in home.items()
        if k in off
    }


def check(name):
    bad = []
    path = GLB / f"{name}.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    obs = {o.name: o for o in bpy.data.objects if o.type == "MESH"}
    bpy.context.view_layer.update()
    tris = sum(len(o.data.polygons) for o in obs.values())
    size = path.stat().st_size
    print(f"{name}: {size / 1000:.1f} KB, {tris} สามเหลี่ยม, {len(obs)} ชิ้น")
    missing = set(NAMES[name].split()) - set(obs)
    extra = sorted(set(obs) - set(NAMES[name].split()))
    print("  ชิ้นนอกตาราง:", extra or "ไม่มี")
    mats = {m.name for o in obs.values() for m in o.data.materials}
    pts = [o.matrix_world @ v.co for o in obs.values() for v in o.data.vertices]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    span = [h - q for h, q in zip(hi, lo)]
    print("  ขนาด X Y Z (.glb):", *(round(span[i], 3) for i in (0, 2, 1)))
    tests = {
        f"ขาดชิ้น {missing}": missing,
        "ไฟล์เกิน 300 KB": size > 300_000,
        "สามเหลี่ยมเกิน 15,000": tris > 15_000,
        f"วัสดุนอกชุด {mats}": mats - set(MATERIALS),
        "ด้านยาวสุดไม่ใช่ 2": abs(max(span) - 2) > 1e-3,
        "ศูนย์กลางไม่อยู่ที่ 0": any(abs(h + q) > 2e-3 for h, q in zip(hi, lo)),
        "มีกล้อง ไฟ หรือ animation": bpy.data.cameras
        or bpy.data.lights
        or bpy.data.actions,
        "มีลายผิว": bpy.data.images,
    }
    for o in obs.values():
        turned = o.matrix_world.to_3x3() - Matrix.Identity(3)
        tests[f"{o.name} ยังไม่ apply rotation/scale"] = any(
            abs(v) > 1e-5 for row in turned for v in row
        )
    bad += [k for k, v in tests.items() if v]

    pose, steps = POSES[name]
    home = {k: o.matrix_world.copy() for k, o in obs.items()}
    hits = {}
    swap = PARTS[name].get("hidden", {})
    fluid = {k for k, o in obs.items() if {m.name for m in o.data.materials} <= FLUID}
    lost = set(obs) ^ set(PARTS[name]["explode"])
    if lost:
        bad.append(f"ไม่มีระยะแยกชิ้นหรือชื่อเกิน {lost}")
    poses = [(a, pose(a, home)) for a in steps] + [("แยกชิ้น", explode(name, home))]
    for ob, spots in PARTS[name].get("stations", {}).items():
        for spot, v in spots.items():
            at = pose(PARTS[name].get("needs", {}).get(ob, {}), home)
            at[ob] = Matrix.Translation((v[0], -v[2], v[1])) @ at[ob]
            poses.append((f"{ob} ที่ {spot}", at))
    for a, moved in poses:
        world = {**home, **moved}
        trees = {}
        for k, o in obs.items():
            vs = [world[k] @ v.co for v in o.data.vertices]
            trees[k] = BVHTree.FromPolygons(vs, [p.vertices for p in o.data.polygons])
        for p, q in itertools.combinations(trees, 2):
            if p in fluid or q in fluid or swap.get(p) == q or swap.get(q) == p:
                continue
            if trees[p].overlap(trees[q]):
                hits.setdefault(f"{p} x {q}", []).append(a)
    print(f"  หมุนตรวจ {len(steps)} มุม + แยกชิ้น")
    bad += [f"ทะลุกัน {k} ที่ {v}" for k, v in hits.items()]
    for line in bad:
        print("  ไม่ผ่าน:", line)
    return not bad


if __name__ == "__main__":
    names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(NAMES)
    results = [check(n) for n in names]
    if not all(results):
        raise SystemExit(1)
    print("ผ่านทั้งหมด")
