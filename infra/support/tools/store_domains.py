# -*- coding: utf-8 -*-
"""store_domains.py —— 本地存储的五个域（临时整包，待按域切分）

role: 工单 / 运行 / 配置 / 股票池 / 算子参数五个域的读写，写盘只经 store_local 原语
not_do: 不再持有写盘原语与路径常量（在 store_local）
surface: save_plan·load_plan·list_plans·delete_plan；save_run·save_run_batch；save_config·latest_config；save_pool·list_pools；save_ops_params·load_ops_params
debt: 临时整包，下一步按域切五份；save_pool 绕过原语；latest.json 是死路径；save_records / save_module / run_dir 为兼容壳
"""
from __future__ import annotations

import glob
import json
import os
import re
from datetime import datetime
from infra.core.paths import PROBLEM_FILE as FRONTEND_PROBLEM_FILE

from infra.core.paths import DATA_DIR, REBUILD_DIR
from infra.support.tools.store_local import (
    _append_jsonl, _ensure, _read, _read_jsonl, _read_text, _write, _write_text,
    OPS_PARAMS_FILE, WORK_PLAN_FILE, RUN_LOG_FILE,
    RUNS_DIR, STOCK_DIR, OUTPUT_DIR,
)
from infra.support.tools.time_utils import make_timestamp


_ILLEGAL = re.compile(r'[\\/:*?"<>|\s]+')

_STATUS_MAP = {
    "success": "ok", "ok": "ok",
    "fail": "failed", "failed": "failed", "error": "failed",
    "running": "running", "pending": "pending",
}


def _normalize_status(v) -> str:
    """统一状态枚举：ok / failed / running / pending。"""
    return _STATUS_MAP.get(str(v or "").strip().lower(), str(v or ""))


def _clock() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def stamp(run_id: str) -> str:
    """统一时间戳口径：返回完整 YYMMDD_HHMM（不再截断）。"""
    core = re.sub(r"[^0-9_]", "", run_id or "").lstrip("_")
    return core


def _safe_name(name: str, limit: int = 48) -> str:
    """只做落盘安全清洗，不改语义；中文保留。"""
    return _ILLEGAL.sub("_", (name or "").strip())[:limit]


def _default_work_plan(last_file: str) -> str:
    """默认工单名 = 最后一步算子文件名（去 .py）。"""
    stem = last_file[:-3] if (last_file or "").endswith(".py") else (last_file or "")
    return _safe_name(stem) or "workflow"


def plan_name(last_file: str, run_id: str | None = None) -> str:
    """兼容旧名：默认工单名（不再拼时间戳）。"""
    return _default_work_plan(last_file)


def _plan_signature(nodes, edges) -> str:
    """工单内容签名：节点身份/类型/参数 + 连线；位置与选中态不参与。"""
    ns = []
    for n in (nodes or []):
        d = n.get("data") or {}
        ns.append([
            n.get("id"),
            d.get("type") or n.get("type"),
            d.get("params") or n.get("params") or {},
        ])
    es = sorted([[e.get("source"), e.get("target")] for e in (edges or [])])
    return json.dumps([sorted(ns, key=lambda x: str(x[0])), es],
                      ensure_ascii=False, sort_keys=True)


# ═══ 工单图纸（work_plan.jsonl） ═══
def save_plan(payload, name: str = "", last_file: str = "",
              run_id: str | None = None, description: str = "") -> dict:
    """追加一行工单快照；返回 {work_plan, work_plan_stamp, plan_name}。"""
    st = stamp(run_id) if run_id and len(stamp(run_id)) >= 9 else make_timestamp()
    wp = (_safe_name(name).lstrip("_") or _default_work_plan(last_file).lstrip("_"))
    payload = payload or {}
    row = {
        "work_plan": wp,
        "work_plan_stamp": st,
        "nodes": payload.get("nodes") or [],
        "edges": payload.get("edges") or [],
        "plan": payload.get("plan"),
        "labels": payload.get("labels") or [],
        "description": description,
        "created_at": _clock(),
        "status": "active",
    }
    # 内容未变（节点/参数/连线都一样）→ 不新增版本，直接复用
    prev = _latest_by_work_plan().get(wp)
    if prev and _plan_signature(prev.get("nodes"), prev.get("edges")) == \
            _plan_signature(row.get("nodes"), row.get("edges")):
        return {"work_plan": wp,
                "work_plan_stamp": prev.get("work_plan_stamp"),
                "plan_name": wp, "path": WORK_PLAN_FILE,
                "unchanged": True}

    _append_jsonl(WORK_PLAN_FILE, row)
    return {"work_plan": wp, "work_plan_stamp": st,
            "plan_name": wp, "path": WORK_PLAN_FILE}


def _work_plan_rows() -> list[dict]:
    return [r for r in _read_jsonl(WORK_PLAN_FILE) if r.get("status") != "deleted"]


def _latest_by_work_plan() -> dict[str, dict]:
    latest: dict[str, dict] = {}
    for r in _work_plan_rows():
        wp = r.get("work_plan")
        if not wp:
            continue
        cur = latest.get(wp)
        if cur is None or (r.get("work_plan_stamp") or "") >= (cur.get("work_plan_stamp") or ""):
            latest[wp] = r
    return latest


def load_plan(name: str) -> dict | None:
    """读该工单最新一版；返回体保留 payload 结构以便旧调用方直接取 nodes/edges。"""
    wp = _safe_name(name)
    row = _latest_by_work_plan().get(wp)
    if not row:
        return None
    return {
        "work_plan": row.get("work_plan"),
        "work_plan_stamp": row.get("work_plan_stamp"),
        "plan_name": row.get("work_plan"),
        "saved_at": row.get("created_at"),
        "created_at": row.get("created_at"),
        "description": row.get("description", ""),
        "payload": {
            "nodes": row.get("nodes") or [],
            "edges": row.get("edges") or [],
            "plan": row.get("plan"),
            "labels": row.get("labels") or [],
        },
    }


def list_plans() -> list[dict]:
    rows = []
    for wp, r in _latest_by_work_plan().items():
        rows.append({
            "work_plan": wp,
            "work_plan_stamp": r.get("work_plan_stamp"),
            "plan_name": wp,
            "created_at": r.get("created_at"),
            "saved_at": r.get("created_at"),
            "description": r.get("description", ""),
            "path": WORK_PLAN_FILE,
        })
    return sorted(rows, key=lambda r: r.get("work_plan_stamp") or "")


def delete_plan(name: str) -> dict:
    """软删一张工单：把它的所有行标成 deleted，整文件重写。"""
    wp = _safe_name(name)
    rows = _read_jsonl(WORK_PLAN_FILE)
    hit = 0
    for r in rows:
        if r.get("work_plan") == wp and r.get("status") != "deleted":
            r["status"] = "deleted"
            hit += 1
    if not hit:
        return {"work_plan": wp, "deleted": 0}
    _write_text(WORK_PLAN_FILE, "".join(
        json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    return {"work_plan": wp, "deleted": hit}


# 兼容旧名
def save_module(module: str, payload, description: str = "") -> dict:
    return save_config(module, payload, description)


def latest_module(module: str) -> dict:
    return latest_config(module)


# ═══ 股票池 / 记录表（未改动） ═══
def _record_path(name: str) -> str:
    return os.path.join(_ensure(STOCK_DIR), f"{_safe_name(name)}.json")


def save_records(name: str, rows) -> dict:
    rows = list(rows or [])
    _write(_record_path(name), rows)
    return {"name": name, "count": len(rows)}


def load_records(name: str) -> list:
    return _read(_record_path(name)) or []


def append_record(name: str, row: dict) -> dict:
    rows = load_records(name)
    rows.append(row)
    return save_records(name, rows)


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
CONFIG_DIR = RUNS_DIR


def _stamp_now() -> str:
    return make_timestamp()


def _config_dir(name: str) -> str:
    return os.path.join(CONFIG_DIR, _safe_name(name))


def config_versions(name: str) -> list[str]:
    base = _config_dir(name)
    if not os.path.isdir(base):
        return []
    files = [f for f in os.listdir(base) if f.endswith(".json") and f != "latest.json"]
    return sorted(files, key=lambda f: (os.path.getmtime(os.path.join(base, f)), f))


def latest_config_path(name: str) -> str | None:
    files = config_versions(name)
    return os.path.join(_config_dir(name), files[-1]) if files else None


def save_config(name: str, payload, description: str = "") -> dict:
    name = _safe_name(name)
    base = _ensure(_config_dir(name))
    def_version = f"{name}_{_stamp_now()}"
    body = {"name": name, "def_version": def_version,
            "description": description, "payload": payload}
    _write(os.path.join(base, f"{def_version}.json"), body)
    return {"def_version": def_version, "payload": payload}


def latest_config(name: str) -> dict:
    p = latest_config_path(name) or os.path.join(_config_dir(name), "latest.json")
    body = _read(p) or {}
    return {"def_version": body.get("def_version"), "payload": body.get("payload")}


# ═══ 股票池（未改动） ═══
def pool_path(name: str) -> str:
    return os.path.join(STOCK_DIR, f"{_safe_name(name)}.json")


def save_pool(name: str, codes: list[str]) -> dict:
    os.makedirs(STOCK_DIR, exist_ok=True)
    body = {
        "name": name,
        "updated_at": make_timestamp(),
        "codes": list(dict.fromkeys([c for c in codes if c])),
    }
    with open(pool_path(name), "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    return body


def load_pool(name: str) -> dict | None:
    return _read(pool_path(name))


def list_pools() -> list[dict]:
    rows = []
    for p in sorted(glob.glob(os.path.join(STOCK_DIR, "*.json")), key=os.path.getmtime):
        body = _read(p) or {}
        rows.append({
            "name": body.get("name", os.path.basename(p)[:-5]),
            "updated_at": body.get("updated_at"),
            "count": len(body.get("codes") or []),
        })
    return rows


# ═══ 算子参数 / 阈值（ops_params.jsonl） ═══
def save_ops_params(func: str, slot: str, payload: dict) -> dict:
    """追加一行；参数名仍叫 func，落库字段叫 operator。"""
    st = make_timestamp()
    row = {
        "operator": func,
        "slot": slot or "",
        "ops_params_stamp": st,
        "params": payload or {},
        "created_at": _clock(),
    }
    _append_jsonl(OPS_PARAMS_FILE, row)
    return {"ops_params_stamp": st, "path": OPS_PARAMS_FILE}


def _ops_rows(func: str, slot: str) -> list[dict]:
    return [r for r in _read_jsonl(OPS_PARAMS_FILE)
            if r.get("operator") == func and (r.get("slot") or "") == (slot or "")]


def load_ops_params(func: str, slot: str, version: str = "") -> dict:
    rows = _ops_rows(func, slot)
    if version:
        hit = [r for r in rows if r.get("ops_params_stamp") == version]
        return hit[0] if hit else {}
    if not rows:
        return {}
    return max(rows, key=lambda r: r.get("ops_params_stamp") or "")


def list_ops_params(func: str, slot: str) -> list[dict]:
    rows = _ops_rows(func, slot)
    rows.sort(key=lambda r: r.get("ops_params_stamp") or "", reverse=True)
    return rows


# ═══ 资产域：扫描事实与扫描状态条 ═══
OVERVIEW_FILE = os.path.join(REBUILD_DIR, "overview.json")
SCAN_LOG_FILE = os.path.join(REBUILD_DIR, "scan.log")
ARCHITECT_FILE = os.path.join(REBUILD_DIR, "architect.json")

def save_overview(obj: dict) -> str:
    """全量扫描事实快照。"""
    return _write(OVERVIEW_FILE, obj)


def load_overview() -> dict | None:
    return _read(OVERVIEW_FILE)


def _scan_line(files: int, errors) -> str:
    return f"{_clock()}  files={files}  errors={'-' if errors is None else errors}"


def append_scan_log(files: int, errors=None) -> str:
    """第一拍：追加一行，errors 未知写 -。"""
    rows = [l for l in _read_text(SCAN_LOG_FILE).split("\n") if l.strip()]
    rows.append(_scan_line(files, errors))
    return _write_text(SCAN_LOG_FILE, "\n".join(rows) + "\n")


def rewrite_scan_log(files: int, errors: int) -> str:
    """第二拍：改写最后一行，补真实错误数。"""
    rows = [l for l in _read_text(SCAN_LOG_FILE).split("\n") if l.strip()]
    line = _scan_line(files, errors)
    if rows:
        rows[-1] = line
    else:
        rows = [line]
    return _write_text(SCAN_LOG_FILE, "\n".join(rows) + "\n")


def save_architect(obj: dict) -> str:
    """资产总览快照（前端只读这一份）。"""
    return _write(ARCHITECT_FILE, obj)


def load_architect() -> dict | None:
    return _read(ARCHITECT_FILE)


def load_frontend_problem() -> dict:
    """读 viteCheck 落的前端问题快照（不重算）。"""
    return _read(FRONTEND_PROBLEM_FILE) or {}
