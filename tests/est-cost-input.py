# -*- coding: utf-8 -*-
"""สร้างไฟล์ข้อมูลสมมติของเครื่องมือประเมินราคา แล้วพิมพ์ JSON ของแดชบอร์ด — ใช้โดย est-cost.spec.js
   python3 est-cost-input.py <กรณี> <โฟลเดอร์ปลายทาง> [excel]
   ตัวเลขและชื่อทั้งหมดสมมติ ห้ามใส่ข้อมูลจริง (repo สาธารณะ)"""
import contextlib, io, json, os, sys

TOOL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tool", "est-cost")
sys.path.insert(0, TOOL)
sys.dont_write_bytecode = True
from openpyxl import Workbook

CASES = {
    "base": {},
    "headcount": {"mgmt_count": 3, "leader_count": 2},
    "months24": {"contract_duration_months": 24},
    "noroute": {"_route": []},
    "far": {"_route": [["A1", 13.865, 100.49, "N", 1, None, 0], ["B1", 18.79, 98.98, "X", 1, None, 0]]},
    "zeroprice": {"project_value_include_vat": 0},
    "missing": {"travel_cost": None},
    "nocoord": {"_route": [["A1", None, None, "N", 1, None, 0]]},
    "nosheet": {"_drop": "PM_PLAN"},
}


def make(path, case):
    over = dict(CASES[case])
    route = over.pop("_route", None)
    drop = over.pop("_drop", None)
    p = dict(tender_no="S-1", project_name="งานตัวอย่าง <A&B>", project_short_name="sample",
             project_value_include_vat=10700000, contract_duration_months=12,
             report_document_cost=3000, travel_cost=25000, meeting_cost=2000,
             mgmt_count=1, mgmt_months=12, mgmt_salary=15000, leader_count=1, leader_salary=45000,
             supervisor_count=1, supervisor_salary=32000, engineer_count=2, engineer_salary=28000,
             technician_count=16, technician_salary=18500, admin_count=1, admin_salary=18000,
             technician_benefit=1500, tel_leader_cost=800, tel_supervisor_cost=600,
             tel_engineer_cost=600, tel_technician_cost=300, hq_name="HQ", hq_lat=13.8, hq_lng=100.55)
    p.update(over)
    codes = ["C%02d" % i for i in range(12)]
    if route is None:
        route = [[n, a, b, c, o, None, 0] for n, a, b, c, o in (
            ("A1", 13.865, 100.49, "N", 1), ("A2", 13.94, 100.42, "N", 2),
            ("B1", 13.77, 100.655, "E", 1), ("B2", 13.71, 100.85, "E", 2))]
    sheets = {
        "PROJECT": [[k, "", v] for k, v in p.items()],
        "EQUIPMENT": [[s, "SYS%d" % (i % 4), "อุปกรณ์", "eq", c, 2 + i % 5, 2, ""]
                      for s in ("A1", "A2", "B1", "B2", "Wayside X") for i, c in enumerate(codes)],
        "PM_PLAN": [[c, "", 0.02 if i % 3 == 0 else None, None, 0.5, 1, 2, 4] for i, c in enumerate(codes)],
        "TOOLS_SPARE": [[1, "tool", 2, 5000, "", None, "spare", 3, 4000, ""], [2, "tool2", 1, 7000, ""]],
        "PM_ACTIVITY": [[codes[0], "", "", "M1", "ตรวจ", "D"]],
        "OUTSOURCE": [["งานช่วง", 1, 1, 650000, "x"]],
        "ROUTE": route, "SHIFT": [], "PARAM": [],
    }
    wb = Workbook()
    wb.remove(wb.active)
    for name, rows in sheets.items():
        if name == drop:
            continue
        ws = wb.create_sheet(name)
        ws.append([name])
        ws.append(["h"])
        for r in rows:
            ws.append(r)
    wb.save(path)


if __name__ == "__main__":
    case, out = sys.argv[1], os.path.abspath(sys.argv[2])
    src = os.path.join(out, "in_%s.xlsx" % case)
    make(src, case)
    os.chdir(TOOL)      # แม่แบบอ้างด้วยชื่อไฟล์ เหมือนตอนรันในเบราว์เซอร์
    import generate_v5, tool_run
    res = {"dash": json.loads(tool_run.dashboard(src)), "input": src}
    if len(sys.argv) > 3:
        with contextlib.redirect_stdout(io.StringIO()):
            res["excel"] = tool_run.run(src, os.path.join(out, "out_" + case))[0]
        cfg = generate_v5.load_input(src)
        res["warnCount"] = len(generate_v5.validate(cfg)[1])
        res["annual"] = sum(r["annual_hours"] for r in generate_v5.calc_equipment_hours(cfg))
    print(json.dumps(res, ensure_ascii=False))
