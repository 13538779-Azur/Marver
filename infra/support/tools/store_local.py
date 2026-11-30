# -*- coding: utf-8 -*-
"""store_local.py —— processing 的唯一本地存储出口

三个入口，全部落在 data/runs/ 下：
  工单图纸   runs/workflow/<plan_name>.json
  列表/记录  runs/stock_input/<name>.json
  运行结果   runs/output/<stamp>/snapshot_<stamp>.json
                            <plan_name>__<func>__<stamp>.json

时间戳口径：外部 run_id 保持 YYMMDD_HHMM（gen_run_id 的原样输出），
落盘一律经 stamp() 截成 MMDD_HHMM；由此保证 run_id 唯一、路径短。
将来换表只换这里。
"""
from __future__ import annotations

import glob
import json
import os
import re

from infra.core.paths import DATA_DIR
from infra.support.tools.time_utils import make_timestamp

RUNS_DIR = os.path.join(DATA_DIR, "runs")
PLAN_DIR = os.path.join(RUNS_DIR, "workflow")
STOCK_DIR = os.path.join(RUNS_DIR, "stock_input")
OUTPUT_DIR = os.path.join(RUNS_DIR, "output")

_ILLEGAL = re.compile(r'[\\/:*?"<>|\s]+')


# ═══ 基础设施 ═══
def _ensure(path: str) -> str:
    os.makedirs(path, exist_ok=True)
    return path


def _write(path: str, body) -> str:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    return path


def _read(path: str):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return None


def stamp(run_id: str) -> str:
    """统一时间戳口径：T_YYMMDD_HHMM / YYMMDD_HHMM → MMDD_HHMM。"""
    core = re.sub(r"[^0-9_]", "", run_id or "").lstrip("_")
    return core[2:] if len(core) > 9 else core


def _safe_name(name: str, limit: int = 48) -> str:
    """只做落盘安全清洗，不改语义；中文保留。"""
    return _ILLEGAL.sub("_", (name or "").strip())[:limit]


def _dedupe(path: str) -> str:
    """同名不覆盖：foo.json → foo_2.json → foo_3.json。"""
    if not os.path.exists(path):
        return path
    stem, ext = os.path.splitext(path)
    i = 2
    while os.path.exists(f"{stem}_{i}{ext}"):
        i += 1
    return f"{stem}_{i}{ext}"


def plan_name(last_file: str, run_id: str | None = None) -> str:
    """默认工单名 = 最后一步文件名（去 .py） + MMDD_HHMM。"""
    stem = last_file[:-3] if last_file.endswith(".py") else last_file
    return f"{stem}_{stamp(run_id or make_timestamp())}"


# ═══ 工单图纸 ═══
def save_plan(payload, name: str = "", last_file: str = "",
              run_id: str | None = None, description: str = "") -> dict:
    """name 为空则按 last_file + MMDD_HHMM 自动生成；返回最终 plan_name。"""
    run_id = run_id or make_timestamp()
    name = _safe_name(name) or plan_name(last_file, run_id)
    path = _dedupe(os.path.join(_ensure(PLAN_DIR), f"{name}.json"))
    name = os.path.basename(path)[:-len(".json")]
    body = {
        "plan_name": name,
        "run_id_at_save": run_id,
        "saved_at": stamp(make_timestamp()),
        "description": description,
        "payload": payload,
    }
    _write(path, body)
    return {"plan_name": name, "path": path}


def load_plan(name: str) -> dict | None:
    return _read(os.path.join(PLAN_DIR, f"{_safe_name(name)}.json"))


def list_plans() -> list[dict]:
    rows = []
    for p in sorted(glob.glob(os.path.join(PLAN_DIR, "*.json")), key=os.path.getmtime):
        body = _read(p) or {}
        rows.append({"plan_name": body.get("plan_name", os.path.basename(p)[:-5]),
                     "saved_at": body.get("saved_at"),
                     "description": body.get("description", ""),
                     "path": p})
    return rows


# 兼容旧名（新代码用 save_config / latest_config）
def save_module(module: str, payload, description: str = "") -> dict:
    return save_config(module, payload, description)


def latest_module(module: str) -> dict:
    return latest_config(module)


# ═══ 股票池 / 记录表 ═══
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


# ═══ 运行结果 ═══
def run_dir(run_id: str) -> str:
    return _ensure(os.path.join(OUTPUT_DIR, stamp(run_id)))


def save_run(run_id: str, snapshot: dict | None = None, steps=None) -> dict:
    """snapshot 记本次用了哪份工单、起止时间、每步状态；
    steps 为每步输出，文件名 <plan_name>__<func>__<stamp>.json。"""
    st = stamp(run_id)
    base = run_dir(run_id)
    written = []

    if snapshot is not None:
        written.append(_write(os.path.join(base, f"snapshot_{st}.json"), snapshot))

    plan = (snapshot or {}).get("plan_name", "plan")
    for s in (steps or []):
        func = s.get("func") or "step"
        body = {"run_id": run_id, "stamp": st, "plan_name": plan,
                "func": func, "emit": s.get("emit"),
                "status": s.get("status", "ok"), "ms": s.get("ms"),
                "output": s.get("output")}
        if s.get("error"):
            body["error"] = s["error"]
        written.append(_write(os.path.join(base, f"{plan}__{func.lstrip('_')}__{st}.json"), body))

    return {"run_dir": base, "files": written}


# ═══ 键值配置（label_params 这类非图纸配置） ═══
CONFIG_DIR = RUNS_DIR


def _stamp_now() -> str:
    return stamp(make_timestamp())


def _config_dir(name: str) -> str:
    return os.path.join(CONFIG_DIR, _safe_name(name))


def config_versions(name: str) -> list[str]:
    """该配置的全部版本文件名（按 mtime 升序）。不含 latest.json。"""
    base = _config_dir(name)
    if not os.path.isdir(base):
        return []
    files = [f for f in os.listdir(base) if f.endswith(".json") and f != "latest.json"]
    return sorted(files, key=lambda f: (os.path.getmtime(os.path.join(base, f)), f))


def latest_config_path(name: str) -> str | None:
    """最新版本文件的绝对路径；没有版本文件时返回 None。"""
    files = config_versions(name)
    return os.path.join(_config_dir(name), files[-1]) if files else None


def save_config(name: str, payload, description: str = "") -> dict:
    """只写版本文件，从不覆盖既有版本。同分钟按设计直接覆盖（版本名粒度到分钟）。"""
    name = _safe_name(name)
    base = _ensure(_config_dir(name))
    def_version = f"{name}_{_stamp_now()}"
    body = {"name": name, "def_version": def_version,
            "description": description, "payload": payload}
    _write(os.path.join(base, f"{def_version}.json"), body)
    return {"def_version": def_version, "payload": payload}


def latest_config(name: str) -> dict:
    """读最新版本文件；只有 latest.json 的老目录也兼容。"""
    p = latest_config_path(name) or os.path.join(_config_dir(name), "latest.json")
    body = _read(p) or {}
    return {"def_version": body.get("def_version"), "payload": body.get("payload")}


# ═══ 股票池（group / fullmarket，singel 不落盘） ═══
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

# ==================== 算子参数/阈值独立库 ====================

OPS_PARAMS_DIR = os.path.join(RUNS_DIR, "ops_params")

def _ops_params_dir() -> str:
    return _ensure(OPS_PARAMS_DIR)

def _ops_base_name(func: str, slot: str) -> str:
    """拼接统一的前缀：去掉前导下划线，空 slot 用 empty 占位。"""
    clean_func = func.lstrip("_")
    safe_slot = _safe_name(slot) if slot else "empty"
    return f"{clean_func}_{safe_slot}"

def save_ops_params(func: str, slot: str, payload: dict) -> dict:
    """保存算子参数，生成带时间戳的独立 JSON。"""
    base = _ops_base_name(func, slot)
    def_version = f"{base}_{_stamp_now()}"
    path = os.path.join(_ops_params_dir(), f"{def_version}.json")
    
    body = {
        "func": func,
        "slot": slot or "",
        "def_version": def_version,
        "payload": payload,
        "saved_at": make_timestamp()
    }
    _write(path, body)
    return {"def_version": def_version, "payload": payload, "path": path}

def load_ops_params(func: str, slot: str, version: str = "") -> dict:
    """读取指定版本的参数；不传版本号则读取该算子该插槽的最新版本。"""
    if version:
        path = os.path.join(_ops_params_dir(), f"{version}.json")
        body = _read(path)
        return body or {}
    
    # 找最新
    base = _ops_base_name(func, slot)
    pattern = os.path.join(_ops_params_dir(), f"{base}_*.json")
    files = glob.glob(pattern)
    if not files:
        return {}
    # 按文件名（即时间戳）降序排列，取第一个
    files.sort(reverse=True)
    body = _read(files[0])
    return body or {}

def list_ops_params(func: str, slot: str) -> list[dict]:
    """列出某算子某插槽的所有历史版本参数。"""
    base = _ops_base_name(func, slot)
    pattern = os.path.join(_ops_params_dir(), f"{base}_*.json")
    files = glob.glob(pattern)
    # 按时间倒序
    files.sort(reverse=True)
    
    rows = []
    for p in files:
        body = _read(p) or {}
        rows.append({
            "def_version": body.get("def_version", os.path.basename(p)[:-5]),
            "saved_at": body.get("saved_at"),
            "payload": body.get("payload", {})
        })
    return rows