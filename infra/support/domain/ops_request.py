# -*- coding: utf-8 -*-
"""ops_request.py —— 算子参数域二传手

role: func + slot + version 三元组（ops_params.jsonl）
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: save_ops_params · load_ops_params · list_ops_params
debt: 无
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
