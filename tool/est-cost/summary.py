# -*- coding: utf-8 -*-
"""
summary.py — สรุปผลประเมินราคาเป็นข้อมูลของแดชบอร์ด (run.html → est-view.js)

ใช้ข้อมูลและฟังก์ชันชุดเดียวกับที่ generate_v5.main() เขียน Excel ไม่มีสูตรชั่วโมงชุดที่สอง
ยอดเงินคิดตามชีต Summary Cost (tests/est-cost.spec.js เทียบกับ C5/C6/C7 ของไฟล์ที่สร้างจริง)
ยอดที่ขึ้นกับราคา (เงินสำรอง) ส่งเป็นอัตรา ให้ est-calc.js คูณเอง เพราะหน้าเว็บลองปรับราคาได้
"""
import re
from openpyxl import load_workbook
import generate_v5 as G
import routing as RT

VERSION = 1
SHOW = 8        # จำนวนรหัสตัวอย่างต่อคำเตือน เท่ากับ validate()


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0      # ช่องว่าง = 0 เหมือน Excel


def _is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def errors_of(cfg):
    """เงื่อนไขเดียวกับ error ใน validate() + วงเดินทางที่ไม่มีพิกัด (build_circuits คำนวณต่อไม่ได้)"""
    out = []
    if not cfg["equipment_list"]:
        out.append({"kind": "empty", "items": []})
    missing = list(cfg["missing"])
    routed = [r for r in cfg["route"] if r.get("circuit")]
    if routed:
        missing += ["hq_" + k for k in ("name", "lat", "lng") if cfg["hq"][k] in (None, "")]
    if missing:
        out.append({"kind": "missing", "items": missing})
    no_plan = sorted({e["code"] for e in cfg["equipment_list"] if not cfg["action_bank"].get(e["code"])})
    if no_plan:
        out.append({"kind": "noPlan", "items": no_plan})
    bad = [str(r["name"]) for r in routed if not (_is_num(r["lat"]) and _is_num(r["lng"]))]
    if bad:
        out.append({"kind": "coords", "items": bad})
    return out


def warnings_of(cfg):
    """เงื่อนไขเดียวกับ warning ใน validate() + เรื่องที่ทำให้ยอดเงินคลาดได้"""
    out = []

    def add(kind, items=(), n=None):
        items = list(items)
        out.append({"kind": kind, "n": len(items) if n is None else n, "items": items[:SHOW]})

    if cfg["project"]["project_value_include_vat"] <= 0:
        add("noPrice")
    # Summary Cost!I33/I34 ไม่คูณจำนวนคน — ใส่เกิน 1 คน Excel นับค่าแรงคนเดียว
    many = [k for k in ("management_group", "project_leader") if cfg["manpower"][k]["count"] > 1]
    if many:
        add("headcount", many)
    codes = [e["code"] for e in cfg["equipment_list"]]
    zero = [e["code"] for e in cfg["equipment_list"] if e["qty"] <= 0]
    if zero:
        add("zeroQty", zero)
    orphan = [c for c in cfg["action_bank"] if c not in codes]
    if orphan:
        add("orphan", orphan)
    if not cfg["activity"]:
        add("noActivitySheet")
    else:
        no_act = sorted({c for c in set(codes) if not cfg["activity"].get(c)})
        if no_act:
            add("noActivity", no_act)
    if not cfg["tools"]:
        add("noTools")
    if not cfg["spare_parts"]:
        add("noSpares")
    if not cfg["outsource"]:
        add("noOutsource")
    return out


def cost_of(cfg, template):
    p, mp, tel = cfg["project"], cfg["manpower"], cfg["telephone"]
    mo = p["contract_duration_months"]
    ws = load_workbook(template, read_only=True)["Summary Cost"]
    rate = {k: _num(ws[c].value) for k, c in (("reserveSpare", "F14"), ("reserveOutsource", "F17"), ("reserveRepair", "F18"))}

    def reserve(k):
        return {"key": k, "reserve": rate[k]}

    def items(key, rows):
        return {"key": key, "count": len(rows), "amount": round(sum(_num(i["qty"]) * _num(i["unit_price"]) for i in rows), 2)}

    def monthly(key, per):
        return {"key": key, "rate": round(_num(per), 2), "months": mo, "amount": round(_num(per) * mo, 2)}

    labor = []
    for key, m in mp.items():
        one = key in ("management_group", "project_leader")     # ตามสูตร I33/I34 ใน Excel
        labor.append({"key": key, "count": m["count"], "rate": m["salary"], "months": m["months"],
                      "amount": round(m["salary"] * m["months"] * (1 if one else m["count"]), 2)})
    outsource = [{"name": str(i["desc"]), "amount": round(_num(i["price"]) * _num(i["qty"]) * _num(i["duration"]), 2)}
                 for i in cfg["outsource"]]
    groups = [
        {"key": "labor", "lines": labor},
        {"key": "outsource", "lines": outsource + [reserve("reserveOutsource"), reserve("reserveRepair")]},
        {"key": "materials", "lines": [items("tools", cfg["tools"]), items("spares", cfg["spare_parts"]), reserve("reserveSpare")]},
        {"key": "running", "lines": [monthly("telephone", sum(t["count"] * t["cost"] for t in tel.values())),
                                     monthly("report", p["report_document_cost"]),
                                     monthly("travel", p["travel_cost"]),
                                     monthly("meeting", p["meeting_cost"])]},
    ]
    return {"groups": groups}


def build(cfg, template):
    rows = G.calc_equipment_hours(cfg)
    G.balance_months(rows)          # เติม sched ให้แต่ละแถว
    day, night, systems, places = [0.0] * 12, [0.0] * 12, {}, {}

    def place(name):
        return places.setdefault(name, {"name": name, "lat": None, "lng": None, "circuit": None, "order": None,
                                        "day": 0.0, "night": 0.0, "systems": {}})

    for r in cfg["route"]:
        q = place(str(r["name"]))
        q.update(lat=r["lat"] if _is_num(r["lat"]) else None, lng=r["lng"] if _is_num(r["lng"]) else None,
                 circuit=str(r["circuit"]) if r.get("circuit") else None, order=r["order"] if _is_num(r["order"]) else None)
    for r in rows:
        name = str(r["system"] or "-")
        s = systems.setdefault(name, {"name": name, "qty": 0, "months": [0.0] * 12})
        s["qty"] += r["qty"]
        q = place(str(r["location"]))
        for freq, sched in r["sched"].items():
            night_shift = RT._shift_of(r, freq, cfg) == "Night"
            for m, h in sched.items():
                v = h * RT.ROUNDS_PER_MONTH.get(freq, 1.0)      # sched เก็บชั่วโมงต่อรอบ
                (night if night_shift else day)[m - 1] += v
                s["months"][m - 1] += v
                q["night" if night_shift else "day"] += v
                q["systems"][name] = q["systems"].get(name, 0.0) + v

    circuits = []
    built = RT.build_circuits(cfg["route"], cfg["param"], cfg["hq"])
    plan, _ = RT.plan_year(built, rows, cfg["shift_map"], cfg["param"], cfg)
    for cid, c in built.items():
        trips = [[t for t in plan[m] if t["circuit"] == cid] for m in range(1, 13)]
        rounds = [sum(t["rounds"] for t in ts) for ts in trips]
        circuits.append({"id": cid, "km": round(c["km"], 1), "minDay": round(c["min_day"], 1), "minNight": round(c["min_night"], 1),
                         "legs": [{"from": str(a), "to": str(b), "km": round(km, 1)} for a, b, km, _d, _n in c["legs"]],
                         "rounds": rounds, "roundKm": round(sum(rounds) * c["km"], 1),
                         "travelH": round(sum(t["travel_total"] for ts in trips for t in ts), 1)})

    def r2(v):
        return [round(x, 2) for x in v]

    for q in places.values():
        q.update(day=round(q["day"], 2), night=round(q["night"], 2),
                 systems={k: round(v, 2) for k, v in q["systems"].items()})
    warns = warnings_of(cfg)
    # เดินทางกินเวลาเกือบทั้งกะ: plan_year() คิดว่าเหลือทำงานรอบละ 0.25 ชม. จำนวนรอบจึงพุ่งเกินจริง
    far = sorted({t["circuit"] for ts in plan.values() for t in ts if t["over"]})
    if far:
        warns.append({"kind": "farCircuit", "n": len(far), "items": far[:SHOW]})
    p, hq = cfg["project"], cfg["hq"]
    return {
        "v": VERSION, "errors": [], "warnings": warns,
        "job": {"name": p["project_name"], "tender": str(p["tender_no"] or ""), "months": p["contract_duration_months"],
                "valueVat": p["project_value_include_vat"]},
        "cost": cost_of(cfg, template),
        "hours": {"year": round(sum(r["annual_hours"] for r in rows), 1), "day": r2(day), "night": r2(night),
                  "systems": [{**s, "months": r2(s["months"])} for s in systems.values()]},
        "places": list(places.values()), "circuits": circuits,
        "hq": {"name": hq["name"], "lat": hq["lat"], "lng": hq["lng"]} if circuits else None,
        "shift": {"day": cfg["param"]["day_shift_hours"], "night": cfg["param"]["night_shift_hours"]} if circuits else None,
    }


def dashboard(input_path, template):
    """dict ของแดชบอร์ด · ข้อมูลไม่ผ่าน = มีแค่ v กับ errors"""
    try:
        cfg = G.load_input(input_path)
    except KeyError as e:
        m = re.search(r"Worksheet (.+?) does not exist", str(e))
        return {"v": VERSION, "errors": [{"kind": "sheet" if m else "read", "items": [m.group(1) if m else str(e)]}]}
    except Exception as e:      # ช่องตัวเลขเป็นข้อความ / แถวสั้นกว่าหัวตาราง / ไม่ใช่ .xlsx
        return {"v": VERSION, "errors": [{"kind": "read", "items": ["%s: %s" % (type(e).__name__, e)]}]}
    errs = errors_of(cfg)
    if errs:
        return {"v": VERSION, "errors": errs}
    return build(cfg, template)
