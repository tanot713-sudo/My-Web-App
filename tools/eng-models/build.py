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
]

names = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else MODELS
table = OUT / "parts.json"
parts = json.loads(table.read_text("utf-8")) if table.exists() else {}
for name in names:
    model = importlib.import_module(name)
    scale, parts[name] = model.build()
    # แยกชิ้น: ตำแหน่ง = ตำแหน่งประกอบ + ระยะ x ตัวเลื่อน 0-1 (แปลงเป็นแกนของ .glb)
    parts[name]["explode"] = {
        k: [round(v * scale, 5) + 0.0 for v in (x, z, -y)]
        for k, (x, y, z) in model.EXPLODE.items()
    }
ordered = {k: parts[k] for k in MODELS if k in parts}
text = json.dumps(ordered, ensure_ascii=False, indent=2) + "\n"
table.write_text(text, "utf-8", newline="\n")
