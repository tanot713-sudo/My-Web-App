"""สร้าง .glb ของห้องเรียนวิศวกรรม

blender -b -P tools/eng-models/build.py              ทุกชิ้น
blender -b -P tools/eng-models/build.py -- engine    เฉพาะชิ้น
"""

import importlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True

from kit import OUT

MODELS = [
    "engine",
    "motor",
    "pump",
    "transformer",
    "gearbox",
    "differential",
    "bogie",
    "turbofan",
    "lab-tensile",
    "lab-press",
    "lab-hydraulic",
    "lab-electronics",
    "lab-survey",
    "lab-heat",
    "lab-shear",
    "lab-jar",
    "lab-lathe",
    "lab-titration",
    "lab-motor",
    "lab-tunnel",
    "lab-panel",
]


def axes(v, scale=1.0):
    """แกนตอนปั้นเป็นแกนของ .glb"""
    return [round(c * scale, 5) + 0.0 for c in (v[0], v[2], -v[1])]


def lab_data(model, scale):
    """ชุดแล็บ: ตัวปรับ จุดวาง และจอ ให้หน้าเว็บขับได้โดยไม่ต้องเขียนสูตรรายชิ้น"""
    moves = {}
    for control, group in model.MOVES.items():
        moves[control] = {
            ob: {"slide": axes(m[1], scale)}
            if m[0] == "slide"
            else {"axis": axes(m[1]), "deg": m[2]}
            for ob, m in group.items()
        }
    out = {"moves": moves, "follow": getattr(model, "FOLLOW", {})}
    for key in ("STATIONS", "SCREENS"):
        table = getattr(model, key, {})
        if key == "STATIONS" and table:
            out["stations"] = {
                ob: {k: axes(v, scale) for k, v in spots.items()}
                for ob, spots in table.items()
            }
        elif table:
            out["screens"] = {
                k: {
                    "object": ob,
                    "center": axes(c, scale),
                    "size": [round(w * scale, 5), round(h * scale, 5)],
                    "turn_y": yaw,
                }
                for k, (ob, c, w, h, yaw) in table.items()
            }
    if hasattr(model, "HIDDEN"):  # ชิ้นที่ซ่อนตอนเริ่ม: แสดงแทนชิ้นไหน
        out["hidden"] = model.HIDDEN
    if hasattr(model, "NEEDS"):  # ค่าตัวปรับที่ต้องตั้งก่อนย้ายชิ้นไปจุดวาง
        out["needs"] = model.NEEDS
    out["show"] = getattr(model, "SHOW", {})
    out["view"] = model.VIEW
    return out


names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else MODELS
table = OUT / "parts.json"
parts = json.loads(table.read_text("utf-8")) if table.exists() else {}
for name in names:
    model = importlib.import_module(name.replace("-", "_"))
    scale, parts[name] = model.build()
    if hasattr(model, "MOVES"):
        parts[name].update(lab_data(model, scale))
    # แยกชิ้น: ตำแหน่ง = ตำแหน่งประกอบ + ระยะ x ตัวเลื่อน 0-1 (แปลงเป็นแกนของ .glb)
    parts[name]["explode"] = {
        k: [round(v * scale, 5) + 0.0 for v in (x, z, -y)]
        for k, (x, y, z) in model.EXPLODE.items()
    }
ordered = {k: parts[k] for k in MODELS if k in parts}
text = json.dumps(ordered, ensure_ascii=False, indent=2) + "\n"
table.write_text(text, "utf-8", newline="\n")
