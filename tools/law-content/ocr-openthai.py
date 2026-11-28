"""OCR หน้าที่ไม่มีข้อความด้วย OpenThai2.2-OCR-Text (iApp, Apache-2.0, CPU) — ROADMAP แถว 9h.

ไม่รันใน CI · อ่าน --src อย่างเดียว · ผลอยู่นอก repo: <out>/ocr-openthai/<sha16>/<หน้า>.txt
แล้วรัน build.mjs ซ้ำ (ผล Claude ใน <out>/ocr/ ชนะถ้ามีหน้าเดียวกัน)
รายการหน้ามาจาก ocr.mjs --targets (หน้าว่าง + glyph เพี้ยน ที่ยังไม่มีผล Claude)

ใช้:
  node tools/law-content/ocr.mjs --src E:\\law --out E:\\law-build --targets E:\\law-build\\targets.json
  python tools/law-content/ocr-openthai.py --src E:\\law --out E:\\law-build \\
      --model E:\\law-models\\OpenThai2.2-OCR-Text --targets E:\\law-build\\targets.json --limit 20
รันซ้ำได้: หน้าที่มีผลแล้วข้าม · --redo ทำใหม่ทุกหน้า
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from collections import defaultdict
from concurrent.futures import FIRST_COMPLETED, ProcessPoolExecutor, wait
from pathlib import Path

STALL_SEC = 300  # ไม่มีหน้าไหนเสร็จนานเท่านี้ = ถือว่าค้าง
DPI = 300  # เรนเดอร์หน้า PDF — ภาพสแกนส่วนใหญ่ 200–300 dpi

_ocr = None


def _init(model_dir: str) -> None:
    global _ocr
    sys.path.insert(0, model_dir)
    from runtime.line_engine import LineOCR  # โค้ดของโมเดล (iApp) ในโฟลเดอร์ที่ดาวน์โหลด

    _ocr = LineOCR(model_dir, threads=1)


def _clean(s: str) -> str:
    return s.replace("\r\n", "\n").replace("\r", "\n").replace("\f", "\n").strip()


def _job(job: dict) -> list[dict]:
    """1 งาน = 1 ไฟล์ หลายหน้า (เปิด PDF ครั้งเดียว)."""
    import numpy as np

    src = Path(job["path"])
    out = []
    if job["kind"] == "image":
        t0 = time.perf_counter()
        r = _ocr.read(src.read_bytes())
        out.append(_result(job, 1, r, time.perf_counter() - t0))
        return out
    import pypdfium2 as pdfium

    try:
        doc = pdfium.PdfDocument(str(src))
    except Exception as e:  # noqa: BLE001 — ไฟล์เสีย = บันทึกแล้วไปต่อ
        return [
            {"key": f"{job['sha16']}/{p}", "error": f"open: {e}"} for p in job["pages"]
        ]
    for p in job["pages"]:
        if p > len(doc):
            continue
        t0 = time.perf_counter()
        try:
            img = doc[p - 1].render(scale=DPI / 72).to_pil().convert("RGB")
            r = _ocr.read(np.ascontiguousarray(np.array(img)[:, :, ::-1]))  # RGB → BGR
        except Exception as e:  # noqa: BLE001
            out.append({"key": f"{job['sha16']}/{p}", "error": f"read: {e}"})
            continue
        out.append(_result(job, p, r, time.perf_counter() - t0))
    doc.close()
    return out


def _result(job: dict, page: int, r: dict, sec: float) -> dict:
    conf = [ln.get("confidence", 0.0) for ln in r.get("lines", [])]
    return {
        "key": f"{job['sha16']}/{page}",
        "text": _clean(r.get("text", "")),
        "lines": len(conf),
        "conf": round(sum(conf) / len(conf), 4) if conf else None,
        "low": sum(1 for c in conf if c < 0.85),
        "sec": round(sec, 2),
    }


def main() -> None:
    sys.stdout.reconfigure(
        encoding="utf-8", errors="replace"
    )  # คอนโซลไทยของ Windows = cp874
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument(
        "--model", required=True, help="โฟลเดอร์ OpenThai2.2-OCR-Text ที่ดาวน์โหลดแล้ว"
    )
    ap.add_argument("--targets", required=True, help="ผลของ ocr.mjs --targets")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument(
        "--workers", type=int, default=min(6, max(1, (os.cpu_count() or 2) - 2))
    )
    ap.add_argument("--redo", action="store_true")
    a = ap.parse_args()

    src, out = Path(a.src).resolve(), Path(a.out).resolve()
    repo = Path(__file__).resolve().parents[2]
    if out == repo or repo in out.parents:
        sys.exit("--out ต้องอยู่นอก repo (เนื้อหามีลิขสิทธิ์)")
    base = out / "ocr-openthai"
    targets = json.loads(Path(a.targets).read_text(encoding="utf-8"))
    todo = [
        t
        for t in targets
        if a.redo or not (base / t["sha16"] / f"{t['page']}.txt").exists()
    ]
    if a.limit:
        todo = todo[: a.limit]
    print(
        f"หน้าเป้าหมาย {len(targets)} · ต้องทำ {len(todo)} · worker {a.workers}",
        flush=True,
    )
    if not todo:
        return

    # 1 งาน = 1 หน้า: worker ตาย/ค้างที่หน้าไหน เสียแค่หน้านั้น (รอบแรก Pool.imap ค้างทั้งชุดเมื่อ worker ตาย)
    jobs = [
        {
            "path": str(src / t["src"]),
            "sha16": t["sha16"],
            "kind": t["kind"],
            "pages": [t["page"]],
        }
        for t in todo
    ]
    stats_path = base / "stats.json"
    stats = (
        json.loads(stats_path.read_text(encoding="utf-8"))
        if stats_path.exists()
        else {}
    )
    errors: dict[str, str] = {}
    tries: dict[str, int] = defaultdict(int)
    done, t0 = 0, time.perf_counter()
    model = str(Path(a.model).resolve())

    def save() -> None:
        base.mkdir(parents=True, exist_ok=True)
        stats_path.write_text(
            json.dumps(stats, ensure_ascii=False, indent=0), encoding="utf-8"
        )
        if errors:
            (base / "errors.json").write_text(
                json.dumps(errors, ensure_ascii=False, indent=1), encoding="utf-8"
            )

    queue = list(jobs)
    while queue:
        ex = ProcessPoolExecutor(a.workers, initializer=_init, initargs=(model,))
        futs = {ex.submit(_job, j): j for j in queue}
        queue = []
        last = time.monotonic()
        pending = set(futs)
        while pending:
            fin, pending = wait(pending, timeout=30, return_when=FIRST_COMPLETED)
            for f in fin:
                j = futs[f]
                key = f"{j['sha16']}/{j['pages'][0]}"
                try:
                    res = f.result()
                except Exception as e:  # noqa: BLE001 — worker ตาย (BrokenProcessPool) ฯลฯ
                    tries[key] += 1
                    if tries[key] >= 3:
                        errors[key] = f"crash: {type(e).__name__}"
                    else:
                        queue.append(j)
                    continue
                last = time.monotonic()
                for r in res:
                    if "error" in r:
                        errors[r["key"]] = r["error"]
                        continue
                    out_f = base / (r["key"] + ".txt")
                    out_f.parent.mkdir(parents=True, exist_ok=True)
                    out_f.write_text(r.pop("text"), encoding="utf-8", newline="\n")
                    stats[r.pop("key")] = r
                    done += 1
                    if done % 50 == 0:
                        save()
                        print(
                            f"  {done}/{len(todo)} หน้า · {time.perf_counter() - t0:.0f} วิ",
                            flush=True,
                        )
            if pending and time.monotonic() - last > STALL_SEC:
                # ไม่มีหน้าไหนเสร็จนานเกิน = มีหน้าค้าง: ฆ่า worker ทั้งหมด หน้าที่กำลังทำนับครั้ง ที่ยังไม่เริ่มส่งใหม่
                for f in pending:
                    j = futs[f]
                    key = f"{j['sha16']}/{j['pages'][0]}"
                    if f.running():
                        tries[key] += 1
                        if tries[key] >= 2:
                            errors[key] = "timeout"
                            continue
                    queue.append(j)
                for proc in list((ex._processes or {}).values()):
                    proc.kill()
                pending = set()
                print(
                    f"  ค้างเกิน {STALL_SEC} วิ — เริ่ม worker ใหม่ ({len(queue)} หน้า)",
                    flush=True,
                )
        ex.shutdown(wait=False, cancel_futures=True)
    save()
    print(
        f"เสร็จ {done} หน้า · ผิดพลาด {len(errors)} · {time.perf_counter() - t0:.0f} วิ · ขั้นต่อไป: รัน build.mjs ซ้ำ",
        flush=True,
    )


if __name__ == "__main__":
    main()
