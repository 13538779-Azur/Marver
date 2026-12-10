# -*- coding: utf-8 -*-
"""run_request.py —— 运行产物域二传手

role: 一次运行一个目录：快照进 run.jsonl，每票结果进 output/run_*.json
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: run_dir · save_run · save_run_batch · load_run_latest
debt: save_run 与 save_run_batch 有重复段
"""
import glob
import json
import os
import re
from datetime import datetime
from infra.core.paths import PROBLEM_FILE as FRONTEND_PROBLEM_FILE

from infra.core.paths import DATA_DIR, REBUILD_DIR
from infra.core.store_local import (
    _append_jsonl, _ensure, _read, _read_jsonl, _read_text, _write, _write_text,
    OPS_PARAMS_FILE, WORK_PLAN_FILE, RUN_LOG_FILE,
    RUNS_DIR, STOCK_DIR, OUTPUT_DIR,
)
from infra.support.tools.time_utils import make_timestamp
from infra.support.domain._base import _ILLEGAL, _STATUS_MAP, _normalize_status, _clock, stamp, _safe_name, _default_work_plan, plan_name
from infra.support.domain.plan_request import _latest_by_work_plan
from infra.support.domain.ops_request import load_ops_params


# ═══ 运行：快照进 run.jsonl，结果进 output/run_*.json ═══
def run_dir(work_plan: str, run_stamp: str = "") -> str:
    """兼容旧签名：只给一个参数时按无工单处理。"""
    if not run_stamp:
        return os.path.join(OUTPUT_DIR, f"run_{work_plan}")
    return os.path.join(OUTPUT_DIR, f"run_{work_plan}_{run_stamp}")


def save_run(run_id: str, snapshot: dict | None = None, steps=None) -> dict:
    """写两份：run.jsonl 追加一行快照；output/run_{wp}_{st}.json 存业务结果。"""
    st = stamp(run_id)
    snap = dict(snapshot or {})
    work_plan = snap.get("work_plan") or snap.get("plan_name") or "workflow"
    work_plan = _safe_name(work_plan).lstrip("_") or "workflow"
    full_run_id = f"run_{work_plan}_{st}"

    # func 名 -> 文件名（去 .py）；快照里 nodes 带 file，用它做统一标识
    file_map = {}
    for n in (snap.get("nodes") or []):
        f, fl = n.get("func"), n.get("file")
        if f and fl:
            file_map[f] = fl[:-3] if fl.endswith(".py") else fl

    def _op(name: str) -> str:
        name = name or ""
        return file_map.get(name) or name.lstrip("_") or "step"

    outputs = {}
    steps_norm = []
    for s in (steps or []):
        op = _op(s.get("operator") or s.get("func"))
        if "output" in s:
            outputs[op] = s.get("output")
        row = {
            "operator": op,
            "func": s.get("operator") or s.get("func"),
            "status": _normalize_status(s.get("status", "ok")),
            "ms": s.get("ms"),
            "emit": s.get("emit") or [],
        }
        if s.get("error"):
            row["error"] = s["error"]
        steps_norm.append(row)

    out_path = _write(os.path.join(OUTPUT_DIR, f"{full_run_id}.json"),
                      {"run_id": full_run_id, "outputs": outputs})

    bindings = snap.get("bindings")
    if not bindings:
        bindings = []
        for st_row in steps_norm:
            op = st_row["operator"]
            hit = load_ops_params(op, "") or {}
            bindings.append({
                "operator": op,
                "func": st_row.get("func"),
                "slot": hit.get("slot", ""),
                "ops_params_stamp": hit.get("ops_params_stamp"),
            })

    wp_stamp = snap.get("work_plan_stamp")
    if not wp_stamp:
        wp_stamp = (_latest_by_work_plan().get(work_plan) or {}).get("work_plan_stamp")

    row = {
        "run_id": full_run_id,
        "run_stamp": st,
        "work_plan_ref": {
            "work_plan": work_plan,
            "work_plan_stamp": wp_stamp,
        },
        "started_at": snap.get("started_at"),
        "finished_at": snap.get("finished_at"),
        "status": _normalize_status(snap.get("status")),
        "failed_node": _op(snap.get("failed_node") or snap.get("failed_at")) or None,
        "universe": snap.get("universe"),
        "codes": snap.get("codes"),
        "bindings": bindings,
        "steps": steps_norm,
        "output_path": os.path.relpath(out_path, RUNS_DIR),
        "created_at": _clock(),
    }
    _append_jsonl(RUN_LOG_FILE, row)

    return {"run_id": full_run_id, "run_stamp": st,
            "run_dir": OUTPUT_DIR, "output_path": out_path,
            "files": [out_path, RUN_LOG_FILE]}


def save_run_batch(run_id: str, snapshot: dict | None = None, results=None) -> dict:
    """多票运行：一次运行一个目录，每票一个 {code}.json；run.jsonl 仍一行。

    results: [{"code", "status", "trace", "failed_node", "snapshot"}]
    """
    st = stamp(run_id)
    snap = dict(snapshot or {})
    work_plan = snap.get("work_plan") or snap.get("plan_name") or "workflow"
    work_plan = _safe_name(work_plan).lstrip("_") or "workflow"
    full_run_id = f"run_{work_plan}_{st}"

    # func 名 -> 算子文件名（去 .py）
    file_map = {}
    for n in (snap.get("nodes") or []):
        f, fl = n.get("func"), n.get("file")
        if f and fl:
            file_map[f] = fl[:-3] if fl.endswith(".py") else fl

    def _opname(name):
        name = name or ""
        return file_map.get(name) or name.lstrip("_") or "step"

    out_dir = _ensure(os.path.join(OUTPUT_DIR, full_run_id))
    files = []
    codes = []
    first_steps = []
    failed_node = None
    failed_codes = []

    for r in (results or []):
        code = str(r.get("code") or "all")
        codes.append(code)
        outputs = {}
        steps_norm = []
        for s in (r.get("trace") or []):
            op = _opname(s.get("operator") or s.get("func"))
            if "output" in s:
                outputs[op] = s.get("output")
            row = {
                "operator": op,
                "func": s.get("operator") or s.get("func"),
                "status": _normalize_status(s.get("status", "ok")),
                "ms": s.get("ms"),
                "emit": s.get("emit") or [],
            }
            if s.get("error"):
                row["error"] = s["error"]
            steps_norm.append(row)
        if not first_steps and _normalize_status(r.get("status") or "ok") == "ok":
            first_steps = steps_norm
        if failed_node is None and r.get("failed_node"):
            failed_node = _opname(r.get("failed_node"))
        if _normalize_status(r.get("status") or "ok") != "ok":
            failed_codes.append(code)
        files.append(_write(
            os.path.join(out_dir, f"{_safe_name(code) or 'all'}.json"),
            {"run_id": full_run_id, "code": code,
             "status": _normalize_status(r.get("status") or "ok"),
             "outputs": outputs, "steps": steps_norm,
             "error": r.get("error")},
        ))

    bindings = []
    for st_row in first_steps:
        op = st_row["operator"]
        hit = load_ops_params(op, "") or {}
        bindings.append({
            "operator": op,
            "func": st_row.get("func"),
            "slot": hit.get("slot", ""),
            "ops_params_stamp": hit.get("ops_params_stamp"),
        })

    wp_stamp = snap.get("work_plan_stamp")
    if not wp_stamp:
        wp_stamp = (_latest_by_work_plan().get(work_plan) or {}).get("work_plan_stamp")

    row = {
        "run_id": full_run_id,
        "run_stamp": st,
        "work_plan_ref": {"work_plan": work_plan, "work_plan_stamp": wp_stamp},
        "started_at": snap.get("started_at"),
        "finished_at": snap.get("finished_at"),
        "status": "failed" if failed_codes else "ok",
        "failed_node": failed_node,
        "universe": snap.get("universe"),
        "codes": codes,
        "bindings": bindings,
        "steps": first_steps,
        "output_path": os.path.relpath(out_dir, RUNS_DIR),
        "created_at": _clock(),
    }
    _append_jsonl(RUN_LOG_FILE, row)

    return {"run_id": full_run_id, "run_stamp": st, "run_dir": out_dir,
            "output_path": out_dir, "files": files + [RUN_LOG_FILE],
            "failed_codes": failed_codes}


def load_run_latest(run_id: str | None = None) -> dict | None:
    """读最近一次运行结果，供前端首屏恢复（不改任何写盘口径）。

    run_id 为空取全库最新一批：优先按 run.jsonl 末行回溯到第一个仍有输出目录的批次，
    没有日志时回退到 output 目录名排序。返回 {"run","traces","meta"}；无记录返回 None。
    """
    rows = _read_jsonl(RUN_LOG_FILE)
    hit = None
    for row in reversed(rows):
        rid = row.get("run_id") or ""
        if run_id:
            if rid == run_id:
                hit = row
                break
        elif rid and os.path.isdir(os.path.join(OUTPUT_DIR, rid)):
            hit = row
            break
    if hit is None and not run_id and os.path.isdir(OUTPUT_DIR):
        names = sorted(
            d for d in os.listdir(OUTPUT_DIR)
            if d.startswith("run_") and os.path.isdir(os.path.join(OUTPUT_DIR, d))
        )
        if names:
            hit = {"run_id": names[-1]}
    if not hit:
        return None

    rid = hit.get("run_id") or ""
    base = os.path.join(OUTPUT_DIR, rid)
    traces = []
    for fp in sorted(glob.glob(os.path.join(base, "*.json"))):
        item = _read(fp) or {}
        traces.append({
            "code": item.get("code") or os.path.splitext(os.path.basename(fp))[0],
            "status": item.get("status") or "ok",
            "steps": item.get("steps") or hit.get("steps") or [],
            "outputs": item.get("outputs") or {},
            "error": item.get("error"),
        })

    return {
        "run": hit,
        "traces": traces,
        "meta": {
            "run_id": rid,
            "run_stamp": hit.get("run_stamp") or "",
            "work_plan": (hit.get("work_plan_ref") or {}).get("work_plan"),
            "status": hit.get("status"),
            "codes": hit.get("codes") or [t["code"] for t in traces],
            "created_at": hit.get("created_at"),
            "is_restored": True,
        },
    }


# ═══ 键值配置（label_params 这类非图纸配置，未改动） ═══


def _progress_file(run_id: str) -> str:
    d = os.path.join(REBUILD_DIR, "run_progress")
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, "%s.jsonl" % _safe_name(run_id))


def append_progress(run_id: str, line: dict, reset: bool = False) -> None:
    """一行一步的进度；reset=True 覆盖写（run 开始时调一次）。"""
    path = _progress_file(run_id)
    with open(path, "w" if reset else "a", encoding="utf-8") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")


def load_progress(run_id: str) -> list:
    """读进度行；文件不存在或坏行跳过，返回列表。"""
    path = _progress_file(run_id)
    if not os.path.exists(path):
        return []
    out = []
    with open(path, encoding="utf-8") as f:
        for ln in f:
            ln = ln.strip()
            if not ln:
                continue
            try:
                out.append(json.loads(ln))
            except Exception:
                continue
    return out


def latest_progress() -> dict:
    """最近写入的进度文件（按 mtime），返回 {run_id, lines}。"""
    d = os.path.join(REBUILD_DIR, "run_progress")
    if not os.path.isdir(d):
        return {"run_id": "", "lines": []}
    files = [os.path.join(d, f) for f in os.listdir(d) if f.endswith(".jsonl")]
    if not files:
        return {"run_id": "", "lines": []}
    rid = os.path.basename(max(files, key=os.path.getmtime))[:-6]
    return {"run_id": rid, "lines": load_progress(rid)}
